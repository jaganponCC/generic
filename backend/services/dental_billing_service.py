"""
OPD dental billing — treatment catalog, doctor bill submit, discounts, payments.
No ward / IPD charges for this product.
"""

from __future__ import annotations

import json
import logging
import re
import uuid
from datetime import date, datetime, timedelta

from sqlalchemy import func

from db.models.appointment import Appointment
from db.models.consultation import Consultation
from db.models.invoice import Invoice, Payment
from db.models.invoice_line_item import InvoiceLineItem
from db.models.patient import PatientProfile
from db.models.setting import SystemSetting
from db.models.user import User
from services.billing_service import BillingService, _billing_cfg, _seq_invoice_number
from services.dental_domain import DENTAL_TREATMENT_CATALOG, OPD_CLINICAL_SERVICES, is_non_clinical_visit

logger = logging.getLogger(__name__)

BILLING_CONFIG_KEY = 'billing_config'

_CONS_TITLE_PREFIX_RE = re.compile(r'^\s*consultation\s*[—\-:]\s*', re.IGNORECASE)
DISCOUNT_REF_PREFIX = 'DISC-'
FD_DESK_DISC_REF = lambda inv_id: f'FD-FDSV-D-{inv_id}'
FD_DESK_OTHER_REF = lambda inv_id: f'FD-FDSV-O-{inv_id}'
PROC_REF_PREFIX = 'PROC-'
SUBMITTED_TAG = 'SUBMITTED BY DOCTOR'
RECALLED_TAG = 'RECALLED'
OPD_BILL_BALANCE_EPS = 0.02  # ₹ — paise-safe; paid vs totals / float drift
ALLOWED_PAYMENT_METHODS = frozenset({'cash', 'upi', 'card', 'cheque'})


def _slug_id(name: str) -> str:
    s = re.sub(r'[^a-z0-9]+', '-', (name or '').lower()).strip('-')
    return s or 'treatment'


def _load_cfg(session) -> dict:
    setting = session.query(SystemSetting).filter_by(key=BILLING_CONFIG_KEY).first()
    return dict(setting.value) if setting and setting.value else {}


def _save_cfg(session, cfg: dict) -> None:
    setting = session.query(SystemSetting).filter_by(key=BILLING_CONFIG_KEY).first()
    if setting:
        setting.value = cfg
    else:
        session.add(SystemSetting(key=BILLING_CONFIG_KEY, value=cfg))


def normalize_treatment_entry(raw: dict) -> dict | None:
    name = (raw.get('name') or '').strip()
    if not name:
        return None
    tid = (raw.get('id') or _slug_id(name)).strip()
    dur = raw.get('duration_minutes', raw.get('duration_min', raw.get('duration')))
    try:
        duration_minutes = max(5, int(float(dur))) if dur is not None else 30
    except (TypeError, ValueError):
        duration_minutes = 30
    return {
        'id': tid,
        'name': name,
        'cost': round(float(raw.get('cost') or 0), 2),
        'category': (raw.get('category') or 'general').strip(),
        'duration_minutes': duration_minutes,
        'active': raw.get('active', True) is not False,
    }


def default_treatment_catalog() -> list[dict]:
    return [
        normalize_treatment_entry({
            'id': _slug_id(t['name']),
            'name': t['name'],
            'cost': t['cost'],
            'category': t.get('category', 'general'),
            'duration_minutes': t.get('duration_min', t.get('duration_minutes', 30)),
        })
        for t in DENTAL_TREATMENT_CATALOG
    ]


def get_treatment_catalog(session, active_only: bool = True) -> list[dict]:
    cfg = _load_cfg(session)
    raw = cfg.get('operation_costs') or []
    items = []
    for t in raw:
        n = normalize_treatment_entry(t if isinstance(t, dict) else {'name': str(t)})
        if n and (not active_only or n.get('active', True)):
            items.append(n)
    if not items:
        items = default_treatment_catalog()
    return sorted(items, key=lambda x: x['name'].lower())


def save_treatment_catalog(session, treatments: list[dict]) -> list[dict]:
    normalized = []
    seen_ids = set()
    for t in treatments or []:
        n = normalize_treatment_entry(t)
        if not n:
            continue
        if n['id'] in seen_ids:
            n['id'] = f"{n['id']}-{len(seen_ids)}"
        seen_ids.add(n['id'])
        normalized.append(n)
    if not normalized:
        raise ValueError('At least one treatment is required')
    cfg = _load_cfg(session)
    cfg['operation_costs'] = normalized
    _save_cfg(session, cfg)
    return normalized


def treatment_by_id(session, treatment_id: str) -> dict | None:
    tid = (treatment_id or '').strip()
    for t in get_treatment_catalog(session, active_only=False):
        if t['id'] == tid or _slug_id(t['name']) == tid:
            return t
    return None


def recalculate_invoice(invoice: Invoice, session) -> float:
    items = session.query(InvoiceLineItem).filter_by(invoice_id=invoice.id).all()
    total = round(sum(i.amount for i in items), 2)
    invoice.total = total
    invoice.amount = total
    return total


