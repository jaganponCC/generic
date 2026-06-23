import uuid
from sqlalchemy import Column, String, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin


class Bed(Base, TimestampMixin):
    __tablename__ = 'beds'

    id                  = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ward_id             = Column(UUID(as_uuid=True), ForeignKey('wards.id'), nullable=False, index=True)
    bed_number          = Column(String(20), unique=True, nullable=False, index=True)
    # available | occupied | maintenance
    status              = Column(String(20), default='available', nullable=False)
    current_patient_id  = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)

    def to_dict(self):
        return {
            'id':                 str(self.id),
            'ward_id':            str(self.ward_id),
            'bed_number':         self.bed_number,
            'status':             self.status,
            'current_patient_id': str(self.current_patient_id) if self.current_patient_id else None,
        }
