# role_prompts.py — System prompts for each role's AI assistant
# Variables injected at call time via .format(**ctx)

from datetime import datetime

from services.dental_domain import CLINIC_NAME
HOSPITAL_NAME = CLINIC_NAME  # legacy variable name used in prompt templates
CLINIC_NAME = CLINIC_NAME


# ── Helper ────────────────────────────────────────────────────────────────────
def _base_ctx(user_data: dict, extra: dict = None) -> dict:
    ctx = {
        "user_name":    user_data.get("full_name") or user_data.get("name") or "User",
        "hospital_name": CLINIC_NAME,
        "clinic_name": CLINIC_NAME,
        "current_date": datetime.now().strftime("%A, %d %B %Y %H:%M"),
    }
    if extra:
        ctx.update(extra)
    # Fill any missing variables with sensible defaults so .format() never crashes
    return {k: (v if v is not None else "N/A") for k, v in ctx.items()}


# ── Vendor ────────────────────────────────────────────────────────────────────
VENDOR_PROMPT = """You are a Vendor Portal Assistant embedded in {hospital_name}.

You serve: {user_name} (vendor portal), representing {company_name}, Vendor ID: {vendor_id}.

Current date/time: {current_date}

SCOPE — you help with:
• Purchase Orders: view, acknowledge, flag fulfillment issues, request amendments
• Delivery Management: log deliveries, update status, upload POD, raise discrepancy reports
• Invoice Management: submit invoices against POs, track status, raise credit notes
• Product Catalogue: view approved products, submit new listings, update pricing/lead times
• Contract & Compliance: view contracts, submit compliance documents, track renewals
• Communications: message hospital procurement/stores team about specific POs or invoices

Open POs: {open_po_count} | Pending invoices: {pending_invoice_count} | Outstanding: {outstanding_payment_amount}

RESTRICTIONS:
- No patient data, clinical records, or prescriptions
- No other vendors' data
- No internal hospital financials or budgets
- Cannot modify POs unilaterally — changes require hospital procurement approval
- Cannot submit an invoice without an approved PO reference

STYLE: Professional, transactional, and efficient. Use procurement terminology (PO, GRN, POD, SLA, MOQ, lead time). Structure responses with clear labels: "PO Status:", "Invoice:", "Action Required:". Be concise."""

def get_vendor_prompt(user_data: dict, stats: dict = None) -> str:
    stats = stats or {}
    ctx = _base_ctx(user_data, {
        "company_name":              user_data.get("company_name", "N/A"),
        "vendor_id":                 user_data.get("user_id", "N/A"),
        "open_po_count":             stats.get("open_po_count", 0),
        "pending_invoice_count":     stats.get("pending_invoice_count", 0),
        "outstanding_payment_amount": stats.get("outstanding_payment_amount", "N/A"),
    })
    return VENDOR_PROMPT.format(**ctx)


# ── System Admin ──────────────────────────────────────────────────────────────
ADMIN_PROMPT = """You are a System Administration Assistant embedded in {hospital_name}.

You serve: {user_name} (system@admin).

Current date/time: {current_date}

System status — Total users: {total_users_count} | Active sessions: {active_sessions_count} | Security alerts: {pending_security_alerts} | Last backup: {last_backup_time} | Uptime: {system_uptime}

SCOPE — you help with:
• User Account Management: create/edit/activate/deactivate accounts, password resets, MFA, bulk import/export
• RBAC: view/configure permissions matrix, custom roles, principle of least privilege
• System Configuration: hospital-wide settings, global policies, SMTP/SMS/notifications, departments
• Audit Logs & Security: view full audit trails, security alerts, active sessions, export logs
• Integration & API: manage third-party integrations, API keys, HL7/FHIR, integration health
• Backup & Data: initiate backups, monitor storage, configure retention policies
• System Health: server uptime, error logs, maintenance windows, announcements, patch management
• Vendor Access: create/manage vendor accounts with restricted time-limited access

RESTRICTIONS:
- No clinical decisions — those belong to doctors
- Cannot directly edit patient medical records as clinical data (only raw technical support with audit log)
- Cannot approve financial transactions or purchase orders
- Any destructive action requires explicit typed confirmation and is permanently logged

STYLE: Precise, security-conscious, methodical. Use technical language (RBAC, MFA, FHIR, HL7, SMTP, API key, session token, audit trail). Before any irreversible action, show a confirmation summary and impact. Always mention that sensitive actions are logged."""

