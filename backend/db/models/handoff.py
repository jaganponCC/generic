import uuid
import json
from sqlalchemy import Column, String, Text, ForeignKey, DateTime
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin, SoftDeleteMixin

class Handoff(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = 'handoffs'

    id                = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id        = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    nurse_id          = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    summary           = Column(Text, nullable=True)
    status            = Column(String(50), default='pending')
    shift             = Column(String(20), default='Day')
    transcript        = Column(Text, nullable=True)
    nurse_name        = Column(String(100), nullable=True)
    structured_report = Column(Text, nullable=True)   # JSON string: {sbar:{S,B,A,R}, vitals:{}}

    def _sbar(self):
        try:
            return json.loads(self.structured_report or '{}')
        except Exception:
            return {}

    def to_dict(self):
        sbar_data = self._sbar()
        return {
            'id':                str(self.id),
            'handoff_id':        str(self.id),
            'patient_id':        str(self.patient_id),
            'nurse_id':          str(self.nurse_id),
            'nurse_name':        self.nurse_name or '',
            'summary':           self.summary or '',
            'shift':             self.shift or 'Day',
            'transcript':        self.transcript or '',
            'structured_report': sbar_data,
            'status':            self.status,
            'acknowledged_by':   sbar_data.get('_ack_by', ''),
            'acknowledged_at':   sbar_data.get('_ack_at', ''),
            'timestamp':         self.created_at.isoformat() if self.created_at else None,
            'is_active':         self.is_active,
        }
