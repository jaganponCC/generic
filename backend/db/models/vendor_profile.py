import uuid
from sqlalchemy import Column, String, Text, ForeignKey, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship, backref
from db.base import Base, TimestampMixin

class VendorProfile(Base, TimestampMixin):
    __tablename__ = 'vendor_profiles'

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id      = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    company_name = Column(String(255), nullable=False)
    business_type = Column(String(100), nullable=True)  # pharma, equipment, services
    contact_name = Column(String(255), nullable=True)
    gst_number = Column(String(50), nullable=True)
    is_approved  = Column(Boolean, default=False)
    rejection_reason = Column(Text, nullable=True)
    
    user = relationship('User', backref=backref('vendor_profile', uselist=False))
    
    def to_dict(self):
        return {
            'vendor_id':      str(self.id),
            'user_id':        str(self.user_id),
            'company_name':   self.company_name,
            'business_type':  self.business_type or '',
            'category':       self.business_type or 'general',
            'contact_name':   self.contact_name or '',
            'gst_number':     self.gst_number or '',
            'is_approved':    self.is_approved,
            'rejection_reason': self.rejection_reason or '',
        }
