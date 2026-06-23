import sys
import uuid
from datetime import datetime, date, time, timedelta
import random

# Add the backend directory to Python path
sys.path.append('/app')

from db import get_session_factory
from db.models.user import User
from db.models.tenant import Tenant
from db.models.department import Department, Specialization, STANDARD_DEPARTMENTS
from db.models.appointment import Appointment
from db.models.vital_sign import VitalSign
from db.models.invoice import Invoice, Payment
from db.models.inventory import InventoryItem

def seed_sample_data():
    session = get_session_factory()()
    try:
        # 1. Get Tenant
        tenant = session.query(Tenant).filter_by(name="Main Hospital").first()
        if not tenant:
            print("Main Hospital tenant not found. Please run seed_all_users.py first.")
            return

        # 2. Seed Departments
        print("Seeding departments...")
        existing_depts = {d.name: d for d in session.query(Department).filter_by(tenant_id=tenant.id).all()}
        for dept_info in STANDARD_DEPARTMENTS:
            if dept_info['name'] not in existing_depts:
                dept = Department(
                    id=uuid.uuid4(),
                    tenant_id=tenant.id,
                    name=dept_info['name'],
                    code=dept_info['code'],
                    is_active=True
                )
                session.add(dept)
                existing_depts[dept_info['name']] = dept
        session.flush()

        # 3. Seed Specializations
        print("Seeding specializations...")
        common_specs = [
            ('Cardiology', ['Interventional Cardiology', 'Electrophysiology']),
            ('Neurology', ['Neurosurgery', 'Stroke Specialist']),
            ('Pediatrics', ['Neonatology', 'Pediatric Surgery']),
            ('General Medicine', ['Internal Medicine', 'Family Practice']),
        ]
        for dept_name, specs in common_specs:
            dept = existing_depts.get(dept_name)
            if dept:
                for spec_name in specs:
                    exists = session.query(Specialization).filter_by(tenant_id=tenant.id, name=spec_name).first()
                    if not exists:
                        spec = Specialization(
                            id=uuid.uuid4(),
                            tenant_id=tenant.id,
                            department_id=dept.id,
                            name=spec_name,
                            is_active=True
                        )
                        session.add(spec)
        session.flush()

        # 4. Get some users
        doctor = session.query(User).filter_by(email='doctor@hospital.com').first()
        patient = session.query(User).filter_by(email='patient@hospital.com').first()
        frontdesk = session.query(User).filter_by(email='frontdesk@hospital.com').first()
        
        if doctor and patient and frontdesk:
            print("Seeding appointments and vitals...")
            for i in range(5):
                appt_date = date.today() + timedelta(days=i-2)
                appt = Appointment(
                    id=uuid.uuid4(),
                    patient_id=patient.id,
                    doctor_id=doctor.id,
                    date=appt_date,
                    start_time=time(9+i, 0),
                    booking_urgency='urgent' if i == 0 else 'casual',
                    status='completed' if appt_date < date.today() else 'pending',
                    notes="Regular Checkup",
                    is_active=True
                )
                session.add(appt)
                session.flush()
                
                if appt_date < date.today():
                    vital = VitalSign(
                        id=uuid.uuid4(),
                        patient_id=patient.id,
                        recorded_by=doctor.id,
                        temperature=random.uniform(36.5, 38.0),
                        blood_pressure_s=120.0,
                        blood_pressure_d=80.0,
                        heart_rate=72.0,
                        respiratory_rate=16.0,
                        oxygen_saturation=98.0,
                        weight=70.0,
                        notes="Normal vitals"
                    )
                    session.add(vital)
            
            # Seed Invoice
            print("Seeding invoices...")
            invoice = Invoice(
                id=uuid.uuid4(),
                patient_id=patient.id,
                created_by=frontdesk.id,
                invoice_number=f"INV-{random.randint(1000, 9999)}",
                amount=1000.0,
                tax=0.0,
                total=1000.0,
                status='unpaid',
                due_date=date.today() + timedelta(days=7)
            )
            session.add(invoice)

        # 5. Seed Inventory
        print("Seeding inventory...")
        meds = [
            ('Paracetamol', 'Tablet', 500, 5.0),
            ('Amoxicillin', 'Capsule', 200, 15.0),
            ('Ibuprofen', 'Tablet', 300, 8.0),
            ('Insulin', 'Injection', 50, 150.0),
        ]
        for name, unit, qty, price in meds:
            exists = session.query(InventoryItem).filter_by(name=name).first()
            if not exists:
                item = InventoryItem(
                    id=uuid.uuid4(),
                    name=name,
                    category='Medicine',
                    quantity=qty,
                    unit=unit,
                    unit_price=price,
                    reorder_level=20
                )
                session.add(item)

        session.commit()
        print("Sample data seeding completed successfully.")
    except Exception as e:
        session.rollback()
        print(f"Error seeding sample data: {e}")
        import traceback
        traceback.print_exc()
    finally:
        session.close()

if __name__ == '__main__':
    seed_sample_data()
