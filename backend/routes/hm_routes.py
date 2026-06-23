# routes/hm_routes.py — Hospital Manager API (tenant-scoped admin)

import uuid
import logging
from flask import Blueprint, request, jsonify, g
from flask_jwt_extended import get_jwt_identity, get_jwt

from auth import hm_required, role_required
from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.department import Department, Specialization
from db.models.staff_kyc import StaffKYC
from db.models.doctor_profile import DoctorProfile
from db.models.nurse_profile import NurseProfile
from db.models.staff_profile import StaffProfile
from db.models.patient import PatientProfile
from db.models.appointment import Appointment

logger = logging.getLogger(__name__)
hm_bp = Blueprint('hm', __name__)


# ── Helpers ───────────────────────────────────────────────────────────────────

def _tenant_id():
    return g.tenant_id


STAFF_ROLES = ['doctor', 'head_nurse', 'nurse', 'lab_technician', 'lab_incharge',
               'pharmacist', 'front_desk', 'hospital_manager', 'vendor']


# ── Dashboard Stats ───────────────────────────────────────────────────────────

@hm_bp.route('/dashboard', methods=['GET'])
@hm_required
def hm_dashboard():
    """Tenant-scoped KPI summary for Hospital Manager."""
    session = get_session_factory()()
    try:
        tid = _tenant_id()
        stats = {}

        roles = session.query(Role).all()
        for r in roles:
            count = (session.query(User)
                     .filter(User.role_id == r.id, User.is_active == True, User.tenant_id == tid)
                     .count())
            if count:
                stats[f'{r.key}_count'] = count

        stats['total_staff'] = (
            session.query(User)
            .join(Role)
            .filter(Role.key.in_(STAFF_ROLES), User.is_active == True, User.tenant_id == tid)
            .count()
        )
        stats['total_patients'] = (
            session.query(User)
            .join(Role)
            .filter(Role.key == 'patient', User.is_active == True, User.tenant_id == tid)
            .count()
        )
        stats['departments'] = (
            session.query(Department)
            .filter(Department.tenant_id == tid, Department.is_active == True)
            .count()
        )
        stats['pending_kyc'] = (
            session.query(StaffKYC)
            .filter(StaffKYC.tenant_id == tid, StaffKYC.status == 'pending')
            .count()
        )

        return jsonify({'success': True, 'stats': stats}), 200
    finally:
        session.close()


# ── Staff Management ──────────────────────────────────────────────────────────

@hm_bp.route('/staff', methods=['GET'])
@hm_required
def list_staff():
    """List all staff in this tenant (optionally filter by role)."""
    session = get_session_factory()()
    try:
        tid = _tenant_id()
        role_filter = request.args.get('role')
        search = request.args.get('q', '').strip()

        q = (session.query(User)
             .join(Role)
             .filter(User.tenant_id == tid, Role.key.in_(STAFF_ROLES)))

        if role_filter:
            q = q.filter(Role.key == role_filter)
        if search:
            q = q.filter(User.full_name.ilike(f'%{search}%') | User.email.ilike(f'%{search}%'))

        users = q.order_by(User.full_name).all()
        result = []
        for u in users:
            d = u.to_dict()
            if u.doctor_profile:
                d['specialization'] = u.doctor_profile.specialization or ''
                d['department']     = u.doctor_profile.department or ''
                d['license_number'] = u.doctor_profile.license_number or ''
            elif u.staff_profile:
                d['department']  = u.staff_profile.department or ''
                d['employee_id'] = u.staff_profile.employee_id or ''
            elif u.nurse_profile:
                d['department']  = u.nurse_profile.department or ''
                d['employee_id'] = u.nurse_profile.employee_id or ''
            d['kyc_status'] = u.kyc.status if u.kyc else 'none'
            result.append(d)

        return jsonify({'success': True, 'staff': result, 'total': len(result)}), 200
    finally:
        session.close()


