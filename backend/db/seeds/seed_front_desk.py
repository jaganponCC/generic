"""
db/seeds/seed_front_desk.py
Front desk demo data: extra patients, beds, OPD appointments, queue, admissions, billing.

Run:  python db/seeds/seed_front_desk.py
       python db/seeds/seed_front_desk.py --force
"""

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
from db.models.tenant import Tenant
from db.models.patient import PatientProfile
from db.models.ward import Ward
from db.models.bed import Bed
from db.models.appointment import Appointment
from db.models.queue import QueueEntry
from db.models.admission import Admission
from db.models.invoice import Invoice, Payment
from db.models.invoice_line_item import InvoiceLineItem
from db.models.setting import SystemSetting
from services.billing_service import BillingService

logger = logging.getLogger(__name__)

SEED_MARKER = 'front_desk_demo_seeded'

# ── Extra OPD patients (beyond patient@hospital.com) ─────────────────────────
EXTRA_PATIENTS = [
    {'full_name': 'Rajesh Kumar',     'email': 'rajesh@hospital.com',    'phone': '9011000001', 'patient_id': 'PAT-OPD-001', 'gender': 'Male',   'blood_group': 'B+',  'dob': date(1985, 3, 12)},
    {'full_name': 'Priya Sharma',     'email': 'priya.s@hospital.com', 'phone': '9011000002', 'patient_id': 'PAT-OPD-002', 'gender': 'Female', 'blood_group': 'O+',  'dob': date(1992, 7, 22)},
    {'full_name': 'Mohammed Ali',     'email': 'mali@hospital.com',      'phone': '9011000003', 'patient_id': 'PAT-OPD-003', 'gender': 'Male',   'blood_group': 'A+',  'dob': date(1978, 11, 5)},
    {'full_name': 'Lakshmi Devi',     'email': 'lakshmi@hospital.com',   'phone': '9011000004', 'patient_id': 'PAT-OPD-004', 'gender': 'Female', 'blood_group': 'AB+', 'dob': date(1965, 1, 18)},
    {'full_name': 'Arjun Patel',      'email': 'arjun@hospital.com',     'phone': '9011000005', 'patient_id': 'PAT-OPD-005', 'gender': 'Male',   'blood_group': 'B-',  'dob': date(2001, 9, 30)},
    {'full_name': 'Sunita Reddy',     'email': 'sunita@hospital.com',    'phone': '9011000006', 'patient_id': 'PAT-OPD-006', 'gender': 'Female', 'blood_group': 'O-',  'dob': date(1988, 4, 14)},
    {'full_name': 'Vikram Singh',     'email': 'vikram@hospital.com',    'phone': '9011000007', 'patient_id': 'PAT-OPD-007', 'gender': 'Male',   'blood_group': 'A-',  'dob': date(1970, 12, 8)},
    {'full_name': 'Anita Desai',      'email': 'anita@hospital.com',     'phone': '9011000008', 'patient_id': 'PAT-OPD-008', 'gender': 'Female', 'blood_group': 'B+',  'dob': date(1995, 6, 25)},
    {'full_name': 'Ramesh Iyer',      'email': 'ramesh@hospital.com',    'phone': '9011000009', 'patient_id': 'PAT-IPD-001', 'gender': 'Male',   'blood_group': 'O+',  'dob': date(1960, 2, 3)},
    {'full_name': 'Kavitha Nair',     'email': 'kavitha@hospital.com',   'phone': '9011000010', 'patient_id': 'PAT-IPD-002', 'gender': 'Female', 'blood_group': 'A+',  'dob': date(1975, 8, 17)},
    # Extra OPD patients — one chair per specialist (doctor2/3/4 queues)
    {'full_name': 'Neha Verma',      'email': 'neha@hospital.com',      'phone': '9011000011', 'patient_id': 'PAT-OPD-011', 'gender': 'Female', 'blood_group': 'B+',  'dob': date(1990, 5, 9)},
    {'full_name': 'Karan Malhotra',   'email': 'karan@hospital.com',     'phone': '9011000012', 'patient_id': 'PAT-OPD-012', 'gender': 'Male',   'blood_group': 'O+',  'dob': date(1982, 10, 21)},
    {'full_name': 'Deepa Pillai',     'email': 'deepa@hospital.com',     'phone': '9011000013', 'patient_id': 'PAT-OPD-013', 'gender': 'Female', 'blood_group': 'A+',  'dob': date(1998, 3, 3)},
    {'full_name': 'Rohit Bansal',     'email': 'rohit@hospital.com',     'phone': '9011000014', 'patient_id': 'PAT-OPD-014', 'gender': 'Male',   'blood_group': 'AB+', 'dob': date(1972, 7, 14)},
    {'full_name': 'Shreya Kapoor',    'email': 'shreya@hospital.com',    'phone': '9011000015', 'patient_id': 'PAT-OPD-015', 'gender': 'Female', 'blood_group': 'B-',  'dob': date(2003, 12, 1)},
    {'full_name': 'Gautam Joshi',     'email': 'gautam@hospital.com',    'phone': '9011000016', 'patient_id': 'PAT-OPD-016', 'gender': 'Male',   'blood_group': 'O-',  'dob': date(1987, 8, 28)},
]

