import uuid
from sqlalchemy import Column, String, Integer, ForeignKey, DateTime, Float, JSON, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from db.base import Base, TimestampMixin

class PurchaseRequest(Base, TimestampMixin):
    __tablename__ = 'purchase_requests'

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    request_number  = Column(String(50), unique=True, nullable=False)
    requester_id    = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    items           = Column(JSON, nullable=False) # List of dicts: {name, quantity, unit, priority}
    status          = Column(String(50), default='pending') # pending, approved, rejected, ordered, completed
    priority        = Column(String(50), default='normal')
    notes           = Column(String(500))
    is_deleted      = Column(Boolean, default=False)

    def to_dict(self):
        return {
            'id': str(self.id),
            'request_number': self.request_number,
            'requester_id': str(self.requester_id),
            'items': self.items,
            'status': self.status,
            'priority': self.priority,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class Quotation(Base, TimestampMixin):
    __tablename__ = 'quotations'

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    request_id      = Column(UUID(as_uuid=True), ForeignKey('purchase_requests.id'), nullable=False)
    vendor_id       = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    items           = Column(JSON, nullable=False) # {name, unit_price, total_price, lead_time}
    total_amount    = Column(Float, nullable=False)
    status          = Column(String(50), default='submitted') # submitted, accepted, rejected
    valid_until     = Column(DateTime)
    notes           = Column(String(500))
    is_deleted      = Column(Boolean, default=False)

    def to_dict(self):
        return {
            'id': str(self.id),
            'request_id': str(self.request_id),
            'vendor_id': str(self.vendor_id),
            'items': self.items,
            'total_amount': self.total_amount,
            'status': self.status,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class PurchaseOrder(Base, TimestampMixin):
    __tablename__ = 'purchase_orders'

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    po_number       = Column(String(50), unique=True, nullable=False)
    request_id      = Column(UUID(as_uuid=True), ForeignKey('purchase_requests.id'))
    quotation_id    = Column(UUID(as_uuid=True), ForeignKey('quotations.id'))
    vendor_id       = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    items           = Column(JSON, nullable=False)
    total_amount    = Column(Float, nullable=False)
    status          = Column(String(50), default='created') # created, sent, acknowledged, shipped, delivered, cancelled
    shipping_address = Column(String(500))
    expected_delivery = Column(DateTime)
    is_deleted      = Column(Boolean, default=False)

    def to_dict(self):
        return {
            'id': str(self.id),
            'po_number': self.po_number,
            'request_id': str(self.request_id) if self.request_id else None,
            'quotation_id': str(self.quotation_id) if self.quotation_id else None,
            'vendor_id': str(self.vendor_id),
            'items': self.items,
            'total_amount': self.total_amount,
            'status': self.status,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
