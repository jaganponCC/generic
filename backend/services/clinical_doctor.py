"""Dentists who can see OPD patients — role doctor or any user with a doctor profile (e.g. chief admin)."""

from __future__ import annotations

from sqlalchemy import or_

from db.models.doctor_profile import DoctorProfile
from db.models.role import Role
from db.models.user import User


def clinical_practitioner_users(session, active_only: bool = True) -> list:
    """All users who practice clinically (dentist role or doctor_profile)."""
    doctor_role = session.query(Role).filter_by(key='doctor').first()
    profile_ids = [row[0] for row in session.query(DoctorProfile.user_id).all()]

    clauses = []
    if doctor_role:
        clauses.append(User.role_id == doctor_role.id)
    if profile_ids:
        clauses.append(User.id.in_(profile_ids))
    if not clauses:
        return []

    q = session.query(User).filter(or_(*clauses))
    if active_only:
        q = q.filter(User.is_active == True)
    return q.order_by(User.full_name).all()


def user_is_clinical_practitioner(user: User | None) -> bool:
    if not user:
        return False
    if user.role_key == 'doctor':
        return True
    return user.doctor_profile is not None


def is_chief_clinical_admin(user: User | None) -> bool:
    """Clinic chief who practices OPD (system_admin / super_admin with doctor profile)."""
    if not user:
        return False
    return user.role_key in ('system_admin', 'super_admin') and user_is_clinical_practitioner(user)


def clinical_practitioners_by_id(session, active_only: bool = True) -> dict[str, User]:
    return {str(d.id): d for d in clinical_practitioner_users(session, active_only=active_only)}


def doctor_option_row(user: User) -> dict:
    """Serialize a clinical practitioner for dropdowns / front desk lists."""
    prof = user.doctor_profile
    spec = (prof.specialization if prof else '') or 'General Dentist'
    if spec.strip().lower() in ('general medicine', 'medicine', 'cardiology', 'internal medicine'):
        spec = 'General Dentist'
    if is_chief_clinical_admin(user) and 'chief' not in spec.lower():
        spec = f'{spec} · Chief Dentist'
    return {
        'id': str(user.id),
        'name': user.full_name or 'Dentist',
        'email': user.email or '',
        'specialization': spec,
        'is_chief_admin': is_chief_clinical_admin(user),
        'role_key': user.role_key,
    }
