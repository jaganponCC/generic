"""
Build Tally-friendly tabular CSV from clinic invoices (service lines + receipts).

Purpose: finance can map columns into Tally ledger import / spreadsheets.
Default window: month-to-date in UTC unless explicit from/to dates are passed.
"""

from __future__ import annotations

import csv
from collections.abc import Iterable
from datetime import date, datetime, time, timezone
from io import StringIO
from sqlalchemy.orm import Session

from db.models.invoice import Invoice, Payment
from db.models.invoice_line_item import InvoiceLineItem
from db.models.patient import PatientProfile
from db.models.user import User


def _parse_date_param(value: str | None) -> date | None:
    if not value or not str(value).strip():
        return None
    raw = str(value).strip()[:10]
    try:
        return date.fromisoformat(raw)
    except ValueError:
        return None


def resolve_export_range(
    from_str: str | None,
    to_str: str | None,
    *,
    today: date | None = None,
) -> tuple[date, date]:
    """Return inclusive date range (from_date, to_date). Defaults to MTD in UTC."""
    today_d = today or datetime.now(timezone.utc).date()
    d_from = _parse_date_param(from_str)
    d_to = _parse_date_param(to_str)

    if d_from and d_to:
        if d_from > d_to:
            d_from, d_to = d_to, d_from
        return d_from, d_to

    if d_from and not d_to:
        return d_from, today_d
    if d_to and not d_from:
        return d_to.replace(day=1), d_to

    start_mtd = today_d.replace(day=1)
    return start_mtd, today_d


def _utc_end_of_day(d: date) -> datetime:
    return datetime.combine(d, time(23, 59, 59, 999999), tzinfo=timezone.utc)


def _csv_escape(rows: Iterable[list[str | float | int]]) -> str:
    buf = StringIO()
    writer = csv.writer(buf, lineterminator='\n')
    for row in rows:
        writer.writerow(row)
    return buf.getvalue()


def build_tally_export_csv(session: Session, from_date: date, to_date: date) -> str:
    start_dt = datetime.combine(from_date, time.min, tzinfo=timezone.utc)
    end_dt = _utc_end_of_day(to_date)

    invoices = (
        session.query(Invoice)
        .filter(Invoice.created_at >= start_dt, Invoice.created_at <= end_dt)
        .order_by(Invoice.created_at.asc(), Invoice.invoice_number.asc())
        .all()
    )

    header = [
        'Record_Type',
        'Voucher_Date',
        'Invoice_No',
        'Patient_Name',
        'MRN',
        'Charge_Type',
        'Description',
        'Qty',
        'Unit_Price',
        'Line_Amount',
        'Invoice_Subtotal',
        'Invoice_Tax',
        'Invoice_Total',
        'Invoice_Status',
        'Payment_Method',
        'Payment_Amount',
        'Payment_Reference',
    ]

    out_rows: list[list] = [header]

    for inv in invoices:
        pat = session.query(User).filter_by(id=inv.patient_id).first()
        prof = session.query(PatientProfile).filter_by(user_id=inv.patient_id).first()
        patient_name = (pat.full_name if pat else '') or ''
        mrn = (prof.patient_id if prof else '') or ''

        voucher_d = inv.created_at.date() if inv.created_at else from_date
        voucher_s = voucher_d.isoformat()

        items = (
            session.query(InvoiceLineItem)
            .filter_by(invoice_id=inv.id)
            .order_by(InvoiceLineItem.created_at.asc())
            .all()
        )

        if items:
            for li in items:
                out_rows.append(
                    [
                        'SERVICE_LINE',
                        voucher_s,
                        inv.invoice_number,
                        patient_name,
                        mrn,
                        li.charge_type or '',
                        (li.description or '').replace('\n', ' ').strip(),
                        li.quantity or 0,
                        li.unit_price or 0,
                        li.amount or 0,
                        inv.amount or 0,
                        inv.tax or 0,
                        inv.total or 0,
                        inv.status or '',
                        '',
                        '',
                        '',
                    ]
                )
        else:
            out_rows.append(
                [
                    'INVOICE_HEADER',
                    voucher_s,
                    inv.invoice_number,
                    patient_name,
                    mrn,
                    inv.invoice_type or 'opd',
                    (inv.description or inv.service_code or '').replace('\n', ' ').strip(),
                    1,
                    inv.amount or 0,
                    inv.amount or 0,
                    inv.amount or 0,
                    inv.tax or 0,
                    inv.total or 0,
                    inv.status or '',
                    '',
                    '',
                    '',
                ]
            )

        payments = (
            session.query(Payment)
            .filter_by(invoice_id=inv.id)
            .order_by(Payment.created_at.asc())
            .all()
        )
        for pay in payments:
            pay_d = pay.created_at.date() if pay.created_at else voucher_d
            out_rows.append(
                [
                    'RECEIPT',
                    pay_d.isoformat(),
                    inv.invoice_number,
                    patient_name,
                    mrn,
                    '',
                    (pay.notes or 'Payment').replace('\n', ' ').strip(),
                    '',
                    '',
                    '',
                    inv.amount or 0,
                    inv.tax or 0,
                    inv.total or 0,
                    inv.status or '',
                    pay.method or '',
                    pay.amount or 0,
                    pay.reference or '',
                ]
            )

    body = _csv_escape(out_rows)
    return '\ufeff' + body


def filename_for_range(from_date: date, to_date: date) -> str:
    return f"khincha-dental-tally-{from_date.isoformat()}_to_{to_date.isoformat()}.csv"