DEMO_DOCTOR_EMAILS = [
    'admin@hospital.com',
    'doctor@hospital.com',
    'doctor2@hospital.com',
    'doctor3@hospital.com',
    'doctor4@hospital.com',
]

# (patient_idx, hour, minute, status, service, doctor_idx into DEMO_DOCTOR_EMAILS)
# doctor_idx: 0=Dr Khincha, 1=Dr Smith, 2=Dr Mehta (endo), 3=Dr Nair (ortho), 4=Dr Rao (surgery)
# Each demo patient appears at most once per calendar day across all dentists.
TODAY_APPOINTMENTS = [
    # Dr Khincha (admin) — OPD clinical services (feeds Today's Load)
    (0, 9, 0, 'completed', 'Dental Consultation', 0),
    (1, 11, 0, 'confirmed', 'Comprehensive Exam', 0),
    (4, 12, 0, 'confirmed', 'Chief Dentist Consultation', 0),
    (10, 15, 0, 'pending', 'Treatment Plan Review', 0),
    # Dr Sarah Smith
    (2, 9, 30, 'completed', 'Root Canal Follow-up', 1),
    (8, 10, 30, 'confirmed', 'Crown Follow-up', 1),
    (11, 11, 30, 'in_progress', 'Composite Filling', 1),
    (7, 16, 0, 'confirmed', 'Post-extraction Review', 1),
    # Dr Arjun Mehta — Endodontist
    (3, 8, 30, 'confirmed', 'Endodontic Consultation', 2),
    (12, 9, 45, 'confirmed', 'RCT Follow-up', 2),
    (5, 10, 15, 'pending', 'Root Canal — URG', 2),
    (14, 14, 0, 'confirmed', 'Pulp Vitality Test', 2),
    # Dr Priya Nair — Orthodontist
    (6, 9, 0, 'in_progress', 'Braces Adjustment', 3),
    (13, 10, 30, 'confirmed', 'Aligner Review', 3),
    (15, 11, 30, 'pending', 'Orthodontic Consultation', 3),
    # Dr Vikram Rao — Oral Surgeon
    (9, 10, 0, 'in_progress', 'Tooth Pain — URG', 4),
    (16, 11, 30, 'pending', 'Surgical Review', 4),
]

# (patient_idx, doctor_idx, status, priority) — status matches frontend OPD kanban filters
# Each patient appears at most once in the seeded queue board for the entire day (all chairs).
TODAY_QUEUE = [
    (0, 0, 'done', 'normal'),
    (10, 0, 'waiting', 'normal'),
    (4, 0, 'in-consultation', 'urgent'),
    (2, 1, 'done', 'normal'),
    (11, 1, 'in-consultation', 'normal'),
    (8, 1, 'waiting', 'normal'),
    (12, 2, 'in-consultation', 'normal'),
    (5, 2, 'waiting', 'normal'),
    (14, 2, 'waiting', 'urgent'),
    (6, 3, 'in-consultation', 'normal'),
    (13, 3, 'waiting', 'normal'),
    (15, 3, 'waiting', 'emergency'),
    (9, 4, 'in-consultation', 'urgent'),
    (16, 4, 'waiting', 'urgent'),
]


