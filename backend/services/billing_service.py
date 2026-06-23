"""
services/billing_service.py
Centralised billing logic for OPD and IPD.

All public methods accept an open SQLAlchemy session so they can participate
in the caller's transaction — nothing is committed here.
"""

import uuid
import logging
from datetime import date, datetime, timezone

from db import get_session_factory
from db.models.invoice import Invoice
from db.models.invoice_line_item import InvoiceLineItem
from db.models.admission import Admission
from db.models.ward import Ward
from db.models.inventory import InventoryItem
from db.models.setting import SystemSetting

logger = logging.getLogger(__name__)

_DEFAULT_CONSULT_FEE  = 500.0
_DEFAULT_LAB_RATE     = 350.0
_DEFAULT_MEDICINE_RATE = 200.0


def _billing_cfg(session):
    setting = session.query(SystemSetting).filter_by(key='billing_config').first()
    cfg = setting.value if setting else {}
    lab_list = cfg.get('lab_rates', [])
    return {
        'doctor_fees':      cfg.get('doctor_fees', {}),
        'default_fee':      float(cfg.get('default_doctor_fee', _DEFAULT_CONSULT_FEE)),
        'lab_map':          {r['name']: float(r['cost']) for r in lab_list},
        'default_lab':      float(cfg.get('default_lab_rate', _DEFAULT_LAB_RATE)),
        'medicine_default': float(cfg.get('medicine_default', _DEFAULT_MEDICINE_RATE)),
    }


def _seq_invoice_number(session, prefix: str) -> str:
    today = date.today().strftime('%Y%m%d')
    pattern = f'{prefix}-{today}-%'
    count = session.query(Invoice).filter(Invoice.invoice_number.like(pattern)).count()
    return f'{prefix}-{today}-{count + 1:03d}'


