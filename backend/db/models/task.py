import uuid
from sqlalchemy import Column, String, Text, ForeignKey, Boolean, DateTime
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin

class Task(Base, TimestampMixin):
    __tablename__ = 'tasks'

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id   = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    doctor_id    = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    assigned_to  = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True) # nurse
    title        = Column(String(200), nullable=False)
    description  = Column(Text, nullable=True)
    priority     = Column(String(50), default='normal') # normal, urgent, stat
    status       = Column(String(50), default='pending') # pending, in_progress, completed, cancelled
    due_date     = Column(DateTime, nullable=True)
    
    def to_dict(self):
        return {
            'task_id':     str(self.id),
            'patient_id':  str(self.patient_id),
            'doctor_id':   str(self.doctor_id) if self.doctor_id else None,
            'assigned_to': str(self.assigned_to) if self.assigned_to else None,
            'title':       self.title,
            'description': self.description or '',
            'priority':    self.priority,
            'status':      self.status,
            'due_date':    self.due_date.isoformat() if self.due_date else None,
            'created_at':  self.created_at.isoformat() if self.created_at else None
        }
