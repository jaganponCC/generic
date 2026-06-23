# patient_routes.py — Patient Dashboard & Appointment Routes (PostgreSQL)

import os
import uuid
import tempfile
import json
import logging
from flask import Blueprint, request, jsonify, send_file
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.patient import PatientProfile
from db.models.appointment import Appointment
from db.models.handoff import Handoff
from db.models.vital_sign import VitalSign
from services.appointment_service import AppointmentService

logger = logging.getLogger(__name__)

try:
    from services.chatbot import ask_nurse_assistant
except Exception:
    ask_nurse_assistant = None

try:
    from services.voice_booking_service import VoiceBookingService
    voice_booking_service = VoiceBookingService()
except Exception as _vbs_err:
    logger.warning(f"VoiceBookingService unavailable: {_vbs_err}")
    voice_booking_service = None

patient_bp = Blueprint('patient_bp', __name__)
appointment_service = AppointmentService()


def _patient_user():
    """Return (User, PatientProfile) for the current JWT identity, or (None, None)."""
    user_id = get_jwt_identity()
    Session = get_session_factory()
    with Session() as s:
        user = s.query(User).filter_by(id=user_id).first()
        profile = user.patient_profile if user else None
        # detach — return plain dicts to avoid session issues
        if user:
            return user.to_dict() | (profile.to_dict() if profile else {})
        return None


# ── Patient data ──────────────────────────────────────────────────────────────

