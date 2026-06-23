# nurse_routes.py — Nurse Dashboard Routes (PostgreSQL)

import logging
import os
import tempfile
import uuid
from datetime import datetime, date

from flask import Blueprint, request, jsonify
from flask_cors import cross_origin
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from auth import get_current_user
from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.patient import PatientProfile
from db.models.appointment import Appointment
from db.models.task import Task
from db.models.handoff import Handoff
from db.models.vital_sign import VitalSign
from db.models.nurse_patient_assignment import NursePatientAssignment
from db.models.doctor_schedule import DoctorSchedule
from db.models.nurse_profile import NurseProfile
from db.models.prescription import Prescription
from db.models.lab_request import LabRequest

logger = logging.getLogger(__name__)

try:
    from services.chatbot import ask_nurse_assistant
except Exception:
    ask_nurse_assistant = None

try:
    from services.voice_provider import get_voice_provider
    _voice_provider = get_voice_provider()
except Exception:
    _voice_provider = None

from services.socket_service import (
    notify_task_completed, notify_task_rejected,
    notify_new_appointment, notify_nurse_status_changed
)

nurse_bp = Blueprint('nurse_bp', __name__)


def _nurse_id():
    return get_jwt_identity()


def _is_head_nurse():
    try:
        return get_jwt().get('role') == 'head_nurse'
    except Exception:
        return False


def _patient_dict(user, include_profile=True):
    d = {
        'patient_id': str(user.id),
        'user_id': str(user.id),
        'name': user.full_name,
        'patient_name': user.full_name,
        'email': user.email or '',
        'phone': user.phone or '',
    }
    if include_profile and user.patient_profile:
        p = user.patient_profile
        d.update({
            'gender': p.gender or '',
            'blood_group': p.blood_group or '',
            'date_of_birth': p.date_of_birth.isoformat() if p.date_of_birth else '',
            'emergency_contact': p.emergency_contact or '',
            'bed_number': p.bed_number or '',
            'room_number': p.bed_number or '',
            'readable_patient_id': p.patient_id or '',
            'clinical_flags': p.get_flags(),
            'acuity_level': p.acuity_level or 'low',
        })
    return d


# ── Stats ─────────────────────────────────────────────────────────────────────

