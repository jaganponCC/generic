import sys
import uuid
from datetime import datetime

# Add the backend directory to Python path if necessary
sys.path.append('/app')

from db import get_session_factory
from db.models.user import User
from db.models.tenant import Tenant
from db.models.department import Department, Specialization, STANDARD_DEPARTMENTS

def seed_data():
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
            print(f"Created tenant: {tenant.name} ({tenant.id})")
        else:
            print(f"Tenant already exists: {tenant.name} ({tenant.id})")
            
        # 2. Map manager@hospital.com to this tenant
        manager = session.query(User).filter_by(email="manager@hospital.com").first()
        if manager and not manager.tenant_id:
            manager.tenant_id = tenant.id
            session.commit()
            print("Mapped manager@hospital.com to Main Hospital tenant.")
            
        # 3. Seed Departments and Specializations
        # List of common specializations for top departments
        specs_map = {
            "Cardiology": ["Interventional Cardiology", "Pediatric Cardiology", "Electrophysiology"],
            "Neurology": ["Stroke Neurology", "Epilepsy", "Neuro-oncology"],
            "Pediatrics": ["Neonatology", "Pediatric Surgery", "Pediatric Infectious Disease"],
            "Orthopedics": ["Sports Medicine", "Joint Replacement", "Spine Surgery"],
            "Oncology": ["Medical Oncology", "Surgical Oncology", "Radiation Oncology"],
            "Emergency Medicine": ["Trauma Care", "Toxicology"],
            "Pathology & Laboratory": ["Clinical Pathology", "Microbiology"]
        }
        
        for dept_data in STANDARD_DEPARTMENTS:
            dept = session.query(Department).filter_by(tenant_id=tenant.id, name=dept_data['name']).first()
            if not dept:
                dept = Department(
                    id=uuid.uuid4(),
                    tenant_id=tenant.id,
                    name=dept_data['name'],
                    code=dept_data.get('code'),
                    is_active=True,
                    is_custom=False
                )
                session.add(dept)
                session.commit()
                print(f"Added department: {dept.name}")
            
            # Add specializations if they exist for this department
            if dept.name in specs_map:
                for spec_name in specs_map[dept.name]:
                    spec = session.query(Specialization).filter_by(tenant_id=tenant.id, department_id=dept.id, name=spec_name).first()
                    if not spec:
                        spec = Specialization(
                            id=uuid.uuid4(),
                            tenant_id=tenant.id,
                            department_id=dept.id,
                            name=spec_name,
                            is_active=True
                        )
                        session.add(spec)
                        session.commit()
                        print(f"  Added specialization: {spec.name} to {dept.name}")
                        
        print("Seeding completed successfully.")
    except Exception as e:
        session.rollback()
        print(f"Error seeding database: {e}")
    finally:
        session.close()

if __name__ == '__main__':
    seed_data()
