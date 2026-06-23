# db/models/patient.py — Patient profile extension

import uuid
from sqlalchemy import Column, String, Date, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from db.base import Base


class PatientProfile(Base):
    __tablename__ = 'patient_profiles'

    user_id           = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    patient_id        = Column(String(20), unique=True, nullable=False, index=True)
    date_of_birth     = Column(Date, nullable=True)
    gender            = Column(String(10), nullable=True)
    blood_group       = Column(String(5), nullable=True)
    insurance_id      = Column(String(50), nullable=True)
    emergency_contact = Column(String(20), nullable=True)
    bed_number              = Column(String(20), nullable=True)
    current_admission_id    = Column(UUID(as_uuid=True), ForeignKey('admissions.id', use_alter=True, name='fk_patient_profile_admission'), nullable=True)
    clinical_flags          = Column(String, nullable=True, default='{}')
    acuity_level            = Column(String(20), nullable=True, default='low')

    user = relationship('User', back_populates='patient_profile')

    def get_flags(self) -> dict:
        import json
        try:
            return json.loads(self.clinical_flags or '{}')
        except Exception:
            return {}

    def to_dict(self) -> dict:
        return {
            'patient_id':           self.patient_id,
            'date_of_birth':        self.date_of_birth.isoformat() if self.date_of_birth else '',
            'gender':               self.gender or '',
            'blood_group':          self.blood_group or '',
            'insurance_id':         self.insurance_id or '',
            'emergency_contact':    self.emergency_contact or '',
            'bed_number':           self.bed_number or '',
            'current_admission_id': str(self.current_admission_id) if self.current_admission_id else None,
            'clinical_flags':       self.get_flags(),
            'acuity_level':         self.acuity_level or 'low',
        }
