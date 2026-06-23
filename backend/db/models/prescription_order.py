import uuid
from sqlalchemy import Column, String, Text, Date, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from db.base import Base, TimestampMixin


class PrescriptionOrder(Base, TimestampMixin):
    """One prescription encounter — doctor writes for a patient on a given date.
    Contains one or more PrescriptionItem rows (individual medicines)."""
    __tablename__ = 'prescription_orders'

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id  = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    doctor_id   = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    diagnosis   = Column(String(500), nullable=True)
    notes       = Column(Text, nullable=True)
    status      = Column(String(30), default='active', index=True)  # active, dispensed, cancelled
    dispensed_by = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    dispensed_at = Column(Date, nullable=True)

    items = relationship('PrescriptionItem', back_populates='order',
                         cascade='all, delete-orphan', lazy='joined')

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'patient_id': str(self.patient_id),
            'doctor_id': str(self.doctor_id),
            'diagnosis': self.diagnosis or '',
            'notes': self.notes or '',
            'status': self.status,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'items': [item.to_dict() for item in (self.items or [])],
        }


class PrescriptionItem(Base, TimestampMixin):
    """Single medicine line within a PrescriptionOrder."""
    __tablename__ = 'prescription_items'

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id     = Column(UUID(as_uuid=True), ForeignKey('prescription_orders.id', ondelete='CASCADE'),
                          nullable=False, index=True)
    medication   = Column(String(200), nullable=False)
    dosage       = Column(String(100), nullable=True)
    frequency    = Column(String(100), nullable=True)
    duration     = Column(String(100), nullable=True)
    quantity     = Column(String(50), nullable=True)
    instructions = Column(Text, nullable=True)

    order = relationship('PrescriptionOrder', back_populates='items')

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'order_id': str(self.order_id),
            'medication': self.medication,
            'dosage': self.dosage or '',
            'frequency': self.frequency or '',
            'duration': self.duration or '',
            'quantity': self.quantity or '',
            'instructions': self.instructions or '',
        }