@nurse_bp.route('/stats', methods=['GET'])
@jwt_required()
def get_nurse_stats():
    try:
        nurse_id = _nurse_id()
        Session = get_session_factory()
        with Session() as s:
            total_tasks     = s.query(Task).filter_by(assigned_to=nurse_id).count()
            pending_tasks   = s.query(Task).filter_by(assigned_to=nurse_id, status='pending').count()
            completed_tasks = s.query(Task).filter_by(assigned_to=nurse_id, status='completed').count()
            total_patients  = s.query(User).join(Role).filter(Role.key == 'patient', User.is_active == True).count()
            total_handoffs  = s.query(Handoff).filter_by(nurse_id=nurse_id).count()
        return jsonify({'success': True, 'stats': {
            'total_tasks': total_tasks,
            'pending_tasks': pending_tasks,
            'completed_tasks': completed_tasks,
            'total_patients': total_patients,
            'total_handoffs': total_handoffs,
        }}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Tasks ─────────────────────────────────────────────────────────────────────

@nurse_bp.route('/tasks/create', methods=['POST'])
@jwt_required()
def create_task_for_nurse():
    """Head nurse creates a task and assigns it to an individual nurse."""
    if not _is_head_nurse():
        return jsonify({'success': False, 'error': 'Head Nurse access required to assign tasks'}), 403
    try:
        head_nurse_id = _nurse_id()
        data = request.json or {}
        assigned_to = data.get('assigned_to')
        patient_id  = data.get('patient_id')
        description = data.get('description', '').strip()
        if not assigned_to or not description:
            return jsonify({'success': False, 'error': 'assigned_to and description are required'}), 400
        Session = get_session_factory()
        with Session() as s:
            task = Task(
                assigned_to=assigned_to,
                patient_id=patient_id or None,
                description=description,
                priority=data.get('priority', 'normal'),
                status='pending',
            )
            s.add(task)
            s.commit()
            td = task.to_dict()
            pat = s.query(User).filter_by(id=patient_id).first() if patient_id else None
            td['patient_name'] = pat.full_name if pat else ''
            try:
                notify_task_completed({'task_id': str(task.id), 'nurse_id': assigned_to, 'message': description})
            except Exception:
                pass
        return jsonify({'success': True, 'task': td}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/tasks', methods=['GET'])
@jwt_required()
def get_nurse_tasks():
    try:
        nurse_id = _nurse_id()
        Session = get_session_factory()
        with Session() as s:
            tasks = s.query(Task).filter_by(assigned_to=nurse_id).order_by(Task.created_at.desc()).all()
            result = []
            for t in tasks:
                td = t.to_dict()
                pat = s.query(User).filter_by(id=t.patient_id).first()
                td['patient_name'] = pat.full_name if pat else ''
                result.append(td)
        return jsonify({'success': True, 'tasks': result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/tasks/<task_id>', methods=['PATCH', 'POST'])
@cross_origin()
@jwt_required()
def update_task_status(task_id):
    try:
        nurse_id = _nurse_id()
        data = request.json or {}
        status = data.get('status')
        if not status:
            return jsonify({'success': False, 'error': 'Status required'}), 400
        Session = get_session_factory()
        with Session() as s:
            task = s.query(Task).filter_by(id=task_id).first()
            if not task:
                return jsonify({'success': False, 'error': 'Task not found'}), 404
            old_status = task.status
            task.status = status
            s.commit()
            if status == 'completed':
                try:
                    notify_task_completed({'task_id': task_id, 'nurse_id': nurse_id})
                except Exception:
                    pass
            elif status in ('rejected', 'cancelled'):
                try:
                    notify_task_rejected({'task_id': task_id, 'nurse_id': nurse_id, 'reason': data.get('reason', '')})
                except Exception:
                    pass
        return jsonify({'success': True, 'message': f'Task {status}'}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/tasks/<task_id>/reject', methods=['POST', 'PATCH'])
@jwt_required()
def reject_task(task_id):
    try:
        nurse_id = _nurse_id()
        data = request.json or {}
        reason = data.get('reason', '')
        Session = get_session_factory()
        with Session() as s:
            task = s.query(Task).filter_by(id=task_id).first()
            if not task:
                return jsonify({'success': False, 'error': 'Task not found'}), 404
            task.status = 'rejected'
            s.commit()
            try:
                notify_task_rejected({'task_id': task_id, 'nurse_id': nurse_id, 'reason': reason})
            except Exception:
                pass
        return jsonify({'success': True, 'message': 'Task rejected'}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/tasks/filter/<filter_type>', methods=['GET'])
@jwt_required()
def get_filtered_tasks(filter_type):
    try:
        nurse_id = _nurse_id()
        Session = get_session_factory()
        with Session() as s:
            q = s.query(Task).filter_by(assigned_to=nurse_id)
            if filter_type == 'pending':
                q = q.filter(Task.status == 'pending')
            elif filter_type == 'completed':
                q = q.filter(Task.status == 'completed')
            elif filter_type == 'urgent':
                q = q.filter(Task.priority == 'urgent')
            tasks = q.order_by(Task.created_at.desc()).all()
            result = []
            for t in tasks:
                td = t.to_dict()
                pat = s.query(User).filter_by(id=t.patient_id).first()
                td['patient_name'] = pat.full_name if pat else ''
                result.append(td)
        return jsonify({'success': True, 'tasks': result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/tasks/new-since/<timestamp>', methods=['GET'])
@jwt_required()
def get_new_tasks_since(timestamp):
    try:
        nurse_id = _nurse_id()
        since = datetime.fromisoformat(timestamp)
        Session = get_session_factory()
        with Session() as s:
            tasks = (
                s.query(Task)
                .filter(Task.assigned_to == nurse_id, Task.created_at > since)
                .order_by(Task.created_at.desc())
                .all()
            )
        return jsonify({'success': True, 'tasks': [t.to_dict() for t in tasks]}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Nurse status ──────────────────────────────────────────────────────────────

@nurse_bp.route('/status', methods=['POST'])
@jwt_required()
def update_nurse_status():
    try:
        nurse_id = _nurse_id()
        data = request.json or {}
        status = data.get('status', 'online')
        Session = get_session_factory()
        with Session() as s:
            nurse = s.query(User).filter_by(id=nurse_id).first()
            if nurse and nurse.nurse_profile:
                nurse.nurse_profile.is_available = (status == 'online')
                s.commit()
        try:
            notify_nurse_status_changed({'nurse_id': nurse_id, 'status': status})
        except Exception:
            pass
        return jsonify({'success': True, 'status': status}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Nurse profile ─────────────────────────────────────────────────────────────

@nurse_bp.route('/profile', methods=['GET'])
@jwt_required()
def get_nurse_profile():
    try:
        nurse_id = _nurse_id()
        Session = get_session_factory()
        with Session() as s:
            nurse = s.query(User).filter_by(id=nurse_id).first()
            if not nurse:
                return jsonify({'success': False, 'error': 'Nurse not found'}), 404
            data = nurse.to_dict()
            if nurse.nurse_profile:
                data.update(nurse.nurse_profile.to_dict())
        return jsonify({'success': True, 'profile': data}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Chatbot ───────────────────────────────────────────────────────────────────

@nurse_bp.route('/chatbot/all-patients', methods=['POST'])
@jwt_required()
def nurse_chatbot_all_patients():
    try:
        if not ask_nurse_assistant:
            return jsonify({'success': False, 'error': 'Chatbot not available'}), 503
        data = request.json or {}
        question = data.get('question', '')
        if not question:
            return jsonify({'success': False, 'error': 'Question required'}), 400
        Session = get_session_factory()
        with Session() as s:
            patients = s.query(User).join(Role).filter(Role.key == 'patient', User.is_active == True).limit(50).all()
            context = [_patient_dict(p) for p in patients]
        import json
        answer = ask_nurse_assistant(json.dumps(context, default=str), question)
        return jsonify({'success': True, 'answer': answer}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/chatbot/handoff', methods=['POST'])
@jwt_required()
def nurse_chatbot_handoff():
    try:
        if not ask_nurse_assistant:
            return jsonify({'success': False, 'error': 'Chatbot not available'}), 503
        data = request.json or {}
        question = data.get('question', '')
        nurse_id = _nurse_id()
        Session = get_session_factory()
        with Session() as s:
            handoffs = s.query(Handoff).filter_by(nurse_id=nurse_id).order_by(Handoff.created_at.desc()).limit(20).all()
            context = [h.to_dict() for h in handoffs]
        import json
        answer = ask_nurse_assistant(json.dumps(context, default=str), question)
        return jsonify({'success': True, 'answer': answer}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Patients ──────────────────────────────────────────────────────────────────

@nurse_bp.route('/patients', methods=['POST'])
@jwt_required()
def create_patient_nurse():
    try:
        data = request.json or {}
        if not data.get('full_name'):
            return jsonify({'success': False, 'error': 'Patient name is required'}), 400
        Session = get_session_factory()
        with Session() as s:
            role = s.query(Role).filter_by(key='patient').first()
            email_n = data.get('email', '').strip().lower() or None
            if email_n and s.query(User).filter(User.email == email_n).first():
                return jsonify({'success': False, 'error': 'Email already registered'}), 409
            from services.patient_identity import find_active_patient_with_same_phone
            if find_active_patient_with_same_phone(s, (data.get('phone') or '').strip() or None):
                return jsonify({'success': False, 'error': 'A patient with this phone number already exists'}), 409
            user = User(
                full_name=data['full_name'].strip(),
                email=email_n,
                phone=data.get('phone', '').strip() or None,
                role_id=role.id,
            )
            user.set_password(data.get('password', 'patient123'))
            s.add(user)
            s.flush()
            import uuid as _uuid
            from services.patient_clinical import apply_clinical_flags_to_profile, parse_profile_date

            custom_pid = (data.get('patient_id') or '').strip()
            if custom_pid:
                if s.query(PatientProfile).filter_by(patient_id=custom_pid).first():
                    return jsonify({'success': False, 'error': 'Patient ID already in use'}), 409
                pid = custom_pid
            else:
                pid = f"PAT-{_uuid.uuid4().hex[:8].upper()}"
            profile = PatientProfile(
                user_id=user.id,
                patient_id=pid,
                gender=data.get('gender', '').strip() or None,
                date_of_birth=parse_profile_date(data.get('date_of_birth')),
                blood_group=data.get('blood_group', '').strip() or None,
                insurance_id=data.get('insurance_id', '').strip() or None,
                emergency_contact=data.get('emergency_contact', '').strip() or None,
                bed_number=data.get('bed_number', '').strip() or None,
            )
            apply_clinical_flags_to_profile(profile, data)
            s.add(profile)
            s.commit()
            return jsonify({'success': True, 'patient': _patient_dict(user)}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/patients', methods=['GET'])
@jwt_required()
def get_all_patients_nurse():
    try:
        nurse_id = _nurse_id()
        Session = get_session_factory()
        with Session() as s:
            if _is_head_nurse():
                patients = s.query(User).join(Role).filter(Role.key == 'patient', User.is_active == True).all()
            else:
                assigned_ids = [str(a.patient_id) for a in s.query(NursePatientAssignment).filter_by(nurse_id=nurse_id, is_active=True).all()]
                if not assigned_ids:
                    return jsonify({'success': True, 'patients': []}), 200
                patients = s.query(User).join(Role).filter(
                    Role.key == 'patient', User.is_active == True,
                    User.id.in_(assigned_ids)
                ).all()
            result = [_patient_dict(p) for p in patients]
        return jsonify({'success': True, 'patients': result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/patients/<patient_id>', methods=['GET'])
@jwt_required()
def get_patient_details_nurse(patient_id):
    try:
        Session = get_session_factory()
        with Session() as s:
            patient = s.query(User).filter_by(id=patient_id).first()
            if not patient:
                return jsonify({'success': False, 'error': 'Patient not found'}), 404
            data = _patient_dict(patient)
            v = s.query(VitalSign).filter_by(patient_id=patient_id).order_by(VitalSign.created_at.desc()).first()
            data['latest_vitals'] = v.to_dict() if v else {}
            # last 5 vitals for trend
            recent_v = s.query(VitalSign).filter_by(patient_id=patient_id).order_by(VitalSign.created_at.desc()).limit(5).all()
            data['vitals_trend'] = [vv.to_dict() for vv in recent_v]
            tasks = s.query(Task).filter_by(patient_id=patient_id, status='pending').all()
            data['active_tasks'] = [t.to_dict() for t in tasks]
            prescriptions = s.query(Prescription).filter_by(patient_id=patient_id).order_by(Prescription.created_at.desc()).limit(5).all()
            data['prescriptions'] = [p.to_dict() for p in prescriptions]
            if patient.patient_profile:
                data['clinical_flags'] = patient.patient_profile.get_flags()
                data['acuity_level']   = patient.patient_profile.acuity_level or 'low'
            else:
                data['clinical_flags'] = {}
                data['acuity_level']   = 'low'
        return jsonify({'success': True, 'patient': data}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/patients/<patient_id>', methods=['PUT'])
@jwt_required()
def update_patient_details_nurse(patient_id):
    try:
        data = request.json or {}
        Session = get_session_factory()
        with Session() as s:
            patient = s.query(User).filter_by(id=patient_id).first()
            if not patient:
                return jsonify({'success': False, 'error': 'Patient not found'}), 404
            from services.patient_identity import find_active_patient_with_same_phone

            if 'full_name' in data:
                patient.full_name = (data['full_name'] or '').strip() if data['full_name'] else patient.full_name
            if 'email' in data:
                raw = data['email']
                email_v = raw.strip().lower() if isinstance(raw, str) and raw.strip() else None
                if email_v:
                    clash = (
                        s.query(User)
                        .filter(User.email == email_v, User.id != patient.id)
                        .first()
                    )
                    if clash:
                        return jsonify({'success': False, 'error': 'Email already registered'}), 409
                patient.email = email_v
            if 'phone' in data:
                raw_ph = data['phone']
                phone_v = raw_ph.strip() if isinstance(raw_ph, str) and raw_ph.strip() else None
                if phone_v:
                    clash = find_active_patient_with_same_phone(s, phone_v, exclude_user_id=patient.id)
                    if clash:
                        return jsonify({'success': False, 'error': 'Another patient already uses this phone number'}), 409
                patient.phone = phone_v
            if patient.patient_profile:
                for field in ['gender', 'blood_group', 'emergency_contact', 'bed_number', 'insurance_id']:
                    if field in data:
                        setattr(patient.patient_profile, field, data[field])
                if 'date_of_birth' in data and data['date_of_birth']:
                    from services.patient_clinical import parse_profile_date
                    patient.patient_profile.date_of_birth = parse_profile_date(data['date_of_birth'])
                from services.patient_clinical import apply_clinical_flags_update
                apply_clinical_flags_update(patient.patient_profile, data)
            s.commit()
        return jsonify({'success': True, 'message': 'Patient updated'}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/patients/search', methods=['GET'])
@jwt_required()
def search_patients_nurse():
    try:
        q = request.args.get('q', '').strip()
        if not q or len(q) < 2:
            return jsonify({'success': True, 'patients': []}), 200
        pattern = f'%{q}%'
        Session = get_session_factory()
        with Session() as s:
            patients = (
                s.query(User).join(Role)
                .filter(
                    Role.key == 'patient',
                    User.is_active == True,
                    (User.full_name.ilike(pattern) | User.phone.ilike(pattern) | User.email.ilike(pattern))
                )
                .limit(20).all()
            )
            result = [_patient_dict(p) for p in patients]
        return jsonify({'success': True, 'patients': result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Vitals ─────────────────────────────────────────────────────────────────────

@nurse_bp.route('/patients/<patient_id>/vitals', methods=['POST'])
@jwt_required()
def update_patient_vitals(patient_id):
    try:
        nurse_id = _nurse_id()
        data = request.json or {}
        bp = data.get('blood_pressure', '')
        bp_s, bp_d = None, None
        if bp and '/' in bp:
            parts = bp.split('/')
            try:
                bp_s = float(parts[0])
                bp_d = float(parts[1])
            except ValueError:
                pass
        Session = get_session_factory()
        with Session() as s:
            vital = VitalSign(
                patient_id=patient_id,
                recorded_by=nurse_id,
                heart_rate=data.get('heart_rate') or None,
                blood_pressure_s=bp_s,
                blood_pressure_d=bp_d,
                temperature=data.get('temperature') or None,
                oxygen_saturation=data.get('oxygen_saturation') or None,
                respiratory_rate=data.get('respiratory_rate') or None,
                weight=data.get('weight') or None,
                notes=data.get('notes', ''),
            )
            s.add(vital)
            s.commit()
            return jsonify({'success': True, 'vital': vital.to_dict()}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/patients/<patient_id>/vitals/history', methods=['GET'])
@jwt_required()
def get_patient_vitals_history(patient_id):
    try:
        Session = get_session_factory()
        with Session() as s:
            vitals = (
                s.query(VitalSign)
                .filter_by(patient_id=patient_id)
                .order_by(VitalSign.created_at.desc())
                .limit(50).all()
            )
        return jsonify({'success': True, 'vitals': [v.to_dict() for v in vitals], 'vitals_history': [v.to_dict() for v in vitals]}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/patients/<patient_id>/activity', methods=['GET'])
@jwt_required()
def get_patient_activity(patient_id):
    """Returns a merged activity timeline: vitals, prescriptions, lab requests."""
    try:
        Session = get_session_factory()
        with Session() as s:
            activity = []
            for v in s.query(VitalSign).filter_by(patient_id=patient_id).order_by(VitalSign.created_at.desc()).limit(10).all():
                activity.append({'type': 'vitals', 'timestamp': v.created_at.isoformat() if v.created_at else None, 'description': 'Vitals recorded', 'details': v.to_dict()})
            for rx in s.query(Prescription).filter_by(patient_id=patient_id).order_by(Prescription.created_at.desc()).limit(10).all():
                activity.append({'type': 'prescription', 'timestamp': rx.created_at.isoformat() if rx.created_at else None, 'description': f'Prescribed: {rx.medication}', 'details': rx.to_dict()})
            try:
                for lab in s.query(LabRequest).filter_by(patient_id=patient_id).order_by(LabRequest.created_at.desc()).limit(10).all():
                    activity.append({'type': 'lab', 'timestamp': lab.created_at.isoformat() if lab.created_at else None, 'description': f'Lab: {lab.test_name}', 'details': lab.to_dict()})
            except Exception:
                pass
            activity.sort(key=lambda x: x['timestamp'] or '', reverse=True)
        return jsonify({'success': True, 'activity': activity}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/patients/vitals', methods=['GET'])
@jwt_required()
def get_patients_vitals_nurse():
    try:
        Session = get_session_factory()
        with Session() as s:
            vitals = (
                s.query(VitalSign)
                .order_by(VitalSign.created_at.desc())
                .limit(100).all()
            )
            result = []
            for v in vitals:
                vd = v.to_dict()
                pat = s.query(User).filter_by(id=v.patient_id).first()
                vd['patient_name'] = pat.full_name if pat else ''
                result.append(vd)
        return jsonify({'success': True, 'vitals': result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/patients/with-vitals', methods=['GET'])
@jwt_required()
def get_patients_with_vitals():
    """Returns all patients enriched with their latest vitals — for the vitals monitor modal."""
    try:
        Session = get_session_factory()
        with Session() as s:
            patients = s.query(User).join(Role).filter(Role.key == 'patient', User.is_active == True).all()
            result = []
            for p in patients:
                pd = _patient_dict(p)
                v = s.query(VitalSign).filter_by(patient_id=str(p.id)).order_by(VitalSign.created_at.desc()).first()
                if v:
                    pd['latest_vitals'] = v.to_dict()
                    pd['last_updated'] = v.created_at.isoformat() if v.created_at else None
                    result.append(pd)
        return jsonify({'success': True, 'patients': result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Assignments ───────────────────────────────────────────────────────────────

@nurse_bp.route('/assignments', methods=['GET'])
@jwt_required()
def get_assignments():
    try:
        nurse_id = _nurse_id()
        Session = get_session_factory()
        with Session() as s:
            if _is_head_nurse():
                assignments = s.query(NursePatientAssignment).filter_by(is_active=True).all()
            else:
                assignments = s.query(NursePatientAssignment).filter_by(nurse_id=nurse_id, is_active=True).all()
            result = []
            for a in assignments:
                ad = a.to_dict()
                pat = s.query(User).filter_by(id=a.patient_id).first()
                ad['patient_name'] = pat.full_name if pat else ''
                nurse = s.query(User).filter_by(id=a.nurse_id).first()
                ad['nurse_name'] = nurse.full_name if nurse else ''
                result.append(ad)
        return jsonify({'success': True, 'assignments': result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/assignments', methods=['POST'])
@jwt_required()
def assign_patient():
    if not _is_head_nurse():
        return jsonify({'success': False, 'error': 'Head Nurse access required to assign patients'}), 403
    try:
        nurse_id = _nurse_id()
        data = request.json or {}
        patient_id = data.get('patient_id')
        target_nurse_id = data.get('nurse_id', nurse_id)
        if not patient_id:
            return jsonify({'success': False, 'error': 'patient_id required'}), 400
        Session = get_session_factory()
        with Session() as s:
            existing = s.query(NursePatientAssignment).filter_by(
                patient_id=patient_id, nurse_id=target_nurse_id, is_active=True
            ).first()
            if existing:
                return jsonify({'success': True, 'assignment': existing.to_dict(), 'message': 'Already assigned'}), 200
            assignment = NursePatientAssignment(
                patient_id=patient_id,
                nurse_id=target_nurse_id,
                assigned_by=nurse_id,
            )
            s.add(assignment)
            s.commit()
            return jsonify({'success': True, 'assignment': assignment.to_dict()}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Nurses ────────────────────────────────────────────────────────────────────

@nurse_bp.route('/list', methods=['GET'])
@jwt_required()
def list_nurses():
    try:
        Session = get_session_factory()
        with Session() as s:
            nurses = s.query(User).join(Role).filter(Role.key.in_(['nurse', 'head_nurse']), User.is_active == True).all()
            result = []
            for n in nurses:
                assigned_count = s.query(NursePatientAssignment).filter_by(nurse_id=str(n.id), is_active=True).count()
                nd = {
                    'nurse_id': str(n.id), 'user_id': str(n.id),
                    'name': n.full_name, 'full_name': n.full_name,
                    'email': n.email or '', 'phone': n.phone or '',
                    'assigned_count': assigned_count, 'on_duty': False,
                }
                if n.nurse_profile:
                    nd.update({
                        'department': n.nurse_profile.department or '',
                        'shift': n.nurse_profile.shift or '',
                        'is_available': n.nurse_profile.is_available,
                        'on_duty': bool(n.nurse_profile.is_available),
                    })
                result.append(nd)
        return jsonify({'success': True, 'nurses': result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Handoffs ──────────────────────────────────────────────────────────────────

@nurse_bp.route('/handoffs', methods=['GET'])
@jwt_required()
def get_handoffs_nurse():
    try:
        nurse_id = _nurse_id()
        patient_id_filter = request.args.get('patient_id')
        show_all = request.args.get('all', 'false').lower() == 'true'
        nurse_filter = request.args.get('nurse_id')
        is_admin = _is_head_nurse()
        Session = get_session_factory()
        with Session() as s:
            q = s.query(Handoff)
            if patient_id_filter:
                q = q.filter(Handoff.patient_id == patient_id_filter)
            elif nurse_filter and is_admin:
                q = q.filter(Handoff.nurse_id == nurse_filter)
            elif show_all and is_admin:
                pass  # head nurse sees all
            else:
                q = q.filter(Handoff.nurse_id == nurse_id)
            handoffs = q.order_by(Handoff.created_at.desc()).all()
            result = []
            for h in handoffs:
                hd = h.to_dict()
                pat = s.query(User).filter_by(id=h.patient_id).first()
                hd['patient_name'] = pat.full_name if pat else ''
                if pat and pat.patient_profile:
                    hd['room_number'] = pat.patient_profile.bed_number or ''
                    hd['readable_patient_id'] = pat.patient_profile.patient_id or ''
                result.append(hd)
        return jsonify({'success': True, 'handoffs': result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/handoffs/<handoff_id>', methods=['GET'])
@jwt_required()
def get_handoff_details_nurse(handoff_id):
    try:
        Session = get_session_factory()
        with Session() as s:
            h = s.query(Handoff).filter_by(id=handoff_id).first()
            if not h:
                return jsonify({'success': False, 'error': 'Handoff not found'}), 404
            hd = h.to_dict()
            pat = s.query(User).filter_by(id=h.patient_id).first()
            hd['patient_name'] = pat.full_name if pat else ''
        return jsonify({'success': True, 'handoff': hd}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/handoffs', methods=['POST'])
@jwt_required()
def create_handoff():
    try:
        import json as _json
        nurse_id = _nurse_id()
        data = request.json or {}
        patient_id = data.get('patient_id')
        if not patient_id:
            return jsonify({'success': False, 'error': 'patient_id required'}), 400

        sbar = data.get('sbar', {})
        vitals_snap = data.get('vitals', {})
        structured = {'sbar': sbar, 'vitals': vitals_snap}

        # Build readable transcript from SBAR sections
        parts = []
        for key, label in [('S', 'SITUATION'), ('B', 'BACKGROUND'), ('A', 'ASSESSMENT'), ('R', 'RECOMMENDATION')]:
            txt = sbar.get(key, '').strip()
            if txt:
                parts.append(f'[{label}] {txt}')
        transcript = data.get('transcript') or '\n'.join(parts)

        Session = get_session_factory()
        with Session() as s:
            nurse = s.query(User).filter_by(id=nurse_id).first()
            handoff = Handoff(
                patient_id=patient_id,
                nurse_id=nurse_id,
                nurse_name=nurse.full_name if nurse else data.get('nurse_name', ''),
                shift=data.get('shift', 'Day'),
                transcript=transcript,
                summary=transcript[:500] if transcript else '',
                structured_report=_json.dumps(structured),
                status='pending',
            )
            s.add(handoff)
            s.commit()
            return jsonify({'success': True, 'handoff': handoff.to_dict()}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/handoffs/<handoff_id>', methods=['PATCH'])
@jwt_required()
def update_handoff_status(handoff_id):
    try:
        import json as _json
        data = request.json or {}
        Session = get_session_factory()
        with Session() as s:
            h = s.query(Handoff).filter_by(id=handoff_id).first()
            if not h:
                return jsonify({'success': False, 'error': 'Not found'}), 404
            if 'status' in data:
                h.status = data['status']
            if data.get('status') == 'completed' or 'acknowledged_by' in data:
                existing = _json.loads(h.structured_report or '{}')
                existing['_ack_by'] = data.get('acknowledged_by', '')
                existing['_ack_at'] = datetime.utcnow().isoformat()
                h.structured_report = _json.dumps(existing)
            s.commit()
            return jsonify({'success': True, 'handoff': h.to_dict()}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Doctors & Appointments ────────────────────────────────────────────────────

@nurse_bp.route('/doctors', methods=['GET'])
@jwt_required()
def get_doctors_for_nurse():
    try:
        from services.appointment_service import AppointmentService as _AS
        date_str   = request.args.get('date')
        department = request.args.get('department')
        doctors = _AS().get_active_doctors(date_str=date_str, department=department)
        return jsonify({'success': True, 'doctors': doctors}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/doctors/<doctor_id>/availability', methods=['GET'])
@jwt_required()
def get_doctor_availability_for_nurse(doctor_id):
    try:
        from services.appointment_service import AppointmentService as _AS
        date_str = request.args.get('date')
        if not date_str:
            return jsonify({'success': False, 'error': 'date is required'}), 400
        result = _AS().get_doctor_availability(doctor_id, date_str)
        return jsonify({'success': True, **result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/appointments', methods=['POST'])
@jwt_required()
def book_appointment_for_patient():
    try:
        nurse_id = _nurse_id()
        data = request.json or {}
        for field in ['patient_id', 'doctor_id', 'date', 'start_time']:
            if field not in data:
                return jsonify({'success': False, 'error': f'{field} required'}), 400
        from services.appointment_service import AppointmentService as _AS
        avail, err = _AS().check_slot_available(
            data['doctor_id'],
            data['date'],
            data['start_time'],
            patient_id=str(data['patient_id']),
        )
        if not avail:
            return jsonify({'success': False, 'error': err}), 409

        import datetime as _dt
        from datetime import date as _date
        from services.dental_domain import VISIT_CATEGORY_CLINICAL, normalize_booking_urgency

        Session = get_session_factory()
        with Session() as s:
            appt = Appointment(
                patient_id=data['patient_id'],
                doctor_id=data['doctor_id'],
                service_name=data.get('service_name', 'Consultation'),
                visit_category=VISIT_CATEGORY_CLINICAL,
                date=_date.fromisoformat(data['date']),
                start_time=_dt.time.fromisoformat(data['start_time']),
                notes=data.get('notes', ''),
                status='confirmed',
                created_by='nurse',
                booking_urgency=normalize_booking_urgency(data.get('booking_urgency')),
            )
            s.add(appt)
            s.commit()
            try:
                notify_new_appointment({'appointment_id': str(appt.id), 'doctor_id': data['doctor_id']})
            except Exception:
                pass
            return jsonify({'success': True, 'appointment': appt.to_dict()}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Audio transcription ───────────────────────────────────────────────────────

@nurse_bp.route('/transcribe', methods=['POST'])
@jwt_required()
def transcribe_audio():
    try:
        if not _voice_provider:
            return jsonify({'success': False, 'error': 'Speech-to-text not available'}), 503
        audio_file = request.files.get('audio')
        if not audio_file:
            return jsonify({'success': False, 'error': 'No audio file'}), 400
        suffix = os.path.splitext(audio_file.filename or 'audio.webm')[1] or '.webm'
        tmp_path = os.path.join(tempfile.gettempdir(), f"nurse_stt_{uuid.uuid4().hex}{suffix}")
        try:
            audio_file.save(tmp_path)
            result = _voice_provider.speech_to_text(tmp_path, language_code='en')
            text = (result or {}).get('transcript', '')
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
        if not text:
            return jsonify({'success': False, 'error': 'Transcription failed'}), 422
        return jsonify({'success': True, 'text': text}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Wards ─────────────────────────────────────────────────────────────────────

@nurse_bp.route('/wards', methods=['GET'])
@jwt_required()
def get_wards():
    try:
        from db.models.ward import Ward as WardModel
        from db.models.admission import Admission
        Session = get_session_factory()
        with Session() as s:
            wards = s.query(WardModel).filter_by(is_active=True).all()
            result = []
            for w in wards:
                patient_count = s.query(Admission).filter_by(ward_id=w.id, status='admitted').count()
                nurse_count = s.query(NursePatientAssignment).join(
                    Admission, NursePatientAssignment.patient_id == Admission.patient_id
                ).filter(Admission.ward_id == w.id, Admission.status == 'admitted', NursePatientAssignment.is_active == True).count()
                result.append({
                    'ward_id': str(w.id),
                    'name': w.name,
                    'ward_code': w.ward_code,
                    'patient_count': patient_count,
                    'pending_tasks': 0,
                    'nurse_count': nurse_count,
                    'capacity': w.total_beds,
                    'color': '#1890ff',
                    'type': 'general',
                    'floor': '',
                    'room_range': w.ward_code,
                })
        return jsonify({'success': True, 'wards': result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/wards/<ward_id>/patients', methods=['GET'])
@jwt_required()
def get_ward_patients(ward_id):
    try:
        from db.models.ward import Ward as WardModel
        from db.models.admission import Admission
        Session = get_session_factory()
        with Session() as s:
            ward = s.query(WardModel).filter_by(id=ward_id).first()
            ward_data = ward.to_dict() if ward else {'name': 'Ward', 'ward_code': ward_id}

            admissions = s.query(Admission).filter_by(ward_id=ward_id, status='admitted').all()
            result = []
            total_pending = 0
            for a in admissions:
                patient = s.query(User).filter_by(id=a.patient_id).first()
                if not patient:
                    continue
                pd = _patient_dict(patient)
                v = s.query(VitalSign).filter_by(patient_id=str(a.patient_id)).order_by(VitalSign.created_at.desc()).first()
                pd['latest_vitals'] = v.to_dict() if v else {}
                pending = s.query(Task).filter_by(patient_id=str(a.patient_id), status='pending').all()
                pd['pending_tasks'] = [t.to_dict() for t in pending]
                pd['pending_task_count'] = len(pending)
                total_pending += len(pending)
                asgn = s.query(NursePatientAssignment).filter_by(patient_id=str(a.patient_id), is_active=True).first()
                if asgn:
                    nurse = s.query(User).filter_by(id=asgn.nurse_id).first()
                    pd['assigned_nurse'] = {'nurse_id': str(asgn.nurse_id), 'nurse_name': nurse.full_name if nurse else ''} if nurse else None
                else:
                    pd['assigned_nurse'] = None
                result.append(pd)
        return jsonify({'success': True, 'ward': ward_data, 'patients': result, 'total_pending': total_pending}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Clinical Flags ────────────────────────────────────────────────────────────

@nurse_bp.route('/patients/<patient_id>/clinical-flags', methods=['GET'])
@jwt_required()
def get_clinical_flags(patient_id):
    try:
        Session = get_session_factory()
        with Session() as s:
            profile = s.query(PatientProfile).filter_by(user_id=patient_id).first()
            flags = profile.get_flags() if profile else {}
            acuity = profile.acuity_level if profile else 'low'
        return jsonify({'success': True, 'flags': flags, 'acuity_level': acuity}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@nurse_bp.route('/patients/<patient_id>/clinical-flags', methods=['PUT'])
@jwt_required()
def update_clinical_flags(patient_id):
    try:
        import json as _json
        data = request.json or {}
        Session = get_session_factory()
        with Session() as s:
            profile = s.query(PatientProfile).filter_by(user_id=patient_id).first()
            if not profile:
                return jsonify({'success': False, 'error': 'Patient profile not found'}), 404
            flags = data.get('flags', {})
            profile.clinical_flags = _json.dumps(flags)
            if 'acuity_level' in data:
                profile.acuity_level = data['acuity_level']
            s.commit()
        return jsonify({'success': True, 'flags': flags}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Shift Briefing ────────────────────────────────────────────────────────────

@nurse_bp.route('/shift-briefing', methods=['GET'])
@jwt_required()
def get_shift_briefing():
    """Morning huddle data: high-acuity patients, overdue tasks, nurse ratio."""
    try:
        from datetime import datetime as _dt
        nurse_id = _nurse_id()
        Session = get_session_factory()
        with Session() as s:
            # All patients
            total_patients = s.query(User).join(Role).filter(Role.key == 'patient', User.is_active == True).count()
            # Total active nurses
            total_nurses = s.query(User).join(Role).filter(Role.key == 'nurse', User.is_active == True).count()
            # My tasks
            my_pending = s.query(Task).filter_by(assigned_to=nurse_id, status='pending').count()
            my_urgent  = s.query(Task).filter_by(assigned_to=nurse_id, status='pending', priority='urgent').count()
            # High-acuity patients (acuity_level = high or critical)
            high_acuity_profiles = s.query(PatientProfile).filter(
                PatientProfile.acuity_level.in_(['high', 'critical'])
            ).limit(10).all()
            high_acuity = []
            for p in high_acuity_profiles:
                user = s.query(User).filter_by(id=p.user_id).first()
                if user and user.is_active:
                    v = s.query(VitalSign).filter_by(patient_id=str(p.user_id)).order_by(VitalSign.created_at.desc()).first()
                    high_acuity.append({
                        'patient_id': str(p.user_id),
                        'patient_name': user.full_name,
                        'acuity_level': p.acuity_level,
                        'flags': p.get_flags(),
                        'latest_vitals': v.to_dict() if v else {},
                    })
            # Recent handoffs (last shift)
            recent_handoffs = s.query(Handoff).filter_by(nurse_id=nurse_id).order_by(
                Handoff.created_at.desc()
            ).limit(5).all()
            handoff_list = []
            for h in recent_handoffs:
                pat = s.query(User).filter_by(id=h.patient_id).first()
                hd = h.to_dict()
                hd['patient_name'] = pat.full_name if pat else ''
                handoff_list.append(hd)

            hour = _dt.now().hour
            if hour < 8:   shift = 'Night'
            elif hour < 16: shift = 'Day'
            else:           shift = 'Evening'

        return jsonify({
            'success': True,
            'briefing': {
                'current_shift': shift,
                'nurse_ratio': {'nurses': total_nurses, 'patients': total_patients},
                'my_pending_tasks': my_pending,
                'my_urgent_tasks': my_urgent,
                'high_acuity_patients': high_acuity,
                'recent_handoffs': handoff_list,
            }
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