@hm_bp.route('/staff', methods=['POST'])
@hm_required
def create_staff():
    """Create a new staff member under this tenant."""
    data = request.get_json() or {}
    email    = (data.get('email', '') or '').strip().lower()
    password = (data.get('password', '') or '').strip()
    full_name = (data.get('full_name', '') or '').strip()
    role_key  = (data.get('role', '') or '').strip()
    phone     = (data.get('phone', '') or '').strip() or None

    if not all([email, password, full_name, role_key]):
        return jsonify({'success': False, 'error': 'email, password, full_name, role are required'}), 400
    if role_key not in STAFF_ROLES:
        return jsonify({'success': False, 'error': f'Invalid role: {role_key}'}), 400
    if len(password) < 6:
        return jsonify({'success': False, 'error': 'Password must be at least 6 characters'}), 400

    session = get_session_factory()()
    try:
        if session.query(User).filter(User.email == email).first():
            return jsonify({'success': False, 'error': 'Email already registered'}), 409

        role = session.query(Role).filter(Role.key == role_key).first()
        if not role:
            return jsonify({'success': False, 'error': f'Role not found: {role_key}'}), 500

        user = User(
            email=email,
            full_name=full_name,
            phone=phone,
            role_id=role.id,
            tenant_id=_tenant_id(),
        )
        user.set_password(password)
        session.add(user)
        session.flush()

        dept = (data.get('department', '') or '').strip() or None

        if role_key == 'doctor':
            profile = DoctorProfile(
                user_id=user.id,
                specialization=(data.get('specialization', '') or '').strip() or None,
                license_number=(data.get('license_number', '') or '').strip() or None,
                department=dept,
            )
            session.add(profile)
        elif role_key in ('nurse', 'head_nurse'):
            profile = NurseProfile(
                user_id=user.id,
                employee_id=(data.get('employee_id', '') or '').strip() or None,
                department=dept,
                shift=(data.get('shift', 'Day') or 'Day'),
            )
            session.add(profile)
        else:
            profile = StaffProfile(
                user_id=user.id,
                employee_id=(data.get('employee_id', '') or '').strip() or None,
                department=dept,
            )
            session.add(profile)

        session.commit()
        logger.info(f"HM created staff: {email} ({role_key}) in tenant {_tenant_id()}")
        return jsonify({'success': True, 'message': f'{role_key} created', 'user': user.to_dict()}), 201

    except Exception as e:
        session.rollback()
        logger.error(f"Create staff error: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


@hm_bp.route('/staff/<user_id>', methods=['GET'])
@hm_required
def get_staff_member(user_id):
    """Get details for a single staff member in this tenant."""
    session = get_session_factory()()
    try:
        user = (session.query(User)
                .filter(User.id == user_id, User.tenant_id == _tenant_id())
                .first())
        if not user:
            return jsonify({'success': False, 'error': 'Staff member not found'}), 404
        d = user.to_dict()
        if user.doctor_profile:
            d.update(user.doctor_profile.to_dict())
        elif user.nurse_profile:
            d.update(user.nurse_profile.to_dict())
        elif user.staff_profile:
            d.update(user.staff_profile.to_dict())
        d['kyc_status'] = user.kyc.status if user.kyc else 'none'
        return jsonify({'success': True, 'staff': d}), 200
    finally:
        session.close()


@hm_bp.route('/staff/<user_id>/deactivate', methods=['PUT'])
@hm_required
def deactivate_staff(user_id):
    """Deactivate a staff member in this tenant."""
    session = get_session_factory()()
    try:
        user = (session.query(User)
                .filter(User.id == user_id, User.tenant_id == _tenant_id())
                .first())
        if not user:
            return jsonify({'success': False, 'error': 'Staff member not found'}), 404
        if str(user.id) == get_jwt_identity():
            return jsonify({'success': False, 'error': 'Cannot deactivate your own account'}), 400

        user.is_active = False
        session.commit()
        return jsonify({'success': True, 'message': 'Staff member deactivated'}), 200
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


@hm_bp.route('/staff/<user_id>/activate', methods=['PUT'])
@hm_required
def activate_staff(user_id):
    """Reactivate a staff member in this tenant."""
    session = get_session_factory()()
    try:
        user = (session.query(User)
                .filter(User.id == user_id, User.tenant_id == _tenant_id())
                .first())
        if not user:
            return jsonify({'success': False, 'error': 'Staff member not found'}), 404
        user.is_active = True
        session.commit()
        return jsonify({'success': True, 'message': 'Staff member reactivated'}), 200
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


@hm_bp.route('/staff/<user_id>/reset-password', methods=['PUT'])
@hm_required
def reset_staff_password(user_id):
    """Reset password for a staff member in this tenant."""
    data = request.get_json() or {}
    new_password = (data.get('new_password', '') or '').strip()
    if len(new_password) < 6:
        return jsonify({'success': False, 'error': 'Password must be at least 6 characters'}), 400

    session = get_session_factory()()
    try:
        user = (session.query(User)
                .filter(User.id == user_id, User.tenant_id == _tenant_id())
                .first())
        if not user:
            return jsonify({'success': False, 'error': 'Staff member not found'}), 404
        user.set_password(new_password)
        session.commit()
        return jsonify({'success': True, 'message': 'Password reset successfully'}), 200
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


# ── Departments ───────────────────────────────────────────────────────────────

@hm_bp.route('/departments', methods=['GET'])
@hm_required
def list_departments():
    """List all departments for this tenant."""
    session = get_session_factory()()
    try:
        depts = (session.query(Department)
                 .filter(Department.tenant_id == _tenant_id(), Department.is_active == True)
                 .order_by(Department.name)
                 .all())
        return jsonify({
            'success': True,
            'departments': [d.to_dict() for d in depts],
        }), 200
    finally:
        session.close()


@hm_bp.route('/departments', methods=['POST'])
@hm_required
def create_department():
    """Create a custom department for this tenant."""
    data = request.get_json() or {}
    name = (data.get('name', '') or '').strip()
    code = (data.get('code', '') or '').strip().upper() or None

    if not name:
        return jsonify({'success': False, 'error': 'Department name is required'}), 400

    session = get_session_factory()()
    try:
        existing = (session.query(Department)
                    .filter(Department.tenant_id == _tenant_id(),
                            Department.name.ilike(name))
                    .first())
        if existing:
            return jsonify({'success': False, 'error': 'Department already exists'}), 409

        dept = Department(
            tenant_id=_tenant_id(),
            name=name,
            code=code,
            description=(data.get('description', '') or '').strip() or None,
            is_active=True,
            is_custom=True,
        )
        session.add(dept)
        session.commit()
        return jsonify({'success': True, 'department': dept.to_dict()}), 201
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


@hm_bp.route('/departments/<dept_id>', methods=['PUT'])
@hm_required
def update_department(dept_id):
    """Update a department in this tenant."""
    data = request.get_json() or {}
    session = get_session_factory()()
    try:
        dept = (session.query(Department)
                .filter(Department.id == dept_id, Department.tenant_id == _tenant_id())
                .first())
        if not dept:
            return jsonify({'success': False, 'error': 'Department not found'}), 404

        for field in ['name', 'code', 'description']:
            if field in data:
                setattr(dept, field, (data[field] or '').strip() or None)
        if 'is_active' in data:
            dept.is_active = bool(data['is_active'])

        session.commit()
        return jsonify({'success': True, 'department': dept.to_dict()}), 200
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


# ── Specializations ───────────────────────────────────────────────────────────

@hm_bp.route('/specializations', methods=['GET'])
@hm_required
def list_specializations():
    """List specializations for this tenant, optionally filtered by department."""
    session = get_session_factory()()
    try:
        q = (session.query(Specialization)
             .filter(Specialization.tenant_id == _tenant_id(), Specialization.is_active == True))
        dept_id = request.args.get('department_id')
        if dept_id:
            q = q.filter(Specialization.department_id == dept_id)
        specs = q.order_by(Specialization.name).all()
        return jsonify({'success': True, 'specializations': [s.to_dict() for s in specs]}), 200
    finally:
        session.close()


@hm_bp.route('/specializations', methods=['POST'])
@hm_required
def create_specialization():
    """Create a custom specialization for this tenant."""
    data = request.get_json() or {}
    name = (data.get('name', '') or '').strip()
    if not name:
        return jsonify({'success': False, 'error': 'Specialization name is required'}), 400

    dept_id = data.get('department_id') or None

    session = get_session_factory()()
    try:
        if dept_id:
            dept = (session.query(Department)
                    .filter(Department.id == dept_id, Department.tenant_id == _tenant_id())
                    .first())
            if not dept:
                return jsonify({'success': False, 'error': 'Department not found in this tenant'}), 404

        spec = Specialization(
            tenant_id=_tenant_id(),
            department_id=dept_id,
            name=name,
            is_active=True,
        )
        session.add(spec)
        session.commit()
        return jsonify({'success': True, 'specialization': spec.to_dict()}), 201
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


# ── KYC Management ────────────────────────────────────────────────────────────

@hm_bp.route('/kyc', methods=['GET'])
@hm_required
def list_kyc():
    """List KYC submissions for this tenant."""
    session = get_session_factory()()
    try:
        status_filter = request.args.get('status')  # pending / verified / rejected
        q = session.query(StaffKYC).filter(StaffKYC.tenant_id == _tenant_id())
        if status_filter:
            q = q.filter(StaffKYC.status == status_filter)
        kyc_list = q.order_by(StaffKYC.created_at.desc()).all()
        return jsonify({'success': True, 'kyc': [k.to_dict() for k in kyc_list]}), 200
    finally:
        session.close()


@hm_bp.route('/kyc/<kyc_id>/verify', methods=['PUT'])
@hm_required
def verify_kyc(kyc_id):
    """Mark a KYC record as verified."""
    session = get_session_factory()()
    try:
        from datetime import datetime, timezone
        kyc = (session.query(StaffKYC)
               .filter(StaffKYC.id == kyc_id, StaffKYC.tenant_id == _tenant_id())
               .first())
        if not kyc:
            return jsonify({'success': False, 'error': 'KYC record not found'}), 404

        kyc.status          = 'verified'
        kyc.verified_by_id  = get_jwt_identity()
        kyc.verified_at     = datetime.now(timezone.utc).isoformat()
        kyc.rejection_reason = None
        session.commit()
        return jsonify({'success': True, 'message': 'KYC verified'}), 200
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


@hm_bp.route('/kyc/<kyc_id>/reject', methods=['PUT'])
@hm_required
def reject_kyc(kyc_id):
    """Reject a KYC record with a reason."""
    data = request.get_json() or {}
    reason = (data.get('reason', '') or '').strip()

    session = get_session_factory()()
    try:
        kyc = (session.query(StaffKYC)
               .filter(StaffKYC.id == kyc_id, StaffKYC.tenant_id == _tenant_id())
               .first())
        if not kyc:
            return jsonify({'success': False, 'error': 'KYC record not found'}), 404

        kyc.status           = 'rejected'
        kyc.rejection_reason = reason or 'Not specified'
        session.commit()
        return jsonify({'success': True, 'message': 'KYC rejected'}), 200
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


@hm_bp.route('/kyc/submit', methods=['POST'])
@role_required('doctor', 'nurse', 'lab_technician', 'lab_incharge', 'pharmacist', 'front_desk', 'hospital_manager')
def submit_kyc():
    """Staff self-submit KYC documents."""
    data    = request.get_json() or {}
    user_id = get_jwt_identity()
    claims  = get_jwt()
    tid     = claims.get('tenant_id')

    if not tid:
        return jsonify({'success': False, 'error': 'Tenant context missing from token'}), 403

    session = get_session_factory()()
    try:
        existing = session.query(StaffKYC).filter(StaffKYC.user_id == user_id).first()
        if existing:
            for field in ['photo_url', 'id_proof_url', 'id_number', 'id_type',
                          'business_id', 'business_name', 'license_number', 'license_url']:
                if field in data:
                    setattr(existing, field, data[field])
            existing.status = 'pending'
            session.commit()
            return jsonify({'success': True, 'message': 'KYC updated', 'kyc': existing.to_dict()}), 200

        kyc = StaffKYC(
            user_id=user_id,
            tenant_id=tid,
            photo_url=(data.get('photo_url', '') or '').strip() or None,
            id_proof_url=(data.get('id_proof_url', '') or '').strip() or None,
            id_number=(data.get('id_number', '') or '').strip() or None,
            id_type=(data.get('id_type', '') or '').strip() or None,
            business_id=(data.get('business_id', '') or '').strip() or None,
            business_name=(data.get('business_name', '') or '').strip() or None,
            license_number=(data.get('license_number', '') or '').strip() or None,
            license_url=(data.get('license_url', '') or '').strip() or None,
            status='pending',
        )
        session.add(kyc)
        session.commit()
        return jsonify({'success': True, 'message': 'KYC submitted', 'kyc': kyc.to_dict()}), 201
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()