def _remove_discount_lines(session, invoice_id) -> None:
    ref = f'{DISCOUNT_REF_PREFIX}{invoice_id}'
    session.query(InvoiceLineItem).filter_by(
        invoice_id=invoice_id,
        reference_id=ref,
    ).delete(synchronize_session=False)


def apply_doctor_discount(session, invoice: Invoice, discount: dict | None) -> float:
    """Apply concession line item. Returns discount amount (positive number)."""
    _remove_discount_lines(session, invoice.id)
    if not discount:
        recalculate_invoice(invoice, session)
        return 0.0

    scope = (discount.get('scope') or 'total').strip().lower()
    dtype = (discount.get('type') or 'amount').strip().lower()
    try:
        value = float(discount.get('value') or 0)
    except (TypeError, ValueError):
        value = 0.0
    if value <= 0:
        recalculate_invoice(invoice, session)
        return 0.0

    items = session.query(InvoiceLineItem).filter_by(invoice_id=invoice.id).all()
    if scope == 'doctor_fee':
        base = round(sum(i.amount for i in items if i.charge_type == 'consultation'), 2)
        label = 'Doctor concession (consultation fee only)'
    else:
        base = round(
            sum(i.amount for i in items if i.charge_type != 'discount' and i.amount > 0),
            2,
        )
        label = 'Doctor concession (total bill)'

    if base <= 0:
        recalculate_invoice(invoice, session)
        return 0.0

    if dtype == 'percent':
        amount_off = round(base * min(value, 100) / 100, 2)
    else:
        amount_off = round(min(value, base), 2)

    if amount_off <= 0:
        recalculate_invoice(invoice, session)
        return 0.0

    session.add(InvoiceLineItem(
        id=uuid.uuid4(),
        invoice_id=invoice.id,
        charge_type='discount',
        description=label,
        quantity=1.0,
        unit_price=-amount_off,
        amount=-amount_off,
        reference_id=f'{DISCOUNT_REF_PREFIX}{invoice.id}',
        date=date.today(),
    ))
    recalculate_invoice(invoice, session)
    return amount_off


def sync_patient_billing_flags(session, patient_user_id) -> dict:
    invoices = session.query(Invoice).filter_by(patient_id=patient_user_id).all()
    total_inv = sum(i.total or 0 for i in invoices)
    total_pay = 0.0
    for inv in invoices:
        total_pay += sum(
            p.amount for p in session.query(Payment).filter_by(invoice_id=inv.id).all()
        )
    balance = round(max(0, total_inv - total_pay), 2)
    latest = (
        session.query(Invoice)
        .filter_by(patient_id=patient_user_id)
        .order_by(Invoice.created_at.desc())
        .first()
    )
    profile = session.query(PatientProfile).filter_by(user_id=patient_user_id).first()
    payload = {
        'outstanding_balance': balance,
        'last_invoice_id': str(latest.id) if latest else '',
        'last_invoice_number': latest.invoice_number if latest else '',
        'last_invoice_total': round(latest.total or 0, 2) if latest else 0,
        'billing_status': 'paid' if balance <= 0 and total_inv > 0 else ('due' if balance > 0 else 'clear'),
    }
    if profile:
        flags = profile.get_flags()
        flags.update(payload)
        profile.clinical_flags = json.dumps(flags)
    return payload


def _resolve_patient(session, patient_id: str) -> User | None:
    try:
        uid = uuid.UUID(str(patient_id))
        return session.query(User).filter(User.id == uid).first()
    except (ValueError, AttributeError):
        prof = session.query(PatientProfile).filter_by(patient_id=patient_id).first()
        if prof:
            return session.query(User).filter(User.id == prof.user_id).first()
    return None


def _invoice_submission_state(inv: Invoice | None) -> str:
    """none | draft | submitted | recalled | paid"""
    if not inv:
        return 'none'
    if inv.status == 'paid':
        return 'paid'
    desc = (inv.description or '').upper()
    if RECALLED_TAG in desc:
        return 'recalled'
    if SUBMITTED_TAG in desc:
        return 'submitted'
    return 'draft'


def _invoice_is_locked(inv: Invoice | None) -> bool:
    return _invoice_submission_state(inv) == 'submitted'


def _invoice_is_collectible(inv: Invoice) -> bool:
    """Front desk may collect only on doctor-submitted, non-recalled bills."""
    desc = (inv.description or '').upper()
    return SUBMITTED_TAG in desc and RECALLED_TAG not in desc


def _invoice_balance(session, inv: Invoice) -> float:
    recalculate_invoice(inv, session)
    paid = sum(
        float(p.amount or 0)
        for p in session.query(Payment).filter_by(invoice_id=inv.id).all()
    )
    return round(max(0.0, float(inv.total or 0) - paid), 2)


def _sync_opd_invoice_status_from_payments(session, inv: Invoice | None) -> None:
    """Align Invoice.status with recorded payments (fixes UI drift vs pending list chips)."""
    if not inv or inv.invoice_type != 'opd':
        return
    recalculate_invoice(inv, session)
    paid = round(
        sum(
            float(p.amount or 0)
            for p in session.query(Payment).filter_by(invoice_id=inv.id).all()
        ),
        2,
    )
    total = round(float(inv.total or 0), 2)
    if total <= 0:
        return
    if paid >= total - OPD_BILL_BALANCE_EPS:
        inv.status = 'paid'
    elif paid > OPD_BILL_BALANCE_EPS and inv.status not in ('partial', 'paid'):
        inv.status = 'partial'


