# controllers/auth_controller.py — All auth is now PostgreSQL-only
# Legacy role-specific endpoints delegate to the unified PG login/signup.

from flask import jsonify
from controllers.pg_auth_controller import (
    pg_role_login, pg_role_signup,
    pg_get_profile, pg_update_profile,
    _build_pg_token, DASHBOARD_MAP,
)


# ── Login ──────────────────────────────────────────────────────────────────────

def doctor_login():
    return pg_role_login('doctor')

def nurse_login():
    return pg_role_login('nurse')

def patient_login():
    return pg_role_login('patient')

def admin_login():
    return pg_role_login('system_admin')

def patient_whatsapp_login():
    """Patient login by phone number (WhatsApp flow)."""
    from flask import request
    from db import get_session_factory
    from db.models.user import User
    from db.models.role import Role
    import re

    data = request.get_json() or {}
    raw_phone = str(data.get('phone', '')).strip()
    phone = re.sub(r'\D', '', raw_phone)[-10:]

    if not phone:
        return jsonify({'success': False, 'error': 'Phone number required'}), 400

    Session = get_session_factory()
    with Session() as s:
        user = (
            s.query(User)
            .join(Role)
            .filter(Role.key == 'patient', User.phone.like(f'%{phone}'))
            .first()
        )
        if not user:
            return jsonify({'success': False, 'error': 'No patient found with this phone number'}), 404
        if not user.is_active:
            return jsonify({'success': False, 'error': 'Account is deactivated'}), 401
        token = _build_pg_token(user)
        return jsonify({
            'success':   True,
            'token':     token,
            'dashboard': DASHBOARD_MAP.get('patient', '/patient-dashboard'),
            'user':      {**user.to_dict(), 'role': 'patient'},
        }), 200


# ── Signup ─────────────────────────────────────────────────────────────────────

def doctor_signup():
    return pg_role_signup('doctor')

def nurse_signup():
    return pg_role_signup('nurse')

def vendor_signup():
    return pg_role_signup('vendor')

def patient_signup():
    return pg_role_signup('patient')


# ── Profile ────────────────────────────────────────────────────────────────────

def get_user_profile():
    return pg_get_profile()

def update_user_profile():
    return pg_update_profile()
