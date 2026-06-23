"""OPD consultation chair roster — admin-configurable, per-day overrides."""

from __future__ import annotations

import uuid
from datetime import date, datetime

from db.models.setting import SystemSetting
from db.models.user import User
from db.models.role import Role

OPD_CHAIR_CONFIG_KEY = 'opd_chair_config'
OPD_ATTENDANCE_KEY = 'opd_doctor_attendance'

DEFAULT_CHAIR_CONFIG = {
    'chair_count': 4,
    'default_roster': [],
    'daily_overrides': {},
}

DEFAULT_ATTENDANCE = {}


def get_opd_chair_config(session) -> dict:
    row = session.query(SystemSetting).filter_by(key=OPD_CHAIR_CONFIG_KEY).first()
    if not row or not row.value:
        return dict(DEFAULT_CHAIR_CONFIG)
    cfg = dict(DEFAULT_CHAIR_CONFIG)
    cfg.update(row.value if isinstance(row.value, dict) else {})
    return cfg


def save_opd_chair_config(session, payload: dict, updated_by=None) -> dict:
    cfg = get_opd_chair_config(session)
    if 'chair_count' in payload:
        cfg['chair_count'] = max(1, min(12, int(payload['chair_count'])))
    if 'default_roster' in payload:
        cfg['default_roster'] = _normalize_roster(payload['default_roster'])
    if 'daily_overrides' in payload:
        overrides = {}
        for day_key, roster in (payload['daily_overrides'] or {}).items():
            overrides[str(day_key)] = _normalize_roster(roster)
        cfg['daily_overrides'] = overrides
    row = session.query(SystemSetting).filter_by(key=OPD_CHAIR_CONFIG_KEY).first()
    if row:
        row.value = cfg
        if updated_by:
            row.updated_by = updated_by
    else:
        session.add(SystemSetting(
            key=OPD_CHAIR_CONFIG_KEY,
            value=cfg,
            updated_by=updated_by,
        ))
    return cfg


def _normalize_roster(roster: list) -> list:
    staged = []
    for item in roster or []:
        if not item:
            continue
        doc_id = item.get('doctor_id')
        if not doc_id:
            continue
        try:
            doc_uuid = str(uuid.UUID(str(doc_id)))
        except (ValueError, TypeError):
            continue
        staged.append({
            'chair': int(item.get('chair') or len(staged) + 1),
            'doctor_id': doc_uuid,
            'shift': (item.get('shift') or 'full').lower(),
        })
    staged.sort(key=lambda x: x['chair'])
    seen_ids: set[str] = set()
    out = []
    for r in staged:
        did = r['doctor_id']
        if did in seen_ids:
            continue
        seen_ids.add(did)
        out.append(r)
    return out


def _active_doctors(session) -> list[User]:
    """All OPD dentists — includes chief admin when they have a doctor profile."""
    from services.clinical_doctor import clinical_practitioner_users
    return clinical_practitioner_users(session, active_only=True)


def _merge_roster_with_practitioners(cfg: dict, practitioners: list[User], chair_cap: int) -> list[dict]:
    """
    Fill default_roster with dentists. Never assigns beyond chair_cap — extra practitioners
    simply have no seat (valid when the clinic runs fewer physical chairs than dentists).
    """
    cap = max(1, min(12, int(chair_cap)))
    roster = list(cfg.get('default_roster') or [])
    roster = sorted(
        (r for r in roster if r and r.get('doctor_id') and 1 <= int(r.get('chair') or 0) <= cap),
        key=lambda x: int(x.get('chair') or 0),
    )
    roster_norm = _normalize_roster(roster)
    assigned = {str(r.get('doctor_id')) for r in roster_norm}
    used_chairs = {int(r['chair']) for r in roster_norm}

    next_chair = 1

    def _next_free_slot() -> int | None:
        nonlocal next_chair
        while next_chair <= cap and next_chair in used_chairs:
            next_chair += 1
        if next_chair > cap:
            return None
        return next_chair

    for doc in practitioners:
        doc_id = str(doc.id)
        if doc_id in assigned:
            continue
        slot = _next_free_slot()
        if slot is None:
            break
        roster_norm.append({'chair': slot, 'doctor_id': doc_id, 'shift': 'full'})
        assigned.add(doc_id)
        used_chairs.add(slot)
        next_chair = slot + 1

    return sorted(_normalize_roster(roster_norm), key=lambda x: x['chair'])


def _shift_for_now() -> str:
    """Morning before 14:00, afternoon after (clinic-local server time)."""
    return 'morning' if datetime.now().hour < 14 else 'afternoon'


