# db/models/appointment.py — Appointment scheduling

import uuid
from sqlalchemy import Column, String, Date, Time, Text, Integer, ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin, SoftDeleteMixin


class Appointment(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = 'appointments'

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id   = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    doctor_id    = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    service_name = Column(String(200), nullable=True)
    # clinical | general_visitor | sales_rep
    visit_category = Column(String(40), default='clinical', nullable=False, index=True)
    date         = Column(Date, nullable=False, index=True)
    start_time   = Column(Time, nullable=False)
    end_time     = Column(Time, nullable=True)
    status       = Column(String(30), default='pending', nullable=False, index=True)
    notes        = Column(Text, nullable=True)
    planned_treatments = Column(Text, nullable=True)
    estimated_duration_min = Column(Integer, nullable=True)
    booked_for   = Column(String(50), default='self')
    created_by   = Column(String(50), default='portal')
    # casual | urgent — front desk / patient booking intent (not queue triage priority)
    booking_urgency = Column(String(20), default='casual', nullable=False, index=True)

    __table_args__ = (
        Index('ix_appt_doctor_date', 'doctor_id', 'date'),
    )

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'patient_id': str(self.patient_id),
            'doctor_id': str(self.doctor_id),
            'service_name': self.service_name or '',
            'visit_category': self.visit_category or 'clinical',
            'date': self.date.isoformat() if self.date else '',
            'start_time': self.start_time.isoformat() if self.start_time else '',
            'end_time': self.end_time.isoformat() if self.end_time else '',
            'status': self.status,
            'notes': self.notes or '',
            'planned_treatments': self.planned_treatments or '',
            'estimated_duration_min': self.estimated_duration_min,
            'booking_urgency': (self.booking_urgency or 'casual').strip().lower(),
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