def list_collectible_pending_opd_bills(session, limit: int = 50) -> list[dict]:
    """OPD invoices submitted by doctors with balance due — not mere bookings."""
    invoices = (
        session.query(Invoice)
        .filter(
            Invoice.invoice_type == 'opd',
            Invoice.status.in_(('unpaid', 'partial')),
        )
        .order_by(Invoice.created_at.desc())
        .limit(limit * 3)
        .all()
    )
    pending = []
    for inv in invoices:
        if not _invoice_is_collectible(inv):
            continue
        _sync_opd_invoice_status_from_payments(session, inv)
        if inv.status == 'paid':
            continue
        balance = _invoice_balance(session, inv)
        if balance <= OPD_BILL_BALANCE_EPS:
            continue
        pat = session.query(User).filter_by(id=inv.patient_id).first()
        prof = pat.patient_profile if pat else None
        pending.append({
            **inv.to_dict(),
            'patient_name': pat.full_name if pat else '',
            'patient_display_id': (prof.patient_id if prof else '') or '',
            'balance': balance,
        })
        if len(pending) >= limit:
            break
    return pending


def build_front_desk_billing_summary(session, today: date | None = None) -> dict:
    """Dashboard billing KPIs — aligned with /billing/pending list."""
    today = today or date.today()
    today_start = datetime.combine(today, datetime.min.time())

    today_collection = float(
        session.query(func.coalesce(func.sum(Payment.amount), 0))
        .filter(Payment.created_at >= today_start)
        .scalar()
        or 0,
    )

    pending_list = list_collectible_pending_opd_bills(session, limit=200)
    pending_count = len(pending_list)
    pending_balance_total = round(sum(p['balance'] for p in pending_list), 2)

    expected_today = 0.0
    billed_today_count = 0
    opd_today = (
        session.query(Invoice)
        .filter(
            Invoice.invoice_type == 'opd',
            func.date(Invoice.created_at) == today,
        )
        .all()
    )
    for inv in opd_today:
        if not _invoice_is_collectible(inv):
            continue
        recalculate_invoice(inv, session)
        expected_today += float(inv.total or 0)
        billed_today_count += 1
    expected_today = round(expected_today, 2)

    variance = round(expected_today - today_collection, 2)
    collection_pct = (
        round(100.0 * today_collection / expected_today, 1)
        if expected_today > 0
        else (100.0 if today_collection > 0 else 0.0)
    )

    return {
        'today_collection': round(today_collection, 2),
        'pending_payments': pending_count,
        'pending_balance_total': pending_balance_total,
        'expected_today': expected_today,
        'billed_today_count': billed_today_count,
        'variance': variance,
        'collection_pct': collection_pct,
        'actual_today': round(today_collection, 2),
    }


def _invoice_has_payments(session, invoice_id) -> bool:
    return (
        session.query(Payment)
        .filter_by(invoice_id=invoice_id)
        .count()
        > 0
    )


def _find_today_opd_invoice(session, patient_id) -> Invoice | None:
    today = date.today()
    candidates = (
        session.query(Invoice)
        .filter(
            Invoice.patient_id == patient_id,
            Invoice.invoice_type == 'opd',
            Invoice.admission_id.is_(None),
        )
        .order_by(Invoice.created_at.desc())
        .all()
    )
    for inv in candidates:
        if inv.created_at and inv.created_at.date() == today:
            return inv
    return None


def _clear_procedure_lines(session, invoice_id) -> None:
    session.query(InvoiceLineItem).filter(
        InvoiceLineItem.invoice_id == invoice_id,
        InvoiceLineItem.charge_type == 'procedure',
    ).delete(synchronize_session=False)


def _procedure_ids_on_invoice(session, inv: Invoice) -> list[str]:
    prefix = f'{PROC_REF_PREFIX}{inv.id}-'
    ids = []
    for item in session.query(InvoiceLineItem).filter_by(
        invoice_id=inv.id,
        charge_type='procedure',
    ):
        ref = item.reference_id or ''
        if ref.startswith(prefix):
            ids.append(ref[len(prefix):])
        elif item.description:
            ids.append(_slug_id(item.description))
    return ids


