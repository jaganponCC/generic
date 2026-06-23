"""Doctor visit tools: imaging, clinical notes, queue call, bill lock, timeline."""

from __future__ import annotations

import os
import uuid
from datetime import date, datetime, timedelta, timezone

from db.models.user import User
from db.models.role import Role
from db.models.appointment import Appointment
from db.models.consultation import Consultation
from db.models.clinical_note import ClinicalNote
from db.models.patient_imaging import PatientImaging
from db.models.queue import QueueEntry
from db.models.invoice import Invoice
from db.models.invoice_line_item import InvoiceLineItem
from services.billing_service import BillingService, _seq_invoice_number


def _fmt_date(d) -> str:
    if not d:
        return ''
    if hasattr(d, 'strftime'):
        return d.strftime('%b %d, %Y')
    return str(d)


def build_clinical_bundle(session, patient_id: str, doctor_id: str) -> dict:
    pat = session.query(User).filter_by(id=patient_id).first()
    if not pat:
        return None

    imaging = (
        session.query(PatientImaging)
        .filter_by(patient_id=patient_id)
        .order_by(PatientImaging.scan_date.desc(), PatientImaging.created_at.desc())
        .all()
    )
    notes = (
        session.query(ClinicalNote)
        .filter_by(patient_id=patient_id)
        .order_by(ClinicalNote.created_at.desc())
        .limit(50)
        .all()
    )
    consultations = (
        session.query(Consultation)
        .filter_by(patient_id=patient_id)
        .order_by(Consultation.consultation_date.desc(), Consultation.created_at.desc())
        .limit(30)
        .all()
    )
    appts = (
        session.query(Appointment)
        .filter_by(patient_id=patient_id)
        .order_by(Appointment.date.desc(), Appointment.start_time.desc())
        .limit(30)
        .all()
    )

    timeline = []
    for c in consultations:
        body = c.assessment or c.chief_complaint or c.subjective or 'Consultation'
        timeline.append({
            'id': f'consult-{c.id}',
            'date': _fmt_date(c.consultation_date),
            'title': c.chief_complaint or 'Consultation',
            'subtitle': body[:200],
            'status': c.status or 'completed',
            'type': 'consultation',
        })
    for n in notes:
        timeline.append({
            'id': f'note-{n.id}',
            'date': _fmt_date(n.visit_date),
            'title': 'Clinical Note',
            'subtitle': (n.content or '')[:200],
            'status': 'completed',
            'type': 'note',
            'source': n.source,
        })
    for a in appts:
        if a.status in ('completed', 'in_progress', 'confirmed', 'approved'):
            timeline.append({
                'id': f'appt-{a.id}',
                'date': _fmt_date(a.date),
                'title': a.service_name or 'Visit',
                'subtitle': f'Status: {a.status.replace("_", " ")}',
                'status': a.status,
                'type': 'appointment',
            })
    for img in imaging:
        timeline.append({
            'id': f'img-{img.id}',
            'date': _fmt_date(img.scan_date),
            'title': img.label or f'{img.image_type.upper()} uploaded',
            'subtitle': img.notes or 'Imaging on file',
            'status': 'completed',
            'type': 'imaging',
        })

    timeline.sort(key=lambda x: x.get('date', ''), reverse=True)

    today = date.today()
    active_appt = (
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

    upcoming = (
        session.query(Appointment)
        .filter(
            Appointment.patient_id == patient_id,
            Appointment.date >= today,
            Appointment.is_active == True,
            Appointment.status.notin_(('cancelled', 'rejected', 'no_show')),
        )
        .order_by(Appointment.date.asc(), Appointment.start_time.asc())
        .limit(8)
        .all()
    )

    from services.consultation_fields import consultation_to_api
    from services.next_visit_plan import get_next_visit_plan, plan_to_booking_hints
    from services.dental_billing_service import get_opd_visit_bill_state, build_patient_bill_payload

    flags = pat.patient_profile.get_flags() if pat.patient_profile else {}
    nvp = get_next_visit_plan(flags)
    next_visit = plan_to_booking_hints(nvp) if nvp else None

    visit_bill = get_opd_visit_bill_state(session, patient_id, doctor_id)
    bill_summary = None
    bill_line_items = []
    try:
        bill_summary = build_patient_bill_payload(session, pat)
        bill_line_items = bill_summary.get('line_items') or []
    except Exception:
        bill_summary = None

    latest_consult = consultations[0] if consultations else None

    return {
        'imaging': [i.to_dict() for i in imaging],
        'clinical_notes': [n.to_dict() for n in notes],
        'timeline': timeline[:40],
        'active_appointment_id': str(active_appt.id) if active_appt else None,
        'latest_consultation': consultation_to_api(latest_consult) if latest_consult else None,
        'next_visit_plan': next_visit,
        'visit_bill': visit_bill,
        'bill_summary': {
            'invoice_number': (bill_summary or {}).get('invoice_number', ''),
            'balance': (bill_summary or {}).get('balance', 0),
            'status': (bill_summary or {}).get('status', ''),
            'subtotal': (bill_summary or {}).get('subtotal', 0),
        } if bill_summary else None,
        'bill_line_items': bill_line_items,
        'upcoming_appointments': [
            {
                'id': str(a.id),
                'date': a.date.isoformat() if a.date else '',
                'start_time': a.start_time.strftime('%H:%M') if a.start_time else '',
                'service_name': a.service_name or '',
                'status': a.status or '',
            }
            for a in upcoming
        ],
    }


def save_clinical_note(session, patient_id: str, doctor_id: str, content: str, source: str = 'typed', appointment_id=None):
    note = ClinicalNote(
        patient_id=patient_id,
        doctor_id=doctor_id,
        appointment_id=appointment_id,
        content=content.strip(),
        source=source if source in ('typed', 'voice') else 'typed',
    )
    session.add(note)
    session.flush()
    return note


def save_patient_imaging(session, patient_id: str, doctor_id: str, file_url: str, label: str, image_type: str = 'xray', notes: str = '', appointment_id=None):
    img = PatientImaging(
        patient_id=patient_id,
        doctor_id=doctor_id,
        appointment_id=appointment_id,
        file_url=file_url,
        label=label or 'X-ray',
        image_type=image_type or 'xray',
        notes=notes,
    )
    session.add(img)
    session.flush()
    return img


def request_patient_call(session, patient_id: str, doctor_id: str) -> dict:
    from services.opd_queue_sync import (
        assert_doctor_may_promote_to_calling,
        assert_patient_not_in_active_queue,
        sync_queue_status_to_appointments,
    )

    today = date.today()
    pat = session.query(User).filter_by(id=patient_id).first()
    entry = (
        session.query(QueueEntry)
        .filter(
            QueueEntry.patient_id == patient_id,
            QueueEntry.date == today,
            QueueEntry.status.in_(('waiting', 'in-consultation', 'calling')),
        )
        .order_by(QueueEntry.created_at.desc())
        .first()
    )
    if not entry:
        assert_patient_not_in_active_queue(session, patient_id, today)
        assert_doctor_may_promote_to_calling(session, doctor_id, today)
        last = session.query(QueueEntry).filter(QueueEntry.date == today).order_by(QueueEntry.token_number.desc()).first()
        token = (last.token_number + 1) if last else 1
        entry = QueueEntry(
            token_number=token,
            date=today,
            patient_id=patient_id,
            doctor_id=doctor_id,
            priority='normal',
            status='waiting',
        )
        session.add(entry)
        session.flush()
        sync_queue_status_to_appointments(session, entry, 'calling')
    else:
        if doctor_id:
            entry.doctor_id = doctor_id
        st = (entry.status or '').strip().lower()
        if st == 'waiting':
            assert_doctor_may_promote_to_calling(session, doctor_id, today)
            sync_queue_status_to_appointments(session, entry, 'calling')
        # calling | in-consultation: no-op — reception moves Call Now → Consultation only
    session.flush()
    doc = session.query(User).filter_by(id=doctor_id).first()
    return {
        'queue_id': str(entry.id),
        'token': entry.token_number,
        'patient_name': pat.full_name if pat else '',
        'patient_id': str(patient_id),
        'doctor_name': doc.full_name if doc else '',
        'status': entry.status,
    }


def lock_visit_bill(session, doctor_id: str, data: dict) -> dict:
    from services.dental_billing_service import lock_opd_visit_bill
    return lock_opd_visit_bill(session, doctor_id, data)


def get_visit_bill_state(session, patient_id: str, doctor_id: str) -> dict:
    from services.dental_billing_service import get_opd_visit_bill_state
    return get_opd_visit_bill_state(session, patient_id, doctor_id)


def recall_visit_bill(session, doctor_id: str, patient_id: str) -> dict:
    from services.dental_billing_service import recall_opd_visit_bill
    return recall_opd_visit_bill(session, doctor_id, patient_id)
