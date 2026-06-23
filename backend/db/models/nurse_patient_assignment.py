import uuid
from sqlalchemy import Column, String, ForeignKey, Boolean
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin

class NursePatientAssignment(Base, TimestampMixin):
    __tablename__ = 'nurse_patient_assignments'

    id         = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    nurse_id   = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    assigned_by = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    is_active  = Column(Boolean, default=True)
    
    def to_dict(self):
        return {
            'assignment_id': str(self.id),
            'patient_id':    str(self.patient_id),
            'nurse_id':      str(self.nurse_id),
            'assigned_by':   str(self.assigned_by) if self.assigned_by else None,
            'assigned_at':   self.created_at.isoformat() if self.created_at else None,
            'is_active':     self.is_active
        }
