import uuid
from sqlalchemy import Column, String, Text, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin

class AuditLog(Base, TimestampMixin):
    __tablename__ = 'audit_logs'

    id                = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    action            = Column(String(100), nullable=False, index=True) # created, updated, deleted, login
    target_type       = Column(String(50), nullable=True, index=True) # appointment, user, prescription
    target_id         = Column(String(100), nullable=True)
    performed_by      = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    performed_by_role = Column(String(50), nullable=True)
    details           = Column(JSON, nullable=True)
    ip_address        = Column(String(50), nullable=True)
    
    def to_dict(self):
        return {
            'log_id':            str(self.id),
            'action':            self.action,
            'target_type':       self.target_type,
            'target_id':         self.target_id,
            'performed_by':      str(self.performed_by) if self.performed_by else None,
            'performed_by_role': self.performed_by_role,
            'details':           self.details or {},
            'timestamp':         self.created_at.isoformat() if self.created_at else None
        }
