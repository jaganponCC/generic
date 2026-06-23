from db import get_session_factory
from db.models.user import User
from db.models.role import Role

class DoctorService:
    """Handles Doctor-related database operations (PostgreSQL)."""
    
    def __init__(self):
        self.Session = get_session_factory()

    def get_active_doctors(self):
        """Return list of all active OPD dentists (incl. chief admin with doctor profile)."""
        from services.clinical_doctor import clinical_practitioner_users, doctor_option_row
        with self.Session() as s:
            return [
                {
                    **doctor_option_row(doc),
                    'department': (doc.doctor_profile.department if doc.doctor_profile else '') or '',
                }
                for doc in clinical_practitioner_users(s, active_only=True)
            ]

    def get_doctor_by_id(self, doctor_id):
        """Get specific doctor details."""
        with self.Session() as s:
            doc = s.query(User).filter_by(id=doctor_id).first()
            return doc.to_dict() if doc else None

    def get_doctor_phone(self, doctor_id):
        """Get doctor's phone number for notifications."""
        with self.Session() as s:
            doc = s.query(User).filter_by(id=doctor_id).first()
            return doc.phone if doc else None
