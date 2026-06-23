# auth.py - Authentication Logic & Decorators (PostgreSQL)

import logging
from functools import wraps
from flask import request, jsonify, g
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity, get_jwt

logger = logging.getLogger(__name__)


# ══════════════════════════════════════════════════════════════
# 1. DECORATORS — Role-based & Permission-based access control
# ══════════════════════════════════════════════════════════════

def role_required(*allowed_roles):
    """
    Decorator factory for role-based access control.
    Usage:
        @role_required('doctor')
        @role_required('system_admin', 'doctor')
    """
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            try:
                verify_jwt_in_request()
                claims = get_jwt()
                user_role = claims.get('role')
                if user_role not in allowed_roles:
                    label = ' or '.join(r.replace('_', ' ').title() for r in allowed_roles)
                    return jsonify({
                        'success': False,
                        'error': f'{label} access required'
                    }), 403
                return f(*args, **kwargs)
            except Exception as exc:
                from flask_jwt_extended.exceptions import JWTExtendedException
                if isinstance(exc, JWTExtendedException):
                    return jsonify({
                        'success': False,
                        'error': 'Authentication failed',
                    }), 401
                logger.exception('role_required error on %s', f.__name__)
                return jsonify({
                    'success': False,
                    'error': 'Server error',
                }), 500
        return decorated
    return decorator


def permission_required(*required_permissions):
    """
    Decorator factory for granular permission-based access control.
    Checks the role_permissions table via the JWT role claim.
    Usage:
        @permission_required('patient.read')
        @permission_required('lab.result.write', 'lab.request.read')
    """
    def decorator(f):
        @wraps(f)
        def decorated(*args, **kwargs):
            try:
                verify_jwt_in_request()
                claims = get_jwt()
                user_perms = claims.get('permissions', [])
                
                for perm in required_permissions:
                    if not _has_permission(perm, user_perms):
                        return jsonify({
                            'success': False,
                            'error': f'Permission denied: {perm} required'
                        }), 403
                return f(*args, **kwargs)
            except Exception:
                return jsonify({
                    'success': False,
                    'error': 'Authentication failed'
                }), 401
        return decorated
    return decorator


def _has_permission(required: str, user_perms: list) -> bool:
    """Check if a required permission is satisfied by the user's permission list.
    Supports wildcards: 'patient.*' satisfies 'patient.read'."""
    for perm in user_perms:
        if perm == required:
            return True
        if perm.endswith('.*'):
            prefix = perm[:-2]
            if required.startswith(prefix):
                return True
    return False


def token_required(f):
    """Decorator to require valid JWT token (any role)."""
    @wraps(f)
    def decorated(*args, **kwargs):
        try:
            verify_jwt_in_request()
            return f(*args, **kwargs)
        except Exception:
            return jsonify({
                'success': False,
                'error': 'Invalid or expired token. Please login again.'
            }), 401
    return decorated


# ══════════════════════════════════════════════════════
# 2. ROLE ALIASES — Convenience decorators for each role
# ══════════════════════════════════════════════════════

# Existing roles (backward-compatible aliases)
admin_required  = role_required('super_admin', 'system_admin')
doctor_required = role_required('doctor')
nurse_required  = role_required('nurse')
patient_required = role_required('patient')
vendor_required = role_required('vendor')
admin_or_doctor_required = role_required('super_admin', 'system_admin', 'doctor')
admin_or_nurse_required  = role_required('super_admin', 'system_admin', 'nurse')

# New roles
hospital_manager_required = role_required('hospital_manager')
lab_technician_required   = role_required('lab_technician')
pharmacist_required       = role_required('pharmacist')
front_desk_required       = role_required('front_desk')

# Composite groups
clinical_staff_required = role_required('doctor', 'nurse', 'lab_technician', 'pharmacist')
admin_staff_required    = role_required('super_admin', 'system_admin', 'hospital_manager')
operations_required     = role_required('front_desk')


# ══════════════════════════════════════════════════════
# 3. JWT HELPERS — Extract current user info from token
# ══════════════════════════════════════════════════════

