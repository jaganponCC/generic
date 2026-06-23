# dental_domain.py — Single source of truth for dental clinic product scope
# Used by seeds, public API, AI experts, and documentation.

CLINIC_NAME = 'Khincha Dental Centre'
CLINIC_TAGLINE = 'Dental Clinic Management'

# OPD appointment visit categories (stored on appointments.visit_category)
VISIT_CATEGORY_CLINICAL = 'clinical'
VISIT_CATEGORY_GENERAL_VISITOR = 'general_visitor'
VISIT_CATEGORY_SALES_REP = 'sales_rep'

BOOKING_URGENCY_CASUAL = 'casual'
BOOKING_URGENCY_URGENT = 'urgent'


def normalize_booking_urgency(value: str | None) -> str:
    """Appointment booking lane: casual (routine) vs urgent (prioritise clinically)."""
    v = (value or BOOKING_URGENCY_CASUAL).strip().lower()
    if v in ('urgent', 'priority', 'acute', 'walkin_urgent'):
        return BOOKING_URGENCY_URGENT
    return BOOKING_URGENCY_CASUAL


def infer_booking_urgency_from_service_name(service_name: str | None) -> str:
    """Seed/migration helper: urgent demo labels (— URG / - URG suffix, not SUBSTRING in SURGERY)."""
    su = (service_name or '').upper()
    if '— URG' in su or '- URG' in su or 'EMERGENCY' in su:
        return BOOKING_URGENCY_URGENT
    return BOOKING_URGENCY_CASUAL


# Bookable clinical procedures — drives Today's Load / Procedure Mix (per doctor, per day)
OPD_CLINICAL_SERVICES = [
    'Dental Consultation',
    'Chief Dentist Consultation',
    'Comprehensive Exam',
    'Treatment Plan Review',
    'Crown Prep Review',
]

NON_CLINICAL_SERVICE_NAMES = {
    VISIT_CATEGORY_GENERAL_VISITOR: 'General Visitor Meeting',
    VISIT_CATEGORY_SALES_REP: 'Sales Representative Visit',
}


def is_non_clinical_visit(visit_category: str | None) -> bool:
    return (visit_category or VISIT_CATEGORY_CLINICAL) in (
        VISIT_CATEGORY_GENERAL_VISITOR,
        VISIT_CATEGORY_SALES_REP,
    )


def default_service_for_visit_category(visit_category: str | None) -> str:
    vc = (visit_category or VISIT_CATEGORY_CLINICAL).strip().lower()
    if vc in NON_CLINICAL_SERVICE_NAMES:
        return NON_CLINICAL_SERVICE_NAMES[vc]
    return OPD_CLINICAL_SERVICES[0]


def normalize_booking_service(visit_category: str | None, service_name: str | None) -> str:
    """Validate and normalize service label for an appointment."""
    vc = (visit_category or VISIT_CATEGORY_CLINICAL).strip().lower()
    if is_non_clinical_visit(vc):
        return NON_CLINICAL_SERVICE_NAMES.get(vc, 'General Visitor Meeting')
    name = (service_name or '').strip()
    if name:
        return name
    return OPD_CLINICAL_SERVICES[0]


def bookable_visit_services(session=None) -> list[dict]:
    """OPD visit types + treatment catalog for front-desk booking dropdown."""
    from services.dental_billing_service import get_treatment_catalog
    seen: set[str] = set()
    items: list[dict] = []
    for name in OPD_CLINICAL_SERVICES:
        if name not in seen:
            seen.add(name)
            items.append({'name': name, 'group': 'Visit type', 'duration_minutes': 20})
    if session is not None:
        for t in get_treatment_catalog(session, active_only=True):
            n = (t.get('name') or '').strip()
            if not n or n in seen:
                continue
            seen.add(n)
            items.append({
                'name': n,
                'group': 'Treatment plan',
                'duration_minutes': t.get('duration_minutes', 30),
                'cost': t.get('cost', 0),
            })
    return items


