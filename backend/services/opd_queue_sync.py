"""Keep OPD queue (front desk) and today's appointments (doctor dashboard) in sync."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta

from db.models.appointment import Appointment
from db.models.queue import QueueEntry
from db.models.user import User

from services.dental_domain import is_non_clinical_visit

_PRIORITY_RANK = {'emergency': 0, 'urgent': 1, 'normal': 2}

# Patients in these statuses cannot receive a second queue token the same day.
ACTIVE_OPD_QUEUE_STATUSES = frozenset({'waiting', 'calling', 'in-consultation'})

# OPD flow: Waiting → Call Now → Consultation → Done (+ Cancelled)
ALLOWED_QUEUE_TRANSITIONS = {
    'waiting': frozenset({'calling', 'cancelled'}),
    'calling': frozenset({'in-consultation', 'waiting', 'cancelled'}),
    'in-consultation': frozenset({'done', 'cancelled'}),
    'done': frozenset(),
    'cancelled': frozenset(),
}


def patient_bill_submitted(session, patient_id, doctor_id) -> bool:
    from services.dental_billing_service import get_opd_visit_bill_state
    state = get_opd_visit_bill_state(session, patient_id, doctor_id)
    if state.get('non_clinical'):
        return True
    return bool(state.get('locked') or state.get('state') == 'submitted')


def doctor_open_consult_without_bill(session, doctor_id, today: date | None = None) -> QueueEntry | None:
    """Patient currently in chair whose bill is not yet submitted to front desk."""
    today = today or date.today()
    entry = queue_entry_in_consultation(session, doctor_id, today)
    if not entry:
        return None
    if patient_bill_submitted(session, entry.patient_id, entry.doctor_id):
        return None
    return entry


def validate_queue_transition(session, entry: QueueEntry, new_status: str) -> None:
    new_status = (new_status or '').strip().lower()
    old = (entry.status or 'waiting').strip().lower()
    if new_status == old:
        return

    allowed = ALLOWED_QUEUE_TRANSITIONS.get(old, frozenset())
    if new_status not in allowed:
        raise ValueError(
            f'Invalid move ({old} → {new_status}). '
            'Use: Waiting → Call Now → Consultation → Done.',
        )

    if new_status == 'in-consultation':
        if old != 'calling':
            raise ValueError('Move patient to Call Now first, then call in to Consultation.')
        if not entry.doctor_id:
            raise ValueError('Assign a dentist before call-in.')
        blocking = doctor_open_consult_without_bill(session, entry.doctor_id, _today(entry))
        if blocking and blocking.id != entry.id:
            pat = session.query(User).filter_by(id=blocking.patient_id).first()
            name = pat.full_name if pat else 'Current patient'
            raise ValueError(
                f'{name} is still in consultation — doctor must submit the bill '
                'before another patient can enter the chair.',
            )

    if new_status == 'done' and old == 'in-consultation':
        if not patient_bill_submitted(session, entry.patient_id, entry.doctor_id):
            raise ValueError(
                'Doctor must submit the bill to front desk before this visit can be marked Done.',
            )


def complete_queue_after_bill_submit(session, patient_id, doctor_id) -> QueueEntry | None:
    """After bill submit, release the chair (queue → done)."""
    today = date.today()
    entry = (
        session.query(QueueEntry)
        .filter(
            QueueEntry.doctor_id == doctor_id,
            QueueEntry.patient_id == patient_id,
            QueueEntry.date == today,
            QueueEntry.status == 'in-consultation',
        )
        .first()
    )
    if not entry:
        return None
    entry.status = 'done'
    apply_queue_done(session, entry)
    return entry


def _today(entry: QueueEntry) -> date:
    return entry.date or date.today()


def _find_today_appointment(session, doctor_id, patient_id, today: date):
    return (
        session.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.patient_id == patient_id,
            Appointment.date == today,
            Appointment.is_active == True,
            Appointment.status.notin_(('cancelled', 'rejected')),
        )
        .order_by(Appointment.start_time)
        .first()
    )


def _demote_other_in_chair(session, doctor_id, today: date, except_patient_id):
    others = (
        session.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.date == today,
            Appointment.is_active == True,
            Appointment.patient_id != except_patient_id,
            Appointment.status.in_(('in_progress', 'in-consultation')),
        )
        .all()
    )
    for appt in others:
        appt.status = 'confirmed'


def _ensure_walk_in_appointment(session, entry: QueueEntry, today: date) -> Appointment:
    now = datetime.now().time()
    minute = (now.minute // 15) * 15
    start = time(now.hour, minute)
    end_dt = datetime.combine(today, start) + timedelta(minutes=25)
    end = end_dt.time()
    appt = Appointment(
        patient_id=entry.patient_id,
        doctor_id=entry.doctor_id,
        service_name='OPD Walk-in',
        date=today,
        start_time=start,
        end_time=end,
        status='in_progress',
        notes='Created from OPD queue',
        created_by='front_desk',
        is_active=True,
    )
    session.add(appt)
    session.flush()
    return appt


def apply_in_consultation(session, entry: QueueEntry) -> Appointment | None:
    """Match front desk 'in-consultation' to doctor active patient (in_progress)."""
    if not entry.doctor_id or not entry.patient_id:
        return None
    today = _today(entry)
    _demote_other_in_chair(session, entry.doctor_id, today, entry.patient_id)
    appt = _find_today_appointment(session, entry.doctor_id, entry.patient_id, today)
    if not appt:
        appt = _ensure_walk_in_appointment(session, entry, today)
    else:
        appt.status = 'in_progress'
        appt.is_active = True
    return appt


def apply_queue_done(session, entry: QueueEntry) -> Appointment | None:
    if not entry.doctor_id or not entry.patient_id:
        return None
    today = _today(entry)
    appt = _find_today_appointment(session, entry.doctor_id, entry.patient_id, today)
    if appt and appt.status in ('in_progress', 'in-consultation', 'confirmed', 'pending'):
        appt.status = 'completed'
    return appt


def apply_queue_waiting(session, entry: QueueEntry) -> Appointment | None:
    """Patient moved back to waiting — release in-chair appointment slot."""
    if not entry.doctor_id or not entry.patient_id:
        return None
    today = _today(entry)
    appt = _find_today_appointment(session, entry.doctor_id, entry.patient_id, today)
    if appt and appt.status in ('in_progress', 'in-consultation'):
        appt.status = 'confirmed'
    return appt


def sync_queue_status_to_appointments(session, entry: QueueEntry, new_status: str) -> Appointment | None:
    status = (new_status or '').strip().lower()
    validate_queue_transition(session, entry, status)
    entry.status = status
    if status == 'in-consultation':
        return apply_in_consultation(session, entry)
    if status == 'done':
        return apply_queue_done(session, entry)
    if status == 'waiting':
        return apply_queue_waiting(session, entry)
    return None


def _queue_priority_key(entry: QueueEntry):
    return (_PRIORITY_RANK.get((entry.priority or 'normal').lower(), 2), entry.token_number or 0)


def active_queue_entry_for_patient(session, patient_id, today: date | None = None) -> QueueEntry | None:
    """Today's open OPD token for this patient (waiting, call now, or in consultation)."""
    import uuid as uuid_mod
    try:
        pid = uuid_mod.UUID(str(patient_id))
    except (ValueError, AttributeError):
        return None
    today = today or date.today()
    return (
        session.query(QueueEntry)
        .filter(
            QueueEntry.patient_id == pid,
            QueueEntry.date == today,
            QueueEntry.status.in_(tuple(ACTIVE_OPD_QUEUE_STATUSES)),
        )
        .order_by(QueueEntry.token_number.desc())
        .first()
    )


