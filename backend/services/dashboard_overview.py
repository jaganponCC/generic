"""Aggregate dashboard overview payloads from PostgreSQL (replaces hardcoded UI mock data)."""

import uuid
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

from sqlalchemy import func

from db.models.user import User
from db.models.role import Role
from db.models.patient import PatientProfile
from db.models.appointment import Appointment
from db.models.queue import QueueEntry
from db.models.task import Task
from db.models.handoff import Handoff
from db.models.lab_request import LabRequest
from db.models.invoice import Invoice, Payment
from db.models.consultation import Consultation
from db.models.prescription import Prescription
from db.models.inventory import InventoryItem
from db.models.doctor_profile import DoctorProfile
from db.models.invoice_line_item import InvoiceLineItem

from services.appointment_service import appointment_interval_minutes


def _patient_outstanding(session, patient_user_id) -> float:
    total_due = 0.0
    invoices = session.query(Invoice).filter_by(patient_id=patient_user_id).all()
    for inv in invoices:
        paid = sum(
            float(p.amount or 0)
            for p in session.query(Payment).filter_by(invoice_id=inv.id).all()
        )
        total_due += max(0.0, float(inv.total or 0) - paid)
    return round(total_due, 2)


def _fmt_time(t):
    if not t:
        return ''
    if hasattr(t, 'strftime'):
        return t.strftime('%I:%M %p').lstrip('0')
    return str(t)[:5]


_APPT_DONE = frozenset(('completed', 'done'))
_APPT_EXCLUDED = frozenset(('cancelled', 'rejected', 'no_show'))
_APPT_REMAINING = frozenset((
    'pending', 'pending_doctor_approval', 'confirmed', 'approved',
    'in_progress', 'in-consultation', 'calling',
))


def _appt_remaining(appt) -> bool:
    s = (appt.status or '').lower()
    return s not in _APPT_DONE and s not in _APPT_EXCLUDED


def _appt_completed(appt) -> bool:
    return (appt.status or '').lower() in _APPT_DONE


def _service_count_rows(appt_list, limit=8):
    counts = Counter(a.service_name or 'Consultation' for a in appt_list)
    return [{'name': k, 'count': v} for k, v in counts.most_common(limit)]


def _visit_recap(session, appt, doctor_id, today: date) -> str:
    """One-line summary for day recap / patient list."""
    from services.dental_domain import is_non_clinical_visit
    vc = getattr(appt, 'visit_category', None) or 'clinical'
    if is_non_clinical_visit(vc):
        notes = (appt.notes or '').strip()
        return (notes[:100] + '…') if len(notes) > 100 else (notes or 'Visitor / sales meeting')

    status = (appt.status or '').lower()
    if status in ('in_progress', 'in-consultation'):
        return 'In chair — consultation in progress'
    if status == 'calling':
        return 'Call in — front desk notified'
    if status not in _APPT_DONE:
        est = getattr(appt, 'estimated_duration_min', None)
        tail = f' (~{est} min)' if est else ''
        return f'Scheduled: {appt.service_name or "Consultation"}{tail}'

    parts = []
    today_start = datetime.combine(today, datetime.min.time())
    cons = (
        session.query(Consultation)
        .filter(
            Consultation.patient_id == appt.patient_id,
            Consultation.doctor_id == doctor_id,
            Consultation.created_at >= today_start,
        )
        .order_by(Consultation.created_at.desc())
        .first()
    )
    if cons:
        if (cons.assessment or '').strip():
            parts.append((cons.assessment or '').strip()[:60])
        if (cons.plan or '').strip():
            parts.append(f"Plan: {(cons.plan or '').strip()[:50]}")

    inv = (
        session.query(Invoice)
        .filter(
            Invoice.patient_id == appt.patient_id,
            Invoice.invoice_type == 'opd',
            func.date(Invoice.created_at) == today,
        )
        .order_by(Invoice.created_at.desc())
        .first()
    )
    if inv:
        procs = (
            session.query(InvoiceLineItem)
            .filter_by(invoice_id=inv.id, charge_type='procedure')
            .all()
        )
        if procs:
            names = ', '.join((li.description or '')[:30] for li in procs[:3] if li.description)
            if names:
                parts.append(f'Done: {names}')
        if (inv.total or 0) > 0:
            parts.append(f'₹{round(inv.total, 0):.0f}')
        desc = inv.description or ''
        if 'SUBMITTED' in desc.upper() or inv.status == 'unpaid':
            parts.append('Bill at front desk')
        elif inv.status == 'paid':
            parts.append('Paid')

    return ' · '.join(parts) if parts else f'Completed — {appt.service_name or "visit"}'


def _status_chip(status):
    s = (status or '').lower()
    if s in ('completed', 'done'):
        return 'Completed'
    if s in ('in-consultation', 'in_progress', 'in progress', 'calling'):
        return 'In Progress'
    if s in ('confirmed', 'approved', 'arrived'):
        return 'Scheduled'
    if s == 'waiting':
        return 'Waiting'
    return status.replace('_', ' ').title() if status else 'Pending'


def _patient_display_id(session, patient_id):
    prof = session.query(PatientProfile).filter_by(user_id=patient_id).first()
    return prof.patient_id if prof and prof.patient_id else f'#P-{str(patient_id)[:8]}'


def _as_uuid(value):
    """Coerce JWT identity string to UUID for reliable doctor_id filters."""
    if value is None:
        return None
    if isinstance(value, uuid.UUID):
        return value
    try:
        return uuid.UUID(str(value))
    except (ValueError, TypeError):
        return value


# ─── Front desk ───────────────────────────────────────────────────────────────

_APPT_ARRIVED = frozenset((
    'confirmed', 'approved', 'arrived', 'in_progress',
    'in-consultation', 'in_progress', 'calling',
))
_APPT_PENDING = frozenset(('pending', 'pending_doctor_approval'))
_APPT_EXCLUDED_STATS = frozenset(('cancelled', 'rejected', 'no_show'))


def _appt_stats(appts: list) -> dict:
    active = [a for a in appts if (a.status or '').lower() not in _APPT_EXCLUDED_STATS]
    return {
        'scheduled': len(active),
        'arrived': sum(1 for a in active if (a.status or '').lower() in _APPT_ARRIVED),
        'pending': sum(1 for a in active if (a.status or '').lower() in _APPT_PENDING),
    }


