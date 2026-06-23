import uuid
from sqlalchemy import Column, String, Integer, ForeignKey, Date, DateTime
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin

class QueueEntry(Base, TimestampMixin):
    __tablename__ = 'opd_queue'

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    token_number = Column(Integer, nullable=False)
    patient_id   = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    doctor_id    = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    status       = Column(String(50), default='waiting') # waiting, calling, done, cancelled
    priority     = Column(String(50), default='normal') # normal, urgent, emergency
    date         = Column(Date, nullable=False, index=True)
    
    def to_dict(self):
        return {
            'queue_id':     str(self.id),
            'token':        self.token_number,
            'patient_id':   str(self.patient_id),
            'doctor_id':    str(self.doctor_id) if self.doctor_id else None,
            'status':       self.status,
            'priority':     self.priority,
            'date':         self.date.isoformat() if self.date else None,
            'created_at':   self.created_at.isoformat() if self.created_at else None
        }