def _is_seeded(session: Session) -> bool:
    row = session.query(SystemSetting).filter_by(key=SEED_MARKER).first()
    return bool(row and row.value.get('done'))


def _mark_seeded(session: Session):
    row = session.query(SystemSetting).filter_by(key=SEED_MARKER).first()
    if row:
        row.value = {'done': True, 'version': 3}
    else:
        session.add(SystemSetting(key=SEED_MARKER, value={'done': True, 'version': 3}))


def _get_demo_doctors(session: Session):
    doctors = []
    for email in DEMO_DOCTOR_EMAILS:
        doc = session.query(User).filter_by(email=email).first()
        if doc:
            doctors.append(doc)
    return doctors


def _sync_doctor_consultation_fees(session: Session, doctors: list):
    """Ensure each demo dentist has a consultation fee in billing_config."""
    setting = session.query(SystemSetting).filter_by(key='billing_config').first()
    if not setting or not setting.value:
        return
    cfg = dict(setting.value)
    fees = dict(cfg.get('doctor_fees') or {})
    defaults = [750, 500, 600, 650, 700]
    changed = False
    for i, doc in enumerate(doctors):
        uid = str(doc.id)
        if uid not in fees:
            fees[uid] = defaults[i % len(defaults)]
            changed = True
    if changed:
        cfg['doctor_fees'] = fees
        setting.value = cfg
        logger.info('  Billing: consultation fees set for %d dentists', len(doctors))


def _demo_doctor_ids(doctors: list) -> set:
    return {str(d.id) for d in doctors}


def _prune_daily_overrides(overrides: dict, cap: int) -> dict:
    """Drop override rows pointing at chairs beyond the configured cap."""
    if not overrides:
        return {}
    out = {}
    for day_key, ros in overrides.items():
        pruned = []
        for r in ros or []:
            if not r or not r.get('doctor_id'):
                continue
            ch = int(r.get('chair') or 0)
            if 1 <= ch <= cap:
                pruned.append(dict(r))
        if pruned:
            out[str(day_key)] = pruned
    return out


def _repair_default_roster_for_cap(roster_raw: list, doctors: list, cap: int) -> list:
    """Keep roster within 1..cap; fill empty chairs from demo dentists without increasing chair_count."""
    by_chair: dict[int, dict] = {}
    used_docs: set[str] = set()
    for r in roster_raw or []:
        uid = str(r.get('doctor_id') or '')
        try:
            ch = int(r.get('chair') or 0)
        except (TypeError, ValueError):
            continue
        if not uid or not (1 <= ch <= cap):
            continue
        if ch not in by_chair and uid not in used_docs:
            by_chair[ch] = {
                'chair': ch,
                'doctor_id': uid,
                'shift': (r.get('shift') or 'full').lower(),
            }
            used_docs.add(uid)

    demo_order = [str(d.id) for d in doctors]

    def _next_unused_doctor():
        for did in demo_order:
            if did not in used_docs:
                return did
        return None

    for chair in range(1, cap + 1):
        if chair in by_chair:
            continue
        did = _next_unused_doctor()
        if did is None:
            break
        by_chair[chair] = {'chair': chair, 'doctor_id': did, 'shift': 'full'}
        used_docs.add(did)

    return [by_chair[ch] for ch in sorted(by_chair) if ch <= cap]


