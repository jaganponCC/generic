# routes/front_desk_routes.py — Front Desk: Registration, Appointments, Queue, Billing

import uuid as uuid_mod
from datetime import datetime, date, timedelta, timezone
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy import or_

from auth import role_required
from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.patient import PatientProfile
from db.models.appointment import Appointment
from db.models.invoice import Invoice, Payment
from db.models.invoice_line_item import InvoiceLineItem
from db.models.ward import Ward
from db.models.bed import Bed
from db.models.admission import Admission
from db.models.prescription import Prescription
from db.models.lab_request import LabRequest
from db.models.queue import QueueEntry
from db.models.setting import SystemSetting
from services.socket_service import emit_to_role, emit_to_user
import logging

logger = logging.getLogger(__name__)

front_desk_bp = Blueprint('front_desk', __name__)

# ─── Billing Defaults ────────────────────────────────────────────────────────

_DEFAULT_WARD_RATES = {'general': 1500, 'ward_a': 1500, 'ward_b': 1500,
                       'icu': 8000, 'pediatrics': 2000, 'emergency': 3000, 'maternity': 2500}

def _get_billing_cfg(session):
    setting = session.query(SystemSetting).filter_by(key='billing_config').first()
    cfg = setting.value if setting else {}
    lab_list  = cfg.get('lab_rates', [])
    lab_map   = {r['name']: r['cost'] for r in lab_list} if lab_list else {}
    return {
        'ward_rates':         cfg.get('ward_rates', _DEFAULT_WARD_RATES),
        'nurse_daily':        float(cfg.get('nurse_daily_rate', 400)),
        'default_doctor_fee': float(cfg.get('default_doctor_fee', 500)),
        'doctor_fees':        cfg.get('doctor_fees', {}),
        'lab_map':            lab_map,
        'default_lab_rate':   float(lab_map.get('default', 350)),
        'medicine_default':   float(cfg.get('medicine_default', 200)),
    }

def _safe(dt):
    if dt is None: return None
    if hasattr(dt, 'isoformat'): return dt.isoformat()
    return str(dt)

# ─── Dashboard overview (replaces hardcoded UI mock data) ─────────────────────

