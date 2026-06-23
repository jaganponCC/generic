# seed_demo_users.py — Create/update demo users for all 11 roles
# Run: python db/seeds/seed_demo_users.py

import logging
import sys
import os
import uuid

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

from sqlalchemy.orm import Session

from db import get_session_factory, init_db
from db.models.user import User
from db.models.role import Role
from db.models.tenant import Tenant
from db.models.doctor_profile import DoctorProfile
from db.models.nurse_profile import NurseProfile
from db.models.staff_profile import StaffProfile
from db.models.patient import PatientProfile
from db.models.vendor_profile import VendorProfile

logger = logging.getLogger(__name__)

# One demo account per role — passwords reset on every seed run
DEMO_USERS = [
    {
        'role': 'system_admin',
        'full_name': 'Dr. Khincha',
        'email': 'admin@hospital.com',
        'password': 'admin123',
        'phone': '9000000001',
        'profile': {
            'specialization': 'Chief Dentist & Clinic Director',
            'department': 'General Dentistry',
            'license_number': 'LIC-CHIEF-001',
        },
    },
    {
        'role': 'hospital_manager',
        'full_name': 'John Manager',
        'email': 'manager@hospital.com',
        'password': 'manager123',
        'phone': '9000000002',
        'profile': {'employee_id': 'EMP-MGR-001', 'department': 'Administration'},
    },
    {
        'role': 'doctor',
        'full_name': 'Sarah Smith',
        'email': 'doctor@hospital.com',
        'password': 'doctor123',
        'phone': '9000000003',
        'profile': {'specialization': 'General Dentist', 'department': 'General Dentistry', 'license_number': 'LIC-DEMO-001'},
    },
    {
        'role': 'doctor',
        'full_name': 'Arjun Mehta',
        'email': 'doctor2@hospital.com',
        'password': 'doctor123',
        'phone': '9000000012',
        'profile': {'specialization': 'Endodontist', 'department': 'Endodontics', 'license_number': 'LIC-DEMO-002'},
    },
    {
        'role': 'doctor',
        'full_name': 'Priya Nair',
        'email': 'doctor3@hospital.com',
        'password': 'doctor123',
        'phone': '9000000013',
        'profile': {'specialization': 'Orthodontist', 'department': 'Orthodontics', 'license_number': 'LIC-DEMO-003'},
    },
    {
        'role': 'doctor',
        'full_name': 'Vikram Rao',
        'email': 'doctor4@hospital.com',
        'password': 'doctor123',
        'phone': '9000000014',
        'profile': {'specialization': 'Oral & Maxillofacial Surgeon', 'department': 'Oral Surgery', 'license_number': 'LIC-DEMO-004'},
    },
    {
        'role': 'head_nurse',
        'full_name': 'Sister Radha',
        'email': 'headnurse@hospital.com',
        'password': 'Nurse@123',
        'phone': '9000000010',
        'profile': {'employee_id': 'EMP-HN-001', 'department': 'General Ward', 'shift': 'Day'},
    },
    {
        'role': 'nurse',
        'full_name': 'Nurse Priya',
        'email': 'nurse@hospital.com',
        'password': 'nurse123',
        'phone': '9000000004',
        'profile': {'employee_id': 'EMP-NURSE-001', 'department': 'General Ward', 'shift': 'Day'},
    },
    {
        'role': 'lab_incharge',
        'full_name': 'Lab Incharge Anita',
        'email': 'labincharge@hospital.com',
        'password': 'labincharge123',
        'phone': '9000000011',
        'profile': {'employee_id': 'EMP-LAB-IN-001', 'department': 'Pathology'},
    },
    {
        'role': 'lab_technician',
        'full_name': 'Lab Tech Ravi',
        'email': 'lab@hospital.com',
        'password': 'lab123',
        'phone': '9000000005',
        'profile': {'employee_id': 'EMP-LAB-001', 'department': 'Pathology'},
    },
    {
        'role': 'pharmacist',
        'full_name': 'Pharmacist Meena',
        'email': 'pharmacy@hospital.com',
        'password': 'pharmacy123',
        'phone': '9000000006',
        'profile': {'employee_id': 'EMP-PHARM-001', 'license_number': 'PHARM-LIC-001', 'department': 'Pharmacy'},
    },
    {
        'role': 'front_desk',
        'full_name': 'Front Desk Ali',
        'email': 'frontdesk@hospital.com',
        'password': 'frontdesk123',
        'phone': '9000000007',
        'profile': {'employee_id': 'EMP-FD-001', 'desk_location': 'Main Lobby'},
    },
    {
        'role': 'patient',
        'full_name': 'Patient Demo',
        'email': 'patient@hospital.com',
        'password': 'patient123',
        'phone': '9000000008',
        'profile': {
            'patient_id': 'PAT-DEMO-001',
            'gender': 'Male',
            'blood_group': 'O+',
            'emergency_contact': '9000000099',
        },
    },
    {
        'role': 'vendor',
        'full_name': 'Vendor Corp',
        'email': 'vendor@hospital.com',
        'password': 'vendor123',
        'phone': '9000000009',
        'profile': {'company_name': 'Demo Medical Supplies', 'gst_number': 'GSTIN000000'},
    },
]


