from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.patient import PatientProfile
import uuid
from datetime import datetime

class PatientService:
    """Handles Patient-related database operations (PostgreSQL)."""
    
    def __init__(self):
        self.Session = get_session_factory()

    def get_patient_by_phone(self, phone):
        """Find a patient by phone (digit-normalized comparison)."""
        from services.patient_identity import find_active_patient_with_same_phone

        with self.Session() as s:
            user = find_active_patient_with_same_phone(s, phone)
            if user:
                return user.to_dict()
            return None

    def is_registered(self, phone):
        """Check if a phone number is registered."""
        return self.get_patient_by_phone(phone) is not None

    def create_patient_from_whatsapp(self, phone, name, age=None, gender=None):
        """Create a new patient record from WhatsApp registration."""
        import string
        import random
        
        Session = get_session_factory()
        with Session() as s:
            from services.patient_identity import find_active_patient_with_same_phone
            existing = find_active_patient_with_same_phone(s, phone)
            if existing:
                return existing.to_dict(), None
            
            role = s.query(Role).filter_by(key='patient').first()
            generated_password = ''.join(random.choices(string.ascii_letters + string.digits, k=6))
            
            user = User(
                full_name=name,
                phone=phone,
                role_id=role.id
            )
            user.set_password(generated_password)
            s.add(user)
            s.flush()
            
            profile = PatientProfile(
                user_id=user.id,
                patient_id=f"wa_{phone.replace('+', '')}",
                gender=gender or 'Unknown'
            )
            s.add(profile)
            s.commit()
            return user.to_dict(), generated_password