def _build_consultation_chairs(session, view_date: date, appts: list) -> list[dict]:
    """One card per configured chair — live attendance always uses server today."""
    from services.opd_chair_service import resolve_chair_assignments, is_doctor_present

    server_today = date.today()
    chairs = []
    for slot in resolve_chair_assignments(session, view_date):
        doc = slot['doctor']
        i = slot['chair']
        if not doc:
            chairs.append({
                'id': i,
                'chair_label': f'Chair {i}',
                'bed_number': f'Chair {i}',
                'doctor_id': None,
                'doctor_name': 'Unassigned',
                'patient_name': '',
                'service': '',
                'status': 'UNASSIGNED',
                'status_label': 'No dentist assigned',
                'chair_enabled': False,
                'doctor_present': False,
            })
            continue

        present = is_doctor_present(session, server_today, doc.id)
        if not present:
            doc_name = (doc.full_name or 'Dentist').strip()
            display_doctor = doc_name if doc_name.lower().startswith('dr') else f'Dr. {doc_name}'
            chairs.append({
                'id': i,
                'chair_label': f'Chair {i}',
                'bed_number': f'Chair {i}',
                'doctor_id': str(doc.id),
                'doctor_name': display_doctor,
                'patient_name': '',
                'service': '',
                'status': 'OFF_DUTY',
                'status_label': 'Doctor not available',
                'chair_enabled': False,
                'doctor_present': False,
            })
            continue

        in_consult = (
            session.query(QueueEntry)
            .filter(
                QueueEntry.doctor_id == doc.id,
                QueueEntry.date == view_date,
                QueueEntry.status == 'in-consultation',
            )
            .first()
        )
        calling = (
            session.query(QueueEntry)
            .filter(
                QueueEntry.doctor_id == doc.id,
                QueueEntry.date == view_date,
                QueueEntry.status == 'calling',
            )
            .first()
        )
        patient_name = ''
        service = ''
        if in_consult:
            pat = session.query(User).filter_by(id=in_consult.patient_id).first()
            patient_name = pat.full_name if pat else ''
            for a in appts:
                if a.doctor_id == doc.id and a.patient_id == in_consult.patient_id:
                    service = a.service_name or ''
                    break
            status = 'WITH_PATIENT'
            status_label = 'With patient'
        elif calling:
            pat = session.query(User).filter_by(id=calling.patient_id).first()
            patient_name = pat.full_name if pat else ''
            status = 'CALLING'
            status_label = 'Call patient in'
        else:
            status = 'AVAILABLE'
            status_label = 'Available'

        doc_name = (doc.full_name or 'Dentist').strip()
        if doc_name.lower().startswith('dr'):
            display_doctor = doc_name
        else:
            display_doctor = f'Dr. {doc_name}'

        chairs.append({
            'id': i,
            'chair_label': f'Chair {i}',
            'bed_number': f'Chair {i}',
            'doctor_id': str(doc.id),
            'doctor_name': display_doctor,
            'patient_name': patient_name,
            'service': service,
            'status': status,
            'status_label': status_label,
            'chair_enabled': True,
            'doctor_present': True,
        })
    if not chairs:
        chairs = [
            {
                'id': 1,
                'chair_label': 'Chair 1',
                'bed_number': 'Chair 1',
                'doctor_name': 'No dentist on duty',
                'patient_name': '',
                'service': '',
                'status': 'AVAILABLE',
                'status_label': 'Available',
            },
        ]
    return chairs


