from flask import Blueprint, request, jsonify, send_file
import tempfile
from flask_jwt_extended import jwt_required, get_jwt_identity
import datetime
import logging
import os
import uuid
from datetime import date, timedelta
from werkzeug.utils import secure_filename
from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.appointment import Appointment
from db.models.task import Task
from db.models.handoff import Handoff
from db.models.patient import PatientProfile
from db.models.prescription import Prescription
from db.models.lab_request import LabRequest
from db.models.consultation import Consultation
from db.models.care_plan import CarePlan
from db.models.doctor_schedule import DoctorSchedule
from db.models.vital_sign import VitalSign
from db.models.nurse_profile import NurseProfile
from db.models.nurse_patient_assignment import NursePatientAssignment
from db.models.consultation import Consultation, DischargeNote
from db.models.clinical_note import ClinicalNote
from db.models.setting import SystemSetting
from services.consultation_fields import consultation_payload_from_request, consultation_to_api
from services.task_service import generate_tasks
from services.billing_service import BillingService
from services.doctor_clinical_service import (
    build_clinical_bundle,
    save_clinical_note,
    save_patient_imaging,
    request_patient_call,
    lock_visit_bill,
    get_visit_bill_state,
    recall_visit_bill,
)
from db.models.queue import QueueEntry
from services.socket_service import emit_to_role, emit_to_user, notify_schedule_updated

logger = logging.getLogger(__name__)

