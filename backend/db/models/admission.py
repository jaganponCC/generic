import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Text, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin


class Admission(Base, TimestampMixin):
    __tablename__ = 'admissions'

    id                = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    admission_number  = Column(String(30), unique=True, nullable=False, index=True)
    patient_id        = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    admitted_by       = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    doctor_id         = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    ward_id           = Column(UUID(as_uuid=True), ForeignKey('wards.id'), nullable=False)
    bed_id            = Column(UUID(as_uuid=True), ForeignKey('beds.id'), nullable=False)
    admission_date    = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    discharge_date    = Column(DateTime(timezone=True), nullable=True)
    # elective | emergency | maternity | day_care
    admission_type    = Column(String(30), default='elective')
    admission_reason  = Column(Text, nullable=True)
    # admitted | discharged | transferred
    status            = Column(String(20), default='admitted', index=True)
    invoice_id        = Column(UUID(as_uuid=True), ForeignKey('invoices.id'), nullable=True)
    notes             = Column(Text, nullable=True)

    def to_dict(self):
        return {
            'id':               str(self.id),
            'admission_number': self.admission_number,
            'patient_id':       str(self.patient_id),
            'admitted_by':      str(self.admitted_by),
            'doctor_id':        str(self.doctor_id) if self.doctor_id else None,
            'ward_id':          str(self.ward_id),
            'bed_id':           str(self.bed_id),
            'admission_date':   self.admission_date.isoformat() if self.admission_date else None,
            'discharge_date':   self.discharge_date.isoformat() if self.discharge_date else None,
            'admission_type':   self.admission_type,
            'admission_reason': self.admission_reason or '',
            'status':           self.status,
            'invoice_id':       str(self.invoice_id) if self.invoice_id else None,
            'notes':            self.notes or '',
        }
