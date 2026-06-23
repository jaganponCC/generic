# db/models/department.py — Department and Specialization, scoped to tenant

import uuid
from sqlalchemy import Column, String, Boolean, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from db.base import Base, TimestampMixin

# ── Standard dental clinic departments (seeded per tenant on first use) ────────
from services.dental_domain import DENTAL_DEPARTMENTS as STANDARD_DEPARTMENTS  # noqa: E402


class Department(Base, TimestampMixin):
    """Clinical or administrative department within a dental clinic tenant."""
    __tablename__ = 'departments'

    id             = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id      = Column(UUID(as_uuid=True), ForeignKey('tenants.id', ondelete='CASCADE'), nullable=False, index=True)
    name           = Column(String(200), nullable=False)
    code           = Column(String(50), nullable=True)
    description    = Column(Text, nullable=True)
    head_doctor_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    is_active      = Column(Boolean, default=True, nullable=False)
    is_custom      = Column(Boolean, default=False, nullable=False)  # True = created by HM

    tenant          = relationship('Tenant', back_populates='departments')
    specializations = relationship('Specialization', back_populates='department', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id':          str(self.id),
            'tenant_id':   str(self.tenant_id),
            'name':        self.name,
            'code':        self.code or '',
            'description': self.description or '',
            'is_active':   self.is_active,
            'is_custom':   self.is_custom,
            'specializations': [s.to_dict() for s in (self.specializations or [])],
        }

    def __repr__(self):
        return f"<Department {self.name}>"


class Specialization(Base, TimestampMixin):
    """Dental specialization, nested under a department, per-tenant."""
    __tablename__ = 'specializations'

    id            = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id     = Column(UUID(as_uuid=True), ForeignKey('tenants.id', ondelete='CASCADE'), nullable=False, index=True)
    department_id = Column(UUID(as_uuid=True), ForeignKey('departments.id', ondelete='CASCADE'), nullable=True)
    name          = Column(String(200), nullable=False)
    is_active     = Column(Boolean, default=True, nullable=False)

    department = relationship('Department', back_populates='specializations')

    def to_dict(self):
        return {
            'id':            str(self.id),
            'name':          self.name,
            'department_id': str(self.department_id) if self.department_id else None,
            'is_active':     self.is_active,
        }

    def __repr__(self):
        return f"<Specialization {self.name}>"