def booking_options_payload(session=None) -> dict:
    from services.dental_billing_service import get_treatment_catalog
    from services.next_visit_plan import DEFAULT_CONSULTATION_MINUTES
    catalog = []
    if session is not None:
        catalog = get_treatment_catalog(session, active_only=True)
    return {
        'visit_categories': [
            {'id': VISIT_CATEGORY_CLINICAL, 'label': 'Clinical patient'},
            {'id': VISIT_CATEGORY_GENERAL_VISITOR, 'label': 'General visitor'},
            {'id': VISIT_CATEGORY_SALES_REP, 'label': 'Sales representative'},
        ],
        'clinical_services': OPD_CLINICAL_SERVICES,
        'non_clinical_services': NON_CLINICAL_SERVICE_NAMES,
        'consultation_duration_minutes': DEFAULT_CONSULTATION_MINUTES,
        'treatment_catalog': catalog,
        'bookable_services': bookable_visit_services(session),
    }

# Clinical departments (chair-side / specialty units — not hospital wards)
DENTAL_DEPARTMENTS = [
    {'name': 'General Dentistry', 'code': 'GEN'},
    {'name': 'Conservative & Endodontics', 'code': 'ENDO'},
    {'name': 'Periodontics', 'code': 'PERIO'},
    {'name': 'Orthodontics', 'code': 'ORTHO'},
    {'name': 'Prosthodontics', 'code': 'PROSTH'},
    {'name': 'Pediatric Dentistry', 'code': 'PEDO'},
    {'name': 'Oral & Maxillofacial Surgery', 'code': 'OMS'},
    {'name': 'Oral Medicine & Radiology', 'code': 'RAD'},
    {'name': 'Implantology', 'code': 'IMPL'},
    {'name': 'Cosmetic & Aesthetic Dentistry', 'code': 'AEST'},
    {'name': 'Front Office & Billing', 'code': 'FO'},
    {'name': 'Dental Laboratory', 'code': 'LAB'},
    {'name': 'Sterilization & Infection Control', 'code': 'STER'},
]

DENTAL_SPECIALIZATIONS = [
    'General Dentist',
    'Conservative Dentist & Endodontist',
    'Periodontist',
    'Orthodontist',
    'Prosthodontist',
    'Pedodontist',
    'Oral & Maxillofacial Surgeon',
    'Implantologist',
    'Cosmetic Dentist',
    'Oral Radiologist',
    'Senior Dental Consultant',
]

# Default treatment catalog with indicative INR pricing (metro India, 2024–2026 band)
DENTAL_TREATMENT_CATALOG = [
    {'name': 'Dental Consultation', 'cost': 500, 'category': 'consultation', 'duration_min': 20},
    {'name': 'Scaling & Polishing', 'cost': 3500, 'category': 'preventive', 'duration_min': 45},
    {'name': 'Fluoride Application', 'cost': 1200, 'category': 'preventive', 'duration_min': 15},
    {'name': 'Dental Filling (Composite)', 'cost': 1800, 'category': 'restorative', 'duration_min': 40},
    {'name': 'Root Canal Treatment (Anterior)', 'cost': 4500, 'category': 'endodontics', 'duration_min': 60},
    {'name': 'Root Canal Treatment (Molar)', 'cost': 8500, 'category': 'endodontics', 'duration_min': 90},
    {'name': 'Crown (Metal Ceramic)', 'cost': 8000, 'category': 'prosthodontics', 'duration_min': 60},
    {'name': 'Crown (Zirconia / Ceramic)', 'cost': 15000, 'category': 'prosthodontics', 'duration_min': 60},
    {'name': 'Tooth Extraction (Simple)', 'cost': 2500, 'category': 'surgery', 'duration_min': 30},
    {'name': 'Surgical Extraction / Impaction', 'cost': 6500, 'category': 'surgery', 'duration_min': 60},
    {'name': 'Dental Implant (Single)', 'cost': 35000, 'category': 'implantology', 'duration_min': 90},
    {'name': 'Teeth Whitening', 'cost': 12000, 'category': 'aesthetic', 'duration_min': 60},
    {'name': 'Braces Consultation', 'cost': 500, 'category': 'orthodontics', 'duration_min': 30},
    {'name': 'Clear Aligners (per arch)', 'cost': 85000, 'category': 'orthodontics', 'duration_min': 45},
    {'name': 'Complete Denture', 'cost': 18000, 'category': 'prosthodontics', 'duration_min': 60},
    {'name': 'Pediatric Pulpotomy', 'cost': 3500, 'category': 'pediatric', 'duration_min': 45},
]

