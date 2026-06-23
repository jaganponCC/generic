import sys
import uuid
from datetime import datetime

# Add the backend directory to Python path
sys.path.append('/app')

from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.tenant import Tenant
from db.models.doctor_profile import DoctorProfile
from db.models.nurse_profile import NurseProfile
from db.models.staff_profile import StaffProfile
from db.models.patient import PatientProfile

def seed_users():
    session = get_session_factory()()
    try:
        # 1. Ensure Tenant exists
        tenant = session.query(Tenant).filter_by(name="Main Hospital").first()
        if not tenant:
            tenant = Tenant(
                id=uuid.uuid4(),
                name="Main Hospital",
                slug="main-hospital",
                email="admin@hospital.com",
                is_active=True
            )
            session.add(tenant)
            session.commit()
            print(f"Created tenant: {tenant.name}")
        
        users_to_create = [
            ('admin@hospital.com', 'admin123', 'System Administrator', 'system_admin'),
            ('manager@hospital.com', 'manager123', 'John Manager', 'hospital_manager'),
            ('doctor@hospital.com', 'doctor123', 'Dr. Sarah Smith', 'doctor'),
            ('headnurse@hospital.com', 'Nurse@123', 'Sister Radha', 'head_nurse'),
            ('nurse@hospital.com', 'nurse123', 'Nurse Priya', 'nurse'),
            ('labincharge@hospital.com', 'labincharge123', 'Lab Incharge Anita', 'lab_incharge'),
            ('lab@hospital.com', 'lab123', 'Lab Tech Ravi', 'lab_technician'),
            ('pharmacy@hospital.com', 'pharmacy123', 'Pharmacist Meena', 'pharmacist'),
            ('frontdesk@hospital.com', 'frontdesk123', 'Front Desk Ali', 'front_desk'),
            ('patient@hospital.com', 'patient123', 'Patient Demo', 'patient'),
            ('vendor@hospital.com', 'vendor123', 'Vendor Corp', 'vendor'),
        ]
        
        for email, password, full_name, role_key in users_to_create:
            # Check if user already exists
            user = session.query(User).filter_by(email=email).first()
            if not user:
                role = session.query(Role).filter_by(key=role_key).first()
                if not role:
                    print(f"Role {role_key} not found, skipping user {email}")
                    continue
                
                user = User(
                    id=uuid.uuid4(),
                    email=email,
                    full_name=full_name,
                    role_id=role.id,
                    tenant_id=tenant.id if role_key != 'system_admin' else None,
                    is_active=True
                )
                user.set_password(password)
                session.add(user)
                session.flush()
                print(f"Created user: {email} with role {role_key}")
                
                # Create profile extensions
                if role_key == 'doctor':
                    profile = DoctorProfile(
                        user_id=user.id,
                        specialization="General Medicine",
                        license_number="LIC-12345",
                        department="General Medicine"
                    )
                    session.add(profile)
                elif role_key in ['nurse', 'head_nurse']:
                    profile = NurseProfile(
                        user_id=user.id,
                        employee_id="NUR-001" if role_key == 'nurse' else "HN-001",
                        department="General Ward",
                        shift="Day"
                    )
                    session.add(profile)
                elif role_key in ['lab_technician', 'lab_incharge', 'pharmacist', 'front_desk', 'hospital_manager']:
                    profile = StaffProfile(
                        user_id=user.id,
                        employee_id=f"STF-{role_key[:3].upper()}-001",
                        department="Administration"
                    )
                    session.add(profile)
                elif role_key == 'patient':
                    profile = PatientProfile(
                        user_id=user.id,
                        patient_id="PAT-001",
                        date_of_birth=datetime(1990, 1, 1).date(),
                        gender="Male"
                    )
                    session.add(profile)
            else:
                print(f"User {email} already exists")
                # Reset password if it exists to match user request
                user.set_password(password)
                user.tenant_id = tenant.id if role_key != 'system_admin' else None
        
        session.commit()
        print("User seeding completed successfully.")
    except Exception as e:
        session.rollback()
        print(f"Error seeding users: {e}")
    finally:
        session.close()

if __name__ == '__main__':
    seed_users()