def _roster_for_date(cfg: dict, view_date: date) -> list[dict]:
    day_key = view_date.isoformat()
    roster = (cfg.get('daily_overrides') or {}).get(day_key)
    if not roster:
        roster = list(cfg.get('default_roster') or [])
        current_shift = _shift_for_now()
        if roster and any(r.get('shift') not in (None, '', 'full') for r in roster):
            filtered = [
                r for r in roster
                if r.get('shift', 'full') in ('full', current_shift)
            ]
            if filtered:
                roster = filtered
    return roster


def resolve_chair_assignments(session, view_date: date) -> list[dict]:
    """
    Return exactly chair_count slots (Chair 1..N), each with optional assigned dentist.
    Priority for assignment: daily_overrides → default_roster (shift-aware).
    Empty chairs remain visible as unassigned.
    """
    cfg = get_opd_chair_config(session)
    chair_count = max(1, min(12, int(cfg.get('chair_count') or 4)))
    roster = _roster_for_date(cfg, view_date)
    doctors_by_id = {str(d.id): d for d in _active_doctors(session)}

    chair_to_doc: dict[int, str] = {}
    used_docs: set[str] = set()
    for item in sorted(roster, key=lambda x: int(x.get('chair') or 0)):
        chair = int(item.get('chair') or 0)
        if chair < 1 or chair > chair_count:
            continue
        doc_id = str(item.get('doctor_id', ''))
        if not doc_id or doc_id in used_docs or doc_id not in doctors_by_id:
            continue
        if chair in chair_to_doc:
            continue
        chair_to_doc[chair] = doc_id
        used_docs.add(doc_id)

    assignments = []
    for chair in range(1, chair_count + 1):
        doc_id = chair_to_doc.get(chair)
        doc = doctors_by_id.get(doc_id) if doc_id else None
        assignments.append({
            'chair': chair,
            'doctor_id': doc_id,
            'doctor': doc,
        })
    return assignments


# ─── Daily attendance (front desk marks doctor arrived) ───────────────────────

def _attendance_store(session) -> dict:
    row = session.query(SystemSetting).filter_by(key=OPD_ATTENDANCE_KEY).first()
    if not row or not row.value:
        return dict(DEFAULT_ATTENDANCE)
    return row.value if isinstance(row.value, dict) else dict(DEFAULT_ATTENDANCE)


def _save_attendance_store(session, store: dict) -> None:
    row = session.query(SystemSetting).filter_by(key=OPD_ATTENDANCE_KEY).first()
    if row:
        row.value = store
    else:
        session.add(SystemSetting(key=OPD_ATTENDANCE_KEY, value=store))


def get_doctor_attendance_map(session, view_date: date) -> dict[str, bool]:
    """doctor_id (str) → present on this date."""
    day_key = view_date.isoformat()
    day_data = (_attendance_store(session).get(day_key) or {})
    out = {}
    for doc_id, val in day_data.items():
        if isinstance(val, dict):
            out[str(doc_id)] = bool(val.get('present'))
        else:
            out[str(doc_id)] = bool(val)
    return out


def set_doctor_attendance(
    session,
    view_date: date,
    doctor_id,
    present: bool,
) -> dict[str, bool]:
    store = _attendance_store(session)
    day_key = view_date.isoformat()
    day_data = dict(store.get(day_key) or {})
    doc_key = str(doctor_id)
    day_data[doc_key] = {
        'present': bool(present),
        'marked_at': datetime.now().isoformat(),
    }
    store[day_key] = day_data
    _save_attendance_store(session, store)
    return get_doctor_attendance_map(session, view_date)


def is_doctor_present(session, view_date: date, doctor_id) -> bool:
    return get_doctor_attendance_map(session, view_date).get(str(doctor_id), False)


def sync_chair_count_from_roster(session) -> dict:
    """Trim / fill default_roster within persisted chair_count. Never bumps chair_count to match dentist headcount."""
    cfg = get_opd_chair_config(session)
    chair_cap = max(1, min(12, int(cfg.get('chair_count') or 4)))
    practitioners = _active_doctors(session)
    roster = _merge_roster_with_practitioners(cfg, practitioners, chair_cap)
    cfg['default_roster'] = roster
    row = session.query(SystemSetting).filter_by(key=OPD_CHAIR_CONFIG_KEY).first()
    if row:
        row.value = cfg
    else:
        session.add(SystemSetting(key=OPD_CHAIR_CONFIG_KEY, value=dict(cfg)))
    return cfg
