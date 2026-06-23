import uuid
from sqlalchemy import Column, String, ForeignKey, DateTime, Boolean, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from db.base import Base, TimestampMixin

class Chat(Base, TimestampMixin):
    __tablename__ = 'chats'

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name            = Column(String(100)) # e.g. "Doctor-Patient Chat"
    participants    = Column(JSON) # List of user IDs
    is_active       = Column(Boolean, default=True)

    def to_dict(self):
        return {
            'id': str(self.id),
            'chat_id': str(self.id),
            'name': self.name,
            'participants': self.participants,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

class Message(Base, TimestampMixin):
    __tablename__ = 'messages'

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    chat_id         = Column(UUID(as_uuid=True), ForeignKey('chats.id'), nullable=False)
    sender_id       = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    content         = Column(String(2000), nullable=False)
    message_type    = Column(String(50), default='text')
    is_read         = Column(Boolean, default=False)

    def to_dict(self):
        return {
            'id': str(self.id),
            'chat_id': str(self.chat_id),
            'sender_id': str(self.sender_id),
            'content': self.content,
            'message_type': self.message_type,
            'is_read': self.is_read,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
