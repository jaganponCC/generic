"""
db/seeds/seed_doctor.py
Demo data for doctor@hospital.com: appointments (pending approval), handoffs,
tasks, prescriptions, lab orders, consultations, vitals, schedule.

Run: python db/seeds/seed_doctor.py [--force]
"""

import json
import logging
import sys
import os
import uuid
from datetime import date, time, datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

from sqlalchemy.orm import Session

from db import get_session_factory, init_db
from db.models.user import User
from db.models.role import Role
from db.models.patient import PatientProfile
from db.models.appointment import Appointment
from db.models.handoff import Handoff
from db.models.task import Task
from db.models.prescription import Prescription
from db.models.lab_request import LabRequest
from db.models.consultation import Consultation
from db.models.vital_sign import VitalSign
from db.models.doctor_schedule import DoctorSchedule
from db.models.care_plan import CarePlan
from db.models.nurse_patient_assignment import NursePatientAssignment
from db.models.setting import SystemSetting
from services.dental_domain import infer_booking_urgency_from_service_name

logger = logging.getLogger(__name__)
SEED_MARKER = 'doctor_demo_seeded'

DEMO_DOCTOR_EMAILS = [
    'admin@hospital.com',
    'doctor@hospital.com',
    'doctor2@hospital.com',
    'doctor3@hospital.com',
    'doctor4@hospital.com',
]

# doctor email -> list of (patient email, hour, minute, status, service, created_by)
# Patients are unique across all demo dentists per calendar day (matches seed_front_desk.TODAY_APPOINTMENTS).
ALL_DOCTOR_APPOINTMENTS_TODAY = {
    'admin@hospital.com': [
        ('patient@hospital.com', 9, 0, 'completed', 'Dental Consultation', 'front_desk'),
        ('rajesh@hospital.com', 11, 0, 'confirmed', 'Comprehensive Exam', 'front_desk'),
        ('lakshmi@hospital.com', 12, 0, 'confirmed', 'Chief Dentist Consultation', 'front_desk'),
        ('kavitha@hospital.com', 15, 0, 'pending', 'Treatment Plan Review', 'front_desk'),
    ],
    'doctor@hospital.com': [
        ('priya.s@hospital.com', 9, 30, 'completed', 'Root Canal Follow-up', 'front_desk'),
        ('anita@hospital.com', 10, 30, 'confirmed', 'Crown Follow-up', 'front_desk'),
        ('neha@hospital.com', 11, 30, 'in_progress', 'Composite Filling', 'front_desk'),
        ('vikram@hospital.com', 16, 0, 'confirmed', 'Post-extraction Review', 'front_desk'),
    ],
    'doctor2@hospital.com': [
        ('mali@hospital.com', 8, 30, 'confirmed', 'Endodontic Consultation', 'front_desk'),
        ('karan@hospital.com', 9, 45, 'confirmed', 'RCT Follow-up', 'front_desk'),
        ('arjun@hospital.com', 10, 15, 'pending', 'Root Canal — URG', 'front_desk'),
        ('rohit@hospital.com', 14, 0, 'confirmed', 'Pulp Vitality Test', 'front_desk'),
    ],
    'doctor3@hospital.com': [
        ('sunita@hospital.com', 9, 0, 'in_progress', 'Braces Adjustment', 'front_desk'),
        ('deepa@hospital.com', 10, 30, 'confirmed', 'Aligner Review', 'front_desk'),
        ('shreya@hospital.com', 11, 30, 'pending', 'Orthodontic Consultation', 'front_desk'),
    ],
    'doctor4@hospital.com': [
        ('ramesh@hospital.com', 10, 0, 'in_progress', 'Tooth Pain — URG', 'front_desk'),
        ('gautam@hospital.com', 11, 30, 'pending', 'Surgical Review', 'front_desk'),
    ],
}


def _is_seeded(session: Session) -> bool:
    row = session.query(SystemSetting).filter_by(key=SEED_MARKER).first()
    return bool(row and row.value.get('done'))


def _mark_seeded(session: Session):
    row = session.query(SystemSetting).filter_by(key=SEED_MARKER).first()
    if row:
        row.value = {'done': True, 'version': 2}
    else:
        session.add(SystemSetting(key=SEED_MARKER, value={'done': True, 'version': 2}))


