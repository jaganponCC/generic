# db/models/tenant.py — Multi-tenant: one row = one hospital

import uuid
from sqlalchemy import Column, String, Boolean, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from db.base import Base, TimestampMixin


class Tenant(Base, TimestampMixin):
    """One tenant = one hospital. Platform admin (system_admin) manages tenants."""
    __tablename__ = 'tenants'

    id                = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name              = Column(String(200), nullable=False)
    slug              = Column(String(100), unique=True, nullable=False, index=True)
    license_number    = Column(String(100), nullable=True)
    address           = Column(Text, nullable=True)
    phone             = Column(String(20), nullable=True)
    email             = Column(String(200), nullable=True)
    logo_url          = Column(String(500), nullable=True)
    subscription_plan = Column(String(50), default='professional', nullable=False)
    is_active         = Column(Boolean, default=True, nullable=False)

    # Relationships
    users        = relationship('User', back_populates='tenant', lazy='dynamic')
    departments  = relationship('Department', back_populates='tenant', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id':                str(self.id),
            'name':              self.name,
            'slug':              self.slug,
            'license_number':    self.license_number or '',
            'address':           self.address or '',
            'phone':             self.phone or '',
            'email':             self.email or '',
            'logo_url':          self.logo_url or '',
            'subscription_plan': self.subscription_plan,
            'is_active':         self.is_active,
            'created_at':        self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<Tenant {self.name}>"