def get_opd_visit_bill_state(session, patient_id, doctor_id: str | None = None) -> dict:
    """Today's OPD bill submission state for the doctor UI."""
    inv = _find_today_opd_invoice(session, patient_id)
    state = _invoice_submission_state(inv)
    locked = state == 'submitted'
    can_recall = bool(
        inv and state == 'submitted' and not _invoice_has_payments(session, inv.id),
    )
    procedure_ids = _procedure_ids_on_invoice(session, inv) if inv else []
    discount_amount = 0.0
    if inv:
        for item in session.query(InvoiceLineItem).filter_by(
            invoice_id=inv.id,
            charge_type='discount',
        ):
            discount_amount += abs(item.amount or 0)

    desc = (inv.description or '') if inv else ''
    is_follow_up = '[FOLLOW_UP]' in desc or '[FOLLOW-UP]' in desc

    appt_vc = 'clinical'
    if doctor_id:
        appt_row = (
            session.query(Appointment)
            .filter(
                Appointment.patient_id == patient_id,
                Appointment.doctor_id == doctor_id,
                Appointment.date == date.today(),
                Appointment.is_active == True,
            )
            .order_by(Appointment.start_time)
            .first()
        )
        if appt_row:
            appt_vc = getattr(appt_row, 'visit_category', None) or 'clinical'
    non_clinical = is_non_clinical_visit(appt_vc)

    return {
        'state': state,
        'locked': locked,
        'can_recall': can_recall,
        'visit_category': appt_vc,
        'non_clinical': non_clinical,
        'invoice_id': str(inv.id) if inv else None,
        'invoice_number': inv.invoice_number if inv else '',
        'total': round(inv.total or 0, 2) if inv else 0,
        'procedure_ids': procedure_ids,
        'discount_amount': round(discount_amount, 2),
        'visit_type': 'follow_up' if is_follow_up else 'regular',
        'is_follow_up': is_follow_up,
    }


def recall_opd_visit_bill(session, doctor_id: str, patient_id: str) -> dict:
    """Unlock a submitted bill so the doctor can edit and resubmit."""
    inv = _find_today_opd_invoice(session, patient_id)
    if not inv:
        raise ValueError('No bill found for this visit today')
    if _invoice_submission_state(inv) != 'submitted':
        raise ValueError('Bill is not submitted — nothing to recall')
    if _invoice_has_payments(session, inv.id):
        raise ValueError(
            'Front desk has already recorded payment on this bill. '
            'Contact reception to adjust the invoice.',
        )
    inv.description = f'OPD dental visit [{RECALLED_TAG} — DOCTOR MAY EDIT]'
    return {
        'invoice_id': str(inv.id),
        'invoice_number': inv.invoice_number,
        'state': 'recalled',
        'total': inv.total,
    }


def _get_or_create_today_opd_invoice(session, patient_id, doctor_id, appt=None) -> Invoice:
    today = date.today()
    candidates = (
        session.query(Invoice)
        .filter(
            Invoice.patient_id == patient_id,
            Invoice.invoice_type == 'opd',
            Invoice.admission_id.is_(None),
        )
        .order_by(Invoice.created_at.desc())
        .all()
    )
    for inv in candidates:
        if inv.created_at and inv.created_at.date() == today:
            return inv

    if appt:
        created = BillingService().create_opd_bill(appt, session)
        if created:
            return created

    inv = Invoice(
        id=uuid.uuid4(),
        patient_id=patient_id,
        created_by=doctor_id,
        invoice_number=_seq_invoice_number(session, 'OPD'),
        invoice_type='opd',
        service_code='OPD_VISIT',
        description='OPD dental visit',
        amount=0.0,
        total=0.0,
        status='unpaid',
    )
    session.add(inv)
    session.flush()
    return inv


def _ensure_consultation_line(session, inv: Invoice, appt, doctor_id: str, *, visit_type: str = 'regular') -> None:
    if (visit_type or 'regular').strip().lower() == 'follow_up':
        session.query(InvoiceLineItem).filter_by(
            invoice_id=inv.id,
            charge_type='consultation',
        ).delete(synchronize_session=False)
        return
    existing = session.query(InvoiceLineItem).filter_by(
        invoice_id=inv.id,
        charge_type='consultation',
    ).first()
    if existing:
        return
    cfg = _billing_cfg(session)
    fee = cfg['default_fee']
    if appt and appt.doctor_id:
        fee = cfg['doctor_fees'].get(str(appt.doctor_id), cfg['default_fee'])
    session.add(InvoiceLineItem(
        id=uuid.uuid4(),
        invoice_id=inv.id,
        charge_type='consultation',
        description=f'Consultation — {(appt.service_name if appt else "Dental visit")}',
        quantity=1.0,
        unit_price=fee,
        amount=fee,
        reference_id=str(appt.id) if appt else f'CONSULT-{inv.id}',
        date=appt.date if appt else date.today(),
    ))


def _consult_line_description_aliases(description: str) -> set[str]:
    """Match procedure lines to packaged consult lines ('Consultation — X' ≡ 'X')."""
    d = (description or '').strip()
    if not d:
        return set()
    low = d.lower()
    aliases = {low}
    m = _CONS_TITLE_PREFIX_RE.match(d)
    if m:
        tail = (d[m.end():] or '').strip().lower()
        if tail:
            aliases.add(tail)
    return aliases


def _procedure_is_packaged_opd_consult(appt: Appointment | None, resolved_procedure_name: str) -> bool:
    """True when billing already adds consultation separately for this clinical visit."""
    if not appt or is_non_clinical_visit(getattr(appt, 'visit_category', None)):
        return False
    rn = (resolved_procedure_name or '').strip().lower()
    if not rn:
        return False
    svc = (appt.service_name or '').strip().lower()
    if svc and rn == svc:
        return True
    bookable_consults = {s.strip().lower() for s in OPD_CLINICAL_SERVICES if s and str(s).strip()}
    return rn in bookable_consults


