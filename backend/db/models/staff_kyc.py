# db/models/staff_kyc.py — KYC record for every enrolled user (staff/vendor)

import uuid
from sqlalchemy import Column, String, Boolean, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from db.base import Base, TimestampMixin

ID_TYPES = ['aadhar', 'passport', 'driving_license', 'voter_id', 'pan', 'other']
KYC_STATUSES = ['pending', 'verified', 'rejected']


class StaffKYC(Base, TimestampMixin):
    """
    KYC (Know-Your-Customer) record required for every enrolled user.
    Doctors/Nurses/Staff: photo + photo_id_url + id_number.
    Vendors: business_id (replaces id_number).
    Hospital Manager verifies KYC records for their tenant.
    """
    __tablename__ = 'staff_kyc'

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id         = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False, index=True)
    tenant_id       = Column(UUID(as_uuid=True), ForeignKey('tenants.id', ondelete='CASCADE'), nullable=False, index=True)

    # Identity documents
    photo_url       = Column(String(500), nullable=True)    # profile photo
    id_proof_url    = Column(String(500), nullable=True)    # scanned ID document
    id_number       = Column(String(100), nullable=True)    # e.g. Aadhar number
    id_type         = Column(String(50),  nullable=True)    # aadhar/passport/...

    # Vendor-specific
    business_id     = Column(String(100), nullable=True)    # GST / business registration number
    business_name   = Column(String(200), nullable=True)

    # Additional credentials
    license_number  = Column(String(100), nullable=True)    # medical license / professional cert
    license_url     = Column(String(500), nullable=True)    # scanned license

    # Verification
    status          = Column(String(20), default='pending', nullable=False, index=True)
    rejection_reason = Column(Text, nullable=True)
    verified_by_id  = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    verified_at     = Column(String(50), nullable=True)     # ISO timestamp string

    user        = relationship('User', foreign_keys=[user_id], back_populates='kyc')
    verified_by = relationship('User', foreign_keys=[verified_by_id])

    def to_dict(self):
        return {
            'id':               str(self.id),
            'user_id':          str(self.user_id),
            'tenant_id':        str(self.tenant_id),
            'photo_url':        self.photo_url or '',
            'id_proof_url':     self.id_proof_url or '',
            'id_number':        self.id_number or '',
            'id_type':          self.id_type or '',
            'business_id':      self.business_id or '',
            'business_name':    self.business_name or '',
            'license_number':   self.license_number or '',
            'license_url':      self.license_url or '',
            'status':           self.status,
            'rejection_reason': self.rejection_reason or '',
            'verified_at':      self.verified_at or '',
            'created_at':       self.created_at.isoformat() if self.created_at else None,
        }