def _migrate_legacy_wide_demo_chairs(cfg: dict, doctors: list, default_chairs: int) -> bool:
    """
    Older seeds inflated chair_count to dentist headcount (5 chairs for 5 demo dentists).
    Product default uses fewer physical chairs; shrink 5-/6-chair demo wiring only — never strips
    rosters that include non-demo clinicians (locum/off-catalog accounts).
    """
    cc = max(1, min(12, int(cfg.get('chair_count') or default_chairs)))
    if not (default_chairs < cc <= 6):
        return False

    roster = cfg.get('default_roster') or []
    roster_ids = {str(r.get('doctor_id')) for r in roster if r.get('doctor_id')}
    demo_ids = _demo_doctor_ids(doctors)

    if roster_ids and demo_ids and not roster_ids.issubset(demo_ids):
        return False

    cfg['chair_count'] = default_chairs
    cfg['default_roster'] = [
        {'chair': i + 1, 'doctor_id': str(doc.id), 'shift': 'full'}
        for i, doc in enumerate(doctors[:default_chairs])
    ]
    cfg['daily_overrides'] = _prune_daily_overrides(cfg.get('daily_overrides') or {}, default_chairs)
    logger.info(
        '  OPD chairs: migrated legacy chair_count=%s to demo default %s',
        cc,
        default_chairs,
    )
    return True


def _ensure_opd_chair_config(session: Session, doctors: list):
    """Persist demo OPD chairs. Never bumps chair_count to dentist headcount (extra dentists remain unassigned)."""
    from services.opd_chair_service import OPD_CHAIR_CONFIG_KEY, save_opd_chair_config

    default_chairs = 4
    empty_overrides: dict = {}
    roster_new = [
        {'chair': i + 1, 'doctor_id': str(doc.id), 'shift': 'full'}
        for i, doc in enumerate(doctors[:default_chairs])
    ]

    if not doctors:
        if not session.query(SystemSetting).filter_by(key=OPD_CHAIR_CONFIG_KEY).first():
            save_opd_chair_config(session, {
                'chair_count': default_chairs,
                'default_roster': [],
                'daily_overrides': empty_overrides,
            })
        return

    existing = session.query(SystemSetting).filter_by(key=OPD_CHAIR_CONFIG_KEY).first()
    if existing and existing.value:
        cfg = dict(existing.value)
        _migrate_legacy_wide_demo_chairs(cfg, doctors, default_chairs)
        cc = max(1, min(12, int(cfg.get('chair_count') or default_chairs)))
        roster_in = cfg.get('default_roster') or roster_new
        cfg['chair_count'] = cc
        cfg['default_roster'] = _repair_default_roster_for_cap(roster_in, doctors, cc)
        cfg['daily_overrides'] = _prune_daily_overrides(cfg.get('daily_overrides') or {}, cc)
        existing.value = cfg
        return

    save_opd_chair_config(session, {
        'chair_count': default_chairs,
        'default_roster': roster_new,
        'daily_overrides': empty_overrides,
    })


def _ensure_billing_config(session: Session):
    if session.query(SystemSetting).filter_by(key='billing_config').first():
        return
    session.add(SystemSetting(key='billing_config', value={
        'default_doctor_fee': 500,
        'default_lab_rate': 350,
        'medicine_default': 200,
        'lab_rates': [
            {'name': 'Intraoral X-Ray (IOPA)', 'cost': 250},
            {'name': 'OPG (Panoramic)', 'cost': 900},
            {'name': 'CBCT (Limited Field)', 'cost': 3500},
        ],
        'operation_costs': [
            {'id': 'dental-consultation', 'name': 'Dental Consultation', 'cost': 500, 'category': 'consultation', 'active': True},
            {'id': 'scaling-polishing', 'name': 'Scaling & Polishing', 'cost': 3500, 'category': 'preventive', 'active': True},
            {'id': 'dental-filling-composite', 'name': 'Dental Filling (Composite)', 'cost': 1800, 'category': 'restorative', 'active': True},
            {'id': 'root-canal-treatment-molar', 'name': 'Root Canal Treatment (Molar)', 'cost': 8500, 'category': 'endodontics', 'active': True},
            {'id': 'crown-zirconia-ceramic', 'name': 'Crown (Zirconia / Ceramic)', 'cost': 15000, 'category': 'prosthodontics', 'active': True},
            {'id': 'tooth-extraction-simple', 'name': 'Tooth Extraction (Simple)', 'cost': 2500, 'category': 'surgery', 'active': True},
            {'id': 'dental-implant-single', 'name': 'Dental Implant (Single)', 'cost': 35000, 'category': 'implantology', 'active': True},
        ],
    }))


