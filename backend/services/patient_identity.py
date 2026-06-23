"""Helpers to avoid duplicate patient records (phone / MRN overlaps)."""

from __future__ import annotations

from typing import TYPE_CHECKING

from db.models.user import User
from db.models.role import Role

if TYPE_CHECKING:
    from sqlalchemy.orm import Session


def normalize_phone_digits(phone: str | None) -> str:
    """Strip to digits only for comparison (+91 … vs local 10-digit)."""
    if not phone:
        return ''
    return ''.join(c for c in str(phone).strip() if c.isdigit())


def phones_equivalent(stored: str | None, candidate: str | None) -> bool:
    """True if two phone strings refer to the same handset for dedup purposes."""
    a = normalize_phone_digits(stored)
    b = normalize_phone_digits(candidate)
    if not a or not b:
        return False
    if a == b:
        return True
    # Common IN clinic variance: 91XXXXXXXXXX vs XXXXXXXXXX
    if len(a) >= 10 and len(b) >= 10 and a[-10:] == b[-10:]:
        return True
    return False


def find_active_patient_with_same_phone(
    session: Session,
    phone_raw: str | None,
    *,
    exclude_user_id=None,
) -> User | None:
    """
    Return an active patient user whose phone matches (normalized), if any.
    exclude_user_id: skip when updating an existing profile.
    """
    cand = normalize_phone_digits(phone_raw)
    if not cand or len(cand) < 8:
        return None

    q = (
        session.query(User)
        .join(Role)
        .filter(
            Role.key == 'patient',
            User.is_active == True,
            User.phone.isnot(None),
        )
    )
    if exclude_user_id is not None:
        q = q.filter(User.id != exclude_user_id)

    for u in q.all():
        if phones_equivalent(u.phone, phone_raw):
            return u
    return None
