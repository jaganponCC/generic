import uuid
from sqlalchemy import Column, String, Text, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin

class CarePlan(Base, TimestampMixin):
    __tablename__ = 'care_plans'

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id   = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    doctor_id    = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    diagnosis    = Column(Text, nullable=True)
    goals        = Column(JSON, nullable=True)
    interventions = Column(JSON, nullable=True)
    status       = Column(String(50), default='active')
    
    def to_dict(self):
        return {
            'plan_id':      str(self.id),
            'patient_id':   str(self.patient_id),
            'doctor_id':    str(self.doctor_id),
            'diagnosis':    self.diagnosis or '',
            'goals':        self.goals or [],
            'interventions': self.interventions or [],
            'status':       self.status,
            'created_at':   self.created_at.isoformat() if self.created_at else None
        }
