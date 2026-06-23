/** Dental clinic product catalog — mirrors backend services/dental_domain.py */

export const CLINIC_NAME = 'Khincha Dental Centre';

/** Visit types when booking at front desk */
export const VISIT_CATEGORIES = [
    { id: 'clinical', label: 'Clinical patient' },
    { id: 'general_visitor', label: 'General visitor' },
    { id: 'sales_rep', label: 'Sales representative' },
];

export const OPD_CLINICAL_SERVICES = [
    'Dental Consultation',
    'Chief Dentist Consultation',
    'Comprehensive Exam',
    'Treatment Plan Review',
    'Crown Prep Review',
];

export const NON_CLINICAL_SERVICES = {
    general_visitor: 'General Visitor Meeting',
    sales_rep: 'Sales Representative Visit',
};

export const isNonClinicalVisit = (visitCategory) =>
    visitCategory === 'general_visitor' || visitCategory === 'sales_rep';

/** Merged visit types + treatment catalog for booking dropdown */
export const bookableVisitServices = (bookingOptions) => {
    const seen = new Set();
    const out = [];
    const add = (name, group, extra = {}) => {
        const n = (name || '').trim();
        if (!n || seen.has(n)) return;
        seen.add(n);
        out.push({ name: n, group, ...extra });
    };
    (bookingOptions?.bookable_services || []).forEach(s => add(s.name, s.group || 'Procedure', s));
    (bookingOptions?.clinical_services || OPD_CLINICAL_SERVICES).forEach(name =>
        add(name, 'Visit type', { duration_minutes: bookingOptions?.consultation_duration_minutes || 20 }),
    );
    (bookingOptions?.treatment_catalog || []).forEach(t =>
        add(t.name, 'Treatment plan', { duration_minutes: t.duration_minutes, cost: t.cost }),
    );
    return out;
};

export const defaultServiceForCategory = (visitCategory, serviceName) => {
    if (visitCategory === 'general_visitor') return NON_CLINICAL_SERVICES.general_visitor;
    if (visitCategory === 'sales_rep') return NON_CLINICAL_SERVICES.sales_rep;
    if (serviceName && OPD_CLINICAL_SERVICES.includes(serviceName)) return serviceName;
    return OPD_CLINICAL_SERVICES[0];
};

export const DENTAL_SPECIALIZATIONS = [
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
];

/** Human-readable role labels (DB role key → UI label) */
export const ROLE_LABELS = {
    system_admin: 'Clinic Administrator',
    super_admin: 'Clinic Administrator',
    hospital_manager: 'Clinic Manager',
    doctor: 'Dentist',
    head_nurse: 'Lead Dental Assistant',
    nurse: 'Dental Assistant',
    lab_incharge: 'Dental Lab Incharge',
    lab_technician: 'Dental Lab Technician',
    pharmacist: 'Dispensary',
    front_desk: 'Front Desk',
    patient: 'Patient',
    vendor: 'Vendor',
};

export const roleLabel = (role) => ROLE_LABELS[role] || (role || '').replace(/_/g, ' ');

/** Strip duplicate "Dr." prefix and format for display */
export const formatDoctorName = (fullName, { short = false } = {}) => {
    const raw = (fullName || '').trim().replace(/^Dr\.?\s+/i, '').trim();
    if (!raw) return short ? 'Doctor' : 'Doctor';
    if (short) return `Dr. ${raw.split(/\s+/)[0]}`;
    return `Dr. ${raw}`;
};

export const doctorInitial = (fullName) => {
    const raw = (fullName || '').trim().replace(/^Dr\.?\s+/i, '');
    return raw ? raw.charAt(0).toUpperCase() : 'D';
};

export const DENTAL_LAB_SUGGESTIONS = [
    'Intraoral X-Ray (IOPA)',
    'OPG (Panoramic)',
    'CBCT (Limited Field)',
    'Periapical Radiograph',
    'Cephalometric X-Ray',
    'Crown & Bridge Lab Work',
    'Denture Lab Fabrication',
];

export const DENTAL_EXPERTS = [
    { id: 'dental_doctor', label: 'Senior General Dentist', description: 'Diagnosis, restorative & preventive care' },
    { id: 'dental_surgeon', label: 'Oral & Maxillofacial Surgeon', description: 'Extractions, surgery, implants' },
    { id: 'dental_consultant', label: 'Treatment Planning Consultant', description: 'Phased plans & second opinions' },
    { id: 'clinic_business', label: 'Clinic Operations Advisor', description: 'Billing, inventory, pricing & trends' },
];

/** @deprecated use DENTAL_SPECIALIZATIONS */
export const SPECIALIZATIONS = DENTAL_SPECIALIZATIONS;
