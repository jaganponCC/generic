# controllers/pg_auth_controller.py — Generic PostgreSQL-based auth for all 9 roles
# This is the NEW auth controller. The old auth_controller.py handles MongoDB legacy roles.

import logging
from flask import request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity, get_jwt

from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.doctor_profile import DoctorProfile
from db.models.nurse_profile import NurseProfile
from db.models.staff_profile import StaffProfile
from db.models.patient import PatientProfile
from services.patient_clinical import (
    apply_clinical_flags_to_profile,
    apply_clinical_flags_update,
    parse_profile_date,
)

logger = logging.getLogger(__name__)


# ══════════════════════════════════════════════════════
# Role Config — drives login/signup generically
# ══════════════════════════════════════════════════════

ROLE_CONFIG = {
    'system_admin': {
        'display': 'Clinic Administrator',
        'required_fields': ['email', 'password', 'full_name'],
        'profile_type': None,
    },
    'hospital_manager': {
        'display': 'Clinic Manager',
        'required_fields': ['email', 'password', 'full_name'],
        'profile_type': 'staff',
        'profile_fields': ['department'],
    },
    'doctor': {
        'display': 'Dentist',
        'required_fields': ['email', 'password', 'full_name'],
        'profile_type': 'doctor',
        'profile_fields': ['specialization', 'license_number', 'department'],
    },
    'head_nurse': {
        'display': 'Head Nurse',
        'required_fields': ['email', 'password', 'full_name'],
        'profile_type': 'nurse',
        'profile_fields': ['employee_id', 'department', 'shift'],
    },
    'nurse': {
        'display': 'Nurse',
        'required_fields': ['email', 'password', 'full_name'],
        'profile_type': 'nurse',
        'profile_fields': ['employee_id', 'department', 'shift'],
    },
    'lab_technician': {
        'display': 'Lab Technician',
        'required_fields': ['email', 'password', 'full_name'],
        'profile_type': 'staff',
        'profile_fields': ['employee_id', 'department', 'certification'],
    },
    'pharmacist': {
        'display': 'Pharmacist',
        'required_fields': ['email', 'password', 'full_name'],
        'profile_type': 'staff',
        'profile_fields': ['employee_id', 'license_number'],
    },
    'front_desk': {
        'display': 'Front Desk Officer',
        'required_fields': ['email', 'password', 'full_name'],
        'profile_type': 'staff',
        'profile_fields': ['employee_id', 'desk_location'],
    },
    'patient': {
        'display': 'Patient',
        'required_fields': ['email', 'password', 'full_name'],
        'profile_type': 'patient',
        'profile_fields': [
            'date_of_birth', 'gender', 'blood_group', 'insurance_id', 'emergency_contact',
            'allergy_alert', 'dietary_notes', 'primary_diagnosis',
        ],
    },
}


# ══════════════════════════════════════════════════════
# Generic Login — works for ANY role
# ══════════════════════════════════════════════════════

def pg_role_login(role_key: str):
    """Generic login handler for any role using PostgreSQL."""
    try:
        data = request.get_json()
        email = data.get('email', '').strip().lower()
        password = data.get('password', '').strip()

        if not email or not password:
            return jsonify({'success': False, 'error': 'Email and password required'}), 400

        session = get_session_factory()()
        try:
            user = (
                session.query(User)
                .join(Role)
                .filter(User.email == email, Role.key == role_key)
                .first()
            )

            if not user:
                return jsonify({'success': False, 'error': 'Invalid credentials'}), 401
            if not user.is_active:
                return jsonify({'success': False, 'error': 'Account is deactivated'}), 401
            if not user.check_password(password):
                return jsonify({'success': False, 'error': 'Invalid credentials'}), 401

            # Build JWT claims with permissions
            perms = [p.key for p in user.role_rel.permissions] if user.role_rel else []
            claims = {
                'role': role_key,
                'email': user.email,
                'full_name': user.full_name,
                'permissions': perms,
            }

            # Add profile-specific claims
            if user.doctor_profile:
                claims['specialization'] = user.doctor_profile.specialization or ''
                claims['department'] = user.doctor_profile.department or ''
            elif user.nurse_profile:
                claims['department'] = user.nurse_profile.department or ''
                claims['employee_id'] = user.nurse_profile.employee_id or ''
            elif user.staff_profile:
                claims['department'] = user.staff_profile.department or ''
                claims['employee_id'] = user.staff_profile.employee_id or ''
            elif user.patient_profile:
                claims['patient_id'] = user.patient_profile.patient_id or ''

            token = create_access_token(identity=str(user.id), additional_claims=claims)

            return jsonify({
                'success': True,
                'token': token,
                'user': _user_login_payload(user),
            }), 200

        finally:
            session.close()

    except Exception as e:
        logger.error(f"Login error ({role_key}): {e}")
        return jsonify({'success': False, 'error': 'Login failed'}), 500


