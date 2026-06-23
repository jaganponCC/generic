# db/models/clinical_note.py — Doctor clinical notes (typed or voice)

import uuid
from datetime import date
from sqlalchemy import Column, String, Text, Date, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin


class ClinicalNote(Base, TimestampMixin):
    __tablename__ = 'clinical_notes'

    id             = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id     = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    doctor_id      = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    appointment_id = Column(UUID(as_uuid=True), ForeignKey('appointments.id'), nullable=True)
    content        = Column(Text, nullable=False)
    source         = Column(String(20), default='typed')  # typed | voice
    visit_date     = Column(Date, default=date.today, nullable=False, index=True)

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'patient_id': str(self.patient_id),
            'doctor_id': str(self.doctor_id),
            'appointment_id': str(self.appointment_id) if self.appointment_id else None,
            'content': self.content,
            'source': self.source or 'typed',
            'visit_date': self.visit_date.isoformat() if self.visit_date else '',
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
