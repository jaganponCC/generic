"""Build and persist patient clinical_flags (allergies, dietary notes, safety flags)."""

from __future__ import annotations

import json
from datetime import date as date_type
from typing import Any

from db.models.patient import PatientProfile


def parse_profile_date(val) -> date_type | None:
    if not val:
        return None
    if isinstance(val, date_type):
        return val
    if isinstance(val, str):
        try:
            return date_type.fromisoformat(val[:10])
        except ValueError:
            return None
    return None

TEXT_FLAG_KEYS = ('allergy_alert', 'dietary_notes', 'life_intel', 'primary_diagnosis')
BOOLEAN_FLAG_KEYS = (
    'fall_risk',
    'pressure_ulcer_risk',
    'sundowning_risk',
    'icu_delirium',
    'isolation',
    'nil_by_mouth',
)


def _normalize_allergy_value(data: dict) -> str:
    if data.get('allergy_alert'):
        return str(data['allergy_alert']).strip()
    allergies = data.get('allergies')
    if isinstance(allergies, list):
        return ', '.join(str(a).strip() for a in allergies if str(a).strip())
    if isinstance(allergies, str) and allergies.strip():
        return allergies.strip()
    if data.get('allergy'):
        return str(data['allergy']).strip()
    return ''


def build_clinical_flags_from_registration(data: dict | None) -> dict:
    """Extract clinical flag fields from registration / profile payloads."""
    if not data:
        return {}
    flags: dict[str, Any] = {}

    allergy = _normalize_allergy_value(data)
    if allergy:
        flags['allergy_alert'] = allergy

    for key in TEXT_FLAG_KEYS:
        if key == 'allergy_alert':
            continue
        raw = data.get(key)
        if key == 'primary_diagnosis' and not raw:
            raw = data.get('diagnosis')
        val = (raw or '').strip() if isinstance(raw, str) else raw
        if val:
            flags[key] = val

    for key in BOOLEAN_FLAG_KEYS:
        if data.get(key) in (True, 'true', '1', 1, 'yes', 'on'):
            flags[key] = True

    contact = (data.get('contact_type') or '').strip().lower()
    if contact in ('patient', 'general_visitor', 'sales_rep'):
        flags['contact_type'] = contact

    return flags


def merge_clinical_flags(existing: dict, incoming: dict) -> dict:
    merged = dict(existing or {})
    for key, val in (incoming or {}).items():
        if key in BOOLEAN_FLAG_KEYS:
            merged[key] = bool(val)
        elif val is not None and str(val).strip():
            merged[key] = str(val).strip()
        elif key in merged and key in TEXT_FLAG_KEYS:
            merged.pop(key, None)
    return merged


def apply_clinical_flags_to_profile(profile: PatientProfile, data: dict | None) -> None:
    incoming = build_clinical_flags_from_registration(data)
    if not incoming:
        return
    merged = merge_clinical_flags(profile.get_flags(), incoming)
    profile.clinical_flags = json.dumps(merged)


def apply_clinical_flags_update(profile: PatientProfile, data: dict | None) -> None:
    """Replace flags when client sends explicit clinical_flags / flags object."""
    if not data or not profile:
        return
    if 'clinical_flags' in data and isinstance(data['clinical_flags'], dict):
        profile.clinical_flags = json.dumps(data['clinical_flags'])
        return
    if 'flags' in data and isinstance(data['flags'], dict):
        profile.clinical_flags = json.dumps(data['flags'])
        return
    apply_clinical_flags_to_profile(profile, data)