def _remove_procedure_lines_duplicating_consultation_fee(session, inv: Invoice) -> None:
    """
    Remove procedure rows that repeat the bundled OPD consultation fee.
    (_ensure_consultation_line adds consult; doctors often send the same visit-type as a catalog procedure.)
    """
    aliases: set[str] = set()
    for row in session.query(InvoiceLineItem).filter_by(
        invoice_id=inv.id,
        charge_type='consultation',
    ):
        aliases |= _consult_line_description_aliases(row.description)

    if not aliases:
        return

    for row in list(
        session.query(InvoiceLineItem).filter_by(
            invoice_id=inv.id,
            charge_type='procedure',
        )
    ):
        pd = (row.description or '').strip().lower()
        if pd and pd in aliases:
            session.delete(row)


def _add_procedure_lines(session, inv: Invoice, procedures: list, appt: Appointment | None = None) -> None:
    catalog = {t['id']: t for t in get_treatment_catalog(session, active_only=False)}
    by_name = {t['name'].lower(): t for t in catalog.values()}

    has_consult_line = (
        session.query(InvoiceLineItem)
        .filter_by(invoice_id=inv.id, charge_type='consultation')
        .first()
        is not None
    )

    for proc in procedures or []:
        tid = (proc.get('id') or proc.get('treatment_id') or '').strip()
        desc = (proc.get('description') or proc.get('name') or '').strip()
        cat_entry = catalog.get(tid) if tid else by_name.get(desc.lower())
        if cat_entry:
            desc = cat_entry['name']
            unit = float(cat_entry['cost'])
            tid = cat_entry['id']
        else:
            unit = float(proc.get('unit_price') or proc.get('cost') or 0)
            tid = tid or _slug_id(desc)

        if not desc:
            continue

        if has_consult_line and _procedure_is_packaged_opd_consult(appt, desc):
            continue

        ref = f'{PROC_REF_PREFIX}{inv.id}-{tid}'
        if session.query(InvoiceLineItem).filter_by(reference_id=ref).first():
            continue

        qty = float(proc.get('quantity', 1) or 1)
        amount = round(qty * unit, 2)
        session.add(InvoiceLineItem(
            id=uuid.uuid4(),
            invoice_id=inv.id,
            charge_type='procedure',
            description=desc,
            quantity=qty,
            unit_price=unit,
            amount=amount,
            reference_id=ref,
            date=date.today(),
        ))


