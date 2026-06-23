# db/models/inventory_transaction.py — Stock movements (consume / restock / adjust)

import uuid
from sqlalchemy import Column, String, Integer, Text, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from db.base import Base, TimestampMixin


class InventoryTransaction(Base, TimestampMixin):
    __tablename__ = 'inventory_transactions'

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    item_id = Column(UUID(as_uuid=True), ForeignKey('inventory_items.id', ondelete='CASCADE'), nullable=False, index=True)
    transaction_type = Column(String(30), nullable=False, index=True)  # consume, restock, adjust
    quantity = Column(Integer, nullable=False)
    quantity_after = Column(Integer, nullable=False)
    reason = Column(Text, nullable=True)
    reference_type = Column(String(50), nullable=True)
    reference_id = Column(String(100), nullable=True)
    performed_by = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)

    def to_dict(self, item_name: str = '') -> dict:
        return {
            'transaction_id': str(self.id),
            'item_id': str(self.item_id),
            'item_name': item_name,
            'type': self.transaction_type,
            'quantity': self.quantity,
            'new_qty': self.quantity_after,
            'reason': self.reason or '',
            'reference_type': self.reference_type or '',
            'reference_id': self.reference_id or '',
            'performed_by': str(self.performed_by) if self.performed_by else None,
            'timestamp': self.created_at.isoformat() if self.created_at else None,
        }
