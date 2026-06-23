import uuid
from sqlalchemy import Column, String, JSON, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin

class SystemSetting(Base, TimestampMixin):
    __tablename__ = 'system_settings'

    id         = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    key        = Column(String(100), unique=True, nullable=False, index=True)
    value      = Column(JSON, nullable=False)
    updated_by = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)

    def to_dict(self):
        return {
            'key':        self.key,
            'value':      self.value,
            'updated_at': self.created_at.isoformat() if self.created_at else None,
            'updated_by': str(self.updated_by) if self.updated_by else None
        }