def _patient_by_email(session, email):
    return session.query(User).filter_by(email=email).first()


def _get_demo_doctors(session):
    doctors = []
    for email in DEMO_DOCTOR_EMAILS:
        doc = session.query(User).filter_by(email=email).first()
        if doc:
            doctors.append(doc)
    return doctors


def _seed_schedule(session, doctor):
    if session.query(DoctorSchedule).filter_by(doctor_id=doctor.id).count() > 0:
        return
    for day in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'):
        session.add(DoctorSchedule(
            doctor_id=doctor.id,
            day_of_week=day,
            start_time='09:00',
            end_time='17:00',
            slot_duration=30,
            is_available=True,
        ))
    logger.info('  Doctor schedule: %s — Mon–Fri 09:00–17:00', doctor.full_name)


def _upsert_appointment(session, doctor, patient, today, hour, minute, status, service, created_by):
    from services.appointment_service import patient_same_day_appointment_conflict

    exists = session.query(Appointment).filter_by(
        patient_id=patient.id,
        doctor_id=doctor.id,
        date=today,
        start_time=time(hour, minute),
    ).first()
    if exists:
        exists.status = status
        exists.service_name = service
        exists.booking_urgency = infer_booking_urgency_from_service_name(service)
        exists.created_by = created_by
        exists.is_active = status not in ('cancelled', 'rejected')
        return 'updated'
    if patient_same_day_appointment_conflict(session, patient.id, today):
        logger.info(
            '  Skip doctor seed appointment — patient %s already booked today',
            patient.email,
        )
        return 'skipped'
    session.add(Appointment(
        patient_id=patient.id,
        doctor_id=doctor.id,
        service_name=service,
        booking_urgency=infer_booking_urgency_from_service_name(service),
        date=today,
        start_time=time(hour, minute),
        end_time=time(hour, minute + 25) if minute < 35 else time(hour + 1, (minute + 25) % 60),
        status=status,
        notes=f'Dental visit — {service}',
        created_by=created_by,
        is_active=status not in ('cancelled', 'rejected'),
    ))
    return 'created'


def _seed_appointments_for_doctor(session, doctor, today, rows, is_primary=False):
    created = 0
    updated = 0
    for email, hour, minute, status, service, created_by in rows:
        patient = _patient_by_email(session, email)
        if not patient:
            continue
        result = _upsert_appointment(
            session, doctor, patient, today, hour, minute, status, service, created_by,
        )
        if result == 'created':
            created += 1
        elif result == 'skipped':
            pass
        else:
            updated += 1

    if is_primary:
        tomorrow = today + timedelta(days=1)
        for email, hour in [('rajesh@hospital.com', 10), ('priya.s@hospital.com', 11)]:
            patient = _patient_by_email(session, email)
            if not patient:
                continue
            dup = session.query(Appointment).filter_by(
                patient_id=patient.id,
                doctor_id=doctor.id,
                date=tomorrow,
                start_time=time(hour, 0),
            ).first()
            if not dup:
                session.add(Appointment(
                    patient_id=patient.id,
                    doctor_id=doctor.id,
                    service_name='Follow-up',
                    booking_urgency='casual',
                    date=tomorrow,
                    start_time=time(hour, 0),
                    status='pending_doctor_approval',
                    created_by='patient_portal',
                    is_active=True,
                ))
        need_pending = 4 - session.query(Appointment).filter(
            Appointment.doctor_id == doctor.id,
            Appointment.date == today,
            Appointment.status.in_(('pending', 'pending_doctor_approval')),
            Appointment.is_active == True,
        ).count()
        if need_pending > 0:
            pool = session.query(Appointment).filter(
                Appointment.doctor_id == doctor.id,
                Appointment.date == today,
                Appointment.status.in_(('confirmed', 'pending')),
                Appointment.is_active == True,
            ).limit(need_pending).all()
            for a in pool:
                a.status = 'pending_doctor_approval'
                a.created_by = 'patient_portal'
                updated += 1

    logger.info('  %s: %d appts created, %d updated', doctor.full_name, created, updated)


def _sync_all_doctors_appointments(session, today):
    """Assign today's OPD patients across all demo dentists (idempotent)."""
    for email, rows in ALL_DOCTOR_APPOINTMENTS_TODAY.items():
        doctor = session.query(User).filter_by(email=email).first()
        if not doctor or not rows:
            continue
        _seed_schedule(session, doctor)
        _seed_appointments_for_doctor(
            session, doctor, today, rows,
            is_primary=(email == 'doctor@hospital.com'),
        )


def _seed_handoffs(session, doctor, nurse, patients):
    pending_count = session.query(Handoff).filter_by(status='pending').count()
    if pending_count >= 3:
        return
    sbar = {
        'sbar': {
            'S': 'Patient reports increased shortness of breath overnight.',
            'B': 'History of COPD, admitted 2 days ago for exacerbation.',
            'A': 'Mild respiratory distress, O2 sat 92% on room air.',
            'R': 'Continue nebulizers, monitor SpO2, notify if below 90%.',
        },
        'vitals': {'hr': 88, 'bp': '130/82', 'temp': 37.1, 'spo2': 92},
    }
    samples = [
        ('pending', 'Day'),
        ('pending', 'Evening'),
        ('pending', 'Night'),
        ('completed', 'Day'),
        ('completed', 'Day'),
    ]
    for i, (status, shift) in enumerate(samples):
        if i >= len(patients):
            break
        session.add(Handoff(
            patient_id=patients[i].id,
            nurse_id=nurse.id,
            nurse_name=nurse.full_name,
            summary=f'Handoff for {patients[i].full_name} — {shift} shift',
            status=status,
            shift=shift,
            structured_report=json.dumps(sbar),
            is_active=True,
        ))
    logger.info('  Handoffs: %d (3 pending for review)', min(5, len(patients)))


def _seed_tasks(session, doctor, nurse, patients):
    if session.query(Task).filter_by(doctor_id=doctor.id, status='pending').count() >= 4:
        return
    task_defs = [
        ('Sterilization log review', 'Verify autoclave cycle records for morning chairs', 'urgent', 'pending'),
        ('Medication reconciliation', 'Verify discharge meds vs current orders', 'normal', 'pending'),
        ('Lab results review', 'Review pending OPG and IOPA imaging results', 'normal', 'pending'),
        ('Wound dressing order', 'Order supplies for post-op patient', 'normal', 'in_progress'),
        ('Follow-up call', 'Call patient re: test results', 'normal', 'completed'),
        ('Periodontal review', 'Refer for deep scaling and perio charting', 'routine', 'pending'),
    ]
    for i, (title, desc, priority, status) in enumerate(task_defs):
        patient = patients[i % len(patients)]
        session.add(Task(
            patient_id=patient.id,
            doctor_id=doctor.id,
            assigned_to=nurse.id if status != 'pending' else None,
            title=title,
            description=desc,
            priority=priority,
            status=status,
            due_date=datetime.now(timezone.utc) + timedelta(hours=4 + i),
        ))
    session.add(Task(
        patient_id=patients[0].id,
        title='Unassigned triage task',
        description='New admission vitals not yet assigned to nurse',
        priority='urgent',
        status='unassigned',
    ))
    logger.info('  Tasks: %d (+ 1 unassigned)', len(task_defs))


def _seed_prescriptions(session, doctor, patients):
    if session.query(Prescription).filter_by(doctor_id=doctor.id).count() >= 5:
        return
    meds = [
        ('Paracetamol 500mg', '1 tab', 'TDS', '5 days', 15),
        ('Amoxicillin 500mg', '1 cap', 'BD', '7 days', 14),
        ('Metformin 500mg', '1 tab', 'BD', '30 days', 60),
        ('Amlodipine 5mg', '1 tab', 'OD', '30 days', 30),
        ('Salbutamol inhaler', '2 puffs', 'SOS', '1 unit', 1),
    ]
    for i, (med, dose, freq, dur, qty) in enumerate(meds):
        session.add(Prescription(
            patient_id=patients[i % len(patients)].id,
            doctor_id=doctor.id,
            medication=med,
            dosage=dose,
            frequency=freq,
            duration=dur,
            quantity=qty,
            status='active',
        ))
    logger.info('  Prescriptions: %d', len(meds))