def _get_or_create_patient(session, tenant, role, data: dict) -> User:
    email = data.get('email')
    existing = session.query(User).filter_by(email=email).first() if email else None
    if not existing and data.get('patient_id'):
        prof = session.query(PatientProfile).filter_by(patient_id=data['patient_id']).first()
        if prof:
            existing = session.query(User).filter_by(id=prof.user_id).first()

    if not existing:
        from services.patient_identity import find_active_patient_with_same_phone
        dup_phone = find_active_patient_with_same_phone(session, data.get('phone'))
        if dup_phone:
            existing = dup_phone

    if existing:
        existing.full_name = data['full_name']
        existing.phone = data.get('phone')
        existing.is_active = True
        existing.tenant_id = tenant.id if tenant else None
        existing.set_password('patient123')
        return existing

    user = User(
        email=email,
        full_name=data['full_name'],
        phone=data.get('phone'),
        role_id=role.id,
        tenant_id=tenant.id if tenant else None,
        is_active=True,
    )
    user.set_password('patient123')
    session.add(user)
    session.flush()

    session.add(PatientProfile(
        user_id=user.id,
        patient_id=data.get('patient_id', f'PAT-{uuid.uuid4().hex[:8].upper()}'),
        date_of_birth=data.get('dob'),
        gender=data.get('gender', ''),
        blood_group=data.get('blood_group', ''),
        emergency_contact=data.get('phone', ''),
    ))
    return user


def _seed_beds(session: Session) -> dict:
    """Create beds per ward if none exist. Returns ward_code -> [Bed]."""
    ward_beds = {}
    wards = session.query(Ward).filter_by(is_active=True).all()
    for ward in wards:
        existing = session.query(Bed).filter_by(ward_id=ward.id).count()
        if existing > 0:
            ward_beds[ward.ward_code] = session.query(Bed).filter_by(ward_id=ward.id).all()
            continue

        beds = []
        count = max(ward.total_beds, 4)
        prefix = ward.ward_code.replace('WARD_', '').replace('_', '')[:4]
        for i in range(1, count + 1):
            bed = Bed(
                id=uuid.uuid4(),
                ward_id=ward.id,
                bed_number=f'{prefix}-{i:02d}',
                status='available',
            )
            session.add(bed)
            beds.append(bed)
        session.flush()
        ward_beds[ward.ward_code] = beds
        logger.info('  Beds: %d in %s', len(beds), ward.name)
    return ward_beds


def _clear_today_front_desk(session: Session):
    today = date.today()
    session.query(QueueEntry).filter(QueueEntry.date == today).delete(synchronize_session=False)
    session.query(Appointment).filter(
        Appointment.date == today,
        Appointment.created_by == 'seed',
    ).delete(synchronize_session=False)


