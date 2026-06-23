import uuid
from sqlalchemy import Column, String, JSON, DateTime
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin

class WhatsAppSession(Base, TimestampMixin):
    __tablename__ = 'whatsapp_sessions'

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    sender_id       = Column(String(50), unique=True, nullable=False) # Phone number or WhatsApp ID
    state           = Column(String(50), default='INIT')
    data            = Column(JSON, default={}) # Context data (language, booking info, etc.)

    def to_dict(self):
        return {
            'sender_id': self.sender_id,
            'state': self.state,
            'data': self.data,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }
