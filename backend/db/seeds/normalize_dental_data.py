# normalize_dental_data.py — Fix legacy hospital demo labels in PostgreSQL

import json
import logging
import re
from sqlalchemy.orm import Session
from db.models.appointment import Appointment
from db.models.task import Task
from db.models.lab_request import LabRequest
from db.models.consultation import Consultation
from db.models.patient import PatientProfile
from db.models.prescription import Prescription
from db.models.user import User
from db.models.role import Role
from db.models.doctor_profile import DoctorProfile
from services.dental_domain import DENTAL_IMAGING_RATES, NON_DENTAL_LAB_KEYWORDS

logger = logging.getLogger(__name__)

_DEFAULT_DENTAL_IMAGING = DENTAL_IMAGING_RATES[0]['name'] if DENTAL_IMAGING_RATES else 'Intraoral X-Ray (IOPA)'

LEGACY_SERVICE_RENAMES = {
    'Chest Pain Evaluation': 'Tooth Pain — URG',
    'Joint Pain': 'Crown Follow-up',
    'Diabetes Review': 'Root Canal Follow-up',
    'Diabetes Follow-up': 'Root Canal Follow-up',
    'BP Review': 'Scaling & Polishing',
    'Blood Pressure Check': 'Periodontal Assessment',
    'Skin Allergy': 'Gum Consultation',
    'Post-discharge Review': 'Implant Follow-up',
    'Annual Checkup': 'Dental Check-up',
    'Post-surgery Review': 'Post-extraction Review',
    'General Consultation': 'Dental Consultation',
    'Scheduled Consultation': 'Dental Consultation',
    'Follow-up Visit': 'Dental Follow-up',
    'Tooth Pain Evaluation': 'Tooth Pain — URG',
    'Chest pain — rule out MI': 'Severe tooth pain — acute',
    'Pneumonia — observation': 'Post-extraction observation',
    'Post-operative ICU monitoring': 'Post-surgical dental monitoring',
}

LEGACY_SPECIALIZATION_RENAMES = {
    'General Medicine': 'General Dentist',
    'Internal Medicine': 'General Dentist',
    'Cardiology': 'General Dentist',
    'Orthopedics': 'General Dentist',
    'Medicine': 'General Dentist',
}

LEGACY_TASK_RENAMES = {
    'Cardiology consult': 'Periodontal review',
    'Review morning vitals': 'Review pre-op dental charts',
    'Check BP and glucose for diabetic patients': 'Review perio charts for recall patients',
    'Lab results review': 'Review pending dental imaging results',
}

LEGACY_LAB_RENAMES = {
    'Chest X-Ray': 'OPG (Panoramic)',
    'CBC': 'Intraoral X-Ray (IOPA)',
    'CBC Test': 'Intraoral X-Ray (IOPA)',
    'Lipid Profile': 'CBCT (Limited Field)',
    'Blood Sugar': 'IOPA — periapical',
    'Blood Sugar (Fasting)': 'IOPA — periapical',
    'Thyroid Panel': 'OPG (Panoramic)',
    'Liver Function Test': 'OPG (Panoramic)',
    'General Panel': 'OPG (Panoramic)',
    'Complete Blood Count': 'Intraoral X-Ray (IOPA)',
    'LFT': 'OPG (Panoramic)',
    'Renal Function Test': 'CBCT (Limited Field)',
    'Urine Routine': 'Periapical Radiograph',
}

HOSPITAL_LAB_CATEGORIES = {
    'Hematology': 'Dental Imaging',
    'Biochemistry': 'Dental Imaging',
    'Endocrine': 'Dental Imaging',
    'Pathology': 'Dental Imaging',
    'Radiology': 'Dental Imaging',
    'Laboratory': 'Dental Imaging',
}

LEGACY_TEXT_SUBS = [
    (r'\bChest Pain Evaluation\b', 'Tooth Pain — URG'),
    (r'\bJoint Pain\b', 'Crown Follow-up'),
    (r'\bDiabetes Review\b', 'Root Canal Follow-up'),
    (r'\bDiabetes Follow-up\b', 'Root Canal Follow-up'),
    (r'\bBlood Pressure Check\b', 'Periodontal Assessment'),
    (r'\bSkin Allergy\b', 'Gum Consultation'),
    (r'\bchest pain\b', 'tooth pain'),
    (r'\bHypertension with Type 2 DM\b', 'Chronic periodontitis'),
    (r'\bFollow-up diabetes\b', 'Root canal follow-up'),
    (r'\bFever and cough\b', 'Dental pain and swelling'),
    (r'\bProductive cough\b', 'Localized gingival swelling'),
    (r'\bCBC and lipid panel\b', 'dental imaging (IOPA / OPG)'),
    (r'\bLiver Function Test\b', 'OPG (Panoramic)'),
    (r'\bLipid Profile\b', 'CBCT (Limited Field)'),
    (r'\bSeeded lab order\b', 'Dental imaging order'),
]

SEED_NOTE_PREFIXES = ('Seeded — ', 'Seeded OPD — ', 'Seeded - ', 'Seeded OPD - ')


def _is_non_dental_lab_name(name: str) -> bool:
    low = (name or '').lower()
    if not low:
        return False
    if any(d in low for d in ('iopa', 'opg', 'cbct', 'periapical', 'cephalometric', 'dental', 'crown', 'denture', 'orthodontic')):
        return False
    return any(kw in low for kw in NON_DENTAL_LAB_KEYWORDS)


def _map_lab_test_name(name: str) -> str:
    test = (name or '').strip()
    if not test:
        return _DEFAULT_DENTAL_IMAGING
    if test in LEGACY_LAB_RENAMES:
        return LEGACY_LAB_RENAMES[test]
    if _is_non_dental_lab_name(test):
        return _DEFAULT_DENTAL_IMAGING
    return test


def _fix_lab_notes(text: str) -> str:
    if not text:
        return text
    out = text
    for old, new in LEGACY_LAB_RENAMES.items():
        out = out.replace(old, new)
    if re.search(r'Seeded lab order\s*[—\-]', out, re.I):
        m = re.search(r'Seeded lab order\s*[—\-]\s*(.+)$', out, re.I)
        remainder = (m.group(1).strip() if m else '')
        mapped = _map_lab_test_name(remainder)
        out = f'Dental imaging order — {mapped}'
    for pattern, repl in LEGACY_TEXT_SUBS:
        out = re.sub(pattern, repl, out, flags=re.IGNORECASE)
    return out


def _apply_text_fixes(text: str) -> str:
    if not text or not isinstance(text, str):
        return text
    out = text.strip()
    for old, new in sorted(LEGACY_SERVICE_RENAMES.items(), key=lambda x: -len(x[0])):
        if old in out:
            out = out.replace(old, new)
    for pattern, repl in LEGACY_TEXT_SUBS:
        out = re.sub(pattern, repl, out, flags=re.IGNORECASE)
    for prefix in SEED_NOTE_PREFIXES:
        if out.startswith(prefix):
            remainder = out[len(prefix):].strip()
            mapped = LEGACY_SERVICE_RENAMES.get(remainder, remainder)
            out = f'Dental visit — {mapped}'
            break
    out = out.replace('Dental Dental ', 'Dental ').replace('Crown Dental Follow-up', 'Crown Follow-up')
    out = out.replace('Implant Dental Follow-up', 'Implant Follow-up')
    out = out.replace('Root Canal Dental Follow-up', 'Root Canal Follow-up')
    return _fix_lab_notes(out)


def _normalize_lab_row(lr) -> bool:
    changed = False
    new_name = _map_lab_test_name(lr.test_name)
    if new_name != (lr.test_name or '').strip():
        lr.test_name = new_name
        changed = True
    cat = (lr.test_category or '').strip()
    if cat in HOSPITAL_LAB_CATEGORIES:
        lr.test_category = HOSPITAL_LAB_CATEGORIES[cat]
        changed = True
    elif cat and cat not in ('Dental Imaging', 'Prosthetic Lab', 'Dental Lab') and _is_non_dental_lab_name(cat):
        lr.test_category = 'Dental Imaging'
        changed = True
    if lr.notes:
        fixed = _fix_lab_notes(lr.notes)
        if fixed != lr.notes:
            lr.notes = fixed
            changed = True
    if lr.result_text and _is_non_dental_lab_name(lr.result_text):
        lr.result_text = 'Dental imaging report — within normal limits (demo).'
        changed = True
    return changed


def normalize_dental_demo_data(session: Session) -> dict:
    """Rename hospital-era demo strings. Safe to run every startup."""
    counts = {
        'appointments': 0, 'appointment_notes': 0, 'tasks': 0, 'lab': 0,
        'consultations': 0, 'patient_flags': 0, 'prescriptions': 0, 'lab_reports': 0,
        'doctor_names': 0, 'doctor_profiles': 0,
    }

    doctor_role = session.query(Role).filter_by(key='doctor').first()
    if doctor_role:
        for user in session.query(User).filter_by(role_id=doctor_role.id).all():
            fn = (user.full_name or '').strip()
            cleaned = re.sub(r'^Dr\.?\s+', '', fn, flags=re.IGNORECASE).strip()
            if cleaned and cleaned != fn:
                user.full_name = cleaned
                counts['doctor_names'] += 1

    for appt in session.query(Appointment).all():
        name = (appt.service_name or '').strip()
        new_name = LEGACY_SERVICE_RENAMES.get(name) or name
        if name != new_name:
            appt.service_name = new_name
            counts['appointments'] += 1
        elif name and any(x in name.lower() for x in ('chest pain', 'joint pain', 'diabetes', 'blood pressure', 'cardiology')):
            if 'chest' in name.lower():
                appt.service_name = 'Tooth Pain — URG'
            elif 'joint' in name.lower():
                appt.service_name = 'Crown Follow-up'
            elif 'diabetes' in name.lower():
                appt.service_name = 'Root Canal Follow-up'
            else:
                appt.service_name = 'Dental Consultation'
            counts['appointments'] += 1

        if appt.notes:
            fixed = _apply_text_fixes(appt.notes)
            if fixed != appt.notes:
                appt.notes = fixed
                counts['appointment_notes'] += 1

    for task in session.query(Task).all():
        if task.title and task.title.strip() in LEGACY_TASK_RENAMES:
            task.title = LEGACY_TASK_RENAMES[task.title.strip()]
            counts['tasks'] += 1
        if task.description:
            fixed = _apply_text_fixes(task.description)
            if fixed != task.description:
                task.description = fixed
                counts['tasks'] += 1

    for prof in session.query(DoctorProfile).all():
        spec = (prof.specialization or '').strip()
        if spec in LEGACY_SPECIALIZATION_RENAMES:
            prof.specialization = LEGACY_SPECIALIZATION_RENAMES[spec]
            counts['doctor_profiles'] += 1
        elif spec and spec.lower() in ('general medicine', 'internal medicine', 'cardiology'):
            prof.specialization = 'General Dentist'
            counts['doctor_profiles'] += 1
        dept = (prof.department or '').strip()
        if dept.lower() in ('opd', 'general medicine', 'medicine', 'general ward'):
            prof.department = 'General Dentistry'
            counts['doctor_profiles'] += 1

    for lr in session.query(LabRequest).all():
        if _normalize_lab_row(lr):
            counts['lab'] += 1

    try:
        from db.models.lab_report import LabReport
        for report in session.query(LabReport).all():
            changed = False
            new_name = _map_lab_test_name(report.test_name)
            if new_name != (report.test_name or '').strip():
                report.test_name = new_name
                changed = True
            cat = (report.test_category or '').strip()
            if cat in HOSPITAL_LAB_CATEGORIES:
                report.test_category = HOSPITAL_LAB_CATEGORIES[cat]
                changed = True
            if report.notes:
                fixed = _fix_lab_notes(report.notes)
                if fixed != report.notes:
                    report.notes = fixed
                    changed = True
            if changed:
                counts['lab_reports'] += 1
    except Exception:
        pass

    for c in session.query(Consultation).all():
        changed = False
        for field in ('chief_complaint', 'subjective', 'objective', 'assessment', 'plan'):
            val = getattr(c, field, None)
            if val:
                fixed = _apply_text_fixes(val)
                if fixed != val:
                    setattr(c, field, fixed)
                    changed = True
        if changed:
            counts['consultations'] += 1

    for rx in session.query(Prescription).all():
        if rx.notes:
            fixed = _apply_text_fixes(rx.notes)
            if fixed != rx.notes:
                rx.notes = fixed
                counts['prescriptions'] += 1
        if rx.medication:
            fixed = _apply_text_fixes(rx.medication)
            if fixed != rx.medication:
                rx.medication = fixed
                counts['prescriptions'] += 1

    for prof in session.query(PatientProfile).all():
        flags = prof.get_flags() if hasattr(prof, 'get_flags') else {}
        if not flags:
            continue
        changed = False
        for key in ('primary_diagnosis', 'dietary_notes', 'allergy_alert'):
            if flags.get(key):
                fixed = _apply_text_fixes(str(flags[key]))
                if fixed != flags[key]:
                    flags[key] = fixed
                    changed = True
        if changed:
            prof.clinical_flags = json.dumps(flags)
            counts['patient_flags'] += 1

    if any(counts.values()):
        logger.info('Dental normalize: %s', counts)
    return counts