def _seed_appointments(session, patients, doctors, today):
    if not doctors:
        return
    billing = BillingService()
    created = 0
    skipped = 0
    from services.appointment_service import patient_same_day_appointment_conflict
    from services.dental_domain import (
        infer_booking_urgency_from_service_name,
        is_non_clinical_visit,
        normalize_booking_service,
    )
    for row in TODAY_APPOINTMENTS:
        visit_category = 'clinical'
        if len(row) == 7:
            idx, hour, minute, status, service, doc_idx, visit_category = row
        else:
            idx, hour, minute, status, service, doc_idx = row
        patient = patients[idx % len(patients)]
        doctor = doctors[doc_idx % len(doctors)]
        if patient_same_day_appointment_conflict(session, patient.id, today):
            skipped += 1
            continue
        service = normalize_booking_service(visit_category, service)
        exists = session.query(Appointment).filter_by(
            patient_id=patient.id,
            doctor_id=doctor.id,
            date=today,
            start_time=time(hour, minute),
        ).first()
        if exists:
            skipped += 1
            continue
        appt = Appointment(
            id=uuid.uuid4(),
            patient_id=patient.id,
            doctor_id=doctor.id,
            service_name=service,
            visit_category=visit_category,
            booking_urgency=infer_booking_urgency_from_service_name(service),
            date=today,
            start_time=time(hour, minute),
            end_time=time(hour, minute + 25) if minute < 35 else time(hour + 1, (minute + 25) % 60),
            status=status,
            notes=f'Dental visit — {service}' if visit_category == 'clinical' else f'Meeting — {service}',
            created_by='seed',
            is_active=(status != 'cancelled'),
        )
        session.add(appt)
        session.flush()
        if status == 'completed' and not is_non_clinical_visit(visit_category):
            billing.create_opd_bill(appt, session, doctor_name=doctor.full_name)
        created += 1

    tomorrow = today + timedelta(days=1)
    yesterday = today - timedelta(days=1)
    for i, patient in enumerate(patients[:8]):
        doc = doctors[i % len(doctors)]
        if not session.query(Appointment).filter_by(
            patient_id=patient.id, doctor_id=doc.id, date=tomorrow, start_time=time(9 + (i % 4), 0),
        ).first():
            session.add(Appointment(
                patient_id=patient.id, doctor_id=doc.id,
                date=tomorrow, start_time=time(9 + (i % 4), 0),
                service_name='Scheduled Consultation',
                booking_urgency='casual',
                status='confirmed',
                created_by='seed', is_active=True,
            ))
        if not session.query(Appointment).filter_by(
            patient_id=patient.id, doctor_id=doc.id, date=yesterday, start_time=time(10 + (i % 4), 0),
        ).first():
            y_appt = Appointment(
                patient_id=patient.id, doctor_id=doc.id,
                date=yesterday, start_time=time(10 + (i % 4), 0),
                service_name='General Consultation',
                booking_urgency='casual',
                status='completed',
                created_by='seed', is_active=True,
            )
            session.add(y_appt)
            session.flush()
            billing.create_opd_bill(y_appt, session, doctor_name=doc.full_name)

    logger.info('  Appointments: %d today (%d skipped dup), spread across %d dentists',
                created, skipped, len(doctors))


def _seed_queue(session, patients, doctors, today):
    if not doctors:
        return
    token = 1
    queued_patients: set = set()
    for idx, doc_idx, status, priority in TODAY_QUEUE:
        patient = patients[idx % len(patients)]
        if patient.id in queued_patients:
            logger.warning('  OPD queue: skipping duplicate seed row for patient %s', patient.id)
            continue
        queued_patients.add(patient.id)
        doctor = doctors[doc_idx % len(doctors)]
        session.add(QueueEntry(
            token_number=token,
            patient_id=patient.id,
            doctor_id=doctor.id,
            status=status,
            priority=priority,
            date=today,
        ))
        token += 1
    session.flush()
    logger.info('  OPD queue: %d tokens across %d dentists', token - 1, len(doctors))


def _create_admission(session, patient, doctor, frontdesk, ward, bed, adm_type, reason,
                      admitted_days_ago=0, discharge=False):
    """Create admission + IPD bill; optionally discharge."""
    billing = BillingService()
    adm_date = datetime.now(timezone.utc) - timedelta(days=admitted_days_ago)
    today_str = adm_date.strftime('%Y%m%d')
    count = session.query(Admission).filter(
        Admission.admission_number.like(f'ADM-{today_str}-%')
    ).count()
    adm_number = f'ADM-{today_str}-{count + 1:03d}'

    admission = Admission(
        id=uuid.uuid4(),
        admission_number=adm_number,
        patient_id=patient.id,
        admitted_by=frontdesk.id,
        doctor_id=doctor.id,
        ward_id=ward.id,
        bed_id=bed.id,
        admission_date=adm_date,
        admission_type=adm_type,
        admission_reason=reason,
        status='admitted',
        notes='Seeded IPD admission',
    )
    session.add(admission)
    session.flush()

    invoice = billing.create_admission_bill(admission, ward, session)
    admission.invoice_id = invoice.id

    bed.status = 'occupied'
    bed.current_patient_id = patient.id
    pp = session.query(PatientProfile).filter_by(user_id=patient.id).first()
    if pp:
        pp.current_admission_id = admission.id
        pp.bed_number = bed.bed_number

    if discharge:
        billing.apply_daily_ward_charges(admission, session)
        admission.status = 'discharged'
        admission.discharge_date = datetime.now(timezone.utc)
        bed.status = 'available'
        bed.current_patient_id = None
        if pp:
            pp.current_admission_id = None
            pp.bed_number = None
        inv = session.query(Invoice).filter_by(id=invoice.id).first()
        if inv:
            billing._recalculate(inv, session)

    return admission, invoice


