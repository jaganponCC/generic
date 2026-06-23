# db/models/doctor_schedule.py — Doctor weekly availability schedule

import uuid
from sqlalchemy import Column, String, Integer, Boolean, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin


class DoctorSchedule(Base, TimestampMixin):
    __tablename__ = 'doctor_schedules'

    id            = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    doctor_id     = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    day_of_week   = Column(String(10), nullable=False)   # Monday … Sunday
    start_time    = Column(String(5), nullable=False)    # HH:MM
    end_time      = Column(String(5), nullable=False)    # HH:MM
    slot_duration = Column(Integer, default=30)          # minutes
    is_available  = Column(Boolean, default=True)

    __table_args__ = (
        UniqueConstraint('doctor_id', 'day_of_week', 'start_time', name='uq_doctor_day_start'),
    )

    def to_dict(self) -> dict:
        return {
            'id':            str(self.id),
            'doctor_id':     str(self.doctor_id),
            'day_of_week':   self.day_of_week,
            'start_time':    self.start_time,
            'end_time':      self.end_time,
            'slot_duration': self.slot_duration,
            'is_available':  self.is_available,
        }