# ══════════════════════════════════════════════════════
# Generic Signup — works for ANY role
# ══════════════════════════════════════════════════════

def pg_role_signup(role_key: str):
    """Generic signup handler for any role using PostgreSQL."""
    config = ROLE_CONFIG.get(role_key)
    if not config:
        return jsonify({'success': False, 'error': f'Unknown role: {role_key}'}), 400

    try:
        data = request.get_json() or {}
        if role_key == 'patient' and not (data.get('full_name') or '').strip():
            data['full_name'] = (data.get('patient_name') or '').strip()

        # Validate required fields
        missing = [f for f in config['required_fields'] if not (data.get(f) or '').strip()]
        if missing:
            return jsonify({'success': False, 'error': f'Missing fields: {", ".join(missing)}'}), 400

        email = data.get('email', '').strip().lower()
        password = data.get('password', '').strip()

        if len(password) < 6:
            return jsonify({'success': False, 'error': 'Password must be at least 6 characters'}), 400

        session = get_session_factory()()
        try:
            # Check duplicate email
            existing = session.query(User).filter(User.email == email).first()
            if existing:
                return jsonify({'success': False, 'error': 'Email already registered'}), 409

            if role_key == 'patient':
                phone_chk = (data.get('phone') or '').strip()
                if phone_chk:
                    from services.patient_identity import find_active_patient_with_same_phone
                    if find_active_patient_with_same_phone(session, phone_chk):
                        return jsonify({'success': False, 'error': 'A patient with this phone number already exists'}), 409

            # Get role
            role = session.query(Role).filter(Role.key == role_key).first()
            if not role:
                return jsonify({'success': False, 'error': f'Role not configured: {role_key}'}), 500

            # Create user
            user = User(
                email=email,
                full_name=data.get('full_name', '').strip(),
                phone=data.get('phone', '').strip() or None,
                role_id=role.id,
            )
            user.set_password(password)
            session.add(user)
            session.flush()  # Get user.id

            # Create profile extension
            profile_type = config.get('profile_type')
            if profile_type == 'doctor':
                profile = DoctorProfile(
                    user_id=user.id,
                    specialization=data.get('specialization', '').strip() or None,
                    license_number=data.get('license_number', '').strip() or None,
                    department=data.get('department', '').strip() or None,
                )
                session.add(profile)
            elif profile_type == 'nurse':
                profile = NurseProfile(
                    user_id=user.id,
                    employee_id=data.get('employee_id', '').strip() or None,
                    department=data.get('department', '').strip() or None,
                    shift=data.get('shift', 'Day').strip(),
                )
                session.add(profile)
            elif profile_type == 'staff':
                profile = StaffProfile(
                    user_id=user.id,
                    employee_id=data.get('employee_id', '').strip() or None,
                    department=data.get('department', '').strip() or None,
                    certification=data.get('certification', '').strip() or None,
                    license_number=data.get('license_number', '').strip() or None,
                    desk_location=data.get('desk_location', '').strip() or None,
                )
                session.add(profile)
            elif profile_type == 'patient':
                import uuid as uuid_mod
                custom_pid = (data.get('patient_id') or '').strip()
                if custom_pid:
                    if session.query(PatientProfile).filter_by(patient_id=custom_pid).first():
                        return jsonify({'success': False, 'error': 'Patient ID already in use'}), 409
                    pid = custom_pid
                else:
                    pid = f"PAT-{uuid_mod.uuid4().hex[:8].upper()}"
                profile = PatientProfile(
                    user_id=user.id,
                    patient_id=pid,
                    date_of_birth=parse_profile_date(data.get('date_of_birth')),
                    gender=data.get('gender', '').strip() or None,
                    blood_group=data.get('blood_group', '').strip() or None,
                    insurance_id=data.get('insurance_id', '').strip() or None,
                    emergency_contact=data.get('emergency_contact', '').strip() or None,
                    bed_number=(data.get('bed_number') or data.get('room_number') or '').strip() or None,
                )
                apply_clinical_flags_to_profile(profile, data)
                session.add(profile)

            session.commit()

            logger.info(f"{config['display']} created: {email}")
            return jsonify({
                'success': True,
                'message': f'{config["display"]} account created successfully',
                'user': user.to_dict()
            }), 201

        except Exception as e:
            session.rollback()
            raise e
        finally:
            session.close()

    except Exception as e:
        logger.error(f"Signup error ({role_key}): {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


# ══════════════════════════════════════════════════════
# Profile — Generic get/update for any role
# ══════════════════════════════════════════════════════

@jwt_required()
def pg_get_profile():
    """Get current user's profile (works for any role)."""
    try:
        user_id = get_jwt_identity()
        session = get_session_factory()()
        try:
            user = session.query(User).filter(User.id == user_id).first()
            if not user:
                return jsonify({'success': False, 'error': 'User not found'}), 404

            profile = user.to_dict()
            profile['role'] = user.role_key
            if user.doctor_profile:
                profile.update(user.doctor_profile.to_dict())
                profile['is_clinical_doctor'] = True
                profile['has_doctor_profile'] = True
                if user.role_key in ('system_admin', 'super_admin'):
                    profile['workspaces'] = ['admin', 'doctor']
            elif user.nurse_profile:
                profile.update(user.nurse_profile.to_dict())
            elif user.staff_profile:
                profile.update(user.staff_profile.to_dict())
            elif user.patient_profile:
                profile.update(user.patient_profile.to_dict())
            else:
                profile['is_clinical_doctor'] = user.role_key == 'doctor'

            return jsonify({'success': True, 'user': profile}), 200
        finally:
            session.close()
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@jwt_required()
def pg_update_profile():
    """Update current user's profile (works for any role)."""
    try:
        user_id = get_jwt_identity()
        data = request.get_json()

        session = get_session_factory()()
        try:
            user = session.query(User).filter(User.id == user_id).first()
            if not user:
                return jsonify({'success': False, 'error': 'User not found'}), 404

            # Update base fields (all roles)
            for field in ['full_name', 'phone', 'emergency_contact']:
                if field in data:
                    setattr(user, field, data[field].strip() if isinstance(data[field], str) else data[field])
            if 'date_of_birth' in data:
                dob = data['date_of_birth']
                if dob:
                    from datetime import date as _date
                    user.date_of_birth = _date.fromisoformat(str(dob)) if isinstance(dob, str) else dob
                else:
                    user.date_of_birth = None

            # Handle password change
            if data.get('new_password') and data.get('current_password'):
                if not user.check_password(data['current_password']):
                    return jsonify({'success': False, 'error': 'Current password is incorrect'}), 400
                user.set_password(data['new_password'])

            # Update profile extension
            profile = user.doctor_profile or user.nurse_profile or user.staff_profile or user.patient_profile
            if profile:
                profile_fields = ['specialization', 'license_number', 'department', 'employee_id',
                                  'certification', 'desk_location', 'shift', 'gender', 'blood_group',
                                  'insurance_id', 'emergency_contact', 'bed_number']
                for field in profile_fields:
                    if field in data and hasattr(profile, field):
                        setattr(profile, field, data[field].strip() if isinstance(data[field], str) else data[field])
                if 'date_of_birth' in data and hasattr(profile, 'date_of_birth'):
                    profile.date_of_birth = parse_profile_date(data.get('date_of_birth'))
                if isinstance(profile, PatientProfile):
                    apply_clinical_flags_update(profile, data)

            session.commit()

            result = user.to_dict()
            if profile:
                result.update(profile.to_dict())

            return jsonify({'success': True, 'message': 'Profile updated', 'user': result}), 200

        except Exception as e:
            session.rollback()
            raise e
        finally:
            session.close()
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ══════════════════════════════════════════════════════
# Route Factory — Generates login/signup endpoints
# ══════════════════════════════════════════════════════

def make_login(role_key):
    """Create a login view function for a specific role."""
    def login_view():
        return pg_role_login(role_key)
    login_view.__name__ = f'{role_key}_login'
    return login_view


def make_signup(role_key):
    """Create a signup view function for a specific role."""
    def signup_view():
        return pg_role_signup(role_key)
    signup_view.__name__ = f'{role_key}_signup'
    return signup_view


# ══════════════════════════════════════════════════════
# DASHBOARD MAP — role key → frontend route
# ══════════════════════════════════════════════════════

DASHBOARD_MAP = {
    'system_admin':      '/admin-dashboard',
    'super_admin':       '/admin-dashboard',
    'hospital_manager':  '/manager-dashboard',
    'doctor':            '/doctor-dashboard',
    'head_nurse':        '/nurse-dashboard',
    'nurse':             '/nurse-dashboard',
    'lab_technician':    '/lab-dashboard',
    'lab_incharge':      '/lab-dashboard',
    'pharmacist':        '/pharmacist-dashboard',
    'front_desk':        '/frontdesk-dashboard',
    'patient':           '/patient-dashboard',
    'vendor':            '/vendor-dashboard',
}


def _build_pg_token(user):
    """Build a JWT for a PostgreSQL user with full claims including tenant_id."""
    perms = [p.key for p in user.role_rel.permissions] if user.role_rel else []
    role_key = user.role_key

    claims = {
        'role':        role_key,
        'email':       user.email or '',
        'full_name':   user.full_name,
        'tenant_id':   str(user.tenant_id) if user.tenant_id else None,
        'permissions': perms,
    }

    if user.doctor_profile:
        claims['specialization'] = user.doctor_profile.specialization or ''
        claims['department']     = user.doctor_profile.department or ''
        claims['is_clinical_doctor'] = True
    else:
        claims['is_clinical_doctor'] = user.role_key == 'doctor'

    if user.nurse_profile:
        claims['department']  = user.nurse_profile.department or ''
        claims['employee_id'] = user.nurse_profile.employee_id or ''
    elif user.staff_profile:
        claims['department']  = user.staff_profile.department or ''
        claims['employee_id'] = user.staff_profile.employee_id or ''
    elif user.patient_profile:
        claims['patient_id']   = user.patient_profile.patient_id or ''
        claims['patient_name'] = user.full_name

    return create_access_token(identity=str(user.id), additional_claims=claims)


def _user_login_payload(user: User) -> dict:
    """User object for frontend — includes chief-dentist / OPD flags."""
    payload = {**user.to_dict(), 'role': user.role_key}
    if user.doctor_profile:
        payload['is_clinical_doctor'] = True
        payload['has_doctor_profile'] = True
        payload['specialization'] = user.doctor_profile.specialization or ''
        payload['department'] = user.doctor_profile.department or ''
        payload['license_number'] = user.doctor_profile.license_number or ''
    else:
        payload['is_clinical_doctor'] = user.role_key == 'doctor'
        payload['has_doctor_profile'] = False
    if payload['is_clinical_doctor'] and user.role_key in ('system_admin', 'super_admin'):
        payload['workspaces'] = ['admin', 'doctor']
    return payload


def pg_auth_config():
    """Public role + dashboard map for frontend routing (no auth required)."""
    try:
        session = get_session_factory()()
        try:
            roles = session.query(Role).filter(Role.is_active == True).order_by(Role.key).all()
            role_list = [
                {
                    'key': r.key,
                    'display': r.display,
                    'category': r.category,
                    'dashboard': DASHBOARD_MAP.get(r.key, '/'),
                }
                for r in roles
            ]
        finally:
            session.close()

        return jsonify({
            'success': True,
            'roles': role_list,
            'dashboard_map': DASHBOARD_MAP,
            'role_config': {
                k: {'display': v['display'], 'required_fields': v['required_fields']}
                for k, v in ROLE_CONFIG.items()
            },
        }), 200
    except Exception as e:
        logger.error(f"Auth config error: {e}")
        return jsonify({'success': False, 'error': 'Failed to load auth config'}), 500


def pg_unified_login():
    """
    Unified login endpoint — infers role from credentials, no role selector needed.
    Checks PostgreSQL first (all 9 roles), falls back to MongoDB for legacy accounts.
    Returns JWT with role + tenant_id claims and a dashboard redirect hint.
    """
    try:
        data = request.get_json() or {}
        email    = (data.get('email', '') or '').strip().lower()
        password = (data.get('password', '') or '').strip()
        identifier = email  # patients may use patient_id

        if not email or not password:
            return jsonify({'success': False, 'error': 'Email and password required'}), 400

        session = get_session_factory()()
        try:
            # 1. Try PostgreSQL (covers all new roles including hospital_manager, lab_technician…)
            pg_user = session.query(User).filter(User.email == email).first()
            if pg_user:
                if not pg_user.is_active:
                    return jsonify({'success': False, 'error': 'Account is deactivated'}), 401
                if not pg_user.check_password(password):
                    return jsonify({'success': False, 'error': 'Invalid credentials'}), 401

                role_key = pg_user.role_key
                token = _build_pg_token(pg_user)
                return jsonify({
                    'success':   True,
                    'token':     token,
                    'dashboard': DASHBOARD_MAP.get(role_key, '/'),
                    'user':      _user_login_payload(pg_user),
                }), 200
        finally:
            session.close()

        return jsonify({'success': False, 'error': 'Invalid credentials'}), 401

    except Exception as e:
        logger.error(f"Unified login error: {e}")
        return jsonify({'success': False, 'error': 'Login failed'}), 500
