"""Next-visit treatment plan — captured at bill submit, consumed at front-desk booking."""

from __future__ import annotations

import json
from datetime import date, datetime, time, timedelta
from typing import Any

from db.models.patient import PatientProfile

from services.dental_billing_service import get_treatment_catalog, treatment_by_id

NEXT_VISIT_FLAG_KEY = 'next_visit_plan'
DEFAULT_CONSULTATION_MINUTES = 20
VISIT_BUFFER_MINUTES = 5


def _treatment_duration_minutes(entry: dict) -> int:
    for key in ('duration_minutes', 'duration_min', 'duration'):
        raw = entry.get(key)
        if raw is not None:
            try:
                return max(5, int(float(raw)))
            except (TypeError, ValueError):
                pass
    return 30


def normalize_plan_treatment(raw: dict, catalog_by_id: dict) -> dict | None:
    tid = (raw.get('id') or '').strip()
    name = (raw.get('name') or raw.get('description') or '').strip()
    if tid and tid in catalog_by_id:
        c = catalog_by_id[tid]
        return {
            'id': c['id'],
            'name': c['name'],
            'cost': c.get('cost', 0),
            'duration_minutes': _treatment_duration_minutes(c),
        }
    if name:
        for c in catalog_by_id.values():
            if c['name'].lower() == name.lower():
                return {
                    'id': c['id'],
                    'name': c['name'],
                    'cost': c.get('cost', 0),
                    'duration_minutes': _treatment_duration_minutes(c),
                }
        return {
            'id': tid or name.lower().replace(' ', '-'),
            'name': name,
            'cost': float(raw.get('cost') or raw.get('unit_price') or 0),
            'duration_minutes': _treatment_duration_minutes(raw),
        }
    return None


def compute_visit_duration(
    treatments: list[dict],
    *,
    include_consultation: bool = True,
    consultation_minutes: int = DEFAULT_CONSULTATION_MINUTES,
) -> dict:
    """Sum catalog durations; consultation added once for regular visits."""
    treatment_minutes = sum(_treatment_duration_minutes(t) for t in treatments)
    consult = consultation_minutes if include_consultation else 0
    total = consult + treatment_minutes + (VISIT_BUFFER_MINUTES if treatments else 0)
    return {
        'consultation_minutes': consult,
        'treatment_minutes': treatment_minutes,
        'buffer_minutes': VISIT_BUFFER_MINUTES if treatments else 0,
        'total_minutes': max(consult, total),
    }


def service_label_for_plan(treatments: list[dict], fallback: str = 'Dental Consultation') -> str:
    if not treatments:
        return fallback
    if len(treatments) == 1:
        return treatments[0]['name']
    names = [t['name'] for t in treatments[:3]]
    label = ', '.join(names)
    if len(treatments) > 3:
        label += f' +{len(treatments) - 3} more'
    return label


def get_next_visit_plan(flags: dict | None) -> dict | None:
    if not flags:
        return None
    plan = flags.get(NEXT_VISIT_FLAG_KEY)
    if isinstance(plan, str):
        try:
            plan = json.loads(plan)
        except json.JSONDecodeError:
            return None
    if not isinstance(plan, dict) or not plan.get('treatments'):
        return None
    return plan


def save_next_visit_plan(
    session,
    patient_user_id: str,
    doctor_id: str,
    doctor_name: str,
    treatments_raw: list,
    *,
    visit_type: str = 'regular',
    notes: str = '',
) -> dict:
    catalog = get_treatment_catalog(session, active_only=False)
    by_id = {t['id']: t for t in catalog}
    treatments = []
    for raw in treatments_raw or []:
        if not isinstance(raw, dict):
            continue
        n = normalize_plan_treatment(raw, by_id)
        if n:
            treatments.append(n)
    if not treatments:
        raise ValueError('Select at least one treatment for the next visit')

    is_follow_up = (visit_type or '').strip().lower() == 'follow_up'
    duration = compute_visit_duration(
        treatments,
        include_consultation=not is_follow_up,
    )
    plan = {
        'doctor_id': str(doctor_id),
        'doctor_name': doctor_name or '',
        'visit_type': 'follow_up' if is_follow_up else 'regular',
        'treatments': treatments,
        'service_label': service_label_for_plan(treatments),
        'notes': (notes or '').strip(),
        'planned_at': datetime.utcnow().isoformat() + 'Z',
        **duration,
    }
    profile = session.query(PatientProfile).filter_by(user_id=patient_user_id).first()
    if profile:
        flags = profile.get_flags()
        flags[NEXT_VISIT_FLAG_KEY] = plan
        profile.clinical_flags = json.dumps(flags)
    return plan


def clear_next_visit_plan(session, patient_user_id: str) -> None:
    profile = session.query(PatientProfile).filter_by(user_id=patient_user_id).first()
    if not profile:
        return
    flags = profile.get_flags()
    if NEXT_VISIT_FLAG_KEY in flags:
        del flags[NEXT_VISIT_FLAG_KEY]
        profile.clinical_flags = json.dumps(flags)


def plan_to_booking_hints(plan: dict) -> dict:
    """Payload for front desk / patient booking UI."""
    if not plan:
        return {}
    return {
        'has_plan': True,
        'doctor_id': plan.get('doctor_id'),
        'doctor_name': plan.get('doctor_name'),
        'visit_type': plan.get('visit_type', 'regular'),
        'treatments': plan.get('treatments', []),
        'service_label': plan.get('service_label', ''),
        'notes': plan.get('notes', ''),
        'consultation_minutes': plan.get('consultation_minutes', DEFAULT_CONSULTATION_MINUTES),
        'treatment_minutes': plan.get('treatment_minutes', 0),
        'total_minutes': plan.get('total_minutes', DEFAULT_CONSULTATION_MINUTES),
        'duration_summary': format_duration_summary(plan),
        'planned_at': plan.get('planned_at'),
    }


def format_duration_summary(plan: dict) -> str:
    consult = int(plan.get('consultation_minutes') or 0)
    treat = int(plan.get('treatment_minutes') or 0)
    total = int(plan.get('total_minutes') or consult + treat)
    parts = []
    if consult:
        parts.append(f'consultation ~{consult} min')
    if treat:
        parts.append(f'treatment ~{treat} min')
    return f"Approx. {total} min total ({', '.join(parts)})" if parts else f'Approx. {total} min'


def end_time_from_start(start: time, total_minutes: int) -> time:
    base = datetime.combine(date.today(), start)
    end_dt = base + timedelta(minutes=max(15, int(total_minutes)))
    return end_dt.time()


def planned_treatments_json(treatments: list[dict]) -> str:
    return json.dumps([
        {'id': t.get('id'), 'name': t.get('name'), 'duration_minutes': t.get('duration_minutes', 30)}
        for t in treatments
    ])