def _ensure_tenant(session: Session) -> Tenant:
    tenant = session.query(Tenant).filter_by(slug='main-hospital').first()
    if tenant:
        return tenant
    tenant = Tenant(
        name='Main Hospital',
        slug='main-hospital',
        email='admin@hospital.com',
        is_active=True,
    )
    session.add(tenant)
    session.flush()
    return tenant


def _attach_profile(session: Session, user: User, role_key: str, profile_data: dict):
    clinical_profile = profile_data.get('specialization') or profile_data.get('license_number')
    if role_key == 'doctor' or (role_key == 'system_admin' and clinical_profile):
        if not user.doctor_profile:
            session.add(DoctorProfile(
                user_id=user.id,
                specialization=profile_data.get('specialization', 'General Dentist'),
                department=profile_data.get('department', 'General Dentistry'),
                license_number=profile_data.get('license_number', ''),
            ))
        else:
            prof = user.doctor_profile
            if profile_data.get('specialization'):
                prof.specialization = profile_data['specialization']
            if profile_data.get('department'):
                prof.department = profile_data['department']
            if profile_data.get('license_number'):
                prof.license_number = profile_data['license_number']
    elif role_key in ('nurse', 'head_nurse') and not user.nurse_profile:
        session.add(NurseProfile(
            user_id=user.id,
            employee_id=profile_data.get('employee_id', f'EMP-{uuid.uuid4().hex[:6].upper()}'),
            department=profile_data.get('department', ''),
            shift=profile_data.get('shift', 'Day'),
            is_available=True,
        ))
    elif role_key in ('hospital_manager', 'lab_technician', 'lab_incharge', 'pharmacist', 'front_desk') and not user.staff_profile:
        session.add(StaffProfile(
            user_id=user.id,
            employee_id=profile_data.get('employee_id', f'EMP-{uuid.uuid4().hex[:6].upper()}'),
            department=profile_data.get('department', ''),
            license_number=profile_data.get('license_number', ''),
            desk_location=profile_data.get('desk_location', ''),
        ))
    elif role_key == 'patient' and not user.patient_profile:
        session.add(PatientProfile(
            user_id=user.id,
            patient_id=profile_data.get('patient_id', f'PAT-{uuid.uuid4().hex[:8].upper()}'),
            gender=profile_data.get('gender', ''),
            blood_group=profile_data.get('blood_group', ''),
            emergency_contact=profile_data.get('emergency_contact', ''),
        ))
    elif role_key == 'vendor' and not user.vendor_profile:
        session.add(VendorProfile(
            user_id=user.id,
            company_name=profile_data.get('company_name', 'Demo Vendor'),
        ))


def seed_demo_users(session: Session):
    """Create or update demo users for every role. Safe to run multiple times."""
    tenant = _ensure_tenant(session)

    for u_data in DEMO_USERS:
        role_key = u_data['role']
        email = u_data['email']

        role = session.query(Role).filter_by(key=role_key).first()
        if not role:
            logger.warning('SKIP %s — role "%s" not found (run seed_roles first)', email, role_key)
            continue

        existing = session.query(User).filter_by(email=email).first()
        if existing:
            existing.full_name = u_data['full_name']
            existing.phone = u_data.get('phone')
            existing.role_id = role.id
            existing.is_active = True
            existing.tenant_id = None if role_key == 'system_admin' else tenant.id
            existing.set_password(u_data['password'])
            _attach_profile(session, existing, role_key, u_data.get('profile', {}))
            logger.info('UPDATE %s (%s)', email, role_key)
            continue

        user = User(
            full_name=u_data['full_name'],
            email=email,
            phone=u_data.get('phone'),
            role_id=role.id,
            tenant_id=None if role_key == 'system_admin' else tenant.id,
            is_active=True,
        )
        user.set_password(u_data['password'])
        session.add(user)
        session.flush()
        _attach_profile(session, user, role_key, u_data.get('profile', {}))
        logger.info('CREATED %s (%s)', email, role_key)

    session.commit()
    logger.info('Seeded %d demo users', len(DEMO_USERS))


def seed():
    init_db()
    Session = get_session_factory()
    with Session() as s:
        seed_demo_users(s)
    print('\nDemo user seed complete. Credentials:')
    for u in DEMO_USERS:
        print(f"  {u['role']:20s}  {u['email']:30s}  {u['password']}")
    print('\nAdditional dentists (same password doctor123):')
    for u in DEMO_USERS:
        if u['role'] == 'doctor' and u['email'] != 'doctor@hospital.com':
            print(f"  {u['full_name']:22s}  {u['email']:30s}  {u['profile'].get('specialization', '')}")


if __name__ == '__main__':
    logging.basicConfig(level=logging.INFO)
    seed()