def _seed_lab_requests(session, doctor, patients):
    if session.query(LabRequest).filter_by(doctor_id=doctor.id).count() >= 5:
        return
    from services.dental_domain import DENTAL_LAB_ORDERS
    tests = [
        ('Intraoral X-Ray (IOPA)', 'Dental Imaging', 'normal', 'pending'),
        ('OPG (Panoramic)', 'Dental Imaging', 'normal', 'pending'),
        ('CBCT (Limited Field)', 'Dental Imaging', 'urgent', 'pending'),
        ('OPG (Panoramic)', 'Dental Imaging', 'urgent', 'in_progress'),
        ('Periapical Radiograph', 'Dental Imaging', 'normal', 'completed'),
        ('Crown & Bridge Lab Work', 'Prosthetic Lab', 'normal', 'completed'),
    ]
    if not tests:
        tests = [(t['name'], t['category'], 'normal', 'pending') for t in DENTAL_LAB_ORDERS[:4]]
    for i, (name, cat, urgency, status) in enumerate(tests):
        lr = LabRequest(
            patient_id=patients[i % len(patients)].id,
            doctor_id=doctor.id,
            test_name=name,
            test_category=cat,
            urgency=urgency,
            status=status,
            notes=f'Dental imaging order — {name}',
        )
        if status == 'completed':
            lr.result_text = 'Within normal limits (seeded demo result).'
            lr.completed_at = datetime.now(timezone.utc)
        session.add(lr)
    logger.info('  Lab requests: %d (3 pending)', len(tests))


def _seed_consultations(session, doctor, patients):
    if session.query(Consultation).filter_by(doctor_id=doctor.id).count() >= 3:
        return
    notes = [
        ('Tooth pain #46', 'Sharp pain on biting, 3 days', 'Caries on #46, percussion positive'),
        ('Root canal follow-up', 'Post-RCT review, mild tenderness', 'Temporary restoration intact'),
        ('Crown prep #15', 'Prior RCT completed', 'Gingival health good, shade A2'),
    ]
    for i, (cc, subj, obj) in enumerate(notes):
        session.add(Consultation(
            patient_id=patients[i].id,
            doctor_id=doctor.id,
            chief_complaint=cc,
            subjective=subj,
            objective=obj,
            assessment='Clinical assessment documented (seed).',
            plan='Continue current management, follow up in 1 week.',
            status='active',
        ))
    logger.info('  Consultations: %d', len(notes))


def _seed_vitals(session, doctor, nurse, patients):
    import random
    for p in patients[:8]:
        if session.query(VitalSign).filter_by(patient_id=p.id).count() > 0:
            continue
        session.add(VitalSign(
            patient_id=p.id,
            recorded_by=nurse.id,
            heart_rate=random.uniform(68, 98),
            blood_pressure_s=random.uniform(110, 145),
            blood_pressure_d=random.uniform(70, 90),
            temperature=round(random.uniform(36.4, 37.8), 1),
            oxygen_saturation=random.uniform(95, 99),
            respiratory_rate=random.uniform(14, 20),
            weight=random.uniform(55, 90),
            notes='Routine vitals — seeded',
        ))
    logger.info('  Vitals: recorded for up to 8 patients')


def _sync_active_demo_patient(session, doctor, today):
    """Align today's in_progress appointment with OPD queue in-consultation row."""
    from services.opd_queue_sync import reconcile_doctor_from_queue
    reconcile_doctor_from_queue(session, doctor.id, today)