def _seed_admissions(session, patients, doctor, frontdesk, ward_beds):
    gen_beds = ward_beds.get('WARD_GEN', [])
    icu_beds = ward_beds.get('ICU', [])
    emrg_beds = ward_beds.get('EMRG', [])
    gen_ward = session.query(Ward).filter_by(ward_code='WARD_GEN').first()
    icu_ward = session.query(Ward).filter_by(ward_code='ICU').first()
    emrg_ward = session.query(Ward).filter_by(ward_code='EMRG').first()

    if not (gen_ward and icu_ward and emrg_ward):
        logger.warning('  Admissions skipped — wards missing')
        return

    # Currently admitted (prefer PAT-IPD-* profiles)
    ipd_patients = [
        p for p in patients
        if p.patient_profile and (p.patient_profile.patient_id or '').startswith('PAT-IPD')
    ]
    if len(ipd_patients) < 2:
        ipd_patients = patients[-2:]

    avail_gen = next((b for b in gen_beds if b.status == 'available'), None)
    avail_emrg = next((b for b in emrg_beds if b.status == 'available'), None)
    if avail_gen:
        _create_admission(
            session, ipd_patients[0], doctor, frontdesk, gen_ward, avail_gen,
            'elective', 'Pneumonia — observation', admitted_days_ago=2,
        )
    if avail_emrg:
        _create_admission(
            session, ipd_patients[1], doctor, frontdesk, emrg_ward, avail_emrg,
            'emergency', 'Chest pain — rule out MI', admitted_days_ago=0,
        )

  # Discharged patient (3-day stay, fully billed)
    avail_icu = next((b for b in icu_beds if b.status == 'available'), None)
    if avail_icu and len(patients) > 2:
        _, inv = _create_admission(
            session, patients[2], doctor, frontdesk, icu_ward, avail_icu,
            'emergency', 'Post-operative ICU monitoring',
            admitted_days_ago=5, discharge=True,
        )
        # Partial payment on discharged bill
        session.add(Payment(
            id=uuid.uuid4(),
            invoice_id=inv.id,
            amount=min(5000.0, inv.total * 0.6),
            method='upi',
            reference='UPI-SEED-001',
            notes='Advance payment at discharge',
        ))
        inv.status = 'partial'

    logger.info('  Admissions: active + discharged seeded')