def assert_patient_not_in_active_queue(session, patient_id, today: date | None = None) -> None:
    entry = active_queue_entry_for_patient(session, patient_id, today)
    if not entry:
        return
    pat = session.query(User).filter_by(id=entry.patient_id).first()
    name = pat.full_name if pat else 'Patient'
    status_label = (entry.status or 'waiting').replace('-', ' ')
    raise ValueError(
        f'{name} is already in the OPD queue (Token #{entry.token_number}, {status_label}). '
        'Mark the visit Done or Cancelled before issuing a new token.',
    )


def doctor_has_pending_call_now(session, doctor_id, today: date | None = None) -> bool:
    """True if this dentist already has a patient in Call Now waiting for reception."""
    today = today or date.today()
    return (
        session.query(QueueEntry)
        .filter(
            QueueEntry.doctor_id == doctor_id,
            QueueEntry.date == today,
            QueueEntry.status == 'calling',
        )
        .first()
        is not None
    )


def assert_doctor_may_promote_to_calling(session, doctor_id, today: date | None = None) -> None:
    """Only one Call Now slot per dentist; front desk must move that patient into Consultation first."""
    if doctor_has_pending_call_now(session, doctor_id, today):
        raise ValueError(
            'A patient is already in Call Now for your chair — ask reception to call them '
            'into Consultation before pulling another from Waiting.',
        )