class BillingService:

    # ── 1. OPD: auto-bill when appointment is marked completed ────────────────

    def create_opd_bill(self, appointment, session, doctor_name: str = '') -> Invoice | None:
        """
        Creates an OPD consultation invoice + line item.
        Idempotent: no-op if a bill for the same patient + date already exists.
        """
        existing = session.query(Invoice).filter(
            Invoice.patient_id   == appointment.patient_id,
            Invoice.invoice_type == 'opd',
            Invoice.service_code == 'OPD_CONSULT',
            Invoice.admission_id.is_(None),
        ).filter(
            Invoice.invoice_number.like(f'%-{appointment.date.strftime("%Y%m%d")}-%')
        ).first()
        if existing:
            return existing

        cfg = _billing_cfg(session)
        fee = cfg['doctor_fees'].get(str(appointment.doctor_id), cfg['default_fee'])

        inv = Invoice(
            id             = uuid.uuid4(),
            patient_id     = appointment.patient_id,
            created_by     = appointment.doctor_id,
            invoice_number = _seq_invoice_number(session, 'OPD'),
            invoice_type   = 'opd',
            service_code   = 'OPD_CONSULT',
            description    = f'OPD Consultation{" — Dr. " + doctor_name if doctor_name else ""}',
            amount         = fee,
            total          = fee,
            status         = 'unpaid',
        )
        session.add(inv)
        session.flush()

        session.add(InvoiceLineItem(
            id          = uuid.uuid4(),
            invoice_id  = inv.id,
            charge_type = 'consultation',
            description = f'Consultation — {appointment.service_name or "General"}',
            quantity    = 1.0,
            unit_price  = fee,
            amount      = fee,
            reference_id= str(appointment.id),
            date        = appointment.date,
        ))
        logger.info(f'OPD bill created: {inv.invoice_number} patient={appointment.patient_id}')
        return inv

    # ── 2. IPD: create master invoice on admission ────────────────────────────

    def create_admission_bill(self, admission, ward, session) -> Invoice:
        """
        Creates a master IPD invoice + Day-1 bed and nurse line items.
        Called inside the admission POST transaction.
        """
        inv = Invoice(
            id             = uuid.uuid4(),
            patient_id     = admission.patient_id,
            created_by     = admission.admitted_by,
            invoice_number = _seq_invoice_number(session, 'IPD'),
            invoice_type   = 'ipd',
            service_code   = 'IPD_ADMISSION',
            description    = f'IPD Admission — {ward.name}',
            amount         = 0.0,
            total          = 0.0,
            status         = 'unpaid',
        )
        session.add(inv)
        session.flush()

        today = admission.admission_date.date() if hasattr(admission.admission_date, 'date') else admission.admission_date
        self._add_day_charges(inv.id, ward, today, str(admission.id), session)
        session.flush()  # ensure line items are visible to _recalculate query
        self._recalculate(inv, session)

        logger.info(f'IPD bill created: {inv.invoice_number} admission={admission.id}')
        return inv

    # ── 3. Doctor orders: add medicine charges ───────────────────────────────

    def add_medicine_charges(self, prescription, admission, session) -> None:
        """
        Adds one InvoiceLineItem per prescription row for an admitted patient.
        Idempotent: skips if reference_id already exists.
        """
        if not admission.invoice_id:
            return

        existing = session.query(InvoiceLineItem).filter_by(
            reference_id=str(prescription.id),
            charge_type='medicine',
        ).first()
        if existing:
            return

        cfg      = _billing_cfg(session)
        inv_item = session.query(InventoryItem).filter(
            InventoryItem.name.ilike(prescription.medication)
        ).first()
        unit_price = inv_item.unit_cost if inv_item else cfg['medicine_default']

        # estimate quantity from frequency × duration heuristic
        qty = self._estimate_qty(prescription.frequency, prescription.duration, prescription.quantity)

        item = InvoiceLineItem(
            id          = uuid.uuid4(),
            invoice_id  = admission.invoice_id,
            charge_type = 'medicine',
            description = f'{prescription.medication} {prescription.dosage} — {prescription.frequency} for {prescription.duration}',
            quantity    = qty,
            unit_price  = unit_price,
            amount      = round(qty * unit_price, 2),
            reference_id= str(prescription.id),
            date        = date.today(),
        )
        session.add(item)
        inv = session.query(Invoice).filter_by(id=admission.invoice_id).first()
        if inv:
            self._recalculate(inv, session)

    # ── 4. Lab request: add lab charge ───────────────────────────────────────

    def add_lab_charge(self, lab_request, admission, session) -> None:
        """Adds a lab charge line item. Idempotent on reference_id."""
        if not admission.invoice_id:
            return

        existing = session.query(InvoiceLineItem).filter_by(
            reference_id=str(lab_request.id),
            charge_type='lab',
        ).first()
        if existing:
            return

        cfg  = _billing_cfg(session)
        rate = cfg['lab_map'].get(lab_request.test_name, cfg['default_lab'])

        session.add(InvoiceLineItem(
            id          = uuid.uuid4(),
            invoice_id  = admission.invoice_id,
            charge_type = 'lab',
            description = f'Lab: {lab_request.test_name}',
            quantity    = 1.0,
            unit_price  = rate,
            amount      = rate,
            reference_id= str(lab_request.id),
            date        = date.today(),
        ))
        inv = session.query(Invoice).filter_by(id=admission.invoice_id).first()
        if inv:
            self._recalculate(inv, session)

    # ── 5. Daily ward charges (bed + nurse) ───────────────────────────────────

    def apply_daily_ward_charges(self, admission, session) -> None:
        """
        Fills in bed + nurse line items for all unbilled days.
        Called on discharge. Idempotent — uses DAY-{admission_id}-{date} keys.
        """
        if not admission.invoice_id:
            return

        ward = session.query(Ward).filter_by(id=admission.ward_id).first()
        if not ward:
            return

        start = admission.admission_date
        if hasattr(start, 'date'):
            start = start.date()
        end   = date.today()

        day = start
        while day <= end:
            self._add_day_charges(admission.invoice_id, ward, day, str(admission.id), session)
            day = day.__class__.fromordinal(day.toordinal() + 1)

        session.flush()  # ensure all day charges are visible before recalculate
        inv = session.query(Invoice).filter_by(id=admission.invoice_id).first()
        if inv:
            self._recalculate(inv, session)

    # ── 6. Finalise bill on discharge ─────────────────────────────────────────

    def finalize_discharge_bill(self, admission, session) -> None:
        """Applies all remaining daily charges and sets invoice status."""
        self.apply_daily_ward_charges(admission, session)
        if admission.invoice_id:
            inv = session.query(Invoice).filter_by(id=admission.invoice_id).first()
            if inv:
                payments = sum(
                    p.amount for p in inv.__class__.__mro__  # avoid circular import
                )
                # just ensure total is up to date; payment collection stays separate
                self._recalculate(inv, session)

    # ── Helpers ───────────────────────────────────────────────────────────────

    def _add_day_charges(self, invoice_id, ward, day: date, admission_id: str, session) -> None:
        """Add bed + nurse line items for one day. Idempotent."""
        for charge_type, rate, label in [
            ('bed',   ward.bed_rate_per_day,   'Bed charge'),
            ('nurse', ward.nurse_rate_per_day, 'Nursing charge'),
        ]:
            ref = f'DAY-{admission_id}-{day.isoformat()}-{charge_type}'
            if session.query(InvoiceLineItem).filter_by(reference_id=ref).first():
                continue
            session.add(InvoiceLineItem(
                id          = uuid.uuid4(),
                invoice_id  = invoice_id,
                charge_type = charge_type,
                description = f'{label} — {day.strftime("%d %b %Y")} ({ward.name})',
                quantity    = 1.0,
                unit_price  = rate,
                amount      = rate,
                reference_id= ref,
                date        = day,
            ))

    def _recalculate(self, invoice: Invoice, session) -> None:
        """Recompute invoice.total from all its line items."""
        items = session.query(InvoiceLineItem).filter_by(invoice_id=invoice.id).all()
        invoice.total  = round(sum(i.amount for i in items), 2)
        invoice.amount = invoice.total

    @staticmethod
    def _estimate_qty(frequency: str, duration: str, explicit_qty) -> float:
        if explicit_qty:
            try:
                return float(explicit_qty)
            except (TypeError, ValueError):
                pass
        # simple heuristic: 1 unit
        return 1.0