def _seed_extra_billing(session, patients, frontdesk, doctor):
    """Manual invoices, lab/procedure line items, paid & unpaid samples."""
    billing = BillingService()
    today = date.today()
    # Back-date so today's primary OPD visit bill (visit/bill-status) stays unambiguous vs demo extras
    seeded_inv_at = datetime.now(timezone.utc) - timedelta(days=1)

    # Unpaid OPD invoice with extra lab line item (dental-aligned; not counted as today's visit bill)
    p = patients[3]
    inv_unpaid = Invoice(
        id=uuid.uuid4(),
        patient_id=p.id,
        created_by=frontdesk.id,
        invoice_number=f'INV-SEED-{uuid.uuid4().hex[:6].upper()}',
        invoice_type='opd',
        service_code='OPD_MISC',
        description='OPD — lab & procedure bundle',
        amount=0, total=0, status='unpaid',
        due_date=today + timedelta(days=7),
    )
    session.add(inv_unpaid)
    session.flush()
    inv_unpaid.created_at = seeded_inv_at
    inv_unpaid.updated_at = seeded_inv_at
    for desc, ctype, price in [
        ('Intraoral X-Ray (IOPA)', 'lab', 250),
        ('OPG (Panoramic)', 'lab', 900),
        ('Scaling & Polishing', 'procedure', 3500),
    ]:
        session.add(InvoiceLineItem(
            invoice_id=inv_unpaid.id,
            charge_type=ctype,
            description=desc,
            quantity=1.0,
            unit_price=price,
            amount=price,
            reference_id=f'SEED-{uuid.uuid4().hex[:8]}',
            date=today,
        ))
    billing._recalculate(inv_unpaid, session)

    # Fully paid invoice (yesterday — avoids phantom "today" double-OPD for demo patients)
    p2 = patients[4]
    inv_paid = Invoice(
        id=uuid.uuid4(),
        patient_id=p2.id,
        created_by=frontdesk.id,
        invoice_number=f'INV-SEED-{uuid.uuid4().hex[:6].upper()}',
        invoice_type='opd',
        description='OPD — paid in full',
        amount=500, total=500, status='paid',
    )
    session.add(inv_paid)
    session.flush()
    inv_paid.created_at = seeded_inv_at
    inv_paid.updated_at = seeded_inv_at
    session.add(InvoiceLineItem(
        invoice_id=inv_paid.id,
        charge_type='consultation',
        description='Walk-in consultation',
        quantity=1, unit_price=500, amount=500,
        reference_id=f'SEED-PAID-{uuid.uuid4().hex[:6]}',
        date=today,
    ))
    session.add(Payment(
        id=uuid.uuid4(),
        invoice_id=inv_paid.id,
        amount=500,
        method='cash',
        reference='CASH-SEED-001',
    ))

    logger.info('  Billing: extra invoices + payments')


def seed_front_desk_data(session: Session, force: bool = False):
    """Seed front desk operational data. Idempotent unless force=True."""
    _ensure_billing_config(session)

    doctors = _get_demo_doctors(session)
    if doctors:
        _sync_doctor_consultation_fees(session, doctors)
        _ensure_opd_chair_config(session, doctors)

    if not force and _is_seeded(session):
        session.commit()
        logger.info(
            'Front desk demo data already seeded — fees synced (use --force to rebuild queue/appts)',
        )
        return

    tenant = session.query(Tenant).filter_by(slug='main-hospital').first()
    patient_role = session.query(Role).filter_by(key='patient').first()
    primary_doctor = doctors[0] if doctors else session.query(User).filter_by(email='doctor@hospital.com').first()
    frontdesk = session.query(User).filter_by(email='frontdesk@hospital.com').first()

    if not all([patient_role, primary_doctor, frontdesk]):
        logger.warning('Front desk seed skipped — run seed_demo_users first')
        return

    if force:
        _clear_today_front_desk(session)

    # Patients
    patients = []
    demo_patient = session.query(User).filter_by(email='patient@hospital.com').first()
    if demo_patient:
        patients.append(demo_patient)

    for pdata in EXTRA_PATIENTS:
        patients.append(_get_or_create_patient(session, tenant, patient_role, pdata))
    session.flush()
    logger.info('  Patients: %d total for front desk', len(patients))

    # Appointments & queue (today) — spread across all demo dentists
    _seed_appointments(session, patients, doctors, date.today())
    _seed_queue(session, patients, doctors, date.today())

    # IPD / wards disabled for dental clinic product

    # Extra OPD billing scenarios
    _seed_extra_billing(session, patients, frontdesk, primary_doctor)

    _mark_seeded(session)
    session.commit()
    logger.info('Front desk demo data seeded successfully (%d dentists, %d queue tokens today)',
                len(doctors), len(TODAY_QUEUE))


def seed(force: bool = False):
    init_db()
    Session = get_session_factory()
    with Session() as s:
        seed_front_desk_data(s, force=force)
    print('\nFront desk seed complete.')
    print('  Login: frontdesk@hospital.com / frontdesk123')
    print('  OPD queue: patients spread across seeded dentist queues (use --force to rebuild today\'s queue)')
    print('  Dashboard: http://localhost:3001/frontdesk-dashboard')


if __name__ == '__main__':
    logging.basicConfig(level=logging.INFO)
    force_flag = '--force' in sys.argv
    seed(force=force_flag)