def lock_opd_visit_bill(session, doctor_id: str, data: dict) -> dict:
    """Doctor submits treatments + optional discount; creates/updates OPD invoice."""
    patient_id = data.get('patient_id')
    if not patient_id:
        raise ValueError('patient_id is required')

    today = date.today()
    procedures = data.get('procedures') or []
    consultation = data.get('consultation') or data.get('buffer') or {}
    next_appt = data.get('next_appointment')
    discount = data.get('discount')
    visit_type = (data.get('visit_type') or 'regular').strip().lower()
    is_follow_up = visit_type == 'follow_up'
    if is_follow_up and discount:
        scope = (discount.get('scope') or '').strip().lower()
        if scope == 'doctor_fee':
            discount = None

    appt = (
        session.query(Appointment)
        .filter(
            Appointment.patient_id == patient_id,
            Appointment.doctor_id == doctor_id,
            Appointment.date == today,
            Appointment.is_active == True,
        )
        .order_by(Appointment.start_time)
        .first()
    )
    if appt and is_non_clinical_visit(getattr(appt, 'visit_category', None)):
        raise ValueError(
            'This visit is a general visitor or sales meeting — save discussion notes only; billing is not used.',
        )

    doctor = session.query(User).filter_by(id=doctor_id).first()
    inv = _get_or_create_today_opd_invoice(
        session, patient_id, doctor_id, appt=appt,
    )

    bill_state = _invoice_submission_state(inv)
    if bill_state == 'submitted':
        raise ValueError(
            'Bill already submitted to front desk. Use Recall & Edit if you need to change it.',
        )
    if bill_state == 'paid':
        raise ValueError('This bill is already paid and cannot be changed.')

    _ensure_consultation_line(session, inv, appt, doctor_id, visit_type=visit_type)
    if bill_state == 'recalled':
        _clear_procedure_lines(session, inv.id)
        _remove_discount_lines(session, inv.id)
        if is_follow_up:
            session.query(InvoiceLineItem).filter_by(
                invoice_id=inv.id,
                charge_type='consultation',
            ).delete(synchronize_session=False)
    _add_procedure_lines(session, inv, procedures, appt)
    _remove_procedure_lines_duplicating_consultation_fee(session, inv)
    recalculate_invoice(inv, session)
    discount_applied = apply_doctor_discount(session, inv, discount)

    follow_tag = ' [FOLLOW_UP]' if is_follow_up else ''
    inv.description = f'OPD dental visit [{SUBMITTED_TAG}]{follow_tag}'
    inv.status = 'unpaid'
    if appt and appt.status not in ('completed', 'cancelled'):
        appt.status = 'completed'

    from services.consultation_fields import consultation_payload_from_request
    from services.doctor_clinical_service import save_clinical_note

    cons_fields = consultation_payload_from_request(consultation)
    if any(cons_fields.values()):
        session.add(Consultation(
            id=uuid.uuid4(),
            patient_id=patient_id,
            doctor_id=doctor_id,
            chief_complaint=cons_fields['chief_complaint'],
            subjective=cons_fields['subjective'],
            objective=cons_fields['objective'],
            assessment=cons_fields['assessment'],
            plan=cons_fields['plan'],
            status='active',
        ))
        summary = '; '.join(
            p for p in [
                cons_fields['assessment'] and f"Diagnosis: {cons_fields['assessment']}",
                cons_fields['plan'] and f"Treatment: {cons_fields['plan']}",
                cons_fields['chief_complaint'] and f"Teeth: {cons_fields['chief_complaint']}",
            ] if p
        )
        if summary:
            save_clinical_note(
                session, patient_id, doctor_id,
                f"Patient consultation: {summary}",
                appointment_id=str(appt.id) if appt else None,
            )

    follow_up_id = None
    next_plan_saved = None
    if next_appt is False:
        from services.next_visit_plan import clear_next_visit_plan
        clear_next_visit_plan(session, patient_id)
    if next_appt is True:
        from services.next_visit_plan import save_next_visit_plan
        next_raw = data.get('next_visit_treatments') or procedures
        try:
            next_plan_saved = save_next_visit_plan(
                session,
                patient_id,
                doctor_id,
                doctor.full_name if doctor else '',
                next_raw,
                visit_type=visit_type,
                notes=(cons_fields.get('plan') or cons_fields.get('assessment') or ''),
            )
        except ValueError as plan_err:
            raise ValueError(str(plan_err)) from plan_err
        fu_service = (
            next_plan_saved.get('service_label')
            if next_plan_saved
            else (data.get('follow_up_service') or 'Follow-up Visit')
        )
        fu_date = today + timedelta(days=7)
        fu_start = appt.start_time if appt else None
        fu_duration = next_plan_saved.get('total_minutes') if next_plan_saved else None
        pend = None
        if fu_start:
            from services.appointment_service import patient_booking_conflict
            pend = patient_booking_conflict(
                session,
                patient_id,
                fu_date,
                fu_start,
                estimated_duration_min=fu_duration,
            )
        if pend:
            logger.info('Skipping doctor follow-up auto-appointment: %s', pend)
        else:
            fu = Appointment(
                patient_id=patient_id,
                doctor_id=doctor_id,
                service_name=fu_service,
                date=fu_date,
                start_time=fu_start,
                status='pending_doctor_approval',
                created_by='doctor',
                is_active=True,
                estimated_duration_min=fu_duration,
            )
            if next_plan_saved:
                from services.next_visit_plan import planned_treatments_json
                fu.planned_treatments = planned_treatments_json(next_plan_saved.get('treatments', []))
            session.add(fu)
            session.flush()
            follow_up_id = str(fu.id)

    billing_flags = sync_patient_billing_flags(session, patient_id)

    from services.opd_queue_sync import complete_queue_after_bill_submit
    complete_queue_after_bill_submit(session, patient_id, doctor_id)

    if procedures:
        from services.inventory_service import consume_for_procedures
        consume_for_procedures(
            session,
            procedures,
            performed_by=doctor_id,
            reference_id=str(inv.id),
        )

    return {
        'invoice_id': str(inv.id),
        'invoice_number': inv.invoice_number,
        'total': inv.total,
        'discount_applied': discount_applied,
        'follow_up_appointment_id': follow_up_id,
        'next_visit_plan': next_plan_saved,
        'outstanding_balance': billing_flags.get('outstanding_balance', inv.total),
        'bill_state': 'submitted',
        'locked': True,
        'visit_type': visit_type,
        'is_follow_up': is_follow_up,
    }


def _pick_primary_opd_invoice(session, invoices: list) -> Invoice | None:
    """OPD billing screen binds to one invoice — avoid empty drafts shadowing paid doctor bills."""

    def bal(inv: Invoice) -> float:
        return _invoice_balance(session, inv)

    # 1. Doctor-submitted bills that still owe money.
    for inv in invoices:
        if inv.status == 'paid':
            continue
        if _invoice_is_collectible(inv) and bal(inv) > OPD_BILL_BALANCE_EPS:
            return inv

    # 2. Any invoice with a meaningful balance (seeds without SUBMITTED tag, legacy rows).
    for inv in invoices:
        if inv.status == 'paid':
            continue
        if bal(inv) > OPD_BILL_BALANCE_EPS:
            return inv

    # 3. Collectible, not marked paid yet, but settlements cover total (rounding / sync lag).
    for inv in invoices:
        if inv.status == 'paid':
            continue
        if (
            _invoice_is_collectible(inv)
            and (inv.total or 0) > OPD_BILL_BALANCE_EPS
            and bal(inv) <= OPD_BILL_BALANCE_EPS
        ):
            return inv

    # 4. Receipt view — latest paid collectible (newest-first list).
    for inv in invoices:
        if _invoice_is_collectible(inv) and inv.status == 'paid' and (inv.total or 0) > OPD_BILL_BALANCE_EPS:
            return inv

    # 5. Unpaid placeholders with real totals before zero-total noise.
    for inv in invoices:
        if inv.status != 'paid' and (inv.total or 0) > OPD_BILL_BALANCE_EPS:
            return inv

    # 6. Any remaining unpaid slot.
    for inv in invoices:
        if inv.status != 'paid':
            return inv

    return invoices[0]