def _seed_clinical_flags(session):
    """Patient allergy / clinical flags (nurse allergy report → doctor dashboard)."""
    flags_by_email = {
        'rajesh@hospital.com':    {'allergy_alert': 'Penicillin, Latex', 'primary_diagnosis': 'Reversible pulpitis #46'},
        'mali@hospital.com':      {'allergy_alert': 'Ibuprofen', 'primary_diagnosis': 'Acute pulpitis #26'},
        'priya.s@hospital.com':   {'allergy_alert': 'Aspirin', 'primary_diagnosis': 'Post-RCT #36'},
        'vikram@hospital.com':    {'allergy_alert': 'Codeine', 'primary_diagnosis': 'Implant site healing'},
        'lakshmi@hospital.com':   {'allergy_alert': 'Sulfa drugs', 'primary_diagnosis': 'Crown prep #15'},
        'patient@hospital.com':   {'allergy_alert': 'Latex', 'primary_diagnosis': 'Dental check-up'},
    }
    for email, updates in flags_by_email.items():
        patient = _patient_by_email(session, email)
        if not patient or not patient.patient_profile:
            continue
        prof = patient.patient_profile
        flags = prof.get_flags()
        flags.update(updates)
        prof.clinical_flags = json.dumps(flags)
    logger.info('  Clinical flags: allergy alerts for %d patients', len(flags_by_email))


def _seed_care_plans(session, doctor, patients):
    if session.query(CarePlan).filter_by(doctor_id=doctor.id).count() >= 2:
        return
    for p in patients[:2]:
        session.add(CarePlan(
            patient_id=p.id,
            doctor_id=doctor.id,
            diagnosis='Chronic periodontitis — maintenance phase',
            goals=['Reduce pocket depth', 'Stable periapical health'],
            interventions=['Scaling every 6 months', 'Oral hygiene instruction', 'Chlorhexidine rinse'],
            status='active',
        ))
    logger.info('  Care plans: 2')


def _seed_nurse_assignments(session, doctor, nurse, patients):
    if session.query(NursePatientAssignment).filter_by(nurse_id=nurse.id).count() >= 3:
        return
    for p in patients[:4]:
        exists = session.query(NursePatientAssignment).filter_by(
            nurse_id=nurse.id, patient_id=p.id, is_active=True
        ).first()
        if not exists:
            session.add(NursePatientAssignment(
                patient_id=p.id,
                nurse_id=nurse.id,
                assigned_by=doctor.id,
                is_active=True,
            ))
    logger.info('  Nurse assignments: up to 4 patients')


def seed_doctor_data(session: Session, force: bool = False):
    doctor = session.query(User).filter_by(email='doctor@hospital.com').first()
    if not doctor:
        logger.warning('Doctor seed skipped — doctor@hospital.com not found')
        return

    today = date.today()
    _seed_clinical_flags(session)
    _sync_all_doctors_appointments(session, today)
    for email in DEMO_DOCTOR_EMAILS:
        doc = session.query(User).filter_by(email=email).first()
        if doc:
            _sync_active_demo_patient(session, doc, today)

    if not force and _is_seeded(session):
        session.commit()
        logger.info(
            'Doctor demo data already seeded — synced multi-doctor appointments '
            '(use --force for full re-seed)',
        )
        return

    nurse = session.query(User).filter_by(email='nurse@hospital.com').first()
    patient_role = session.query(Role).filter_by(key='patient').first()
    patients = session.query(User).join(Role).filter(
        Role.key == 'patient', User.is_active == True
    ).limit(12).all()
    if not patients:
        logger.warning('Doctor seed skipped — no patients found')
        return
    if nurse:
        _seed_handoffs(session, doctor, nurse, patients)
        _seed_tasks(session, doctor, nurse, patients)
        _seed_vitals(session, doctor, nurse, patients)
        _seed_nurse_assignments(session, doctor, nurse, patients)
    _seed_prescriptions(session, doctor, patients)
    _seed_lab_requests(session, doctor, patients)
    _seed_consultations(session, doctor, patients)
    _seed_care_plans(session, doctor, patients)

    _mark_seeded(session)
    session.commit()
    logger.info('Doctor demo data seeded for %s', doctor.full_name)


def seed(force: bool = False):
    init_db()
    Session = get_session_factory()
    with Session() as s:
        seed_doctor_data(s, force=force)
    print('\nDoctor seed complete.')
    print('  Logins: doctor@ / doctor2@ / doctor3@ / doctor4@hospital.com — password doctor123')
    print('  Each dentist has assigned patients on today\'s calendar')


if __name__ == '__main__':
    logging.basicConfig(level=logging.INFO)
    seed(force='--force' in sys.argv)