def complete_in_consultation_for_doctor(session, doctor_id, today: date | None = None) -> QueueEntry | None:
    """Mark current in-consultation patient as done (requires submitted bill)."""
    today = today or date.today()
    entry = queue_entry_in_consultation(session, doctor_id, today)
    if not entry:
        return None
    if not patient_bill_submitted(session, entry.patient_id, entry.doctor_id):
        pat = session.query(User).filter_by(id=entry.patient_id).first()
        name = pat.full_name if pat else 'The current patient'
        raise ValueError(
            f'{name} is in consultation — submit the bill before calling the next patient.',
        )
    entry.status = 'done'
    apply_queue_done(session, entry)
    return entry


def call_next_waiting_for_doctor(session, doctor_id, today: date | None = None) -> dict:
    """
    Doctor OPD 'Call Next': finish current consult when allowed, then move the next waiting
    token to Call Now only. Reception moves Call Now → Consultation when the patient physically arrives.
    """
    today = today or date.today()
    completed = complete_in_consultation_for_doctor(session, doctor_id, today)

    waiting = (
        session.query(QueueEntry)
        .filter(
            QueueEntry.doctor_id == doctor_id,
            QueueEntry.date == today,
            QueueEntry.status == 'waiting',
        )
        .all()
    )
    waiting.sort(key=_queue_priority_key)
    next_entry = None
    if waiting:
        assert_doctor_may_promote_to_calling(session, doctor_id, today)
        next_entry = waiting[0]
        sync_queue_status_to_appointments(session, next_entry, 'calling')

    def _row(entry: QueueEntry | None, role: str):
        if not entry:
            return None
        pat = session.query(User).filter_by(id=entry.patient_id).first()
        doc = session.query(User).filter_by(id=entry.doctor_id).first() if entry.doctor_id else None
        return {
            'role': role,
            'queue_id': str(entry.id),
            'token': entry.token_number,
            'patient_id': str(entry.patient_id),
            'patient_name': pat.full_name if pat else '',
            'doctor_id': str(entry.doctor_id) if entry.doctor_id else None,
            'doctor_name': doc.full_name if doc else '',
            'status': entry.status,
            'priority': entry.priority,
        }

    next_name = ''
    if next_entry:
        np = session.query(User).filter_by(id=next_entry.patient_id).first()
        next_name = np.full_name if np else 'next patient'
    return {
        'completed': _row(completed, 'completed'),
        # Legacy key preserved for callers; payload reflects Call Now, not Consultation.
        'calling': _row(next_entry, 'calling'),
        'message': (
            f'{next_name} moved to Call Now — Token #{next_entry.token_number}. Reception will call patient in.'
            if next_entry
            else 'No patients waiting in queue'
        ),
    }


def switch_queue_patient_doctor(
    session,
    queue_id,
    new_doctor_id,
    *,
    emergency: bool = False,
    call_in: bool = False,
) -> QueueEntry:
    """Reassign patient to another dentist; optional emergency bump. Ignores deprecated call_in."""
    import uuid as uuid_mod
    try:
        qid = uuid_mod.UUID(str(queue_id))
        did = uuid_mod.UUID(str(new_doctor_id))
    except (ValueError, AttributeError) as exc:
        raise ValueError('Invalid queue or doctor id') from exc

    entry = session.query(QueueEntry).filter_by(id=qid).first()
    if not entry:
        raise ValueError('Queue entry not found')
    if entry.status in ('done', 'cancelled'):
        raise ValueError('Cannot switch a completed or cancelled token')

    if emergency:
        entry.priority = 'emergency'

    entry.doctor_id = did
    # call_in is deprecated — only the dentist promotes Waiting → Call Now; switching dentist never forces Call Now.

    if entry.status == 'in-consultation':
        apply_in_consultation(session, entry)

    session.flush()
    return entry


