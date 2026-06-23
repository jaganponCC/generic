import uuid
from sqlalchemy import Column, String, Float, Text, Date, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin


class InvoiceLineItem(Base, TimestampMixin):
    __tablename__ = 'invoice_line_items'

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    invoice_id   = Column(UUID(as_uuid=True), ForeignKey('invoices.id', ondelete='CASCADE'), nullable=False, index=True)
    # consultation | bed | nurse | medicine | lab | procedure | other
    charge_type  = Column(String(30), nullable=False, index=True)
    description  = Column(Text, nullable=False)
    quantity     = Column(Float, default=1.0)
    unit_price   = Column(Float, nullable=False)
    amount       = Column(Float, nullable=False)   # quantity × unit_price (denormalised)
    reference_id = Column(String(100), nullable=True, index=True)  # idempotency key / FK hint
    date         = Column(Date, nullable=True)

    def to_dict(self):
        return {
            'id':           str(self.id),
            'invoice_id':   str(self.invoice_id),
            'charge_type':  self.charge_type,
            'description':  self.description,
            'quantity':     self.quantity,
            'unit_price':   self.unit_price,
            'amount':       self.amount,
            'reference_id': self.reference_id or '',
            'date':         self.date.isoformat() if self.date else None,
        }