@front_desk_bp.route('/dashboard-overview', methods=['GET'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def get_dashboard_overview():
    from services.dashboard_overview import build_front_desk_overview
    view_date = date.today()
    date_arg = (request.args.get('date') or '').strip()
    if date_arg:
        try:
            view_date = date.fromisoformat(date_arg[:10])
        except ValueError:
            pass
    grid_mode = (request.args.get('mode') or 'day').strip().lower()
    if grid_mode not in ('day', 'week'):
        grid_mode = 'day'
    Session = get_session_factory()
    with Session() as s:
        overview = build_front_desk_overview(s, view_date=view_date, grid_mode=grid_mode)
        overview['server_today'] = date.today().isoformat()
        return jsonify({'success': True, 'overview': overview})


# ─── Stats ───────────────────────────────────────────────────────────────────

@front_desk_bp.route('/stats', methods=['GET'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def get_stats():
    today = date.today()
    Session = get_session_factory()
    with Session() as s:
        today_appts  = s.query(Appointment).filter(Appointment.date == today, Appointment.is_active == True).count()
        pending_appts = s.query(Appointment).filter(Appointment.status == 'pending', Appointment.is_active == True).count()
        from services.dental_billing_service import build_front_desk_billing_summary
        billing = build_front_desk_billing_summary(s, today)
        unpaid_inv = billing['pending_payments']
        queue_count  = s.query(QueueEntry).filter(QueueEntry.date == today, QueueEntry.status == 'waiting').count()
        patient_count = s.query(User).join(Role).filter(Role.key == 'patient', User.is_active == True).count()
        active_admissions = s.query(Admission).filter(Admission.status == 'admitted').count()
        
        return jsonify({'success': True, 'stats': {
            'today_appointments': today_appts,
            'pending_appointments': pending_appts,
            'unpaid_invoices': unpaid_inv,
            'queue_waiting': queue_count,
            'total_patients': patient_count,
            'active_admissions': active_admissions,
        }})

# ─── Global search ───────────────────────────────────────────────────────────

@front_desk_bp.route('/search', methods=['GET'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def global_search():
    q = (request.args.get('q') or '').strip()
    if len(q) < 2:
        return jsonify({'success': True, 'patients': [], 'appointments': [], 'queue': []})
    pattern = f'%{q}%'
    Session = get_session_factory()
    with Session() as s:
        patient_rows = (
            s.query(User)
            .join(Role)
            .outerjoin(PatientProfile, PatientProfile.user_id == User.id)
            .filter(
                Role.key == 'patient',
                User.is_active == True,
                or_(
                    User.full_name.ilike(pattern),
                    User.email.ilike(pattern),
                    User.phone.ilike(pattern),
                    PatientProfile.patient_id.ilike(pattern),
                ),
            )
            .order_by(User.created_at.desc())
            .limit(25)
            .all()
        )
        patients = []
        for u in patient_rows:
            prof = u.patient_profile
            flags = prof.get_flags() if prof else {}
            patients.append({
                'id': str(u.id),
                'name': u.full_name,
                'email': u.email or '',
                'phone': u.phone or '',
                'patient_id': prof.patient_id if prof else '',
                'allergy_alert': flags.get('allergy_alert', ''),
            })

        appts = (
            s.query(Appointment)
            .filter(
                Appointment.is_active == True,
                or_(
                    Appointment.service_name.ilike(pattern),
                    Appointment.notes.ilike(pattern),
                ),
            )
            .order_by(Appointment.date.desc(), Appointment.start_time.desc())
            .limit(15)
            .all()
        )
        appointments = []
        for a in appts:
            pat = s.query(User).filter_by(id=a.patient_id).first()
            doc = s.query(User).filter_by(id=a.doctor_id).first()
            appointments.append({
                'id': str(a.id),
                'patient_name': pat.full_name if pat else '',
                'patient_user_id': str(a.patient_id),
                'doctor_name': doc.full_name if doc else '',
                'date': a.date.isoformat() if a.date else '',
                'start_time': a.start_time.strftime('%H:%M') if a.start_time else '',
                'service': a.service_name or '',
                'status': a.status,
            })

        queue_rows = (
            s.query(QueueEntry, User)
            .join(User, User.id == QueueEntry.patient_id)
            .filter(
                QueueEntry.status != 'cancelled',
                User.full_name.ilike(pattern),
            )
            .order_by(QueueEntry.created_at.desc())
            .limit(15)
            .all()
        )
        queue = [
            {
                'id': str(qe.id),
                'token': qe.token_number,
                'patient_name': pat.full_name if pat else '',
                'patient_id': str(qe.patient_id) if qe.patient_id else '',
                'status': qe.status,
            }
            for qe, pat in queue_rows
        ]

    return jsonify({'success': True, 'patients': patients, 'appointments': appointments, 'queue': queue})


# ─── Patients ────────────────────────────────────────────────────────────────

@front_desk_bp.route('/patients', methods=['GET'])
@role_required('front_desk', 'nurse', 'system_admin')
def list_patients():
    q = (request.args.get('q') or '').strip()
    Session = get_session_factory()
    try:
        with Session() as s:
            query = (
                s.query(User)
                .join(Role)
                .outerjoin(PatientProfile, PatientProfile.user_id == User.id)
                .filter(Role.key == 'patient', User.is_active == True)
            )
            if q:
                pattern = f'%{q}%'
                query = query.filter(
                    or_(
                        User.full_name.ilike(pattern),
                        User.email.ilike(pattern),
                        User.phone.ilike(pattern),
                        PatientProfile.patient_id.ilike(pattern),
                    )
                )
            patients = query.order_by(User.created_at.desc()).all()
            result = []
            for u in patients:
                entry = {'id': str(u.id), 'name': u.full_name, 'email': u.email or '', 'phone': u.phone or ''}
                if u.patient_profile:
                    flags = u.patient_profile.get_flags()
                    from services.next_visit_plan import get_next_visit_plan, plan_to_booking_hints
                    nvp = get_next_visit_plan(flags)
                    entry.update({
                        'patient_id': u.patient_profile.patient_id or '',
                        'gender': u.patient_profile.gender or '',
                        'date_of_birth': _safe(u.patient_profile.date_of_birth),
                        'blood_group': u.patient_profile.blood_group or '',
                        'insurance_id': u.patient_profile.insurance_id or '',
                        'emergency_contact': u.patient_profile.emergency_contact or '',
                        'allergy_alert': flags.get('allergy_alert', ''),
                        'clinical_flags': flags,
                        'has_next_visit_plan': bool(nvp),
                        'next_visit_summary': plan_to_booking_hints(nvp).get('service_label', '') if nvp else '',
                    })
                result.append(entry)
        return jsonify({'success': True, 'patients': result})
    except Exception as e:
        logger.exception('GET /patients failed')
        return jsonify({'success': False, 'error': str(e)}), 500


@front_desk_bp.route('/patients', methods=['POST'])
@role_required('front_desk', 'system_admin')
def register_patient():
    Session = get_session_factory()
    data = request.get_json() or {}
    if not data.get('full_name'):
        return jsonify({'success': False, 'error': 'Patient name is required'}), 400
    with Session() as s:
        try:
            role = s.query(Role).filter(Role.key == 'patient').first()
            if not role:
                return jsonify({'success': False, 'error': 'Patient role not configured'}), 500
            email = data.get('email', '').strip().lower() or None
            if email and s.query(User).filter(User.email == email).first():
                return jsonify({'success': False, 'error': 'Email already registered'}), 409

            phone_val = data.get('phone', '').strip() or None
            from services.patient_identity import find_active_patient_with_same_phone
            if find_active_patient_with_same_phone(s, phone_val):
                return jsonify({'success': False, 'error': 'A patient with this phone number already exists'}), 409
            user = User(
                email=email,
                full_name=data['full_name'].strip(),
                phone=phone_val,
                role_id=role.id,
            )
            user.set_password(data.get('password', 'patient123'))
            s.add(user)
            s.flush()
            from services.patient_clinical import apply_clinical_flags_to_profile, parse_profile_date

            custom_pid = (data.get('patient_id') or '').strip()
            if custom_pid:
                if s.query(PatientProfile).filter_by(patient_id=custom_pid).first():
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
            )
            contact_type = (data.get('contact_type') or 'patient').strip().lower()
            if contact_type not in ('patient', 'general_visitor', 'sales_rep'):
                contact_type = 'patient'
            apply_clinical_flags_to_profile(profile, {**data, 'contact_type': contact_type})
            s.add(profile)
            s.commit()
            return jsonify({
                'success': True,
                'message': 'Patient registered',
                'patient': {
                    'id': str(user.id),
                    'patient_id': profile.patient_id,
                    'contact_type': contact_type,
                },
            }), 201
        except Exception as e:
            s.rollback()
            return jsonify({'success': False, 'error': str(e)}), 500

# ─── Doctors ─────────────────────────────────────────────────────────────────

@front_desk_bp.route('/doctors', methods=['GET'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def list_doctors():
    from services.opd_chair_service import (
        get_doctor_attendance_map,
        resolve_chair_assignments,
    )
    view_date = date.today()
    date_arg = (request.args.get('date') or '').strip()
    if date_arg:
        try:
            view_date = date.fromisoformat(date_arg[:10])
        except ValueError:
            pass
    from services.clinical_doctor import clinical_practitioner_users, doctor_option_row

    Session = get_session_factory()
    with Session() as s:
        doctors = clinical_practitioner_users(s, active_only=True)
        bcfg = _get_billing_cfg(s)
        attendance = get_doctor_attendance_map(s, view_date)
        chair_by_doc = {
            slot['doctor_id']: slot['chair']
            for slot in resolve_chair_assignments(s, view_date)
            if slot.get('doctor_id')
        }
        server_today = date.today()
        is_today = view_date == server_today
        result = []
        for d in doctors:
            doc_id = str(d.id)
            base = doctor_option_row(d)
            appt_count = s.query(Appointment).filter(
                Appointment.doctor_id == d.id,
                Appointment.date == view_date,
                Appointment.status != 'cancelled',
            ).count()
            on_duty = bool(attendance.get(doc_id, False))
            result.append({
                **base,
                'today_appointments': appt_count,
                'is_available': on_duty if is_today else False,
                'on_duty': on_duty,
                'attendance_marked': doc_id in attendance,
                'can_mark_attendance': is_today,
                'chair_number': chair_by_doc.get(doc_id),
                'consultation_fee': bcfg['doctor_fees'].get(doc_id, bcfg['default_doctor_fee']),
            })
    return jsonify({
        'success': True,
        'doctors': result,
        'date': view_date.isoformat(),
        'server_today': server_today.isoformat(),
        'is_today': is_today,
    })


# Calendar order Monday → Sunday — matches PostgreSQL/Python %A naming (English)
_DOCTOR_WORKING_DAY_ORDER = (
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
)


def _sort_distinct_weekdays(day_names: set) -> list:
    rank = {d: i for i, d in enumerate(_DOCTOR_WORKING_DAY_ORDER)}
    return sorted(day_names, key=lambda d: rank.get(d, 99))


@front_desk_bp.route('/doctors/<doctor_id>/schedule-summary', methods=['GET'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def frontdesk_doctor_schedule_summary(doctor_id):
    """
    Distinct weekdays this dentist has an active roster (DoctorSchedule).
    Used by the booking calendar to grey out non-working days before a date is chosen.
    """
    try:
        from services.appointment_service import AppointmentService

        rows = AppointmentService().get_doctor_schedules(doctor_id)
        days = _sort_distinct_weekdays({r.get('day_of_week') or '' for r in rows if r.get('day_of_week')})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
    return jsonify({
        'success': True,
        'doctor_id': str(doctor_id),
        'working_days_of_week': days,
        'schedule_rows': rows,
    }), 200


@front_desk_bp.route('/doctors/<doctor_id>/availability', methods=['GET'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def frontdesk_doctor_availability(doctor_id):
    """Returns discrete schedule slots for a dentist on `date=` (YYYY-MM-DD) — mirrors patient booking."""
    date_str = (request.args.get('date') or '').strip()
    if not date_str:
        return jsonify({'success': False, 'error': 'date query parameter is required'}), 400
    try:
        from services.appointment_service import AppointmentService
        result = AppointmentService().get_doctor_availability(doctor_id, date_str)
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
    return jsonify({
        'success': True,
        'available': result.get('available', False),
        'date': result.get('date'),
        'day_of_week': result.get('day_of_week'),
        'slots': result.get('slots', []),
        'message': result.get('message', ''),
    }), 200


@front_desk_bp.route('/doctor-attendance', methods=['GET', 'PUT'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def doctor_attendance():
    from services.opd_chair_service import get_doctor_attendance_map, set_doctor_attendance
    view_date = date.today()
    if request.method == 'GET':
        date_arg = (request.args.get('date') or '').strip()
        if date_arg:
            try:
                view_date = date.fromisoformat(date_arg[:10])
            except ValueError:
                pass
        Session = get_session_factory()
        with Session() as s:
            return jsonify({
                'success': True,
                'date': view_date.isoformat(),
                'attendance': get_doctor_attendance_map(s, view_date),
            })
    data = request.get_json() or {}
    try:
        view_date = date.fromisoformat(str(data.get('date', ''))[:10])
    except (ValueError, TypeError):
        return jsonify({'success': False, 'error': 'Valid date required'}), 400
    doctor_id = data.get('doctor_id')
    if not doctor_id:
        return jsonify({'success': False, 'error': 'doctor_id required'}), 400
    if view_date != date.today():
        return jsonify({
            'success': False,
            'error': 'Attendance can only be updated for today',
        }), 400
    present = bool(data.get('present', True))
    Session = get_session_factory()
    with Session() as s:
        try:
            doc_uuid = uuid_mod.UUID(str(doctor_id))
        except (ValueError, AttributeError):
            return jsonify({'success': False, 'error': 'Invalid doctor_id'}), 400
        doc = s.query(User).filter_by(id=doc_uuid).first()
        if not doc:
            return jsonify({'success': False, 'error': 'Doctor not found'}), 404
        attendance = set_doctor_attendance(s, view_date, doc_uuid, present)
        s.commit()
        return jsonify({
            'success': True,
            'date': view_date.isoformat(),
            'doctor_id': str(doc_uuid),
            'present': present,
            'attendance': attendance,
        })

# ─── Appointments ─────────────────────────────────────────────────────────────

@front_desk_bp.route('/appointments', methods=['GET'])
@role_required('front_desk', 'system_admin')
def list_appointments():
    filter_date = request.args.get('date')
    filter_status = request.args.get('status')
    Session = get_session_factory()
    with Session() as s:
        q = s.query(Appointment).filter(Appointment.is_active == True)
        if filter_date:
            try: q = q.filter(Appointment.date == date.fromisoformat(filter_date))
            except: pass
        if filter_status: q = q.filter(Appointment.status == filter_status)
        appts = q.order_by(Appointment.date.desc(), Appointment.start_time).limit(200).all()
        result = []
        for a in appts:
            entry = a.to_dict()
            pat = s.query(User).filter_by(id=a.patient_id).first()
            doc = s.query(User).filter_by(id=a.doctor_id).first()
            entry['patient_name'] = pat.full_name if pat else ''
            entry['doctor_name'] = doc.full_name if doc else ''
            result.append(entry)
    return jsonify({'success': True, 'appointments': result})

@front_desk_bp.route('/booking-options', methods=['GET'])
@role_required('front_desk', 'system_admin')
def booking_options():
    from services.dental_domain import booking_options_payload
    Session = get_session_factory()
    with Session() as s:
        return jsonify({'success': True, **booking_options_payload(s)})


@front_desk_bp.route('/patients/<patient_id>/next-visit-plan', methods=['GET'])
@role_required('front_desk', 'nurse', 'system_admin')
def patient_next_visit_plan(patient_id):
    from services.next_visit_plan import get_next_visit_plan, plan_to_booking_hints
    Session = get_session_factory()
    with Session() as s:
        try:
            uid = uuid_mod.UUID(str(patient_id))
        except (ValueError, AttributeError):
            return jsonify({'success': False, 'error': 'Invalid patient id'}), 400
        profile = s.query(PatientProfile).filter_by(user_id=uid).first()
        flags = profile.get_flags() if profile else {}
        plan = get_next_visit_plan(flags)
        hints = plan_to_booking_hints(plan) if plan else {'has_plan': False}
        return jsonify({'success': True, 'next_visit_plan': hints})


@front_desk_bp.route('/appointments', methods=['POST'])
@role_required('front_desk', 'system_admin')
def book_appointment():
    data = request.get_json() or {}
    if not data.get('patient_id') or not data.get('doctor_id'):
        return jsonify({'success': False, 'error': 'Patient and doctor are required'}), 400
    if not data.get('date') or not data.get('start_time'):
        return jsonify({'success': False, 'error': 'Date and time are required'}), 400

    from services.dental_domain import (
        VISIT_CATEGORY_CLINICAL,
        normalize_booking_service,
        normalize_booking_urgency,
        is_non_clinical_visit,
    )
    visit_category = (data.get('visit_category') or VISIT_CATEGORY_CLINICAL).strip().lower()
    service_name = normalize_booking_service(visit_category, data.get('service_name'))
    booking_urgency = normalize_booking_urgency(data.get('booking_urgency'))
    planned_treatments_json = data.get('planned_treatments')
    estimated_duration_min = data.get('estimated_duration_min')
    apply_plan = data.get('apply_next_visit_plan', True)

    from services.next_visit_plan import (
        get_next_visit_plan,
        clear_next_visit_plan,
        end_time_from_start,
        planned_treatments_json as _plan_json,
    )

    Session = get_session_factory()
    plan = None
    with Session() as s:
        profile = s.query(PatientProfile).filter_by(user_id=data['patient_id']).first()
        flags = profile.get_flags() if profile else {}
        plan = get_next_visit_plan(flags) if apply_plan and visit_category == VISIT_CATEGORY_CLINICAL else None
        if plan:
            if plan.get('doctor_id'):
                data['doctor_id'] = plan['doctor_id']
            if visit_category == VISIT_CATEGORY_CLINICAL:
                service_name = plan.get('service_label') or service_name
                if estimated_duration_min is None:
                    estimated_duration_min = plan.get('total_minutes')
                if not planned_treatments_json and plan.get('treatments'):
                    planned_treatments_json = _plan_json(plan['treatments'])
                if not data.get('notes') and plan.get('notes'):
                    data['notes'] = plan['notes']

    import datetime as _dt
    try:
        start_t_for_appt = _dt.time.fromisoformat(str(data['start_time']).strip())
    except (ValueError, TypeError):
        return jsonify({'success': False, 'error': 'Invalid start_time'}), 400

    end_for_conflict = None
    dur_int = None
    if estimated_duration_min not in (None, '', 0):
        try:
            dur_int = int(estimated_duration_min)
            end_for_conflict = end_time_from_start(start_t_for_appt, dur_int)
        except (TypeError, ValueError):
            pass

    from services.appointment_service import AppointmentService as _AS
    avail, err = _AS().check_slot_available(
        data.get('doctor_id', ''),
        data.get('date', ''),
        data['start_time'],
        patient_id=str(data.get('patient_id')),
        end_time=end_for_conflict,
        estimated_duration_min=dur_int,
    )
    if not avail:
        return jsonify({'success': False, 'error': err}), 409

    with Session() as s:
        try:
            start_t = start_t_for_appt
            end_t = None
            if dur_int:
                end_t = end_time_from_start(start_t_for_appt, dur_int)
            appt = Appointment(
                patient_id=data['patient_id'],
                doctor_id=data['doctor_id'],
                service_name=service_name,
                visit_category=visit_category,
                date=date.fromisoformat(data['date']),
                start_time=start_t,
                end_time=end_t,
                notes=data.get('notes', ''),
                planned_treatments=planned_treatments_json,
                estimated_duration_min=dur_int,
                status='confirmed',
                created_by='front_desk',
                booking_urgency=booking_urgency,
            )
            s.add(appt)
            if plan and apply_plan:
                clear_next_visit_plan(s, data['patient_id'])
            s.commit()
            duration_summary = None
            if plan:
                from services.next_visit_plan import format_duration_summary
                duration_summary = format_duration_summary(plan)
            return jsonify({
                'success': True,
                'appointment': {
                    **appt.to_dict(),
                    'visit_category': visit_category,
                    'is_non_clinical': is_non_clinical_visit(visit_category),
                    'duration_summary': duration_summary,
                },
            }), 201
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

@front_desk_bp.route('/appointments/<appt_id>/status', methods=['PATCH'])
@role_required('front_desk', 'system_admin')
def update_appointment_status(appt_id):
    data = request.get_json() or {}
    new_status = data.get('status')
    Session = get_session_factory()
    with Session() as s:
        a = s.query(Appointment).filter_by(id=appt_id).first()
        if not a:
            return jsonify({'success': False, 'error': 'Not found'}), 404
        a.status = new_status
        if new_status == 'cancelled':
            a.is_active = False
        if new_status == 'completed':
            try:
                from services.billing_service import BillingService
                doctor = s.query(User).filter_by(id=a.doctor_id).first()
                BillingService().create_opd_bill(
                    a, s, doctor_name=doctor.full_name if doctor else ''
                )
            except Exception as e:
                logger.warning(f'OPD billing failed for appt {appt_id}: {e}')
        s.commit()
        return jsonify({'success': True, 'message': f'Appointment {new_status}'})

# ─── OPD Queue ────────────────────────────────────────────────────────────────

@front_desk_bp.route('/queue', methods=['GET'])
@role_required('front_desk', 'system_admin')
def get_queue():
    today = date.today()
    Session = get_session_factory()
    with Session() as s:
        entries = s.query(QueueEntry).filter(QueueEntry.date == today).order_by(QueueEntry.token_number.asc()).all()
        result = []
        from services.opd_queue_sync import patient_bill_submitted, list_upcoming_opd_appointments_for_queue
        for e in entries:
            d = e.to_dict()
            pt = s.query(User).filter_by(id=e.patient_id).first()
            dr = s.query(User).filter_by(id=e.doctor_id).first() if e.doctor_id else None
            d['patient_name'] = pt.full_name if pt else ''
            d['doctor_name']  = dr.full_name if dr else ''
            if e.status == 'in-consultation' and e.doctor_id:
                d['bill_submitted'] = patient_bill_submitted(s, e.patient_id, e.doctor_id)
            else:
                d['bill_submitted'] = False
            result.append(d)
        upcoming = list_upcoming_opd_appointments_for_queue(s, today)
        return jsonify({'success': True, 'queue': result, 'upcoming_appointments': upcoming, 'date': str(today)})

@front_desk_bp.route('/queue', methods=['POST'])
@role_required('front_desk', 'system_admin')
def add_to_queue():
    data = request.get_json() or {}
    patient_id = data.get('patient_id')
    if not patient_id:
        return jsonify({'success': False, 'error': 'Select a registered patient or register a new patient first'}), 400
    today = date.today()
    Session = get_session_factory()
    with Session() as s:
        try:
            from services.opd_queue_sync import assert_patient_not_in_active_queue
            assert_patient_not_in_active_queue(s, patient_id, today)
        except ValueError as ve:
            return jsonify({'success': False, 'error': str(ve)}), 400
        last = s.query(QueueEntry).filter(QueueEntry.date == today).order_by(QueueEntry.token_number.desc()).first()
        token = (last.token_number + 1) if last else 1
        entry = QueueEntry(
            token_number=token,
            date=today,
            patient_id=patient_id,
            doctor_id=data.get('doctor_id'),
            priority=data.get('priority', 'normal'),
            status='waiting'
        )
        s.add(entry)
        s.commit()
        return jsonify({'success': True, 'entry': entry.to_dict(), 'token': token}), 201

@front_desk_bp.route('/queue/check-in-appointment', methods=['POST'])
@role_required('front_desk', 'system_admin')
def check_in_opd_appointment():
    """Front desk: move a booked visit from the Appointment lane into Waiting (issues token)."""
    data = request.get_json() or {}
    appt_id = data.get('appointment_id')
    if not appt_id:
        return jsonify({'success': False, 'error': 'appointment_id is required'}), 400
    today = date.today()
    Session = get_session_factory()
    from services.opd_queue_sync import check_in_appointment_to_queue, patient_bill_submitted
    with Session() as s:
        try:
            entry = check_in_appointment_to_queue(s, appt_id, today)
            s.commit()
        except ValueError as ve:
            return jsonify({'success': False, 'error': str(ve)}), 400
        d = entry.to_dict()
        pt = s.query(User).filter_by(id=entry.patient_id).first()
        dr = s.query(User).filter_by(id=entry.doctor_id).first() if entry.doctor_id else None
        d['patient_name'] = pt.full_name if pt else ''
        d['doctor_name'] = dr.full_name if dr else ''
        d['bill_submitted'] = False
        if entry.doctor_id:
            payload = {
                'doctor_id': str(entry.doctor_id),
                'patient_id': str(entry.patient_id),
                'patient_name': d['patient_name'],
                'status': entry.status,
                'queue_id': str(entry.id),
                'message': f'{d["patient_name"]} checked in — Waiting (Token #{entry.token_number})',
            }
            emit_to_role('doctor', 'opd_queue_updated', payload)
            emit_to_role('front_desk', 'opd_queue_updated', payload)
            emit_to_user(str(entry.doctor_id), 'opd_queue_updated', payload)
        return jsonify({'success': True, 'entry': d})


@front_desk_bp.route('/queue/<queue_id>/status', methods=['PATCH'])
@role_required('front_desk', 'system_admin')
def update_queue_status(queue_id):
    data = request.get_json() or {}
    new_status = (data.get('status') or '').strip().lower()
    Session = get_session_factory()
    with Session() as s:
        e = s.query(QueueEntry).filter_by(id=queue_id).first()
        if not e:
            return jsonify({'success': False, 'error': 'Not found'}), 404
        if not new_status:
            return jsonify({'success': False, 'error': 'status is required'}), 400
        prev = (e.status or 'waiting').strip().lower()
        if prev == 'waiting' and new_status == 'calling' and get_jwt().get('role') == 'front_desk':
            return jsonify({
                'success': False,
                'error': 'Only the dentist can move a patient from Waiting to Call Now — use Call Next Patient on the chair.',
            }), 400
        try:
            from services.opd_queue_sync import sync_queue_status_to_appointments
            sync_queue_status_to_appointments(s, e, new_status)
        except ValueError as ve:
            return jsonify({'success': False, 'error': str(ve)}), 400
        s.commit()
        if e.doctor_id:
            pt = s.query(User).filter_by(id=e.patient_id).first()
            payload = {
                'doctor_id': str(e.doctor_id),
                'patient_id': str(e.patient_id),
                'patient_name': pt.full_name if pt else '',
                'status': e.status,
                'queue_id': str(e.id),
                'message': (
                    f'Call in {pt.full_name} — Token #{e.token_number}'
                    if e.status == 'calling' and pt
                    else f'{pt.full_name if pt else "Patient"} — {e.status}'
                ),
            }
            emit_to_role('doctor', 'opd_queue_updated', payload)
            emit_to_user(str(e.doctor_id), 'opd_queue_updated', payload)
            if e.status == 'in-consultation':
                emit_to_user(str(e.doctor_id), 'opd_patient_in_chair', payload)
            if e.status == 'calling':
                emit_to_role('front_desk', 'opd_call_next', payload)
        return jsonify({'success': True})


@front_desk_bp.route('/queue/<queue_id>/switch', methods=['PATCH'])
@role_required('front_desk', 'system_admin')
def switch_queue_patient(queue_id):
    """Move patient to another dentist; optional emergency priority bump."""
    try:
        from services.opd_queue_sync import switch_queue_patient_doctor
        data = request.get_json() or {}
        new_doctor_id = data.get('doctor_id')
        if not new_doctor_id:
            return jsonify({'success': False, 'error': 'doctor_id is required'}), 400
        Session = get_session_factory()
        with Session() as s:
            entry = switch_queue_patient_doctor(
                s,
                queue_id,
                new_doctor_id,
                emergency=bool(data.get('emergency')),
                call_in=bool(data.get('call_in')),
            )
            s.commit()
            pt = s.query(User).filter_by(id=entry.patient_id).first()
            dr = s.query(User).filter_by(id=entry.doctor_id).first()
            payload = {
                'queue_id': str(entry.id),
                'patient_id': str(entry.patient_id),
                'patient_name': pt.full_name if pt else '',
                'doctor_id': str(entry.doctor_id) if entry.doctor_id else None,
                'doctor_name': dr.full_name if dr else '',
                'status': entry.status,
                'priority': entry.priority,
            }
            emit_to_role('doctor', 'opd_queue_updated', payload)
            emit_to_role('front_desk', 'opd_queue_updated', payload)
            if entry.doctor_id:
                emit_to_user(str(entry.doctor_id), 'opd_queue_updated', payload)
                if entry.status == 'in-consultation':
                    emit_to_user(str(entry.doctor_id), 'opd_patient_in_chair', payload)
            return jsonify({'success': True, 'entry': entry.to_dict(), **payload})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        logger.error('switch_queue_patient: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500

# ─── Billing ─────────────────────────────────────────────────────────────────

@front_desk_bp.route('/billing/<patient_id>', methods=['GET', 'POST'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def patient_billing(patient_id):
    from services.dental_billing_service import (
        build_patient_bill_payload,
        _resolve_patient,
        save_front_desk_bill_overlay,
    )

    Session = get_session_factory()
    if request.method == 'GET':
        with Session() as s:
            patient = _resolve_patient(s, patient_id)
            if not patient:
                return jsonify({'success': False, 'error': 'Patient not found'}), 404
            return jsonify({'success': True, 'bill': build_patient_bill_payload(s, patient)})

    data = request.get_json() or {}
    with Session() as s:
        try:
            save_front_desk_bill_overlay(s, patient_id, data)
            s.commit()
            patient = _resolve_patient(s, patient_id)
            if not patient:
                return jsonify({'success': False, 'error': 'Patient not found'}), 404
            return jsonify({'success': True, 'bill': build_patient_bill_payload(s, patient)})
        except ValueError as ve:
            return jsonify({'success': False, 'error': str(ve)}), 400
        except Exception as e:
            logger.error('save patient bill: %s', e)
            return jsonify({'success': False, 'error': str(e)}), 500


@front_desk_bp.route('/billing/<patient_id>/payment', methods=['POST'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def record_patient_billing_payment(patient_id):
    from services.dental_billing_service import record_patient_payment

    data = request.get_json() or {}
    Session = get_session_factory()
    with Session() as s:
        try:
            result = record_patient_payment(
                s, patient_id, data, recorded_by=get_jwt_identity(),
            )
            s.commit()
            try:
                aid = uuid_mod.UUID(str(patient_id))
            except (ValueError, TypeError):
                aid = patient_id
            pt = s.query(User).filter(User.id == aid).first()
            pname = (pt.full_name or '').strip() if pt else ''
            payload = {'patient_id': str(patient_id), 'patient_name': pname, **result}
            emit_to_role('doctor', 'payment_recorded', payload)
            emit_to_role('front_desk', 'payment_recorded', payload)
            emit_to_role('hospital_manager', 'payment_recorded', payload)
            return jsonify({'success': True, **result})
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500


@front_desk_bp.route('/billing/pending', methods=['GET'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def list_pending_doctor_bills():
    """OPD invoices submitted by doctors awaiting payment."""
    Session = get_session_factory()
    with Session() as s:
        from services.dental_billing_service import list_collectible_pending_opd_bills
        pending = list_collectible_pending_opd_bills(s, limit=50)
        return jsonify({
            'success': True,
            'invoices': pending,
            'count': len(pending),
        })

@front_desk_bp.route('/invoices', methods=['GET'])
@role_required('front_desk', 'hospital_manager', 'system_admin')
def list_invoices():
    Session = get_session_factory()
    with Session() as s:
        invoices = s.query(Invoice).order_by(Invoice.created_at.desc()).limit(100).all()
        return jsonify({'success': True, 'invoices': [i.to_dict() for i in invoices]})

@front_desk_bp.route('/invoices', methods=['POST'])
@role_required('front_desk', 'system_admin')
def create_invoice():
    data = request.get_json() or {}
    Session = get_session_factory()
    with Session() as s:
        try:
            inv = Invoice(
                patient_id=data['patient_id'],
                created_by=get_jwt_identity(),
                invoice_number=f"INV-{uuid_mod.uuid4().hex[:8].upper()}",
                amount=float(data['amount']),
                tax=float(data.get('tax', 0)),
                total=float(data['amount']) + float(data.get('tax', 0)),
            )
            s.add(inv)
            s.commit()
            return jsonify({'success': True, 'invoice': inv.to_dict()}), 201
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

@front_desk_bp.route('/invoices/<invoice_id>/line-items', methods=['POST'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def add_invoice_line_item(invoice_id):
    """Add a manual charge line item to an existing invoice."""
    data = request.get_json() or {}
    description = (data.get('description') or '').strip()
    unit_price = data.get('unit_price')
    if not description or unit_price is None:
        return jsonify({'success': False, 'error': 'description and unit_price are required'}), 400
    Session = get_session_factory()
    with Session() as s:
        try:
            inv = s.query(Invoice).filter_by(id=invoice_id).first()
            if not inv:
                return jsonify({'success': False, 'error': 'Invoice not found'}), 404
            quantity   = float(data.get('quantity', 1) or 1)
            unit_price = float(unit_price)
            amount     = round(quantity * unit_price, 2)
            item = InvoiceLineItem(
                id          = uuid_mod.uuid4(),
                invoice_id  = inv.id,
                charge_type = data.get('charge_type', 'other'),
                description = description,
                quantity    = quantity,
                unit_price  = unit_price,
                amount      = amount,
                reference_id= f'MANUAL-{uuid_mod.uuid4().hex[:12]}',
                date        = date.today(),
            )
            s.add(item)
            from services.dental_billing_service import recalculate_invoice, sync_patient_billing_flags
            recalculate_invoice(inv, s)
            sync_patient_billing_flags(s, inv.patient_id)
            s.commit()
            return jsonify({'success': True, 'line_item': {
                'id': str(item.id), 'charge_type': item.charge_type,
                'description': item.description, 'quantity': item.quantity,
                'unit_price': item.unit_price, 'amount': item.amount,
            }}), 201
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500


# ─── Wards ───────────────────────────────────────────────────────────────────

@front_desk_bp.route('/wards', methods=['GET'])
@role_required('front_desk', 'system_admin', 'hospital_manager', 'nurse')
def list_wards():
    Session = get_session_factory()
    with Session() as s:
        wards = s.query(Ward).filter_by(is_active=True).order_by(Ward.name).all()
        result = []
        for w in wards:
            beds = s.query(Bed).filter_by(ward_id=w.id).all()
            occupied  = sum(1 for b in beds if b.status == 'occupied')
            available = sum(1 for b in beds if b.status == 'available')
            d = w.to_dict()
            d['occupied_beds']  = occupied
            d['available_beds'] = available
            d['beds']           = [b.to_dict() for b in beds]
            result.append(d)
        return jsonify({'success': True, 'wards': result})


@front_desk_bp.route('/wards', methods=['POST'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def create_ward():
    data = request.get_json() or {}
    if not data.get('name') or not data.get('ward_code'):
        return jsonify({'success': False, 'error': 'name and ward_code are required'}), 400
    Session = get_session_factory()
    with Session() as s:
        if s.query(Ward).filter_by(ward_code=data['ward_code'].upper()).first():
            return jsonify({'success': False, 'error': 'Ward code already exists'}), 409
        ward = Ward(
            id                 = uuid_mod.uuid4(),
            name               = data['name'].strip(),
            ward_code          = data['ward_code'].upper().strip(),
            total_beds         = int(data.get('total_beds', 0)),
            bed_rate_per_day   = float(data.get('bed_rate_per_day', 0)),
            nurse_rate_per_day = float(data.get('nurse_rate_per_day', 0)),
            notes              = data.get('notes', ''),
        )
        s.add(ward)
        s.commit()
        return jsonify({'success': True, 'ward': ward.to_dict()}), 201


@front_desk_bp.route('/wards/<ward_id>', methods=['PUT'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def update_ward(ward_id):
    data = request.get_json() or {}
    Session = get_session_factory()
    with Session() as s:
        ward = s.query(Ward).filter_by(id=ward_id).first()
        if not ward:
            return jsonify({'success': False, 'error': 'Ward not found'}), 404
        for field in ('name', 'total_beds', 'bed_rate_per_day', 'nurse_rate_per_day', 'is_active', 'notes'):
            if field in data:
                setattr(ward, field, data[field])
        s.commit()
        return jsonify({'success': True, 'ward': ward.to_dict()})


@front_desk_bp.route('/wards/<ward_id>/beds', methods=['GET'])
@role_required('front_desk', 'system_admin', 'hospital_manager', 'nurse')
def list_beds(ward_id):
    Session = get_session_factory()
    with Session() as s:
        beds = s.query(Bed).filter_by(ward_id=ward_id).order_by(Bed.bed_number).all()
        result = []
        for b in beds:
            d = b.to_dict()
            if b.current_patient_id:
                pt = s.query(User).filter_by(id=b.current_patient_id).first()
                d['patient_name'] = pt.full_name if pt else ''
            else:
                d['patient_name'] = ''
            result.append(d)
        return jsonify({'success': True, 'beds': result})


@front_desk_bp.route('/wards/<ward_id>/beds', methods=['POST'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def add_bed(ward_id):
    data = request.get_json() or {}
    if not data.get('bed_number'):
        return jsonify({'success': False, 'error': 'bed_number is required'}), 400
    Session = get_session_factory()
    with Session() as s:
        if s.query(Bed).filter_by(bed_number=data['bed_number']).first():
            return jsonify({'success': False, 'error': 'Bed number already exists'}), 409
        bed = Bed(id=uuid_mod.uuid4(), ward_id=ward_id, bed_number=data['bed_number'].strip())
        s.add(bed)
        s.commit()
        return jsonify({'success': True, 'bed': bed.to_dict()}), 201


@front_desk_bp.route('/beds/<bed_id>', methods=['PUT'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def update_bed(bed_id):
    data = request.get_json() or {}
    Session = get_session_factory()
    with Session() as s:
        bed = s.query(Bed).filter_by(id=bed_id).first()
        if not bed:
            return jsonify({'success': False, 'error': 'Bed not found'}), 404
        for field in ('status', 'bed_number'):
            if field in data:
                setattr(bed, field, data[field])
        s.commit()
        return jsonify({'success': True, 'bed': bed.to_dict()})


# ─── Admissions ───────────────────────────────────────────────────────────────

def _admission_dict(a, s):
    """Enrich admission with patient, ward, bed, doctor names."""
    d = a.to_dict()
    pt = s.query(User).filter_by(id=a.patient_id).first()
    dr = s.query(User).filter_by(id=a.doctor_id).first() if a.doctor_id else None
    w  = s.query(Ward).filter_by(id=a.ward_id).first()
    b  = s.query(Bed).filter_by(id=a.bed_id).first()
    pp = s.query(PatientProfile).filter_by(user_id=a.patient_id).first()
    d['patient_name']    = pt.full_name if pt else ''
    d['patient_display_id'] = pp.patient_id if pp else ''
    d['doctor_name']     = f'Dr. {dr.full_name}' if dr else ''
    d['ward_name']       = w.name if w else ''
    d['bed_number']      = b.bed_number if b else ''
    days = 0
    if a.admission_date:
        end = a.discharge_date or datetime.now(timezone.utc)
        if hasattr(a.admission_date, 'tzinfo') and a.admission_date.tzinfo:
            if not hasattr(end, 'tzinfo') or not end.tzinfo:
                from datetime import timezone as _tz
                end = datetime.combine(end, datetime.min.time()).replace(tzinfo=_tz.utc) if isinstance(end, date) else end
        delta = end - a.admission_date if isinstance(a.admission_date, datetime) else (date.today() - a.admission_date.date())
        days = max(1, delta.days + 1) if isinstance(delta, object) and hasattr(delta, 'days') else 1
    d['days_admitted'] = days
    return d


@front_desk_bp.route('/admissions', methods=['GET'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def list_admissions():
    status_filter = request.args.get('status', 'admitted')
    Session = get_session_factory()
    with Session() as s:
        q = s.query(Admission)
        if status_filter != 'all':
            q = q.filter_by(status=status_filter)
        admissions = q.order_by(Admission.admission_date.desc()).all()
        return jsonify({'success': True, 'admissions': [_admission_dict(a, s) for a in admissions]})


@front_desk_bp.route('/admissions', methods=['POST'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def create_admission():
    data = request.get_json() or {}
    required = ('patient_id', 'ward_id', 'bed_id', 'admission_type')
    for f in required:
        if not data.get(f):
            return jsonify({'success': False, 'error': f'{f} is required'}), 400

    from flask_jwt_extended import get_jwt_identity
    staff_id = get_jwt_identity()

    Session = get_session_factory()
    with Session() as s:
        bed = s.query(Bed).filter_by(id=data['bed_id']).first()
        if not bed:
            return jsonify({'success': False, 'error': 'Bed not found'}), 404
        if bed.status != 'available':
            return jsonify({'success': False, 'error': 'Bed is not available'}), 409

        ward = s.query(Ward).filter_by(id=data['ward_id']).first()
        if not ward:
            return jsonify({'success': False, 'error': 'Ward not found'}), 404

        # Generate admission number
        today_str = date.today().strftime('%Y%m%d')
        count = s.query(Admission).filter(
            Admission.admission_number.like(f'ADM-{today_str}-%')
        ).count()
        adm_number = f'ADM-{today_str}-{count + 1:03d}'

        try:
            admission = Admission(
                id               = uuid_mod.uuid4(),
                admission_number = adm_number,
                patient_id       = uuid_mod.UUID(data['patient_id']),
                admitted_by      = uuid_mod.UUID(staff_id),
                doctor_id        = uuid_mod.UUID(data['doctor_id']) if data.get('doctor_id') else None,
                ward_id          = uuid_mod.UUID(data['ward_id']),
                bed_id           = uuid_mod.UUID(data['bed_id']),
                admission_type   = data['admission_type'],
                admission_reason = data.get('admission_reason', ''),
                notes            = data.get('notes', ''),
            )
            s.add(admission)
            s.flush()

            # Create master IPD invoice
            from services.billing_service import BillingService
            invoice = BillingService().create_admission_bill(admission, ward, s)

            # Link invoice back to admission
            admission.invoice_id = invoice.id

            # Update bed
            bed.status             = 'occupied'
            bed.current_patient_id = admission.patient_id

            # Update patient profile
            pp = s.query(PatientProfile).filter_by(user_id=admission.patient_id).first()
            if pp:
                pp.current_admission_id = admission.id
                pp.bed_number           = bed.bed_number

            s.commit()
            return jsonify({'success': True, 'admission': _admission_dict(admission, s)}), 201
        except Exception as e:
            s.rollback()
            logger.error(f'Admission creation failed: {e}')
            return jsonify({'success': False, 'error': str(e)}), 500


@front_desk_bp.route('/admissions/<admission_id>', methods=['GET'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def get_admission(admission_id):
    Session = get_session_factory()
    with Session() as s:
        a = s.query(Admission).filter_by(id=admission_id).first()
        if not a:
            return jsonify({'success': False, 'error': 'Not found'}), 404
        return jsonify({'success': True, 'admission': _admission_dict(a, s)})


@front_desk_bp.route('/admissions/<admission_id>/discharge', methods=['PATCH'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def discharge_patient(admission_id):
    Session = get_session_factory()
    with Session() as s:
        a = s.query(Admission).filter_by(id=admission_id).first()
        if not a:
            return jsonify({'success': False, 'error': 'Admission not found'}), 404
        if a.status == 'discharged':
            return jsonify({'success': False, 'error': 'Already discharged'}), 409
        try:
            from services.billing_service import BillingService
            BillingService().apply_daily_ward_charges(a, s)

            a.status         = 'discharged'
            a.discharge_date = datetime.now(timezone.utc)

            bed = s.query(Bed).filter_by(id=a.bed_id).first()
            if bed:
                bed.status             = 'available'
                bed.current_patient_id = None

            pp = s.query(PatientProfile).filter_by(user_id=a.patient_id).first()
            if pp:
                pp.current_admission_id = None
                pp.bed_number           = None

            s.commit()
            return jsonify({'success': True, 'message': 'Patient discharged', 'admission': _admission_dict(a, s)})
        except Exception as e:
            s.rollback()
            logger.error(f'Discharge failed: {e}')
            return jsonify({'success': False, 'error': str(e)}), 500


# ─── Chatbot placeholder ─────────────────────────────────────────────────────

@front_desk_bp.route('/chatbot', methods=['POST'])
@role_required('front_desk', 'system_admin', 'hospital_manager')
def frontdesk_chatbot():
    return jsonify({'success': True, 'answer': 'Chatbot is being migrated to PostgreSQL backend. Please try again later.'})