def reconcile_doctor_from_queue(session, doctor_id, today: date | None = None) -> None:
    """On doctor dashboard load: align appointments with current in-consultation queue row."""
    today = today or date.today()
    entry = (
        session.query(QueueEntry)
        .filter(
            QueueEntry.doctor_id == doctor_id,
            QueueEntry.date == today,
            QueueEntry.status == 'in-consultation',
        )
        .order_by(QueueEntry.token_number.desc())
        .first()
    )
    if entry:
        apply_in_consultation(session, entry)


def list_upcoming_opd_appointments_for_queue(session, today: date | None = None) -> list[dict]:
    """
    Today's clinical appointments (confirmed/pending) for the OPD 'Appointment' lane.
    Excludes patients already in waiting / call now / consultation.
    """
    today = today or date.today()
    active_patients = {
        str(e.patient_id)
        for e in session.query(QueueEntry).filter(
            QueueEntry.date == today,
            QueueEntry.status.in_(tuple(ACTIVE_OPD_QUEUE_STATUSES)),
        ).all()
    }
    rows = (
        session.query(Appointment, User)
        .join(User, User.id == Appointment.patient_id)
        .filter(
            Appointment.date == today,
            Appointment.status.in_(('confirmed', 'pending')),
            Appointment.is_active == True,
        )
        .order_by(Appointment.start_time.asc())
        .all()
    )
    out: list[dict] = []
    for appt, pat in rows:
        if str(appt.patient_id) in active_patients:
            continue
        if is_non_clinical_visit(appt.visit_category):
            continue
        doc = session.query(User).filter_by(id=appt.doctor_id).first()
        st = appt.start_time.strftime('%H:%M') if appt.start_time else ''
        out.append({
            'kind': 'appointment',
            'queue_id': f'appt-{appt.id}',
            'appointment_id': str(appt.id),
            'patient_id': str(appt.patient_id),
            'patient_name': pat.full_name if pat else '',
            'doctor_id': str(appt.doctor_id),
            'doctor_name': doc.full_name if doc else '',
            'start_time': st,
            'service_name': appt.service_name or '',
            'visit_category': appt.visit_category or 'clinical',
            'status': 'appointment',
        })
    return out


def check_in_appointment_to_queue(session, appointment_id, today: date | None = None) -> QueueEntry:
    """Create a 'waiting' OPD token from today's booked appointment (front desk Appointment → Waiting)."""
    import uuid as uuid_mod

    today = today or date.today()
    try:
        aid = uuid_mod.UUID(str(appointment_id))
    except (ValueError, AttributeError) as exc:
        raise ValueError('Invalid appointment id') from exc
    appt = session.query(Appointment).filter_by(id=aid).first()
    if not appt:
        raise ValueError('Appointment not found')
    if appt.date != today:
        raise ValueError('This appointment is not scheduled for today')
    if appt.status not in ('confirmed', 'pending'):
        raise ValueError('Only confirmed or pending visits can be checked in from the appointment lane')
    if is_non_clinical_visit(appt.visit_category):
        raise ValueError('Use the general queue flow for non-clinical visits')
    assert_patient_not_in_active_queue(session, appt.patient_id, today)
    last = (
        session.query(QueueEntry)
        .filter(QueueEntry.date == today)
        .order_by(QueueEntry.token_number.desc())
        .first()
    )
    token = (last.token_number + 1) if last else 1
    entry = QueueEntry(
        token_number=token,
        date=today,
        patient_id=appt.patient_id,
        doctor_id=appt.doctor_id,
        priority='normal',
        status='waiting',
    )
    session.add(entry)
    session.flush()
    return entry


def queue_entry_in_consultation(session, doctor_id, today: date | None = None) -> QueueEntry | None:
    today = today or date.today()
    return (
        session.query(QueueEntry)
        .filter(
            QueueEntry.doctor_id == doctor_id,
            QueueEntry.date == today,
            QueueEntry.status == 'in-consultation',
        )
        .order_by(QueueEntry.token_number.desc())
        .first()
    )
