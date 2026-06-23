# chat_routes.py — Chat & Vendor Communication Routes (PostgreSQL)

import logging
import os
import uuid
from datetime import datetime

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from werkzeug.utils import secure_filename
from sqlalchemy import cast
from sqlalchemy.dialects.postgresql import JSONB

from auth import token_required, get_current_user
from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.chat import Chat, Message

logger = logging.getLogger(__name__)

chat_bp = Blueprint('chat', __name__)

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'pdf', 'doc', 'docx'}

# Roles shown in internal staff member search (excludes patients)
_STAFF_CHAT_ROLES = (
    'doctor', 'nurse', 'front_desk', 'admin', 'staff', 'hm',
    'super_admin', 'vendor', 'lab', 'procurement',
)


def _participants_jsonb():
    """Cast JSON column for PostgreSQL @> (contains) queries."""
    return cast(Chat.participants, JSONB)


def _chat_includes_participant(user_id: str):
    return _participants_jsonb().contains([str(user_id)])


def _allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def _user_dict(user):
    if not user:
        return {}
    return {'user_id': str(user.id), 'name': user.full_name, 'email': user.email or '', 'role': user.role_key}


# ── Conversations ──────────────────────────────────────────────────────────────

@chat_bp.route('/conversations', methods=['GET'])
@token_required
def get_conversations():
    """List all chats the current user participates in."""
    try:
        current_user = get_current_user()
        user_id = current_user['user_id']
        Session = get_session_factory()
        with Session() as s:
            chats = s.query(Chat).filter(
                Chat.is_active == True,
                _chat_includes_participant(user_id),
            ).order_by(Chat.updated_at.desc()).all()
            result = []
            for c in chats:
                cd = c.to_dict()
                last_msg = s.query(Message).filter_by(chat_id=c.id).order_by(Message.created_at.desc()).first()
                cd['last_message'] = last_msg.to_dict() if last_msg else None
                other_ids = [p for p in (c.participants or []) if str(p) != str(user_id)]
                if other_ids:
                    other = s.query(User).filter_by(id=other_ids[0]).first()
                    cd['other_participant'] = _user_dict(other)
                result.append(cd)
        return jsonify({'success': True, 'conversations': result, 'count': len(result)}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@chat_bp.route('/direct', methods=['POST'])
@token_required
def start_direct_chat():
    """Start or find an existing direct chat between two users."""
    try:
        current_user = get_current_user()
        user_id = current_user['user_id']
        data = request.json or {}
        target_id = data.get('target_id')
        if not target_id:
            return jsonify({'success': False, 'error': 'target_id is required'}), 400

        Session = get_session_factory()
        with Session() as s:
            target = s.query(User).filter_by(id=target_id).first()
            if not target:
                return jsonify({'success': False, 'error': 'Target user not found'}), 404

            # Find existing chat
            uid, tid = str(user_id), str(target_id)
            existing = s.query(Chat).filter(
                Chat.is_active == True,
                _chat_includes_participant(uid),
                _chat_includes_participant(tid),
            ).first()
            if existing:
                cd = existing.to_dict()
                cd['other_participant'] = _user_dict(target)
                return jsonify({'success': True, 'chat': cd, 'existing': True}), 200

            chat = Chat(
                name=f"{current_user['full_name']} — {target.full_name}",
                participants=[uid, tid],
                is_active=True,
            )
            s.add(chat)
            s.commit()
            cd = chat.to_dict()
            cd['other_participant'] = _user_dict(target)
        return jsonify({'success': True, 'chat': cd, 'existing': False}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Messages ───────────────────────────────────────────────────────────────────

@chat_bp.route('/<chat_id>/messages', methods=['GET'])
@token_required
def get_messages(chat_id):
    try:
        current_user = get_current_user()
        user_id = current_user['user_id']
        Session = get_session_factory()
        with Session() as s:
            chat = s.query(Chat).filter_by(id=chat_id).first()
            if not chat:
                return jsonify({'success': False, 'error': 'Chat not found'}), 404
            parts = [str(p) for p in (chat.participants or [])]
            if str(user_id) not in parts:
                return jsonify({'success': False, 'error': 'Not a participant'}), 403
            page = int(request.args.get('page', 1))
            limit = int(request.args.get('limit', 50))
            offset = (page - 1) * limit
            messages = (
                s.query(Message)
                .filter_by(chat_id=chat_id)
                .order_by(Message.created_at.asc())
                .offset(offset).limit(limit).all()
            )
            total = s.query(Message).filter_by(chat_id=chat_id).count()
        return jsonify({
            'success': True,
            'messages': [m.to_dict() for m in messages],
            'total': total,
            'page': page,
            'pages': (total + limit - 1) // limit
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@chat_bp.route('/<chat_id>/messages', methods=['POST'])
@token_required
def send_message(chat_id):
    try:
        current_user = get_current_user()
        user_id = current_user['user_id']
        data = request.json or {}
        Session = get_session_factory()
        with Session() as s:
            chat = s.query(Chat).filter_by(id=chat_id).first()
            if not chat:
                return jsonify({'success': False, 'error': 'Chat not found'}), 404
            parts = [str(p) for p in (chat.participants or [])]
            if str(user_id) not in parts:
                return jsonify({'success': False, 'error': 'Not a participant'}), 403
            content = data.get('content', '').strip()
            file_url = data.get('file_url', '')
            if not content and not file_url:
                return jsonify({'success': False, 'error': 'content or file_url required'}), 400
            msg = Message(
                chat_id=chat_id,
                sender_id=user_id,
                content=content or file_url,
                message_type=data.get('type', 'text'),
            )
            s.add(msg)
            s.commit()
            md = msg.to_dict()
        return jsonify({'success': True, 'message': md}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Doctor search (for vendors/chat) ──────────────────────────────────────────

@chat_bp.route('/doctors', methods=['GET'])
@token_required
def search_doctors():
    try:
        current_user = get_current_user()
        search = request.args.get('q', '').strip()
        Session = get_session_factory()
        with Session() as s:
            from services.clinical_doctor import clinical_practitioner_users
            doctors = clinical_practitioner_users(s, active_only=True)
            if search:
                q = search.lower()
                doctors = [d for d in doctors if q in (d.full_name or '').lower()]
            result = [_user_dict(d) for d in doctors if str(d.id) != current_user['user_id']]
        return jsonify({'success': True, 'doctors': result, 'count': len(result)}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@chat_bp.route('/staff', methods=['GET'])
@token_required
def search_staff():
    """List clinic staff for messaging (doctors, nurses, front desk, admin, etc.)."""
    try:
        current_user = get_current_user()
        search = (request.args.get('q') or '').strip().lower()
        Session = get_session_factory()
        with Session() as s:
            rows = (
                s.query(User)
                .join(Role, User.role_id == Role.id)
                .filter(
                    User.is_active == True,
                    Role.key.in_(_STAFF_CHAT_ROLES),
                    User.id != current_user['user_id'],
                )
                .order_by(User.full_name.asc())
                .all()
            )
            if search:
                rows = [
                    u for u in rows
                    if search in (u.full_name or '').lower()
                    or search in (u.email or '').lower()
                    or search in (u.role_key or '').lower()
                ]
            result = []
            for u in rows:
                d = _user_dict(u)
                d['role_display'] = u.role_rel.display if u.role_rel else u.role_key
                if u.staff_profile:
                    d['department'] = u.staff_profile.department or ''
                elif u.doctor_profile:
                    d['department'] = u.doctor_profile.specialization or 'Clinical'
                else:
                    d['department'] = ''
                result.append(d)
        return jsonify({'success': True, 'staff': result, 'count': len(result)}), 200
    except Exception as e:
        logger.exception('search_staff')
        return jsonify({'success': False, 'error': str(e)}), 500


# ── File upload ───────────────────────────────────────────────────────────────

@chat_bp.route('/upload', methods=['POST'])
@token_required
def upload_file():
    try:
        if 'file' not in request.files:
            return jsonify({'success': False, 'error': 'No file part'}), 400
        file = request.files['file']
        if not file.filename:
            return jsonify({'success': False, 'error': 'No selected file'}), 400
        if not _allowed_file(file.filename):
            return jsonify({'success': False, 'error': 'File type not allowed'}), 400
        filename = secure_filename(file.filename)
        unique_name = f"{uuid.uuid4().hex[:8]}_{filename}"
        upload_folder = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads')
        os.makedirs(upload_folder, exist_ok=True)
        file.save(os.path.join(upload_folder, unique_name))
        return jsonify({'success': True, 'file_url': f'/uploads/{unique_name}', 'file_name': filename}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Legacy vendor request routes (stubs — feature migrated to direct chat) ────

@chat_bp.route('/request', methods=['POST'])
@token_required
def send_connection_request():
    return jsonify({'success': False, 'error': 'Use POST /chat/direct to start a conversation'}), 410


@chat_bp.route('/request/<request_id>', methods=['PUT'])
@token_required
def respond_to_request(request_id):
    return jsonify({'success': False, 'error': 'Connection requests removed. Use direct chat.'}), 410


@chat_bp.route('/requests', methods=['GET'])
@token_required
def get_my_requests():
    return jsonify({'success': True, 'requests': [], 'count': 0}), 200
