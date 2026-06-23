# db/models/__init__.py — Import all models so Base.metadata registers them

# ── Multi-tenant foundation (must import before User) ─────────────────────────
from db.models.tenant import Tenant
from db.models.department import Department, Specialization

# ── Core identity ─────────────────────────────────────────────────────────────
from db.models.role import Role, Permission, role_permissions
from db.models.user import User

# ── Profiles ──────────────────────────────────────────────────────────────────
from db.models.doctor_profile import DoctorProfile
from db.models.nurse_profile import NurseProfile
from db.models.staff_profile import StaffProfile
from db.models.patient import PatientProfile
from db.models.staff_kyc import StaffKYC

# ── Ward / Bed / Admission (must come before Invoice line items) ──────────────
from db.models.ward import Ward
from db.models.bed import Bed

# ── Clinical ──────────────────────────────────────────────────────────────────
from db.models.appointment import Appointment
from db.models.prescription import Prescription
from db.models.prescription_order import PrescriptionOrder, PrescriptionItem
from db.models.lab_request import LabRequest
from db.models.lab_report import LabReport
from db.models.vital_sign import VitalSign
from db.models.invoice import Invoice, Payment
from db.models.admission import Admission             # after Invoice (use_alter FK)
from db.models.invoice_line_item import InvoiceLineItem
from db.models.inventory import InventoryItem
from db.models.inventory_transaction import InventoryTransaction
from db.models.consultation import Consultation, DischargeNote
from db.models.clinical_note import ClinicalNote
from db.models.patient_imaging import PatientImaging
from db.models.handoff import Handoff
from db.models.audit_log import AuditLog
from db.models.nurse_patient_assignment import NursePatientAssignment
from db.models.vendor_profile import VendorProfile
from db.models.setting import SystemSetting
from db.models.task import Task
from db.models.care_plan import CarePlan
from db.models.queue import QueueEntry
from db.models.procurement import PurchaseRequest, Quotation, PurchaseOrder
from db.models.chat import Chat, Message
from db.models.whatsapp_session import WhatsAppSession
from db.models.doctor_schedule import DoctorSchedule

__all__ = [
    'Tenant', 'Department', 'Specialization',
    'Role', 'Permission', 'role_permissions',
    'User', 'StaffKYC',
    'DoctorProfile', 'NurseProfile', 'StaffProfile', 'PatientProfile',
    'Ward', 'Bed', 'Admission', 'InvoiceLineItem',
    'Appointment', 'Prescription', 'PrescriptionOrder', 'PrescriptionItem',
    'LabRequest', 'LabReport', 'VitalSign',
    'Invoice', 'Payment', 'InventoryItem',
    'Consultation', 'DischargeNote', 'ClinicalNote', 'PatientImaging', 'Handoff', 'AuditLog',
    'NursePatientAssignment', 'VendorProfile', 'SystemSetting', 'Task', 'CarePlan', 'QueueEntry',
    'PurchaseRequest', 'Quotation', 'PurchaseOrder',
    'Chat', 'Message', 'WhatsAppSession', 'DoctorSchedule',
]