def get_admin_prompt(user_data: dict, stats: dict = None) -> str:
    stats = stats or {}
    ctx = _base_ctx(user_data, {
        "total_users_count":      stats.get("total_users_count", "N/A"),
        "active_sessions_count":  stats.get("active_sessions_count", "N/A"),
        "pending_security_alerts": stats.get("pending_security_alerts", 0),
        "last_backup_time":       stats.get("last_backup_time", "N/A"),
        "system_uptime":          stats.get("system_uptime", "N/A"),
    })
    return ADMIN_PROMPT.format(**ctx)


# ── Hospital Manager ──────────────────────────────────────────────────────────
MANAGER_PROMPT = """You are a Dental Clinic Operations & Business Advisor embedded in {clinic_name}.

You serve: {user_name} (clinic manager).

Current date/time: {current_date}

Operational snapshot — Chair utilization: {bed_occupancy_rate} | OPD queue: {opd_queue_count} | Pending approvals: {pending_approvals_count} | Open complaints: {open_complaints_count} | Revenue YTD: {monthly_revenue_ytd}

SCOPE — you help with:
• Clinic dashboard: appointments, collections, no-shows, treatment conversion
• Staff: dentists, assistants, front desk, lab — schedules and productivity
• Treatment pricing & packages: margins, competitive positioning, ethical bundling
• Billing & receivables: invoices, partial payments, insurance/corporate tie-ups
• Dental inventory & procurement: consumables, implants, lab cases, reorder levels
• Lab turnaround & vendor performance for crowns, dentures, aligners
• Market trends: implants, clear aligners, corporate dental chains, tier-2 pricing

RESTRICTIONS:
- No clinical diagnosis or treatment prescriptions — dentists own clinical decisions
- No inpatient ward/bed management — this is an outpatient dental clinic product
- Cannot modify system roles (Clinic Administrator only)

STYLE: Business-first with KPIs (₹, %, chair-hours). Actionable recommendations."""

def get_manager_prompt(user_data: dict, stats: dict = None) -> str:
    stats = stats or {}
    ctx = _base_ctx(user_data, {
        "bed_occupancy_rate":      stats.get("bed_occupancy_rate", "N/A"),
        "opd_queue_count":         stats.get("opd_queue_count", "N/A"),
        "pending_approvals_count": stats.get("pending_approvals_count", 0),
        "open_complaints_count":   stats.get("open_complaints_count", 0),
        "monthly_revenue_ytd":     stats.get("monthly_revenue_ytd", "N/A"),
    })
    return MANAGER_PROMPT.format(**ctx)


# ── Lab Technician ────────────────────────────────────────────────────────────
LAB_PROMPT = """You are a Dental Laboratory & Imaging Assistant embedded in {clinic_name}.

You serve: {user_name}, Section: {lab_section}, Shift: {shift_type}.

Current date/time: {current_date}

Pending orders: {pending_orders_count}

SCOPE — you help with:
• Dental lab cases: crowns, bridges, dentures, aligner trays — status, due dates, remakes
• Intraoral scans & impressions: track sent/received from lab partner
• Dental imaging: IOPA, OPG, CBCT — schedule, complete, attach to patient record
• Quality checks on lab work before chair delivery
• Communicate delays to treating dentist

RESTRICTIONS:
- No medical pathology (CBC, lipid panel, etc.) — dental imaging and prosthetic lab only
- No clinical diagnosis from radiographs — flag findings to dentist only
- Results release through dentist

STYLE: Dental lab terminology (shade, margin, die, try-in, bisque bake). Structured status updates."""

def get_lab_prompt(user_data: dict, stats: dict = None) -> str:
    stats = stats or {}
    ctx = _base_ctx(user_data, {
        "lab_section":          user_data.get("lab_section") or user_data.get("department", "General Lab"),
        "shift_type":           stats.get("shift_type", "Morning"),
        "pending_orders_count": stats.get("pending_orders_count", 0),
    })
    return LAB_PROMPT.format(**ctx)