def save_front_desk_bill_overlay(
    session,
    patient_ref: str,
    data: dict,
) -> dict:
    """
    Persist insurance on the patient profile and optional front-desk-only discount / other charges
    as idempotent lines on the primary collectible OPD invoice (not applied when invoice is paid).
    """
    patient = _resolve_patient(session, patient_ref)
    if not patient:
        raise ValueError('Patient not found')

    profile = session.query(PatientProfile).filter_by(user_id=patient.id).first()
    insurance = data.get('insurance') or {}
    prov = (insurance.get('provider') or '').strip()
    pol = (insurance.get('policy_number') or '').strip()
    try:
        cov = float(insurance.get('coverage_percent') or 0)
    except (TypeError, ValueError):
        cov = 0.0
    cov = max(0.0, min(100.0, cov))

    if profile:
        flags = profile.get_flags()
        flags['insurance'] = {
            'provider': prov,
            'policy_number': pol,
            'coverage_percent': cov,
        }
        profile.clinical_flags = json.dumps(flags)

    try:
        discount_amt = max(0.0, float(data.get('discount') or 0))
    except (TypeError, ValueError):
        discount_amt = 0.0
    try:
        other_amt = max(0.0, float(data.get('other_charges') or 0))
    except (TypeError, ValueError):
        other_amt = 0.0

    invoices_all = (
        session.query(Invoice)
        .filter(
            Invoice.patient_id == patient.id,
            Invoice.invoice_type == 'opd',
        )
        .order_by(Invoice.created_at.desc())
        .all()
    )
    primary = _pick_primary_opd_invoice(session, invoices_all)
    if primary:
        _sync_opd_invoice_status_from_payments(session, primary)
        session.flush()

        # Paid invoices: only insurance metadata updates (don't change posted totals vs payments).
        editable = primary.status != 'paid'

        if editable:
            disc_ref = FD_DESK_DISC_REF(primary.id)
            other_ref = FD_DESK_OTHER_REF(primary.id)
            session.query(InvoiceLineItem).filter_by(
                invoice_id=primary.id, reference_id=disc_ref,
            ).delete(synchronize_session=False)
            session.query(InvoiceLineItem).filter_by(
                invoice_id=primary.id, reference_id=other_ref,
            ).delete(synchronize_session=False)

            if discount_amt > 0:
                session.add(InvoiceLineItem(
                    id=uuid.uuid4(),
                    invoice_id=primary.id,
                    charge_type='discount',
                    description='Front desk concession',
                    quantity=1.0,
                    unit_price=-round(discount_amt, 2),
                    amount=-round(discount_amt, 2),
                    reference_id=disc_ref,
                    date=date.today(),
                ))
            if other_amt > 0:
                oa = round(other_amt, 2)
                session.add(InvoiceLineItem(
                    id=uuid.uuid4(),
                    invoice_id=primary.id,
                    charge_type='other',
                    description='Front desk — other charges',
                    quantity=1.0,
                    unit_price=oa,
                    amount=oa,
                    reference_id=other_ref,
                    date=date.today(),
                ))
            recalculate_invoice(primary, session)

    sync_patient_billing_flags(session, patient.id)
    return {'patient_id': str(patient.id)}


def build_patient_bill_payload(session, patient: User) -> dict:
    """OPD bill for front desk — one primary invoice; totals match line items shown."""
    invoices = (
        session.query(Invoice)
        .filter(
            Invoice.patient_id == patient.id,
            Invoice.invoice_type == 'opd',
        )
        .order_by(Invoice.created_at.desc())
        .all()
    )

    for inv in invoices:
        _sync_opd_invoice_status_from_payments(session, inv)

    for inv in invoices:
        if inv.status != 'paid':
            recalculate_invoice(inv, session)
    session.flush()

    primary = _pick_primary_opd_invoice(session, invoices)
    line_items = []
    subtotals = {}
    discount_total = 0.0
    total_pay = 0.0
    subtotal = 0.0
    balance = 0.0

    if primary:
        recalculate_invoice(primary, session)
        session.flush()

        items = (
            session.query(InvoiceLineItem)
            .filter_by(invoice_id=primary.id)
            .order_by(InvoiceLineItem.date)
            .all()
        )
        for item in items:
            if item.charge_type in ('bed', 'nurse'):
                continue
            d = item.to_dict()
            line_items.append(d)
            subtotals[item.charge_type] = round(
                subtotals.get(item.charge_type, 0.0) + item.amount, 2,
            )
            if item.charge_type == 'discount':
                discount_total += abs(item.amount)

        payments = session.query(Payment).filter_by(invoice_id=primary.id).all()
        total_pay = round(sum(p.amount for p in payments), 2)
        subtotal = round(primary.total or 0, 2)
        balance = round(max(0, subtotal - total_pay), 2)
        if subtotal > OPD_BILL_BALANCE_EPS and balance <= OPD_BILL_BALANCE_EPS:
            balance = 0.0
    else:
        payments = []

    profile = patient.patient_profile
    display_id = (profile.patient_id or '') if profile else ''
    flags = profile.get_flags() if profile else {}

    status = (
        'paid'
        if subtotal > OPD_BILL_BALANCE_EPS and balance <= OPD_BILL_BALANCE_EPS
        else ('partial' if total_pay > OPD_BILL_BALANCE_EPS else 'unpaid')
    )

    submitted = [
        i.to_dict() for i in invoices
        if _invoice_is_collectible(i)
    ]
    other_unpaid = [
        i.to_dict() for i in invoices
        if primary and i.id != primary.id and i.status != 'paid'
    ]

    return {
        'patient_id': str(patient.id),
        'patient_display_id': display_id,
        'patient_name': patient.full_name or '',
        'invoice_number': primary.invoice_number if primary else '',
        'invoice_numbers': [i.invoice_number for i in invoices],
        'bill_id': primary.invoice_number if primary else '',
        'subtotal': subtotal,
        'paid_amount': total_pay,
        'balance': balance,
        'discount': round(discount_total, 2),
        'other_charges': 0,
        'insurance': flags.get('insurance') or {},
        'insurance_claim': 0,
        'patient_responsibility': balance,
        'status': status,
        'line_items': line_items,
        'subtotals': subtotals,
        'invoices': [i.to_dict() for i in invoices],
        'payments': [p.to_dict() for p in payments] if primary else [],
        'submitted_invoices': submitted,
        'primary_invoice_id': str(primary.id) if primary else None,
        'other_unpaid_invoices': other_unpaid,
        'outstanding_balance': balance,
    }