_ALLOWED_IMAGE_EXT = {'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'dcm'}
doctor_bp = Blueprint('doctor_bp', __name__)

# ============ DASHBOARD KPI & SEARCH ============

@doctor_bp.route('/dashboard-overview', methods=['GET'])
@jwt_required()
def get_dashboard_overview():
    try:
        from services.dashboard_overview import build_doctor_overview
        from services.dashboard_overview import _as_uuid
        doctor_id = _as_uuid(get_jwt_identity())
        Session = get_session_factory()
        with Session() as s:
            return jsonify({'success': True, 'overview': build_doctor_overview(s, doctor_id)})
    except Exception as e:
        logger.error(f"Error in dashboard overview: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/dashboard-stats', methods=['GET'])
@jwt_required()
def get_dashboard_stats():
    try:
        from datetime import timedelta, datetime as dt
        doctor_id = get_jwt_identity()
        now = dt.now()
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

        Session = get_session_factory()
        with Session() as s:
            patient_count = s.query(User).join(Role).filter(Role.key == 'patient', User.is_active == True).count()
            pending_task_count = s.query(Task).filter_by(status='pending').count()
            today_handoff_count = s.query(Handoff).filter(Handoff.created_at >= today_start).count()
            total_appt_count = s.query(Appointment).filter(
                Appointment.doctor_id == doctor_id,
                Appointment.status != 'cancelled'
            ).count()

            def daily_counts(model, date_attr, role_key=None):
                history = []
                for i in range(6, -1, -1):
                    day_start = (today_start - timedelta(days=i))
                    day_end = day_start + timedelta(days=1)
                    q = s.query(model).filter(getattr(model, date_attr) >= day_start, getattr(model, date_attr) < day_end)
                    if role_key:
                        q = q.join(Role).filter(Role.key == role_key)
                    count = q.count()
                    history.append({'date': day_start.strftime('%Y-%m-%d'), 'count': count})
                return history

            return jsonify({
                'success': True,
                'stats': {
                    'patients': {'current': patient_count, 'history': daily_counts(User, 'created_at', 'patient'), 'trend_percent': 0},
                    'pending_tasks': {'current': pending_task_count, 'history': daily_counts(Task, 'created_at'), 'trend_percent': 0},
                    'handoffs_today': {'current': today_handoff_count, 'history': daily_counts(Handoff, 'created_at'), 'trend_percent': 0},
                    'appointments': {'current': total_appt_count, 'history': daily_counts(Appointment, 'created_at'), 'trend_percent': 0},
                }
            })
    except Exception as e:
        logger.error(f"Error in dashboard stats: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@doctor_bp.route('/search', methods=['GET'])
@jwt_required()
def global_search():
    try:
        q = request.args.get('q', '').strip()
        if not q or len(q) < 2:
            return jsonify({'success': True, 'patients': [], 'tasks': []})
        Session = get_session_factory()
        with Session() as s:
            pattern = f"%{q}%"
            patients = s.query(User).join(Role).filter(Role.key == 'patient', User.full_name.ilike(pattern)).limit(10).all()
            tasks = s.query(Task).filter(Task.title.ilike(pattern) | Task.description.ilike(pattern)).limit(10).all()
            return jsonify({
                'success': True,
                'patients': [{'patient_id': str(p.id), 'patient_name': p.full_name} for p in patients],
                'tasks': [t.to_dict() for t in tasks]
            })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ============ CARE PLANS & TASKS ============

@doctor_bp.route('/care-plans', methods=['POST'])
@jwt_required()
def create_care_plan():
    try:
        doctor_id = get_jwt_identity()
        data = request.json
        Session = get_session_factory()
        with Session() as s:
            new_plan = CarePlan(
                patient_id=data['patient_id'], doctor_id=doctor_id,
                medications=data.get('medications', []), vitals=data.get('vitals', []),
                meals=data.get('meals', {}), procedures=data.get('procedures', []), is_active=True
            )
            s.add(new_plan)
            s.flush()
            data['plan_id'] = str(new_plan.id)
            tasks_data = generate_tasks(data)
            for t in tasks_data:
                s.add(Task(
                    patient_id=t['patient_id'], care_plan_id=new_plan.id,
                    title=t['title'], description=t['description'], task_type=t['task_type'],
                    scheduled_time=t['scheduled_time'], priority=t['priority']
                ))
            s.commit()
            return jsonify({'success': True, 'plan_id': str(new_plan.id), 'tasks_generated': len(tasks_data)}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@doctor_bp.route('/care-plans/<patient_id>', methods=['GET'])
@jwt_required()
def get_care_plan_by_patient(patient_id):
    try:
        Session = get_session_factory()
        with Session() as s:
            plan = s.query(CarePlan).filter_by(patient_id=patient_id, is_active=True).first()
            return jsonify({'success': True, 'plan': plan.to_dict() if plan else None})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ============ APPOINTMENTS ============

def _appointment_dict(a, session):
    """Serialize appointment for doctor dashboard (includes appointment_id alias)."""
    ad = a.to_dict()
    ad['appointment_id'] = ad['id']
    p = session.query(User).filter_by(id=a.patient_id).first()
    ad['patient_name'] = p.full_name if p else 'Unknown'
    ad['patient_email'] = p.email if p else ''
    if p and p.patient_profile:
        ad['patient_display_id'] = p.patient_profile.patient_id or ''
    return ad


@doctor_bp.route('/appointments', methods=['GET'])
@jwt_required()
def get_my_appointments():
    try:
        doctor_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            appts = s.query(Appointment).filter_by(
                doctor_id=doctor_id, is_active=True
            ).order_by(Appointment.date.desc(), Appointment.start_time).all()
            result = [_appointment_dict(a, s) for a in appts]
            pending_count = sum(
                1 for a in appts
                if a.status in ('pending', 'pending_doctor_approval')
            )
            return jsonify({
                'success': True,
                'appointments': result,
                'pending_count': pending_count,
            })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/appointments/<appt_id>', methods=['PATCH'])
@jwt_required()
def update_appointment_status(appt_id):
    """Approve, reject, or complete an appointment (doctor action)."""
    try:
        doctor_id = get_jwt_identity()
        data = request.get_json() or {}
        new_status = (data.get('status') or '').strip()
        if not new_status:
            return jsonify({'success': False, 'error': 'status is required'}), 400

        allowed = {'approved', 'confirmed', 'rejected', 'cancelled', 'completed', 'pending', 'no_show'}
        if new_status not in allowed:
            return jsonify({'success': False, 'error': f'Invalid status: {new_status}'}), 400

        Session = get_session_factory()
        with Session() as s:
            try:
                appt_uuid = uuid.UUID(str(appt_id))
            except (ValueError, AttributeError):
                return jsonify({'success': False, 'error': 'Invalid appointment id'}), 400

            appt = s.query(Appointment).filter_by(id=appt_uuid, doctor_id=doctor_id).first()
            if not appt:
                return jsonify({'success': False, 'error': 'Appointment not found'}), 404

            if data.get('notes') is not None:
                appt.notes = (data.get('notes') or '').strip()
            elif data.get('append_notes'):
                extra = (data.get('append_notes') or '').strip()
                if extra:
                    appt.notes = f'{appt.notes or ""}\n{extra}'.strip()

            appt.status = new_status
            if new_status == 'rejected':
                reason = (data.get('rejection_reason') or '').strip()
                if reason:
                    appt.notes = f'{appt.notes or ""}\n[Rejected] {reason}'.strip()
                appt.is_active = False
            elif new_status in ('cancelled',):
                appt.is_active = False
            elif new_status in ('approved', 'confirmed'):
                appt.is_active = True

            if new_status == 'completed':
                from services.dental_domain import is_non_clinical_visit
                doctor = s.query(User).filter_by(id=doctor_id).first()
                if not is_non_clinical_visit(getattr(appt, 'visit_category', None)):
                    try:
                        BillingService().create_opd_bill(
                            appt, s, doctor_name=doctor.full_name if doctor else ''
                        )
                    except Exception as bill_err:
                        logger.warning('OPD billing on complete failed: %s', bill_err)

            s.commit()
            return jsonify({
                'success': True,
                'message': f'Appointment {new_status}',
                'appointment': _appointment_dict(appt, s),
            })
    except Exception as e:
        logger.error('update_appointment_status: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


# ============ PATIENTS ============

def _doctor_patient_list_entry(p, pp):
    """Profile fields for doctor patient list (no vitals)."""
    flags = pp.get_flags() if pp else {}
    entry = {
        'patient_id': str(p.id),
        'patient_name': p.full_name or '',
        'email': p.email or '',
        'display_id': pp.patient_id if pp else '',
        'gender': pp.gender if pp else '',
        'blood_group': pp.blood_group if pp else '',
        'phone': p.phone or '',
        'room_number': pp.bed_number if pp else '',
        'diagnosis': flags.get('primary_diagnosis') or '',
    }
    if pp and pp.date_of_birth:
        today = date.today()
        dob = pp.date_of_birth
        entry['age'] = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
    else:
        entry['age'] = None
    return entry


@doctor_bp.route('/patients', methods=['GET'])
@jwt_required()
def get_doctor_patients():
    """Active patients for doctor — names and profile only."""
    try:
        Session = get_session_factory()
        with Session() as s:
            patients = s.query(User).join(Role).filter(
                Role.key == 'patient', User.is_active == True
            ).order_by(User.full_name).all()
            result = [_doctor_patient_list_entry(p, p.patient_profile) for p in patients]
            return jsonify({'success': True, 'patients': result})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/patients/vitals', methods=['GET'])
@jwt_required()
def get_patients_with_vitals():
    """Deprecated alias — same as /patients (vitals removed from doctor UI)."""
    return get_doctor_patients()


@doctor_bp.route('/treatment-catalog', methods=['GET'])
@jwt_required()
def get_treatment_catalog():
    """Dental treatment catalog with admin-set pricing (read-only for doctors)."""
    try:
        from services.dental_billing_service import get_treatment_catalog as catalog
        Session = get_session_factory()
        with Session() as s:
            items = catalog(s, active_only=True)
            return jsonify({
                'success': True,
                'treatments': [
                    {
                        'id': t['id'],
                        'name': t['name'],
                        'cost': t['cost'],
                        'category': t.get('category', 'general'),
                    }
                    for t in items
                ],
            })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/tasks', methods=['GET'])
@jwt_required()
def get_doctor_tasks():
    try:
        doctor_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            tasks = s.query(Task).filter(
                (Task.doctor_id == doctor_id) | (Task.doctor_id.is_(None))
            ).order_by(Task.created_at.desc()).limit(100).all()
            result = []
            for t in tasks:
                td = t.to_dict()
                pat = s.query(User).filter_by(id=t.patient_id).first()
                td['patient_name'] = pat.full_name if pat else ''
                result.append(td)
            return jsonify({'success': True, 'tasks': result})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/unassigned-tasks', methods=['GET'])
@jwt_required()
def get_unassigned_tasks():
    try:
        Session = get_session_factory()
        with Session() as s:
            tasks = s.query(Task).filter_by(status='unassigned').limit(50).all()
            return jsonify({'success': True, 'tasks': [t.to_dict() for t in tasks]})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/nurses', methods=['GET'])
@jwt_required()
def list_nurses():
    try:
        Session = get_session_factory()
        with Session() as s:
            nurses = s.query(User).join(Role).filter(
                Role.key.in_(['nurse', 'head_nurse']), User.is_active == True
            ).all()
            result = []
            for n in nurses:
                nd = {'id': str(n.id), 'name': n.full_name, 'email': n.email or '', 'role': n.role_key}
                if n.nurse_profile:
                    nd['department'] = n.nurse_profile.department or ''
                    nd['employee_id'] = n.nurse_profile.employee_id or ''
                result.append(nd)
            return jsonify({'success': True, 'nurses': result})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/lab-orders', methods=['GET', 'POST'])
@jwt_required()
def doctor_lab_orders():
    try:
        doctor_id = get_jwt_identity()
        Session = get_session_factory()
        if request.method == 'GET':
            patient_email = request.args.get('patient_email', '').strip()
            with Session() as s:
                q = s.query(LabRequest).filter_by(doctor_id=doctor_id)
                if patient_email:
                    pat = s.query(User).filter_by(email=patient_email).first()
                    if pat:
                        q = q.filter_by(patient_id=pat.id)
                    else:
                        return jsonify({'success': True, 'orders': []})
                orders = q.order_by(LabRequest.created_at.desc()).limit(100).all()
                result = []
                for o in orders:
                    od = o.to_dict()
                    p = s.query(User).filter_by(id=o.patient_id).first()
                    od['patient_name'] = p.full_name if p else ''
                    od['patient_email'] = p.email if p else ''
                    result.append(od)
                return jsonify({'success': True, 'orders': result})

        data = request.get_json() or {}
        with Session() as s:
            patient_id = data.get('patient_id')
            if not patient_id and data.get('patient_email'):
                pat = s.query(User).filter_by(email=data['patient_email'].strip()).first()
                patient_id = str(pat.id) if pat else None
            if not patient_id:
                return jsonify({'success': False, 'error': 'patient_id or patient_email required'}), 400
            lr = LabRequest(
                id=uuid.uuid4(),
                patient_id=patient_id,
                doctor_id=doctor_id,
                test_name=data.get('test_name', 'OPG (Panoramic)'),
                test_category=data.get('test_category', ''),
                urgency=data.get('urgency', 'normal'),
                status='pending',
                notes=data.get('notes', ''),
            )
            s.add(lr)
            s.commit()
            return jsonify({'success': True, 'order': lr.to_dict()}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/consultations', methods=['GET', 'POST'])
@jwt_required()
def doctor_consultations():
    try:
        doctor_id = get_jwt_identity()
        Session = get_session_factory()
        if request.method == 'GET':
            patient_email = request.args.get('patient_email', '').strip()
            with Session() as s:
                q = s.query(Consultation).filter_by(doctor_id=doctor_id)
                if patient_email:
                    pat = s.query(User).filter_by(email=patient_email).first()
                    if pat:
                        q = q.filter_by(patient_id=pat.id)
                    else:
                        return jsonify({'success': True, 'consultations': []})
                items = q.order_by(Consultation.consultation_date.desc()).limit(50).all()
                return jsonify({'success': True, 'consultations': [consultation_to_api(c) for c in items]})

        data = request.get_json() or {}
        with Session() as s:
            patient_id = data.get('patient_id')
            if not patient_id and data.get('patient_email'):
                pat = s.query(User).filter_by(email=data['patient_email'].strip()).first()
                patient_id = str(pat.id) if pat else None
            if not patient_id:
                return jsonify({'success': False, 'error': 'patient_id required'}), 400
            fields = consultation_payload_from_request(data)
            c = Consultation(
                id=uuid.uuid4(),
                patient_id=patient_id,
                doctor_id=doctor_id,
                chief_complaint=fields['chief_complaint'],
                subjective=fields['subjective'],
                objective=fields['objective'],
                assessment=fields['assessment'],
                plan=fields['plan'],
                status='active',
            )
            s.add(c)
            s.commit()
            return jsonify({'success': True, 'consultation': consultation_to_api(c)}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/discharge-notes', methods=['GET', 'POST'])
@jwt_required()
def doctor_discharge_notes():
    try:
        doctor_id = get_jwt_identity()
        Session = get_session_factory()
        if request.method == 'GET':
            patient_email = request.args.get('patient_email', '').strip()
            with Session() as s:
                q = s.query(DischargeNote).filter_by(doctor_id=doctor_id)
                if patient_email:
                    pat = s.query(User).filter_by(email=patient_email).first()
                    if pat:
                        q = q.filter_by(patient_id=pat.id)
                    else:
                        return jsonify({'success': True, 'notes': []})
                items = q.order_by(DischargeNote.discharge_date.desc()).limit(50).all()
                return jsonify({'success': True, 'notes': [n.to_dict() for n in items]})

        data = request.get_json() or {}
        with Session() as s:
            patient_id = data.get('patient_id')
            if not patient_id and data.get('patient_email'):
                pat = s.query(User).filter_by(email=data['patient_email'].strip()).first()
                patient_id = str(pat.id) if pat else None
            if not patient_id:
                return jsonify({'success': False, 'error': 'patient_id required'}), 400
            note = DischargeNote(
                id=uuid.uuid4(),
                patient_id=patient_id,
                doctor_id=doctor_id,
                discharge_summary=data.get('discharge_summary', ''),
                discharge_diagnosis=data.get('discharge_diagnosis', ''),
                discharge_medications=data.get('discharge_medications', ''),
                follow_up_instructions=data.get('follow_up_instructions', ''),
                condition_at_discharge=data.get('condition_at_discharge', 'stable'),
            )
            s.add(note)
            s.commit()
            return jsonify({'success': True, 'note': note.to_dict()}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ============ PATIENTS (detail) ============

@doctor_bp.route('/patients/<patient_id>', methods=['GET'])
@jwt_required()
def get_patient_details(patient_id):
    try:
        Session = get_session_factory()
        with Session() as s:
            p = s.query(User).filter_by(id=patient_id).first()
            if not p: return jsonify({'success': False, 'error': 'Not found'}), 404
            pd = p.to_dict()
            if p.patient_profile: pd.update(p.patient_profile.to_dict())
            return jsonify({'success': True, 'patient': pd})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ============ SCHEDULE ============

def _pg_doctor_id():
    """Return doctor UUID or None if the JWT identity is a MongoDB ObjectId."""
    import uuid as _uuid
    ident = get_jwt_identity()
    try:
        _uuid.UUID(str(ident))
        return str(ident)
    except (ValueError, AttributeError):
        return None


@doctor_bp.route('/schedule', methods=['GET'])
@jwt_required()
def get_my_schedule():
    try:
        doctor_id = _pg_doctor_id()
        if not doctor_id:
            return jsonify({'success': True, 'schedules': []})
        Session = get_session_factory()
        with Session() as s:
            schedules = s.query(DoctorSchedule).filter_by(doctor_id=doctor_id).all()
            return jsonify({'success': True, 'schedules': [sc.to_dict() for sc in schedules]})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/schedule', methods=['POST'])
@jwt_required()
def save_my_schedule():
    try:
        doctor_id = _pg_doctor_id()
        if not doctor_id:
            return jsonify({'success': False, 'error': 'Schedule management requires a PostgreSQL account'}), 400
        data = request.get_json() or {}
        schedules = data.get('schedules', [])
        slot_duration = int(data.get('slot_duration', 30))
        Session = get_session_factory()
        with Session() as s:
            s.query(DoctorSchedule).filter_by(doctor_id=doctor_id).delete()
            for sc in schedules:
                s.add(DoctorSchedule(
                    doctor_id=doctor_id,
                    day_of_week=sc['day_of_week'],
                    start_time=sc['start_time'],
                    end_time=sc['end_time'],
                    slot_duration=slot_duration,
                    is_available=sc.get('is_available', True),
                ))
            s.commit()
            notify_schedule_updated(str(doctor_id))
            return jsonify({'success': True, 'message': 'Schedule saved'})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ============ PRESCRIPTIONS ============

@doctor_bp.route('/prescriptions', methods=['GET'])
@jwt_required()
def get_prescriptions():
    try:
        doctor_id = get_jwt_identity()
        patient_email = request.args.get('patient_email', '').strip()
        Session = get_session_factory()
        with Session() as s:
            q = s.query(Prescription).filter_by(doctor_id=doctor_id)
            if patient_email:
                patient = s.query(User).filter_by(email=patient_email).first()
                if patient:
                    q = q.filter_by(patient_id=patient.id)
                else:
                    return jsonify({'success': True, 'prescriptions': []})
            prescriptions = q.order_by(Prescription.created_at.desc()).limit(100).all()
            result = []
            for rx in prescriptions:
                d = rx.to_dict()
                p = s.query(User).filter_by(id=rx.patient_id).first()
                d['patient_name'] = p.full_name if p else 'Unknown'
                d['patient_email'] = p.email if p else ''
                result.append(d)
            return jsonify({'success': True, 'prescriptions': result})
    except Exception as e:
        logger.error(f"Error getting prescriptions: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/prescriptions', methods=['POST'])
@jwt_required()
def create_prescription():
    try:
        doctor_id = get_jwt_identity()
        data = request.get_json() or {}
        items = data.get('items', [])
        if not items:
            return jsonify({'success': False, 'error': 'No medication items provided'}), 400

        patient_id = data.get('patient_id')
        if not patient_id:
            # Resolve by email if id not given
            email = data.get('patient_email', '').strip()
            if not email:
                return jsonify({'success': False, 'error': 'patient_id or patient_email required'}), 400

        Session = get_session_factory()
        with Session() as s:
            if not patient_id:
                patient = s.query(User).filter_by(email=email).first()
                if not patient:
                    return jsonify({'success': False, 'error': 'Patient not found'}), 404
                patient_id = str(patient.id)

            # Check for active admission to trigger billing
            profile = s.query(PatientProfile).filter_by(user_id=patient_id).first()
            admission = None
            if profile and profile.current_admission_id:
                from db.models.admission import Admission
                admission = s.query(Admission).filter_by(
                    id=profile.current_admission_id, status='admitted'
                ).first()

            created = []
            for item in items:
                med = (item.get('medication') or '').strip()
                if not med:
                    continue
                rx = Prescription(
                    id=uuid.uuid4(),
                    patient_id=patient_id,
                    doctor_id=doctor_id,
                    medication=med,
                    dosage=item.get('dosage', ''),
                    frequency=item.get('frequency', ''),
                    duration=item.get('duration', ''),
                    quantity=item.get('quantity') or None,
                    notes=data.get('notes', ''),
                    status='active',
                )
                s.add(rx)
                s.flush()
                # Auto-bill if patient is admitted
                if admission:
                    try:
                        from services.billing_service import BillingService
                        BillingService().add_medicine_charges(rx, admission, s)
                    except Exception as bill_err:
                        logger.warning(f"Medicine billing skipped: {bill_err}")
                created.append(rx.to_dict())

            s.commit()
            return jsonify({'success': True, 'prescriptions': created, 'billed': admission is not None}), 201
    except Exception as e:
        logger.error(f"Error creating prescription: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/prescriptions/<prescription_id>', methods=['PATCH', 'DELETE'])
@jwt_required()
def cancel_prescription(prescription_id):
    try:
        doctor_id = get_jwt_identity()
        data = request.get_json() or {}
        Session = get_session_factory()
        with Session() as s:
            rx = s.query(Prescription).filter_by(id=prescription_id, doctor_id=doctor_id).first()
            if not rx:
                return jsonify({'success': False, 'error': 'Prescription not found'}), 404
            rx.status = data.get('status', 'cancelled')
            s.commit()
            return jsonify({'success': True, 'message': 'Prescription updated'})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/handoffs', methods=['GET'])
@jwt_required()
def get_handoffs():
    try:
        Session = get_session_factory()
        with Session() as s:
            handoffs = s.query(Handoff).order_by(Handoff.created_at.desc()).limit(50).all()
            return jsonify({'success': True, 'handoffs': [h.to_dict() for h in handoffs]})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ============ ACTIVE PATIENT CLINICAL TOOLS ============

@doctor_bp.route('/patients/<patient_id>/clinical-bundle', methods=['GET'])
@jwt_required()
def get_patient_clinical_bundle(patient_id):
    try:
        doctor_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            bundle = build_clinical_bundle(s, patient_id, doctor_id)
            if bundle is None:
                return jsonify({'success': False, 'error': 'Patient not found'}), 404
            return jsonify({'success': True, **bundle})
    except Exception as e:
        logger.error('clinical-bundle: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/patients/<patient_id>/imaging', methods=['POST'])
@jwt_required()
def upload_patient_imaging(patient_id):
    try:
        doctor_id = get_jwt_identity()
        if 'file' not in request.files:
            return jsonify({'success': False, 'error': 'No file uploaded'}), 400
        file = request.files['file']
        if not file.filename:
            return jsonify({'success': False, 'error': 'Empty filename'}), 400
        ext = file.filename.rsplit('.', 1)[-1].lower() if '.' in file.filename else ''
        if ext not in _ALLOWED_IMAGE_EXT:
            return jsonify({'success': False, 'error': 'Image type not allowed'}), 400

        upload_root = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads', 'patients', str(patient_id))
        os.makedirs(upload_root, exist_ok=True)
        safe = secure_filename(file.filename)
        unique_name = f'{uuid.uuid4().hex[:10]}_{safe}'
        file.save(os.path.join(upload_root, unique_name))
        file_url = f'/api/uploads/patients/{patient_id}/{unique_name}'

        label = (request.form.get('label') or 'X-ray').strip()
        notes = (request.form.get('notes') or '').strip()
        image_type = (request.form.get('image_type') or 'xray').strip()
        appointment_id = request.form.get('appointment_id') or None

        Session = get_session_factory()
        with Session() as s:
            img = save_patient_imaging(
                s, patient_id, doctor_id, file_url, label, image_type, notes, appointment_id
            )
            s.commit()
            return jsonify({'success': True, 'imaging': img.to_dict()}), 201
    except Exception as e:
        logger.error('upload imaging: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/clinical-voice/stt', methods=['POST'])
@jwt_required()
def clinical_voice_stt():
    """Transcribe clinical note audio (faster-whisper via voice_provider)."""
    from services.voice_provider import get_voice_provider
    from services.stt_post_processor import post_process_stt

    audio_file = request.files.get('audio')
    if not audio_file:
        return jsonify({'success': False, 'error': 'No audio file provided'}), 400

    language_code = (request.form.get('language_code') or 'en').strip().lower()
    if language_code not in ('en', 'hi', 'te', 'kn', 'ur', 'ta'):
        language_code = 'en'

    suffix = os.path.splitext(audio_file.filename or 'audio.webm')[1] or '.webm'
    tmp_path = os.path.join(tempfile.gettempdir(), f"doctor_stt_{uuid.uuid4().hex}{suffix}")
    try:
        audio_file.save(tmp_path)
        result = get_voice_provider().speech_to_text(tmp_path, language_code) or {}
        transcript = post_process_stt(result.get('transcript', ''), language_code)
        if not transcript:
            err = result.get('error') or 'Transcription failed'
            return jsonify({'success': False, 'error': err}), 422
        return jsonify({
            'success': True,
            'transcript': transcript,
            'language_code': result.get('language_code', language_code),
        }), 200
    except Exception as e:
        logger.error('clinical_voice_stt: %s', e, exc_info=True)
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


@doctor_bp.route('/clinical-voice/tts', methods=['POST'])
@jwt_required()
def clinical_voice_tts():
    """Read clinical note text aloud (kokoro-onnx via voice_provider)."""
    from services.voice_provider import get_voice_provider

    data = request.get_json() or {}
    text = (data.get('text') or '').strip()
    language_code = (data.get('language_code') or 'en').strip().lower()
    if not text:
        return jsonify({'success': False, 'error': 'text is required'}), 400
    if language_code not in ('en', 'hi', 'te', 'kn', 'ur', 'ta'):
        language_code = 'en'

    try:
        audio_path = get_voice_provider().text_to_speech(text, language_code=language_code)
        if not audio_path or not os.path.exists(audio_path):
            return jsonify({'success': False, 'error': 'TTS generation failed'}), 500
        return send_file(
            audio_path,
            mimetype='audio/wav',
            as_attachment=False,
            download_name=f'clinical_note_{language_code}.wav',
        )
    except Exception as e:
        logger.error('clinical_voice_tts: %s', e, exc_info=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/patients/<patient_id>/clinical-notes', methods=['GET', 'POST'])
@jwt_required()
def patient_clinical_notes(patient_id):
    try:
        doctor_id = get_jwt_identity()
        Session = get_session_factory()
        if request.method == 'GET':
            with Session() as s:
                notes = (
                    s.query(ClinicalNote)
                    .filter_by(patient_id=patient_id)
                    .order_by(ClinicalNote.created_at.desc())
                    .limit(50)
                    .all()
                )
                return jsonify({'success': True, 'notes': [n.to_dict() for n in notes]})
        data = request.get_json() or {}
        content = (data.get('content') or '').strip()
        if not content:
            return jsonify({'success': False, 'error': 'Note content is required'}), 400
        with Session() as s:
            note = save_clinical_note(
                s, patient_id, doctor_id, content,
                source=data.get('source', 'typed'),
                appointment_id=data.get('appointment_id'),
            )
            s.commit()
            return jsonify({'success': True, 'note': note.to_dict()}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/queue/request-call', methods=['POST'])
@jwt_required()
def doctor_request_call():
    try:
        doctor_id = get_jwt_identity()
        data = request.get_json() or {}
        patient_id = data.get('patient_id')
        if not patient_id:
            return jsonify({'success': False, 'error': 'patient_id required'}), 400
        Session = get_session_factory()
        with Session() as s:
            result = request_patient_call(s, patient_id, doctor_id)
            s.commit()
            st = (result.get('status') or '').strip().lower()
            emit_to_role('hospital_manager', 'patient_call_requested', result)
            if st == 'calling':
                pname = result.get('patient_name', '') or 'Patient'
                emit_to_role('front_desk', 'patient_call_requested', {
                    'message': (
                        f'Dr. {result.get("doctor_name", "")} — {pname} moved to Call Now — '
                        f'Token #{result.get("token")} '
                        '(reception moves to Consultation when the patient reaches the chair).'
                    ).strip(),
                    **result,
                })
                queue_payload = {
                    'doctor_id': str(doctor_id),
                    'patient_id': str(result.get('patient_id')),
                    'patient_name': result.get('patient_name', ''),
                    'status': 'calling',
                    'queue_id': result.get('queue_id'),
                    'token': result.get('token'),
                }
                emit_to_role('front_desk', 'opd_call_next', queue_payload)
                emit_to_role('front_desk', 'opd_queue_updated', queue_payload)
                emit_to_role('doctor', 'opd_queue_updated', queue_payload)
                emit_to_user(str(doctor_id), 'opd_queue_updated', queue_payload)
            if st == 'in-consultation':
                queue_payload = {
                    'doctor_id': str(doctor_id),
                    'patient_id': str(result.get('patient_id')),
                    'patient_name': result.get('patient_name', ''),
                    'status': 'in-consultation',
                    'queue_id': result.get('queue_id'),
                    'token': result.get('token'),
                }
                emit_to_role('doctor', 'opd_queue_updated', queue_payload)
                emit_to_user(str(doctor_id), 'opd_queue_updated', queue_payload)
                emit_to_user(str(doctor_id), 'opd_patient_in_chair', queue_payload)
                emit_to_role('front_desk', 'opd_queue_updated', queue_payload)
            return jsonify({'success': True, **result})
    except Exception as e:
        logger.error('request-call: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/queue/call-next', methods=['POST'])
@jwt_required()
def doctor_call_next_patient():
    """Advance OPD queue: bill must be submitted for chair patient, then next Waiting moves to Call Now only."""
    try:
        from services.opd_queue_sync import call_next_waiting_for_doctor
        doctor_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            try:
                result = call_next_waiting_for_doctor(s, doctor_id)
            except ValueError as ve:
                return jsonify({'success': False, 'error': str(ve)}), 400
            s.commit()
            row = result.get('calling')
            payload = {
                'doctor_id': str(doctor_id),
                'message': result.get('message', ''),
                **result,
            }
            if row and isinstance(row, dict):
                payload['status'] = row.get('status')
                payload['patient_id'] = row.get('patient_id')
                payload['patient_name'] = row.get('patient_name')
                payload['queue_id'] = row.get('queue_id')

            emit_to_role('front_desk', 'opd_call_next', payload)
            emit_to_role('front_desk', 'opd_queue_updated', payload)
            emit_to_role('doctor', 'opd_queue_updated', payload)
            emit_to_user(str(doctor_id), 'opd_queue_updated', payload)
            if payload.get('status') == 'in-consultation':
                emit_to_user(str(doctor_id), 'opd_patient_in_chair', payload)
            return jsonify({'success': True, **result})
    except Exception as e:
        logger.error('call-next: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/visit/bill-status', methods=['GET'])
@jwt_required()
def doctor_visit_bill_status():
    patient_id = request.args.get('patient_id')
    if not patient_id:
        return jsonify({'success': False, 'error': 'patient_id is required'}), 400
    try:
        doctor_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            result = get_visit_bill_state(s, patient_id, doctor_id)
            return jsonify({'success': True, **result})
    except Exception as e:
        logger.error('bill-status: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/visit/recall-bill', methods=['POST'])
@jwt_required()
def doctor_recall_visit_bill():
    try:
        doctor_id = get_jwt_identity()
        data = request.get_json() or {}
        patient_id = data.get('patient_id')
        if not patient_id:
            return jsonify({'success': False, 'error': 'patient_id is required'}), 400
        Session = get_session_factory()
        with Session() as s:
            result = recall_visit_bill(s, doctor_id, patient_id)
            s.commit()
            emit_to_role('front_desk', 'visit_bill_recalled', {
                'patient_id': patient_id,
                'invoice_number': result.get('invoice_number'),
                'message': f'Bill recalled for edit — {result.get("invoice_number")}',
            })
            return jsonify({'success': True, **result})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        logger.error('recall-bill: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/visit/lock-bill', methods=['POST'])
@jwt_required()
def doctor_lock_visit_bill():
    try:
        doctor_id = get_jwt_identity()
        data = request.get_json() or {}
        Session = get_session_factory()
        with Session() as s:
            result = lock_visit_bill(s, doctor_id, data)
            s.commit()
            emit_to_role('front_desk', 'visit_bill_locked', {
                'patient_id': data.get('patient_id'),
                'invoice_number': result.get('invoice_number'),
                'total': result.get('total'),
                'message': f'Bill locked — {result.get("invoice_number")} (₹{result.get("total"):,.0f})',
            })
            emit_to_role('front_desk', 'opd_queue_updated', {
                'reason': 'visit_bill_locked',
                'patient_id': data.get('patient_id'),
            })
            return jsonify({'success': True, **result})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        logger.error('lock-bill: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@doctor_bp.route('/ai/expert', methods=['POST'])
@jwt_required()
def dental_ai_expert():
    """
    Consult a dental expert persona: dental_doctor | dental_surgeon | dental_consultant | clinic_business.
    Body: { "expert_type": "...", "message": "...", "context": {} }
    """
    try:
        from db.models.user import User as UserModel
        from services.dental_expert_prompts import get_dental_expert_prompt, EXPERT_TYPES
        from core.config import Config

        data = request.get_json() or {}
        expert_type = (data.get('expert_type') or 'dental_consultant').strip()
        message = (data.get('message') or '').strip()
        if expert_type not in EXPERT_TYPES:
            return jsonify({'success': False, 'error': f'Invalid expert_type. Use one of: {", ".join(EXPERT_TYPES)}'}), 400
        if not message:
            return jsonify({'success': False, 'error': 'message is required'}), 400

        doctor_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            user = s.query(UserModel).filter_by(id=doctor_id).first()
            user_data = user.to_dict() if user else {'full_name': 'Dentist'}

        system_prompt = get_dental_expert_prompt(expert_type, user_data, data.get('context'))

        if not Config.GROQ_API_KEY:
            return jsonify({
                'success': True,
                'reply': 'AI is not configured (set GROQ_API_KEY). Expert prompt is ready for integration.',
                'expert_type': expert_type,
            })

        from groq import Groq
        client = Groq(api_key=Config.GROQ_API_KEY)
        completion = client.chat.completions.create(
            model=Config.GROQ_MODEL,
            messages=[
                {'role': 'system', 'content': system_prompt},
                {'role': 'user', 'content': message},
            ],
            temperature=0.3,
            max_tokens=2048,
        )
        reply = completion.choices[0].message.content or ''
        return jsonify({'success': True, 'reply': reply, 'expert_type': expert_type})
    except Exception as e:
        logger.error('dental_ai_expert: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500