@patient_bp.route('/my-data', methods=['GET'])
@jwt_required()
def get_my_data():
    try:
        user_id = get_jwt_identity()
        claims = get_jwt()
        Session = get_session_factory()
        with Session() as s:
            user = s.query(User).filter_by(id=user_id).first()
            if not user:
                return jsonify({'success': False, 'error': 'Patient not found'}), 404
            data = user.to_dict()
            if user.patient_profile:
                data.update(user.patient_profile.to_dict())
            # latest vitals
            v = s.query(VitalSign).filter_by(patient_id=user_id).order_by(VitalSign.created_at.desc()).first()
            data['latest_vitals'] = v.to_dict() if v else {}
        return jsonify({'success': True, 'data': data}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@patient_bp.route('/my-handoffs', methods=['GET'])
@jwt_required()
def get_my_handoffs():
    try:
        user_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            handoffs = s.query(Handoff).filter_by(patient_id=user_id).order_by(Handoff.created_at.desc()).all()
            return jsonify({'success': True, 'handoffs': [h.to_dict() for h in handoffs]}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@patient_bp.route('/chatbot', methods=['POST'])
@jwt_required()
def patient_chatbot():
    try:
        if not ask_nurse_assistant:
            return jsonify({'success': False, 'error': 'Chatbot service not available'}), 503
        data = request.get_json()
        question = data.get('question', '')
        if not question:
            return jsonify({'success': False, 'error': 'Question is required'}), 400
        user_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            user = s.query(User).filter_by(id=user_id).first()
            if not user:
                return jsonify({'success': False, 'error': 'Patient not found'}), 404
            patient_data = user.to_dict()
            if user.patient_profile:
                patient_data.update(user.patient_profile.to_dict())
        context = json.dumps(patient_data, indent=2, default=str)
        answer = ask_nurse_assistant(context, question)
        return jsonify({'success': True, 'answer': answer}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Doctors ───────────────────────────────────────────────────────────────────

@patient_bp.route('/doctors', methods=['GET'])
@jwt_required()
def get_doctors():
    try:
        date_str   = request.args.get('date')
        department = request.args.get('department')
        doctors = appointment_service.get_active_doctors(date_str=date_str, department=department)
        return jsonify({'success': True, 'doctors': doctors}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@patient_bp.route('/doctors/<doctor_id>/availability', methods=['GET'])
@jwt_required()
def get_doctor_availability(doctor_id):
    try:
        date_str = request.args.get('date')
        if not date_str:
            return jsonify({'success': False, 'error': 'Date parameter is required'}), 400
        result = appointment_service.get_doctor_availability(doctor_id, date_str)
        return jsonify({
            'success': True,
            'available': result.get('available', False),
            'date': result.get('date'),
            'slots': result.get('slots', []),
            'message': result.get('message', '')
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Appointments ───────────────────────────────────────────────────────────────

@patient_bp.route('/appointments', methods=['POST'])
@jwt_required()
def book_appointment():
    try:
        user_id = get_jwt_identity()
        data = request.get_json() or {}
        for field in ['doctor_id', 'date', 'start_time']:
            if field not in data:
                return jsonify({'success': False, 'error': f'{field} is required'}), 400

        avail, err = appointment_service.check_slot_available(
            data['doctor_id'],
            data['date'],
            data['start_time'],
            patient_id=str(user_id),
            estimated_duration_min=data.get('estimated_duration_min'),
        )
        if not avail:
            return jsonify({'success': False, 'error': err}), 409

        import datetime as _dt
        from datetime import date as _date
        from services.dental_domain import (
            VISIT_CATEGORY_CLINICAL,
            normalize_booking_urgency,
        )

        Session = get_session_factory()
        with Session() as s:
            user = s.query(User).filter_by(id=user_id).first()
            if not user:
                return jsonify({'success': False, 'error': 'Patient not found'}), 404
            appt = Appointment(
                patient_id=user_id,
                doctor_id=data['doctor_id'],
                service_name=data.get('service_name', 'Consultation'),
                visit_category=VISIT_CATEGORY_CLINICAL,
                date=_date.fromisoformat(data['date']),
                start_time=_dt.time.fromisoformat(data['start_time']),
                notes=data.get('notes', ''),
                status='pending',
                created_by='patient',
                booking_urgency=normalize_booking_urgency(data.get('booking_urgency')),
            )
            s.add(appt)
            s.commit()
            return jsonify({
                'success': True,
                'message': 'Appointment booked. Awaiting doctor approval.',
                'appointment': appt.to_dict()
            }), 201
    except ValueError as ve:
        return jsonify({'success': False, 'error': str(ve)}), 409
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@patient_bp.route('/appointments', methods=['GET'])
@jwt_required()
def get_patient_appointments():
    try:
        user_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            appts = (
                s.query(Appointment)
                .filter_by(patient_id=user_id, is_active=True)
                .order_by(Appointment.date.desc())
                .all()
            )
            result = []
            for a in appts:
                ad = a.to_dict()
                doc = s.query(User).filter_by(id=a.doctor_id).first()
                ad['doctor_name'] = doc.full_name if doc else ''
                result.append(ad)
        return jsonify({'success': True, 'appointments': result}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@patient_bp.route('/appointments/<appointment_id>/cancel', methods=['PATCH'])
@jwt_required()
def cancel_appointment(appointment_id):
    try:
        user_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            appt = s.query(Appointment).filter_by(id=appointment_id, patient_id=user_id).first()
            if not appt:
                return jsonify({'success': False, 'error': 'Appointment not found'}), 404
            if appt.status not in ('pending', 'confirmed'):
                return jsonify({'success': False, 'error': f'Cannot cancel a {appt.status} appointment'}), 400
            appt.status = 'cancelled'
            appt.is_active = False
            s.commit()
        return jsonify({'success': True, 'message': 'Appointment cancelled'}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Voice booking (stateless, no DB) ─────────────────────────────────────────

@patient_bp.route('/voice/booking/languages', methods=['GET'])
@jwt_required()
def voice_booking_languages():
    if not voice_booking_service:
        return jsonify({'success': False, 'error': 'Voice booking service unavailable'}), 503
    return jsonify({'success': True, 'languages': voice_booking_service.get_supported_languages()}), 200


@patient_bp.route('/voice/booking/stt', methods=['POST'])
@jwt_required()
def voice_booking_stt():
    if not voice_booking_service:
        return jsonify({'success': False, 'error': 'Voice booking service unavailable'}), 503
    audio_file = request.files.get('audio')
    if not audio_file:
        return jsonify({'success': False, 'error': 'No audio file provided'}), 400
    language_code = request.form.get('language_code', 'en')
    if language_code not in ('en', 'hi', 'te', 'kn', 'ur'):
        language_code = 'en'
    suffix = os.path.splitext(audio_file.filename or 'audio.webm')[1] or '.webm'
    tmp_path = os.path.join(tempfile.gettempdir(), f"voice_stt_{uuid.uuid4().hex}{suffix}")
    try:
        audio_file.save(tmp_path)
        result = voice_booking_service.transcribe_audio(tmp_path, language_code)
    except Exception as e:
        return jsonify({'success': False, 'error': f'Transcription error: {str(e)}'}), 500
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
    if not result.get('transcript'):
        return jsonify({'success': False, 'error': result.get('error', 'Transcription failed')}), 422
    return jsonify({'success': True, 'transcript': result['transcript'], 'language_code': result.get('language_code', language_code)}), 200


@patient_bp.route('/voice/booking/turn', methods=['POST'])
@jwt_required()
def voice_booking_turn():
    if not voice_booking_service:
        return jsonify({'success': False, 'error': 'Voice booking service unavailable'}), 503
    try:
        data = request.get_json()
        messages = data.get('messages', [])
        language_code = data.get('language_code', 'en')
        if not messages:
            return jsonify({'success': False, 'error': 'messages array is required'}), 400
        result = voice_booking_service.process_turn(
            messages=messages,
            language_code=language_code,
            patient_id=get_jwt_identity()
        )
        return jsonify({
            'success': True,
            'reply_text': result['reply_text'],
            'booking_confirmed': result['booking_confirmed'],
            'appointment_data': result.get('appointment_data')
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@patient_bp.route('/voice/booking/tts', methods=['POST'])
@jwt_required()
def voice_booking_tts():
    if not voice_booking_service:
        return jsonify({'success': False, 'error': 'Voice booking service unavailable'}), 503
    try:
        data = request.get_json()
        text = data.get('text', '').strip()
        language_code = data.get('language_code', 'en')
        if not text:
            return jsonify({'success': False, 'error': 'text is required'}), 400
        audio_path = voice_booking_service.synthesize_speech(text, language_code)
        if not audio_path or not os.path.exists(audio_path):
            return jsonify({'success': False, 'error': 'TTS generation failed'}), 500
        return send_file(audio_path, mimetype='audio/wav', as_attachment=False, download_name=f"reply_{language_code}.wav")
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