def get_current_user():
    """Get current user information from JWT."""
    try:
        verify_jwt_in_request()
        claims = get_jwt()
        return {
            'user_id':       get_jwt_identity(),
            'role':          claims.get('role'),
            'email':         claims.get('email', ''),
            'full_name':     claims.get('full_name', ''),
            'tenant_id':     claims.get('tenant_id'),
            'patient_id':    claims.get('patient_id', ''),
            'patient_name':  claims.get('patient_name', ''),
            'specialization':claims.get('specialization', ''),
            'department':    claims.get('department', ''),
            'permissions':   claims.get('permissions', []),
        }
    except:
        return None


# ══════════════════════════════════════════════════════════════════
# TENANT MIDDLEWARE — Multi-tenant isolation helpers
# ══════════════════════════════════════════════════════════════════

def get_current_tenant_id():
    """
    Extract tenant_id from current JWT.
    Returns None for system_admin (platform admin, sees all tenants).
    Returns UUID string for all hospital users.
    """
    try:
        claims = get_jwt()
        return claims.get('tenant_id')
    except Exception:
        return None


def tenant_required(f):
    """
    Decorator: ensures the caller belongs to a tenant (not platform admin).
    Injects g.tenant_id for use in route handlers.
    """
    @wraps(f)
    def decorated(*args, **kwargs):
        try:
            verify_jwt_in_request()
            tid = get_current_tenant_id()
            if not tid:
                return jsonify({'success': False, 'error': 'Tenant context required'}), 403
            from flask import g
            g.tenant_id = tid
            return f(*args, **kwargs)
        except Exception:
            return jsonify({'success': False, 'error': 'Authentication failed'}), 401
    return decorated


def hm_required(f):
    """Decorator: Hospital Manager only, scoped to their tenant."""
    @wraps(f)
    def decorated(*args, **kwargs):
        try:
            verify_jwt_in_request()
            claims = get_jwt()
            role = claims.get('role')
            if role not in ('hospital_manager', 'system_admin'):
                return jsonify({'success': False, 'error': 'Hospital Manager access required'}), 403
            from flask import g
            g.tenant_id = claims.get('tenant_id')
            g.user_role = role
            return f(*args, **kwargs)
        except Exception:
            return jsonify({'success': False, 'error': 'Authentication failed'}), 401
    return decorated


def lab_staff_required(f):
    """Decorator: Lab Incharge or Lab Technician, scoped to their tenant."""
    @wraps(f)
    def decorated(*args, **kwargs):
        try:
            verify_jwt_in_request()
            claims = get_jwt()
            role = claims.get('role')
            if role not in ('lab_incharge', 'lab_technician', 'hospital_manager', 'system_admin'):
                return jsonify({'success': False, 'error': 'Lab staff access required'}), 403
            from flask import g
            g.tenant_id  = claims.get('tenant_id')
            g.user_role  = role
            g.user_id    = get_jwt_identity()
            return f(*args, **kwargs)
        except Exception:
            return jsonify({'success': False, 'error': 'Authentication failed'}), 401
    return decorated


# ══════════════════════════════════════════════════════════════════
# 4. GENERIC CREDENTIAL VALIDATOR — PostgreSQL via SQLAlchemy
# ══════════════════════════════════════════════════════════════════

def validate_credentials_pg(email: str, password: str, role_key: str = None):
    """
    Generic credential validation using PostgreSQL.
    Returns User ORM object if valid, None otherwise.
    If role_key is provided, restricts to that role.
    """
    try:
        from db import get_session_factory
        from db.models.user import User as PgUser
        from db.models.role import Role

        session = get_session_factory()()
        try:
            q = session.query(PgUser).filter(PgUser.email == email.lower())
            if role_key:
                q = q.join(Role).filter(Role.key == role_key)
            user = q.first()

            if not user:
                return None
            if not user.is_active:
                return None
            if not user.check_password(password):
                return None
            return user
        finally:
            session.close()
    except Exception as e:
        logger.error(f"PostgreSQL auth error: {e}")
        return None

