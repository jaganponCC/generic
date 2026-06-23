# routes/manager_routes.py — Hospital Manager API (read-only analytics)

from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required

from auth import hospital_manager_required, admin_staff_required
from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.appointment import Appointment

manager_bp = Blueprint('manager', __name__)


@manager_bp.route('/dashboard', methods=['GET'])
@admin_staff_required
def get_dashboard():
    """High-level KPIs for hospital manager."""
    session = get_session_factory()()
    try:
        stats = {}
        roles = session.query(Role).all()
        for role in roles:
            count = session.query(User).filter(User.role_id == role.id, User.is_active == True).count()
            stats[f'total_{role.key}s'] = count
        stats['total_users'] = session.query(User).filter(User.is_active == True).count()
        stats['total_appointments'] = session.query(Appointment).filter(Appointment.is_active == True).count()

        return jsonify({'success': True, 'stats': stats}), 200
    finally:
        session.close()


@manager_bp.route('/staff', methods=['GET'])
@admin_staff_required
def get_staff():
    """List all staff (doctors, nurses, lab techs, pharmacists, front desk)."""
    session = get_session_factory()()
    try:
        clinical_roles = ['doctor', 'nurse', 'lab_technician', 'pharmacist', 'front_desk']
        staff = (
            session.query(User)
            .join(Role)
            .filter(Role.key.in_(clinical_roles), User.is_active == True)
            .all()
        )
        return jsonify({
            'success': True,
            'staff': [{'id': str(u.id), 'name': u.full_name, 'role': u.role_key, 'email': u.email} for u in staff]
        }), 200
    finally:
        session.close()


@manager_bp.route('/patients', methods=['GET'])
@admin_staff_required
def get_patient_census():
    """Patient census (demographics only, no clinical notes)."""
    session = get_session_factory()()
    try:
        patients = (
            session.query(User)
            .join(Role)
            .filter(Role.key == 'patient', User.is_active == True)
            .all()
        )
        census = []
        for p in patients:
            entry = {'id': str(p.id), 'name': p.full_name, 'phone': p.phone or ''}
            if p.patient_profile:
                entry.update({
                    'patient_id': p.patient_profile.patient_id,
                    'gender': p.patient_profile.gender or '',
                    'blood_group': p.patient_profile.blood_group or '',
                })
            census.append(entry)
        return jsonify({'success': True, 'patients': census}), 200
    finally:
        session.close()


# ── Manager Chatbot ───────────────────────────────────────────────────────────
from flask import request as _req

@manager_bp.route('/chatbot', methods=['POST'])
@admin_staff_required
def manager_chatbot():
    """AI assistant for hospital managers using role-specific system prompt."""
    from services.chatbot import ask_with_system_prompt
    from services.role_prompts import get_system_prompt
    from flask_jwt_extended import get_jwt_identity
    from flask import request as req

    try:
        data      = req.get_json() or {}
        question  = (data.get('question') or '').strip()
        messages  = data.get('messages', [])
        if question and not messages:
            messages = [{'role': 'user', 'content': question}]
        stats     = data.get('context', {})

        user_id   = get_jwt_identity()
        session   = get_session_factory()()
        try:
            user_row  = session.query(User).filter(User.id == user_id).first()
            user_data = {'full_name': user_row.full_name if user_row else 'Manager'}
        finally:
            session.close()

        system_prompt = get_system_prompt('hospital_manager', user_data, stats)
        answer = ask_with_system_prompt(system_prompt, messages)
        from flask import jsonify as _jsonify
        return _jsonify({'success': True, 'answer': answer}), 200
    except Exception as e:
        from flask import jsonify as _jsonify
        return _jsonify({'success': False, 'error': str(e)}), 500


@manager_bp.route('/ai/business', methods=['POST'])
@admin_staff_required
def manager_business_advisor():
    """Clinic operations, billing, inventory, and pricing advisor."""
    from services.dental_expert_prompts import get_dental_expert_prompt
    from services.chatbot import ask_with_system_prompt
    from flask_jwt_extended import get_jwt_identity
    from flask import request as req, jsonify as _jsonify

    try:
        data = req.get_json() or {}
        question = (data.get('question') or data.get('message') or '').strip()
        if not question:
            return _jsonify({'success': False, 'error': 'question is required'}), 400

        user_id = get_jwt_identity()
        session = get_session_factory()()
        try:
            user_row = session.query(User).filter(User.id == user_id).first()
            user_data = {'full_name': user_row.full_name if user_row else 'Clinic Manager'}
        finally:
            session.close()

        system_prompt = get_dental_expert_prompt('clinic_business', user_data, data.get('context'))
        answer = ask_with_system_prompt(
            system_prompt,
            [{'role': 'user', 'content': question}],
        )
        return _jsonify({'success': True, 'answer': answer, 'expert_type': 'clinic_business'}), 200
    except Exception as e:
        return _jsonify({'success': False, 'error': str(e)}), 500