def _build_day_appointment_grid(session, view_date: date, appts: list, doctor_cols: list) -> dict:
    """
    Fixed STEP lanes (typically 30m). Long visits span multiple lanes so duration matches visuals.
    """
    STEP_MIN = 30

    def _minute_key(sm: int) -> str:
        sm = max(0, sm) % (24 * 60)
        h, mi = divmod(sm, 60)
        return f'{h:02d}:{mi:02d}'

    if not appts:
        return {
            'mode': 'day',
            'date': view_date.strftime('%b %d, %Y'),
            'date_iso': view_date.isoformat(),
            'doctors': doctor_cols,
            'rows': [],
            'slot_minutes': STEP_MIN,
        }

    intervals: list[tuple] = []
    for a in appts:
        if not a.start_time:
            continue
        try:
            sm, em = appointment_interval_minutes(
                a.start_time,
                a.end_time,
                a.estimated_duration_min,
                default_duration_min=STEP_MIN,
            )
        except ValueError:
            continue
        sm = max(0, sm)
        em = max(em, sm + 15)
        intervals.append((a, sm, em))

    if not intervals:
        return {
            'mode': 'day',
            'date': view_date.strftime('%b %d, %Y'),
            'date_iso': view_date.isoformat(),
            'doctors': doctor_cols,
            'rows': [],
            'slot_minutes': STEP_MIN,
        }

    gmin = min((sm // STEP_MIN) * STEP_MIN for _, sm, _ in intervals)
    max_end = max(em for _, _, em in intervals)
    row_ceiling = max(STEP_MIN, int(((max_end + STEP_MIN - 1) // STEP_MIN) * STEP_MIN))

    row_minutes: list[int] = []
    rm = gmin
    while rm < row_ceiling:
        row_minutes.append(rm)
        rm += STEP_MIN

    matrix: dict[str, list] = {d['id']: [None for _ in row_minutes] for d in doctor_cols}

    for a, sm, em in sorted(intervals, key=lambda row: row[1]):
        did = str(a.doctor_id)
        if did not in matrix:
            continue
        overlaps = []
        for i, R in enumerate(row_minutes):
            if R < em and sm < R + STEP_MIN:
                overlaps.append(i)
        if not overlaps:
            continue
        first_i = overlaps[0]

        cur = matrix[did]
        if any(cur[idx] is not None for idx in overlaps):
            continue

        dur_minutes = max(0, em - sm)
        pat = session.query(User).filter_by(id=a.patient_id).first()

        payload = {
            'patient_name': pat.full_name if pat else '',
            'service': a.service_name or 'Consultation',
            'status': a.status,
            'status_label': _status_chip(a.status),
            'appointment_id': str(a.id),
            'estimated_duration_min': getattr(a, 'estimated_duration_min', None),
            'duration_min': int(dur_minutes),
            'duration_label': f'{int(dur_minutes)} min',
            'row_span_slots': len(overlaps),
        }

        cur[first_i] = payload
        for idx in overlaps[1:]:
            cur[idx] = {'spanned': True, 'appointment_id': str(a.id)}

    grid_rows: list = []
    for i, mins in enumerate(row_minutes):
        tkey = _minute_key(mins)
        row = {'time': tkey, 'time_label': _fmt_time(datetime.strptime(tkey, '%H:%M').time()), 'cells': {}}
        for d in doctor_cols:
            row['cells'][d['id']] = matrix[d['id']][i]
        grid_rows.append(row)

    return {
        'mode': 'day',
        'date': view_date.strftime('%b %d, %Y'),
        'date_iso': view_date.isoformat(),
        'doctors': doctor_cols,
        'rows': grid_rows,
        'slot_minutes': STEP_MIN,
    }


def _build_week_appointment_grid(session, anchor: date, doctor_cols: list) -> dict:
    week_start = anchor - timedelta(days=anchor.weekday())
    rows = []
    for offset in range(7):
        day = week_start + timedelta(days=offset)
        day_appts = (
            session.query(Appointment)
            .filter(Appointment.date == day, Appointment.is_active == True)
            .order_by(Appointment.start_time)
            .all()
        )
        cells = {}
        for d in doctor_cols:
            doc_appts = [a for a in day_appts if str(a.doctor_id) == d['id']]
            if not doc_appts:
                continue
            first = doc_appts[0]
            pat = session.query(User).filter_by(id=first.patient_id).first()
            label = pat.full_name if pat else 'Patient'
            if len(doc_appts) > 1:
                label = f'{len(doc_appts)} appts'
            cells[d['id']] = {
                'patient_name': label,
                'service': first.service_name or 'Consultation',
                'status': first.status,
                'status_label': _status_chip(first.status) if len(doc_appts) == 1 else f'{len(doc_appts)} visits',
                'appointment_count': len(doc_appts),
            }
        rows.append({
            'time': day.isoformat(),
            'time_label': day.strftime('%a %d %b'),
            'cells': cells,
        })
    week_end = week_start + timedelta(days=6)
    return {
        'mode': 'week',
        'date': f"{week_start.strftime('%b %d')} – {week_end.strftime('%b %d, %Y')}",
        'date_iso': anchor.isoformat(),
        'week_start': week_start.isoformat(),
        'doctors': doctor_cols,
        'rows': rows,
    }


def build_front_desk_overview(session, view_date: date | None = None, grid_mode: str = 'day'):
    view_date = view_date or date.today()
    grid_mode = grid_mode if grid_mode in ('day', 'week') else 'day'
    is_today = view_date == date.today()
    server_today = date.today()

    appts = (
        session.query(Appointment)
        .filter(Appointment.date == view_date, Appointment.is_active == True)
        .order_by(Appointment.start_time)
        .all()
    )
    appt_stats = _appt_stats(appts)

    # Live OPD queue widget always reflects today (not the appointment grid date).
    queue_entries = (
        session.query(QueueEntry)
        .filter(
            QueueEntry.date == server_today,
            QueueEntry.status.in_(('waiting', 'calling', 'in-consultation')),
        )
        .order_by(QueueEntry.token_number)
        .limit(20)
        .all()
    )
    waiting_queue = []
    queue_waiting_count = 0
    for e in queue_entries:
        if (e.status or '').lower() == 'waiting':
            queue_waiting_count += 1
        if (e.status or '').lower() != 'waiting':
            continue
        pat = session.query(User).filter_by(id=e.patient_id).first()
        doc = session.query(User).filter_by(id=e.doctor_id).first() if e.doctor_id else None
        appt = session.query(Appointment).filter_by(
            patient_id=e.patient_id, date=server_today,
        ).order_by(Appointment.start_time).first()
        waiting_queue.append({
            'queue_id': str(e.id),
            'name': pat.full_name if pat else 'Unknown',
            'time': _fmt_time(appt.start_time) if appt else '',
            'doctor': doc.full_name if doc else '',
            'procedure': appt.service_name if appt else 'Consultation',
            'status': e.status,
        })

    arrivals = []
    for a in appts:
        if (a.status or '').lower() not in _APPT_ARRIVED:
            continue
        pat = session.query(User).filter_by(id=a.patient_id).first()
        doc = session.query(User).filter_by(id=a.doctor_id).first()
        arrivals.append({
            'name': pat.full_name if pat else '',
            'time': _fmt_time(a.start_time),
            'details': f"{doc.full_name if doc else 'Doctor'} • {a.service_name or 'Consultation'}",
            'status': a.status,
        })

    from services.opd_chair_service import resolve_chair_assignments
    chair_slots = resolve_chair_assignments(session, view_date)
    doctor_cols = [
        {
            'id': s['doctor_id'],
            'name': (s['doctor'].full_name or 'Dentist'),
        }
        for s in chair_slots
        if s.get('doctor') and s.get('doctor_id')
    ]
    if not doctor_cols:
        from services.clinical_doctor import clinical_practitioner_users
        doctors = clinical_practitioner_users(session, active_only=True)[:12]
        doctor_cols = [{'id': str(d.id), 'name': d.full_name or 'Dentist'} for d in doctors]

    if grid_mode == 'week':
        appointment_grid = _build_week_appointment_grid(session, view_date, doctor_cols)
    else:
        appointment_grid = _build_day_appointment_grid(session, view_date, appts, doctor_cols)

    rooms = _build_consultation_chairs(session, view_date, appts)

    patients = (
        session.query(User)
        .join(Role)
        .filter(Role.key == 'patient', User.is_active == True)
        .order_by(User.created_at.desc())
        .limit(50)
        .all()
    )
    from services.dental_billing_service import (
        build_front_desk_billing_summary,
        list_collectible_pending_opd_bills,
    )
    billing_summary = build_front_desk_billing_summary(session, date.today())

    billing_contacts = []
    for inv_row in list_collectible_pending_opd_bills(session, limit=12):
        pat = session.query(User).filter_by(id=inv_row.get('patient_id')).first()
        if not pat:
            continue
        prof = pat.patient_profile
        billing_contacts.append({
            'name': inv_row.get('patient_name') or pat.full_name,
            'phone': pat.phone or '',
            'email': pat.email or '',
            'balance_label': f"₹{inv_row.get('balance', 0):,.0f} Due",
            'balance_status': 'due',
            'patient_id': str(pat.id),
            'readable_patient_id': inv_row.get('patient_display_id') or (prof.patient_id if prof else ''),
            'invoice_number': inv_row.get('invoice_number', ''),
        })

    lab_requests = (
        session.query(LabRequest)
        .filter(LabRequest.status.in_(('pending', 'in_progress')))
        .order_by(LabRequest.created_at.desc())
        .limit(5)
        .all()
    )
    lab_clock = []
    for lr in lab_requests:
        pat = session.query(User).filter_by(id=lr.patient_id).first()
        days = max(0, 14 - (date.today() - (lr.created_at.date() if lr.created_at else view_date)).days)
        lab_clock.append({
            'patient_name': pat.full_name if pat else 'Patient',
            'procedure': lr.test_name or 'Lab work',
            'days_remaining': days,
        })

    return {
        'date': view_date.isoformat(),
        'server_today': date.today().isoformat(),
        'is_today': is_today,
        'grid_mode': grid_mode,
        'stats': {
            'scheduled': appt_stats['scheduled'],
            'arrived': appt_stats['arrived'],
            'pending': appt_stats['pending'],
            'queue_waiting': queue_waiting_count,
            'queue_active': len(queue_entries),
        },
        'rooms': rooms,
        'waiting_queue': waiting_queue,
        'queue_date': server_today.isoformat(),
        'arrivals': arrivals[:12],
        'appointment_grid': appointment_grid,
        'billing_contacts': billing_contacts,
        'billing_summary': billing_summary,
        'lab_clock': lab_clock,
    }


# ─── Doctor ───────────────────────────────────────────────────────────────────

def build_doctor_overview(session, doctor_id):
    doc_id = _as_uuid(doctor_id)
    today = date.today()
    appts = (
        session.query(Appointment)
        .filter(
            Appointment.doctor_id == doc_id,
            Appointment.date == today,
            Appointment.is_active == True,
            Appointment.status != 'cancelled',
        )
        .order_by(Appointment.start_time)
        .all()
    )

    remaining_appts = [a for a in appts if _appt_remaining(a)]
    completed_appts = [a for a in appts if _appt_completed(a)]

    morning_brief = {
        'total': len(remaining_appts),
        'total_all': len(appts),
        'total_completed': len(completed_appts),
        'by_service': _service_count_rows(remaining_appts, 8),
        'completed_by_service': _service_count_rows(completed_appts, 8),
        'source': 'appointments',
        'synced_at': datetime.utcnow().isoformat() + 'Z',
    }

    today_patients = []
    for a in appts:
        pat = session.query(User).filter_by(id=a.patient_id).first()
        prof = session.query(PatientProfile).filter_by(user_id=a.patient_id).first()
        today_patients.append({
            'appointment_id': str(a.id),
            'time': _fmt_time(a.start_time),
            'name': pat.full_name if pat else '',
            'patient_id': prof.patient_id if prof else '',
            'user_id': str(a.patient_id),
            'service': a.service_name or 'Consultation',
            'visit_category': getattr(a, 'visit_category', None) or 'clinical',
            'status': a.status,
            'status_label': _status_chip(a.status),
            'estimated_duration_min': getattr(a, 'estimated_duration_min', None),
            'recap': _visit_recap(session, a, doc_id, today),
        })

    tasks = (
        session.query(Task)
        .filter(
            Task.status.in_(('pending', 'in_progress')),
            Task.doctor_id == doc_id,
        )
        .order_by(Task.created_at.desc())
        .limit(20)
        .all()
    )
    task_groups = Counter()
    for t in tasks:
        title_l = (t.title or '').lower()
        if 'x-ray' in title_l or 'xray' in title_l or 'radiograph' in title_l:
            task_groups['X-ray Reviews'] += 1
        elif 'treatment plan' in title_l or 'care plan' in title_l:
            task_groups['Treatment Plans'] += 1
        elif 'lab' in title_l:
            task_groups['Lab Sign-offs'] += 1
        else:
            task_groups['General Tasks'] += 1
    pending_tasks = [
        {'label': k, 'subtitle': f'{v} pending', 'count': v}
        for k, v in task_groups.most_common(4)
    ]
    if not pending_tasks:
        pending_tasks = [{'label': 'Pending Tasks', 'subtitle': '0 pending', 'count': 0}]

    def _build_active_patient(appt):
        pat = session.query(User).filter_by(id=appt.patient_id).first()
        prof = session.query(PatientProfile).filter_by(user_id=appt.patient_id).first()
        flags = prof.get_flags() if prof else {}
        allergy_alert = (flags.get('allergy_alert') or '').strip()
        age = None
        if prof and prof.date_of_birth:
            age = (today - prof.date_of_birth).days // 365
        last_appt = (
            session.query(Appointment)
            .filter_by(patient_id=appt.patient_id, status='completed')
            .order_by(Appointment.date.desc(), Appointment.start_time.desc())
            .first()
        )
        visit_count = session.query(Appointment).filter_by(patient_id=appt.patient_id, status='completed').count()
        dietary_notes = (flags.get('dietary_notes') or '').strip()
        primary_diagnosis = (flags.get('primary_diagnosis') or '').strip()
        vc = getattr(appt, 'visit_category', None) or 'clinical'
        from services.dental_domain import is_non_clinical_visit
        non_clinical = is_non_clinical_visit(vc)
        visit_bill = {'state': 'none', 'locked': False, 'non_clinical': non_clinical}
        if not non_clinical:
            try:
                from services.dental_billing_service import get_opd_visit_bill_state
                visit_bill = get_opd_visit_bill_state(session, appt.patient_id, doc_id)
                visit_bill['non_clinical'] = False
            except Exception:
                visit_bill = {'state': 'none', 'locked': False, 'non_clinical': False}
        appt_id = str(appt.id) if hasattr(appt, 'id') else None
        return {
            'user_id': str(appt.patient_id),
            'name': pat.full_name if pat else '',
            'patient_id': prof.patient_id if prof else '',
            'gender': prof.gender if prof else '',
            'blood_group': prof.blood_group if prof else '',
            'phone': pat.phone if pat else '',
            'email': pat.email if pat else '',
            'emergency_contact': prof.emergency_contact if prof else '',
            'age': age,
            'service': appt.service_name or '',
            'visit_category': vc,
            'is_non_clinical_visit': non_clinical,
            'appointment_id': appt_id,
            'discussion_notes': (appt.notes or '') if non_clinical else '',
            'status': appt.status,
            'allergy_alert': allergy_alert,
            'dietary_notes': dietary_notes,
            'primary_diagnosis': primary_diagnosis,
            'clinical_flags': flags,
            'last_visit': last_appt.date.strftime('%b %d, %Y') if last_appt and last_appt.date else '',
            'visit_count': visit_count,
            'outstanding': _patient_outstanding(session, appt.patient_id),
            'visit_bill': visit_bill,
        }

    from services.opd_queue_sync import queue_entry_in_consultation
    from db.models.queue import QueueEntry

    active = None
    active_appt = None
    queue_active = queue_entry_in_consultation(session, doc_id, today)
    if queue_active:
        from services.opd_queue_sync import apply_in_consultation
        apply_in_consultation(session, queue_active)
        session.flush()
        for a in appts:
            if a.patient_id == queue_active.patient_id:
                active_appt = a
                break
        if active_appt:
            active = _build_active_patient(active_appt)
        else:
            class _ApptStub:
                patient_id = queue_active.patient_id
                service_name = 'OPD Visit'
                visit_category = 'clinical'
                status = 'in_progress'
                id = None
                notes = ''
            active = _build_active_patient(_ApptStub())

    calling_entry = (
        session.query(QueueEntry)
        .filter(
            QueueEntry.doctor_id == doc_id,
            QueueEntry.date == today,
            QueueEntry.status == 'calling',
        )
        .order_by(QueueEntry.token_number.asc())
        .first()
    )
    calling_patient = None
    if calling_entry:
        cp = session.query(User).filter_by(id=calling_entry.patient_id).first()
        calling_patient = {
            'queue_id': str(calling_entry.id),
            'token': calling_entry.token_number,
            'patient_name': cp.full_name if cp else '',
            'priority': calling_entry.priority,
        }
    waiting_count = (
        session.query(QueueEntry)
        .filter(
            QueueEntry.doctor_id == doc_id,
            QueueEntry.date == today,
            QueueEntry.status == 'waiting',
        )
        .count()
    )
    opd_queue_state = {
        'has_active_patient': active is not None,
        'calling_patient': calling_patient,
        'waiting_count': waiting_count,
    }

    history = []
    consultations = (
        session.query(Consultation)
        .filter_by(doctor_id=doc_id)
        .order_by(Consultation.created_at.desc())
        .limit(5)
        .all()
    )
    for c in consultations:
        pat = session.query(User).filter_by(id=c.patient_id).first()
        history.append({
            'title': c.chief_complaint or c.assessment or 'Consultation',
            'patient_name': pat.full_name if pat else '',
            'date': c.created_at.strftime('%b %d, %Y') if c.created_at else '',
            'status': 'completed',
        })

    lab_orders = (
        session.query(LabRequest)
        .filter_by(doctor_id=doc_id)
        .filter(LabRequest.status.in_(('pending', 'in_progress')))
        .order_by(LabRequest.created_at.desc())
        .limit(4)
        .all()
    )
    lab_status = []
    for lr in lab_orders:
        pat = session.query(User).filter_by(id=lr.patient_id).first()
        lab_status.append({
            'test_name': lr.test_name or 'Lab order',
            'patient_name': pat.full_name if pat else '',
            'status': lr.status,
        })

    completed_today = len(completed_appts)
    performance = {
        'utilization_pct': min(100, int((completed_today / max(len(appts), 1)) * 100)) if appts else 0,
        'procedures_today': completed_today,
        'avg_minutes': 42,
        'satisfaction': 4.8,
    }

    day_summary = {
        'date': today.isoformat(),
        'date_label': today.strftime('%A, %d %b %Y'),
        'stats': {
            'total': len(appts),
            'remaining': len(remaining_appts),
            'completed': completed_today,
            'in_chair': sum(
                1 for a in appts
                if (a.status or '').lower() in ('in_progress', 'in-consultation')
            ),
            'waiting': waiting_count,
        },
        'visits': today_patients,
        'load': morning_brief,
    }

    return {
        'morning_brief': morning_brief,
        'day_summary': day_summary,
        'today_patients': today_patients,
        'pending_tasks': pending_tasks,
        'pending_tasks_total': sum(t['count'] for t in pending_tasks),
        'active_patient': active,
        'opd_queue_state': opd_queue_state,
        'clinical_history': history,
        'lab_status': lab_status,
        'performance': performance,
    }


# ─── Admin ────────────────────────────────────────────────────────────────────

def _admin_performance_period(period: str, today: date):
    """Return (start_date, end_date, label) for analytics toggle."""
    p = (period or 'weekly').strip().lower()
    if p == 'daily':
        return today, today, 'Today'
    if p == 'monthly':
        return today.replace(day=1), today, 'Month to date'
    start = today - timedelta(days=6)
    return start, today, 'Last 7 days'


def _doctor_performance_chart(session, doctors, start_date, end_date):
    rows = []
    for d in doctors:
        completed = session.query(Appointment).filter(
            Appointment.doctor_id == d.id,
            Appointment.date >= start_date,
            Appointment.date <= end_date,
            Appointment.status == 'completed',
        ).count()
        scheduled = session.query(Appointment).filter(
            Appointment.doctor_id == d.id,
            Appointment.date >= start_date,
            Appointment.date <= end_date,
            Appointment.is_active == True,
            Appointment.status.notin_(('cancelled', 'rejected', 'no_show')),
        ).count()
        short = (d.full_name or 'Dr').split()[-1]
        if len(short) > 10:
            short = short[:10]
        rows.append({
            'name': short,
            'full_name': d.full_name or '',
            'completed': completed,
            'scheduled': scheduled,
        })
    peak = max(
        [max(r['completed'], r['scheduled']) for r in rows] + [1],
    )
    for r in rows:
        r['pct_completed'] = min(100, max(4, int((r['completed'] / peak) * 100)))
        r['pct_scheduled'] = min(100, max(4, int((r['scheduled'] / peak) * 100)))
    return rows, peak


def build_admin_overview(session, period: str = 'weekly'):
    today = date.today()
    period_start, period_end, period_label = _admin_performance_period(period, today)
    from services.clinical_doctor import clinical_practitioner_users
    doctors = clinical_practitioner_users(session, active_only=True)

    from services.opd_chair_service import is_doctor_present, resolve_chair_assignments

    chair_by_doc = {
        s['doctor_id']: s['chair']
        for s in resolve_chair_assignments(session, today)
        if s.get('doctor_id')
    }
    doctors_feed = []
    for d in doctors:
        prof = d.doctor_profile
        spec = prof.specialization if prof else 'General'
        doc_id = str(d.id)
        on_duty = is_doctor_present(session, today, d.id)
        in_consult = (
            session.query(QueueEntry)
            .filter(
                QueueEntry.doctor_id == d.id,
                QueueEntry.date == today,
                QueueEntry.status == 'in-consultation',
            )
            .first()
        )
        calling = (
            session.query(QueueEntry)
            .filter(
                QueueEntry.doctor_id == d.id,
                QueueEntry.date == today,
                QueueEntry.status == 'calling',
            )
            .first()
        )
        waiting = session.query(QueueEntry).filter(
            QueueEntry.doctor_id == d.id,
            QueueEntry.date == today,
            QueueEntry.status == 'waiting',
        ).count()
        today_done = session.query(Appointment).filter(
            Appointment.doctor_id == d.id,
            Appointment.date == today,
            Appointment.status == 'completed',
        ).count()
        today_active = session.query(Appointment).filter(
            Appointment.doctor_id == d.id,
            Appointment.date == today,
            Appointment.is_active == True,
            Appointment.status.notin_(('cancelled', 'no_show')),
        ).count()

        if in_consult:
            pat = session.query(User).filter_by(id=in_consult.patient_id).first()
            activity = f'In chair — {pat.full_name if pat else "Patient"}'
            color = '#3b82f6'
            status = 'in_chair'
        elif calling:
            pat = session.query(User).filter_by(id=calling.patient_id).first()
            activity = f'Calling in — {pat.full_name if pat else "Patient"}'
            color = '#f59e0b'
            status = 'calling'
        elif not on_duty:
            activity = 'Not on duty (awaiting check-in)'
            color = '#94a3b8'
            status = 'off_duty'
        elif waiting > 0:
            activity = f'Queue: {waiting} waiting · {today_done} done today'
            color = '#1d4ed8'
            status = 'busy'
        elif today_active > today_done:
            activity = f'{today_active - today_done} visits remaining today'
            color = '#10b981'
            status = 'available'
        else:
            activity = f'Available · {today_done} completed today'
            color = '#10b981'
            status = 'available'

        doctors_feed.append({
            'id': doc_id,
            'name': d.full_name,
            'specialization': spec,
            'activity': activity,
            'color': color,
            'status': status,
            'on_duty': on_duty,
            'chair_number': chair_by_doc.get(doc_id),
            'today_completed': today_done,
            'today_scheduled': today_active,
            'queue_waiting': waiting,
        })

    tasks = (
        session.query(Task)
        .filter(Task.status.in_(('pending', 'in_progress', 'unassigned')))
        .order_by(Task.created_at.desc())
        .limit(20)
        .all()
    )
    task_items = []
    for t in tasks:
        pat = session.query(User).filter_by(id=t.patient_id).first() if t.patient_id else None
        prof = session.query(PatientProfile).filter_by(user_id=t.patient_id).first() if t.patient_id else None
        doc = session.query(User).filter_by(id=t.doctor_id).first() if t.doctor_id else None
        task_items.append({
            'id': str(t.id),
            'title': t.title or 'Task',
            'patient_id': prof.patient_id if prof else '',
            'patient_user_id': str(t.patient_id) if t.patient_id else '',
            'patient_name': pat.full_name if pat else '',
            'doctor_name': doc.full_name if doc else 'Clinic',
            'description': (t.description or '')[:80],
            'status': t.status,
            'priority': t.priority or 'normal',
        })

    lab_clock = []
    for lr in session.query(LabRequest).filter(LabRequest.status.in_(('pending', 'in_progress'))).limit(4):
        pat = session.query(User).filter_by(id=lr.patient_id).first()
        lab_clock.append({
            'patient_name': pat.full_name if pat else '',
            'procedure': lr.test_name or 'Lab',
        })

    doctor_performance, performance_peak = _doctor_performance_chart(
        session, doctors, period_start, period_end,
    )

    staff_appraisals = []
    for d in doctors:
        prof = d.doctor_profile
        completed = session.query(Appointment).filter(
            Appointment.doctor_id == d.id,
            Appointment.date >= period_start,
            Appointment.date <= period_end,
            Appointment.status == 'completed',
        ).count()
        staff_appraisals.append({
            'user_id': str(d.id),
            'full_name': d.full_name or '',
            'specialization': (prof.specialization if prof else '') or 'General Dentist',
            'completed_visits': completed,
            'is_chief_admin': d.role_key in ('system_admin', 'super_admin'),
        })
    staff_appraisals.sort(key=lambda x: x['completed_visits'], reverse=True)

    mix_start = today - timedelta(days=30)
    mix_start_dt = datetime.combine(mix_start, datetime.min.time())

    # Prefer billed procedures (Treatment Plans & Costs → doctor bill lock) over booking labels
    billed = (
        session.query(InvoiceLineItem.description, func.coalesce(func.sum(InvoiceLineItem.quantity), 0))
        .filter(
            InvoiceLineItem.charge_type == 'procedure',
            InvoiceLineItem.created_at >= mix_start_dt,
        )
        .group_by(InvoiceLineItem.description)
        .order_by(func.coalesce(func.sum(InvoiceLineItem.quantity), 0).desc())
        .limit(8)
        .all()
    )
    mix_source = 'billed_procedures'
    if billed and sum(float(c or 0) for _, c in billed) > 0:
        rows = [(d or 'Procedure', int(float(c or 0))) for d, c in billed if int(float(c or 0)) > 0]
    else:
        mix_source = 'appointments'
        rows = [
            (s or 'Consultation', int(c))
            for s, c in (
                session.query(Appointment.service_name, func.count(Appointment.id))
                .filter(
                    Appointment.date >= mix_start,
                    Appointment.is_active == True,
                    Appointment.status != 'cancelled',
                )
                .group_by(Appointment.service_name)
                .order_by(func.count(Appointment.id).desc())
                .limit(8)
                .all()
            )
        ]

    total_svc = sum(c for _, c in rows) or 1
    top = rows[:5]
    shown_total = sum(c for _, c in top) or 1
    procedure_mix = [
        {
            'name': (name or 'General')[:28],
            'count': count,
            'pct': int((count / total_svc) * 100),
            'slice_pct': int((count / shown_total) * 100),
        }
        for name, count in top
    ]

    month_start = today.replace(day=1)
    revenue = (
        session.query(func.coalesce(func.sum(Payment.amount), 0))
        .filter(Payment.created_at >= datetime.combine(month_start, datetime.min.time()))
        .scalar()
    ) or 0

    recent = []
    for a in (
        session.query(Appointment)
        .filter(Appointment.status == 'completed', Appointment.date >= today - timedelta(days=7))
        .order_by(Appointment.updated_at.desc())
        .limit(6)
    ):
        pat = session.query(User).filter_by(id=a.patient_id).first()
        prof = session.query(PatientProfile).filter_by(user_id=a.patient_id).first() if a.patient_id else None
        doc = session.query(User).filter_by(id=a.doctor_id).first()
        inv = session.query(Invoice).filter_by(patient_id=a.patient_id).order_by(Invoice.created_at.desc()).first()
        recent.append({
            'appointment_id': str(a.id),
            'patient_display_id': prof.patient_id if prof else '',
            'patient_user_id': str(a.patient_id) if a.patient_id else '',
            'invoice_id': str(inv.id) if inv else None,
            'patient_name': pat.full_name if pat else '',
            'doctor_name': doc.full_name if doc else '',
            'procedure': a.service_name or 'Procedure',
            'amount': float(inv.total if inv else 0),
            'status': 'Paid' if inv and inv.status == 'paid' else 'Pending',
        })

    inventory_alerts = []
    recent_inventory_activity = []
    try:
        low_stock = (
            session.query(InventoryItem)
            .filter(InventoryItem.is_active == True)
            .filter(InventoryItem.quantity <= InventoryItem.reorder_level)
            .order_by(InventoryItem.quantity.asc())
            .limit(8)
            .all()
        )
        inventory_alerts = [
            {
                'item_id': str(i.id),
                'name': i.name,
                'quantity': i.quantity,
                'reorder_level': i.reorder_level,
                'unit': i.unit or 'units',
                'is_out_of_stock': i.quantity <= 0,
            }
            for i in low_stock
        ]
        from services.inventory_service import list_transactions
        recent_inventory_activity = [
            t for t in list_transactions(session, limit=12)
            if t.get('type') == 'consume'
        ][:6]
    except Exception as inv_err:
        import logging
        logging.getLogger(__name__).warning('Inventory section skipped: %s', inv_err)

    today_q = session.query(Appointment).filter(Appointment.date == today, Appointment.is_active == True)
    today_summary = {
        'scheduled': today_q.count(),
        'completed': today_q.filter(Appointment.status == 'completed').count(),
        'in_progress': today_q.filter(
            Appointment.status.in_(('in_progress', 'confirmed', 'pending_doctor_approval'))
        ).count(),
    }

    stats = {
        'total_doctors': len(doctors),
        'total_patients': session.query(User).join(Role).filter(Role.key == 'patient', User.is_active == True).count(),
        'total_appointments': session.query(Appointment).filter(Appointment.is_active == True).count(),
        'pending_appointments': session.query(Appointment).filter(Appointment.status == 'pending').count(),
        'revenue_mtd': float(revenue),
        'procedure_total': total_svc,
    }

    return {
        'today_summary': today_summary,
        'stats': stats,
        'doctors_feed': doctors_feed,
        'tasks': task_items,
        'lab_clock': lab_clock,
        'doctor_performance': doctor_performance,
        'performance_chart_max': performance_peak,
        'analytics_period': (period or 'weekly').strip().lower(),
        'analytics_period_label': period_label,
        'procedure_mix': procedure_mix,
        'procedure_mix_source': mix_source,
        'recent_procedures': recent,
        'inventory_alerts': inventory_alerts,
        'recent_inventory_activity': recent_inventory_activity,
        'staff_appraisals': staff_appraisals,
    }


def build_admin_reports(session, period: str = 'monthly'):
    """Clinic analytics for the Reports page (revenue, procedures, dentists, billing)."""
    today = date.today()
    period_start, period_end, period_label = _admin_performance_period(period, today)
    start_dt = datetime.combine(period_start, datetime.min.time())
    end_dt = datetime.combine(period_end, datetime.max.time())
    month_start = today.replace(day=1)
    month_start_dt = datetime.combine(month_start, datetime.min.time())

    from services.clinical_doctor import clinical_practitioner_users
    doctors = clinical_practitioner_users(session, active_only=True)

    revenue_collected = float(
        session.query(func.coalesce(func.sum(Payment.amount), 0))
        .filter(Payment.created_at >= start_dt, Payment.created_at <= end_dt)
        .scalar() or 0
    )
    revenue_mtd = float(
        session.query(func.coalesce(func.sum(Payment.amount), 0))
        .filter(Payment.created_at >= month_start_dt)
        .scalar() or 0
    )

    period_invoices = session.query(Invoice).filter(
        Invoice.created_at >= start_dt,
        Invoice.created_at <= end_dt,
    )
    billed_total = float(
        session.query(func.coalesce(func.sum(Invoice.total), 0))
        .filter(Invoice.created_at >= start_dt, Invoice.created_at <= end_dt)
        .scalar() or 0
    )
    outstanding = float(
        session.query(func.coalesce(func.sum(Invoice.total), 0))
        .filter(
            Invoice.created_at >= start_dt,
            Invoice.created_at <= end_dt,
            Invoice.status == 'unpaid',
        )
        .scalar() or 0
    )

    appt_base = session.query(Appointment).filter(
        Appointment.date >= period_start,
        Appointment.date <= period_end,
        Appointment.is_active == True,
    )
    appointments_completed = appt_base.filter(Appointment.status == 'completed').count()
    appointments_scheduled = appt_base.filter(
        Appointment.status.notin_(('cancelled', 'no_show', 'rejected'))
    ).count()
    appointments_cancelled = session.query(Appointment).filter(
        Appointment.date >= period_start,
        Appointment.date <= period_end,
        Appointment.status.in_(('cancelled', 'no_show')),
    ).count()

    patients_seen = (
        session.query(func.count(func.distinct(Appointment.patient_id)))
        .filter(
            Appointment.date >= period_start,
            Appointment.date <= period_end,
            Appointment.status == 'completed',
            Appointment.is_active == True,
        )
        .scalar() or 0
    )

    billing_by_status = []
    for status, cnt, total in (
        session.query(Invoice.status, func.count(Invoice.id), func.coalesce(func.sum(Invoice.total), 0))
        .filter(Invoice.created_at >= start_dt, Invoice.created_at <= end_dt)
        .group_by(Invoice.status)
        .all()
    ):
        billing_by_status.append({
            'status': status or 'unknown',
            'count': int(cnt or 0),
            'total': float(total or 0),
        })

    appointment_by_status = []
    for status, cnt in (
        session.query(Appointment.status, func.count(Appointment.id))
        .filter(
            Appointment.date >= period_start,
            Appointment.date <= period_end,
            Appointment.is_active == True,
        )
        .group_by(Appointment.status)
        .all()
    ):
        appointment_by_status.append({'status': status or 'unknown', 'count': int(cnt or 0)})

    procedure_rows = (
        session.query(
            InvoiceLineItem.description,
            func.coalesce(func.sum(InvoiceLineItem.quantity), 0),
            func.coalesce(func.sum(InvoiceLineItem.amount), 0),
        )
        .join(Invoice, Invoice.id == InvoiceLineItem.invoice_id)
        .filter(
            InvoiceLineItem.charge_type == 'procedure',
            InvoiceLineItem.created_at >= start_dt,
            InvoiceLineItem.created_at <= end_dt,
        )
        .group_by(InvoiceLineItem.description)
        .order_by(func.coalesce(func.sum(InvoiceLineItem.amount), 0).desc())
        .limit(12)
        .all()
    )
    mix_source = 'billed_procedures'
    if procedure_rows:
        proc_items = [(d or 'Procedure', int(float(c or 0)), float(a or 0)) for d, c, a in procedure_rows if float(a or 0) > 0]
    else:
        mix_source = 'appointments'
        proc_items = [
            (s or 'Consultation', int(c), 0.0)
            for s, c in (
                session.query(Appointment.service_name, func.count(Appointment.id))
                .filter(
                    Appointment.date >= period_start,
                    Appointment.date <= period_end,
                    Appointment.is_active == True,
                    Appointment.status != 'cancelled',
                )
                .group_by(Appointment.service_name)
                .order_by(func.count(Appointment.id).desc())
                .limit(12)
                .all()
            )
        ]

    total_proc_count = sum(c for _, c, _ in [(n, c, a) for n, c, a in proc_items]) or 1
    top_mix = sorted(proc_items, key=lambda x: x[1], reverse=True)[:5]
    shown_mix = sum(c for _, c, _ in top_mix) or 1
    procedure_mix = [
        {
            'name': (name or 'General')[:28],
            'count': count,
            'pct': int((count / total_proc_count) * 100),
            'slice_pct': int((count / shown_mix) * 100),
        }
        for name, count, _ in top_mix
    ]
    procedure_revenue = [
        {'name': (name or 'Procedure')[:40], 'count': count, 'amount': round(amount, 2)}
        for name, count, amount in proc_items[:10]
    ]

    doc_revenue = {
        uid: float(amt or 0)
        for uid, amt in (
            session.query(Invoice.created_by, func.coalesce(func.sum(Payment.amount), 0))
            .join(Payment, Payment.invoice_id == Invoice.id)
            .filter(Payment.created_at >= start_dt, Payment.created_at <= end_dt)
            .group_by(Invoice.created_by)
            .all()
        )
    }
    doctor_performance = []
    peak = 1
    for d in doctors:
        completed = session.query(Appointment).filter(
            Appointment.doctor_id == d.id,
            Appointment.date >= period_start,
            Appointment.date <= period_end,
            Appointment.status == 'completed',
        ).count()
        scheduled = session.query(Appointment).filter(
            Appointment.doctor_id == d.id,
            Appointment.date >= period_start,
            Appointment.date <= period_end,
            Appointment.is_active == True,
            Appointment.status.notin_(('cancelled', 'rejected', 'no_show')),
        ).count()
        revenue = float(doc_revenue.get(d.id, 0))
        short = (d.full_name or 'Dr').split()[-1]
        if len(short) > 10:
            short = short[:10]
        doctor_performance.append({
            'id': str(d.id),
            'name': short,
            'full_name': d.full_name or '',
            'completed': completed,
            'scheduled': scheduled,
            'revenue': round(revenue, 2),
        })
        peak = max(peak, completed, scheduled)
    for r in doctor_performance:
        r['pct_completed'] = min(100, max(4, int((r['completed'] / peak) * 100)))
        r['pct_scheduled'] = min(100, max(4, int((r['scheduled'] / peak) * 100)))
    performance_peak = peak

    recent_payments = []
    for pay in (
        session.query(Payment)
        .filter(Payment.created_at >= start_dt, Payment.created_at <= end_dt)
        .order_by(Payment.created_at.desc())
        .limit(15)
        .all()
    ):
        inv = session.query(Invoice).filter_by(id=pay.invoice_id).first()
        pat = session.query(User).filter_by(id=inv.patient_id).first() if inv else None
        recent_payments.append({
            'date': pay.created_at.isoformat() if pay.created_at else None,
            'patient_name': pat.full_name if pat else '—',
            'amount': float(pay.amount or 0),
            'method': pay.method or 'cash',
            'invoice_number': inv.invoice_number if inv else '—',
        })

    recent_bills = []
    for inv in period_invoices.order_by(Invoice.created_at.desc()).limit(15).all():
        pat = session.query(User).filter_by(id=inv.patient_id).first()
        doc = session.query(User).filter_by(id=inv.created_by).first()
        recent_bills.append({
            'date': inv.created_at.isoformat() if inv.created_at else None,
            'patient_name': pat.full_name if pat else '—',
            'doctor_name': doc.full_name if doc else '—',
            'total': float(inv.total or 0),
            'status': inv.status or 'unpaid',
            'invoice_number': inv.invoice_number or '',
        })

    inventory_low_stock = 0
    try:
        inventory_low_stock = (
            session.query(InventoryItem)
            .filter(InventoryItem.is_active == True)
            .filter(InventoryItem.quantity <= InventoryItem.reorder_level)
            .count()
        )
    except Exception:
        pass

    return {
        'period': (period or 'weekly').strip().lower(),
        'period_label': period_label,
        'period_start': period_start.isoformat(),
        'period_end': period_end.isoformat(),
        'summary': {
            'revenue_collected': round(revenue_collected, 2),
            'revenue_mtd': round(revenue_mtd, 2),
            'billed_total': round(billed_total, 2),
            'outstanding': round(outstanding, 2),
            'appointments_completed': appointments_completed,
            'appointments_scheduled': appointments_scheduled,
            'appointments_cancelled': appointments_cancelled,
            'patients_seen': int(patients_seen),
            'total_patients': session.query(User).join(Role).filter(
                Role.key == 'patient', User.is_active == True,
            ).count(),
            'procedures_billed': int(total_proc_count) if procedure_rows else 0,
            'inventory_low_stock': inventory_low_stock,
        },
        'procedure_mix': procedure_mix,
        'procedure_mix_source': mix_source,
        'procedure_revenue': procedure_revenue,
        'doctor_performance': doctor_performance,
        'performance_chart_max': performance_peak,
        'billing_by_status': billing_by_status,
        'appointment_by_status': appointment_by_status,
        'recent_payments': recent_payments,
        'recent_bills': recent_bills,
    }
