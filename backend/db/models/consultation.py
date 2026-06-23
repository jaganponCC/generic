import uuid
from datetime import date
from sqlalchemy import Column, String, Text, Date, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin


class Consultation(Base, TimestampMixin):
    """SOAP-structured consultation note written by a doctor for a patient visit."""
    __tablename__ = 'consultations'

    id                  = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id          = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    doctor_id           = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    consultation_date   = Column(Date, default=date.today, nullable=False)
    chief_complaint     = Column(String(500), nullable=True)
    subjective          = Column(Text, nullable=True)
    objective           = Column(Text, nullable=True)
    assessment          = Column(Text, nullable=True)
    plan                = Column(Text, nullable=True)
    icd10_code          = Column(String(20), nullable=True)
    icd10_description   = Column(String(200), nullable=True)
    follow_up_date      = Column(Date, nullable=True)
    status              = Column(String(30), default='active', index=True)

    def to_dict(self) -> dict:
        from services.consultation_fields import consultation_to_api
        return consultation_to_api(self)


class DischargeNote(Base, TimestampMixin):
    """Discharge summary written by the doctor."""
    __tablename__ = 'discharge_notes'

    id                      = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id              = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    doctor_id               = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    discharge_date          = Column(Date, default=date.today, nullable=False)
    discharge_summary       = Column(Text, nullable=True)
    discharge_diagnosis     = Column(Text, nullable=True)
    discharge_medications   = Column(Text, nullable=True)
    follow_up_instructions  = Column(Text, nullable=True)
    condition_at_discharge  = Column(String(100), nullable=True)  # stable, improved, transferred

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'patient_id': str(self.patient_id),
            'doctor_id': str(self.doctor_id),
            'discharge_date': self.discharge_date.isoformat() if self.discharge_date else None,
            'discharge_summary': self.discharge_summary or '',
            'discharge_diagnosis': self.discharge_diagnosis or '',
            'discharge_medications': self.discharge_medications or '',
            'follow_up_instructions': self.follow_up_instructions or '',
            'condition_at_discharge': self.condition_at_discharge or '',
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