def record_patient_payment(
    session,
    patient_ref: str,
    data: dict,
    recorded_by: str,
) -> dict:
    patient = _resolve_patient(session, patient_ref)
    if not patient:
        raise ValueError('Patient not found')

    amount = float(data.get('amount') or 0)
    if amount <= 0:
        raise ValueError('Enter a valid payment amount')

    method = (data.get('method') or 'cash').strip().lower()
    if method not in ALLOWED_PAYMENT_METHODS:
        raise ValueError('Payment mode must be cash, UPI, card, or cheque')
    reference = (data.get('reference') or '').strip()
    if method in ('upi', 'card', 'cheque') and not reference:
        raise ValueError(f'Reference is required for {method} payments')
    notes = (data.get('notes') or '').strip()
    raw_inv_id = data.get('invoice_id')
    target_invoice_id = (str(raw_inv_id).strip() if raw_inv_id not in (None, '') else None)

    # Same ordering as build_patient_bill_payload — critical: do not pick "newest unpaid"
    # when it is an empty draft ahead of the doctor-submitted bill the UI shows as primary.
    invoices_all = (
        session.query(Invoice)
        .filter(
            Invoice.patient_id == patient.id,
            Invoice.invoice_type == 'opd',
        )
        .order_by(Invoice.created_at.desc())
        .all()
    )
    if not invoices_all:
        raise ValueError('No invoice found for this patient')

    if target_invoice_id:
        try:
            iid = uuid.UUID(str(target_invoice_id))
        except (ValueError, AttributeError) as exc:
            raise ValueError('Invalid invoice id') from exc
        inv = session.query(Invoice).filter_by(id=iid, patient_id=patient.id).first()
        if not inv:
            raise ValueError('Invoice not found')
    else:
        inv = _pick_primary_opd_invoice(session, invoices_all)
        if not inv:
            raise ValueError('No invoice found for this patient')

    if not _invoice_is_collectible(inv):
        raise ValueError(
            'This bill is not ready for collection — '
            'the doctor must resubmit after editing (bill was recalled).',
        )

    # Match line-item total used on the front desk bill screen (avoids stale inv.total / invoice mix-ups).
    recalculate_invoice(inv, session)
    session.flush()

    paid_so_far = sum(
        float(p.amount or 0) for p in session.query(Payment).filter_by(invoice_id=inv.id).all()
    )
    remaining = round(max(0, (inv.total or 0) - paid_so_far), 2)
    if remaining <= OPD_BILL_BALANCE_EPS:
        raise ValueError('This invoice is already fully paid')

    pay_amount = round(min(amount, remaining), 2)
    session.add(Payment(
        id=uuid.uuid4(),
        invoice_id=inv.id,
        amount=pay_amount,
        method=method,
        reference=reference,
        notes=notes,
    ))
    session.flush()

    paid_so_far = sum(
        float(p.amount or 0) for p in session.query(Payment).filter_by(invoice_id=inv.id).all()
    )
    if paid_so_far >= (inv.total or 0) - OPD_BILL_BALANCE_EPS:
        inv.status = 'paid'
    elif paid_so_far > OPD_BILL_BALANCE_EPS:
        inv.status = 'partial'

    flags = sync_patient_billing_flags(session, patient.id)

    return {
        'message': f'Payment of ₹{pay_amount:,.2f} recorded on {inv.invoice_number}',
        'amount': pay_amount,
        'invoice_id': str(inv.id),
        'invoice_number': inv.invoice_number,
        'invoice_status': inv.status,
        'balance': flags.get('outstanding_balance', 0),
    }
