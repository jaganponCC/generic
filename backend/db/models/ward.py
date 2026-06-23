import uuid
from sqlalchemy import Column, String, Integer, Float, Text, Boolean
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin


class Ward(Base, TimestampMixin):
    __tablename__ = 'wards'

    id                  = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name                = Column(String(100), nullable=False)
    ward_code           = Column(String(20), unique=True, nullable=False, index=True)
    total_beds          = Column(Integer, default=0)
    bed_rate_per_day    = Column(Float, default=0.0)
    nurse_rate_per_day  = Column(Float, default=0.0)
    is_active           = Column(Boolean, default=True)
    notes               = Column(Text, nullable=True)

    def to_dict(self):
        return {
            'id':                 str(self.id),
            'name':               self.name,
            'ward_code':          self.ward_code,
            'total_beds':         self.total_beds,
            'bed_rate_per_day':   self.bed_rate_per_day,
            'nurse_rate_per_day': self.nurse_rate_per_day,
            'is_active':          self.is_active,
            'notes':              self.notes or '',
        }
