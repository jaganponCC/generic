# db/models/patient_imaging.py — Patient X-rays / scans / clinical images

import uuid
from datetime import date
from sqlalchemy import Column, String, Text, Date, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin


class PatientImaging(Base, TimestampMixin):
    __tablename__ = 'patient_imaging'

    id             = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id     = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    doctor_id      = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    appointment_id = Column(UUID(as_uuid=True), ForeignKey('appointments.id'), nullable=True)
    image_type     = Column(String(30), default='xray', nullable=False)  # xray | scan | photo
    label          = Column(String(200), nullable=True)
    file_url       = Column(String(500), nullable=False)
    scan_date      = Column(Date, default=date.today, nullable=False)
    notes          = Column(Text, nullable=True)

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'patient_id': str(self.patient_id),
            'doctor_id': str(self.doctor_id) if self.doctor_id else None,
            'appointment_id': str(self.appointment_id) if self.appointment_id else None,
            'image_type': self.image_type or 'xray',
            'label': self.label or '',
            'file_url': self.file_url,
            'scan_date': self.scan_date.isoformat() if self.scan_date else '',
            'notes': self.notes or '',
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
