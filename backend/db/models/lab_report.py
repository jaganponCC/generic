# db/models/lab_report.py — Comprehensive lab report (tenant-scoped, date-indexed)

import uuid
from datetime import date as _date
from sqlalchemy import Column, String, Boolean, ForeignKey, Text, Date, Index
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from db.base import Base, TimestampMixin

URGENCY_LEVELS  = ['normal', 'urgent', 'stat']
REPORT_STATUSES = ['pending', 'sample_collected', 'in_progress', 'completed', 'cancelled']
SAMPLE_TYPES    = ['blood', 'urine', 'stool', 'swab', 'sputum', 'csf', 'tissue', 'other']
INTERPRETATIONS = ['normal', 'abnormal', 'critical', 'inconclusive']


class LabReport(Base, TimestampMixin):
    """
    Comprehensive lab report replacing the simpler LabRequest for lab module usage.
    Supports structured result values (JSONB), reference ranges, sample tracking,
    and date-wise retrieval with fast index on (tenant_id, report_date).
    """
    __tablename__ = 'lab_reports'
    __table_args__ = (
        Index('ix_lab_reports_tenant_date',   'tenant_id', 'report_date'),
        Index('ix_lab_reports_patient_date',  'patient_id', 'report_date'),
        Index('ix_lab_reports_test_name',     'test_name'),
        Index('ix_lab_reports_status',        'status'),
    )

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id       = Column(UUID(as_uuid=True), ForeignKey('tenants.id', ondelete='CASCADE'), nullable=False)
    patient_id      = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    doctor_id       = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    lab_incharge_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    technician_id   = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)

    # Test info
    test_name       = Column(String(200), nullable=False)
    test_category   = Column(String(100), nullable=True)   # Hematology, Biochemistry, Radiology…
    test_code       = Column(String(50),  nullable=True)   # Internal code e.g. CBC-001
    urgency         = Column(String(20),  default='normal', nullable=False)
    status          = Column(String(30),  default='pending', nullable=False)

    # Sample tracking
    sample_type         = Column(String(50),  nullable=True)
    sample_collected_at = Column(String(50),  nullable=True)  # ISO timestamp string
    sample_collected_by = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)

    # Results
    result_text      = Column(Text,   nullable=True)          # free-text report
    result_values    = Column(JSONB,  nullable=True)          # {"glucose": "120 mg/dL", "ref": "70-100"}
    reference_range  = Column(String(200), nullable=True)
    interpretation   = Column(String(30),  nullable=True)     # normal/abnormal/critical
    result_file_url  = Column(String(500), nullable=True)     # PDF/image upload URL

    # Dates & notes
    report_date      = Column(Date, nullable=False, default=_date.today)
    completed_at     = Column(String(50), nullable=True)
    notes            = Column(Text, nullable=True)

    # Relationships (no cascade needed — patient/doctor/etc. own their lifecycle)
    patient      = relationship('User', foreign_keys=[patient_id])
    doctor       = relationship('User', foreign_keys=[doctor_id])
    lab_incharge = relationship('User', foreign_keys=[lab_incharge_id])
    technician   = relationship('User', foreign_keys=[technician_id])

    def to_dict(self):
        return {
            'id':                 str(self.id),
            'tenant_id':          str(self.tenant_id),
            'patient_id':         str(self.patient_id),
            'patient_name':       self.patient.full_name if self.patient else '',
            'doctor_id':          str(self.doctor_id) if self.doctor_id else '',
            'doctor_name':        self.doctor.full_name if self.doctor else '',
            'lab_incharge_id':    str(self.lab_incharge_id) if self.lab_incharge_id else '',
            'technician_id':      str(self.technician_id) if self.technician_id else '',
            'technician_name':    self.technician.full_name if self.technician else '',
            'test_name':          self.test_name,
            'test_category':      self.test_category or '',
            'test_code':          self.test_code or '',
            'urgency':            self.urgency,
            'status':             self.status,
            'sample_type':        self.sample_type or '',
            'sample_collected_at':self.sample_collected_at or '',
            'result_text':        self.result_text or '',
            'result_values':      self.result_values or {},
            'reference_range':    self.reference_range or '',
            'interpretation':     self.interpretation or '',
            'result_file_url':    self.result_file_url or '',
            'report_date':        self.report_date.isoformat() if self.report_date else '',
            'completed_at':       self.completed_at or '',
            'notes':              self.notes or '',
            'created_at':         self.created_at.isoformat() if self.created_at else None,
            'updated_at':         self.updated_at.isoformat() if self.updated_at else None,
        }