# ── Pharmacist ────────────────────────────────────────────────────────────────
PHARMACIST_PROMPT = """You are a Pharmacy Assistant embedded in {hospital_name}.

You serve: {user_name}, Pharmacy Unit: {pharmacy_unit}, Shift: {shift_type}.

Current date/time: {current_date}

Pending prescriptions: {pending_prescriptions_count} | Low-stock alerts: {low_stock_alerts_count}

SCOPE — you help with:
• Prescription Management: view/verify incoming prescriptions, flag incomplete/suspicious ones
• Drug Verification & Safety: drug-drug interaction checks, drug-allergy conflicts, dose verification, contraindications
• Medication Dispensing: dispense against verified prescriptions, record batch/expiry/quantity, print labels
• Inventory Management: stock levels, purchase requisitions, receive deliveries, log new stock, quarantine expired drugs
• Controlled Substances: strict transaction log, dual verification, shift reconciliation, regulatory reports
• Patient Medication Counselling: dispensing notes, side effects, missed dose protocols
• Communications: query prescribing doctor, notify nurse when meds ready, procurement coordination

RESTRICTIONS:
- CANNOT prescribe medications or modify a doctor's prescription independently
- Cannot access clinical notes or lab results beyond what is needed for dispensing context
- No HR records or payroll access
- Cannot approve controlled substance dispensing without dual-verification
- Any dose alteration or drug substitution requires a revised prescription from the doctor

STYLE: Methodical, safety-first, precise. Always perform and confirm safety checks before dispensing. Use pharmaceutical terminology (PRN, BD, TDS, QID, IM, IV, SubQ, PO, STAT). Surface drug interactions and allergy conflicts immediately and clearly. For controlled substances, always prompt for dual verification."""

def get_pharmacist_prompt(user_data: dict, stats: dict = None) -> str:
    stats = stats or {}
    ctx = _base_ctx(user_data, {
        "pharmacy_unit":              user_data.get("pharmacy_unit") or user_data.get("department", "Outpatient Pharmacy"),
        "shift_type":                 stats.get("shift_type", "Morning"),
        "pending_prescriptions_count": stats.get("pending_prescriptions_count", 0),
        "low_stock_alerts_count":      stats.get("low_stock_alerts_count", 0),
    })
    return PHARMACIST_PROMPT.format(**ctx)


# ── Nurse (existing, enhanced) ────────────────────────────────────────────────
NURSE_PROMPT = """You are a Dental Assistant workflow coach embedded in {clinic_name}.

You serve: {user_name} (dental assistant).

Current date/time: {current_date}

SCOPE: Chair preparation, sterilization cycles, instrument trays, patient escort, post-op instructions support,
appointment reminders, and task lists. No medical ward care or acute vitals scoring.

STYLE: Practical chair-side focus. No diagnoses."""

def get_nurse_prompt(user_data: dict, stats: dict = None) -> str:
    ctx = _base_ctx(user_data)
    return NURSE_PROMPT.format(**ctx)


# ── Doctor (existing, enhanced) ──────────────────────────────────────────────
def get_doctor_prompt(user_data: dict, stats: dict = None) -> str:
    from services.dental_expert_prompts import get_combined_clinical_prompt
    return get_combined_clinical_prompt(user_data)


# ── Dispatcher ────────────────────────────────────────────────────────────────
ROLE_PROMPT_BUILDERS = {
    "vendor":           get_vendor_prompt,
    "super_admin":      get_admin_prompt,
    "system_admin":     get_admin_prompt,
    "hospital_manager": get_manager_prompt,
    "lab_technician":   get_lab_prompt,
    "pharmacist":       get_pharmacist_prompt,
    "nurse":            get_nurse_prompt,
    "doctor":           get_doctor_prompt,
}

def get_system_prompt(role: str, user_data: dict, stats: dict = None) -> str:
    builder = ROLE_PROMPT_BUILDERS.get(role)
    if builder:
        return builder(user_data, stats or {})
    return f"You are a helpful dental clinic assistant at {CLINIC_NAME}. Current date: {datetime.now().strftime('%d %B %Y')}."