DENTAL_IMAGING_RATES = [
    {'name': 'Intraoral X-Ray (IOPA)', 'cost': 250},
    {'name': 'OPG (Panoramic)', 'cost': 900},
    {'name': 'CBCT (Limited Field)', 'cost': 3500},
]

# Lab / imaging orders allowed in this product (no hospital pathology panels)
DENTAL_LAB_ORDERS = [
    {'name': 'Intraoral X-Ray (IOPA)', 'category': 'Dental Imaging'},
    {'name': 'OPG (Panoramic)', 'category': 'Dental Imaging'},
    {'name': 'CBCT (Limited Field)', 'category': 'Dental Imaging'},
    {'name': 'Cephalometric X-Ray', 'category': 'Dental Imaging'},
    {'name': 'Periapical Radiograph', 'category': 'Dental Imaging'},
    {'name': 'Crown & Bridge Lab Work', 'category': 'Prosthetic Lab'},
    {'name': 'Denture Lab Fabrication', 'category': 'Prosthetic Lab'},
    {'name': 'Orthodontic Study Models', 'category': 'Prosthetic Lab'},
]

# Hospital lab test names that must never appear in UI (used by normalize + validation)
NON_DENTAL_LAB_KEYWORDS = (
    'liver', 'lipid', 'cbc', 'thyroid', 'hematology', 'biochemistry',
    'pathology', 'blood sugar', 'fasting glucose', 'hba1c', 'urinalysis',
    'cardiac', 'troponin', 'chest x', 'mri brain', 'ct abdomen',
)

DENTAL_INVENTORY_CATEGORIES = [
    'Consumables (gloves, masks, bibs)',
    'Restorative materials (composite, cement)',
    'Endodontic supplies (files, gutta-percha)',
    'Prosthetic lab supplies',
    'Implant kits & components',
    'Orthodontic supplies',
    'Sterilization & disinfection',
    'Anesthetics & pharmaceuticals',
]

# Features intentionally OUT OF SCOPE for this product
EXCLUDED_HOSPITAL_FEATURES = [
    'Inpatient wards, ICU, bed charges, nurse daily ward rates',
    'Acute care vitals scoring (NEWS), SBAR inpatient handoffs',
    'Non-dental specialties (cardiology, oncology, etc.)',
    'Generic hospital SOAP / ICD-10 discharge workflows',
    'Emergency department triage unrelated to dental trauma',
]

MARKET_PRICING_NOTES = """
India dental clinic pricing drivers (2025–2026):
- Metro tier-1: premium for zirconia, implants, aligners; competition on scaling packages.
- Tier-2/3: lower chair fees; bundle preventive + restorative for family plans.
- Trends: digital scans, chairside CAD/CAM, subscription hygiene plans, EMI for implants/aligners.
- Cost structure: dentist time, lab outsource, implant brand, rent per chair, assistant ratio.
"""


def get_public_catalog() -> dict:
    """Payload for GET /api/public/dental-catalog."""
    return {
        'clinic_name': CLINIC_NAME,
        'tagline': CLINIC_TAGLINE,
        'departments': DENTAL_DEPARTMENTS,
        'specializations': DENTAL_SPECIALIZATIONS,
        'treatment_catalog': DENTAL_TREATMENT_CATALOG,
        'imaging_rates': DENTAL_IMAGING_RATES,
        'inventory_categories': DENTAL_INVENTORY_CATEGORIES,
        'excluded_features': EXCLUDED_HOSPITAL_FEATURES,
        'experts': [
            {'id': 'dental_doctor', 'title': 'Senior General Dentist', 'focus': 'Diagnosis, restorative, preventive care'},
            {'id': 'dental_surgeon', 'title': 'Oral & Maxillofacial Surgeon', 'focus': 'Extractions, impactions, trauma, implants'},
            {'id': 'dental_consultant', 'title': 'Consultant Treatment Planner', 'focus': 'Multi-visit plans, referrals, second opinions'},
            {'id': 'clinic_business', 'title': 'Clinic Operations & Pricing Advisor', 'focus': 'Billing, inventory, margins, market pricing'},
        ],
    }
