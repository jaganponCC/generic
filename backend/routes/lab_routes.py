# routes/lab_routes.py — Lab Module (LabReport: date-wise, multi-tenant)

import logging
from datetime import date, datetime, timezone
from flask import Blueprint, request, jsonify, g
from flask_jwt_extended import get_jwt_identity, get_jwt

from auth import lab_staff_required, role_required
from db import get_session_factory
from db.models.lab_report import LabReport, URGENCY_LEVELS, REPORT_STATUSES
from db.models.user import User
from db.models.role import Role

logger = logging.getLogger(__name__)
lab_bp = Blueprint('lab', __name__)


# ── Helpers ───────────────────────────────────────────────────────────────────

def _tid():
    """Return tenant_id from g (set by lab_staff_required)."""
    return g.get('tenant_id')


def _is_incharge():
    return g.get('user_role') in ('lab_incharge', 'hospital_manager', 'system_admin')


# ── Lab Reports — primary resource ───────────────────────────────────────────

@lab_bp.route('/reports', methods=['GET'])
@lab_staff_required
def list_reports():
    """
    Date-wise lab report list with filters.
    Query params:
      date        — YYYY-MM-DD (default: today)
      patient_id  — UUID filter
      test_name   — partial match
      status      — one of REPORT_STATUSES
      category    — test_category filter
      page        — 1-based (default 1)
      per_page    — default 50
    """
    session = get_session_factory()()
    try:
        tid = _tid()

        # Date filter (default today)
        date_str = request.args.get('date', date.today().isoformat())
        try:
            filter_date = date.fromisoformat(date_str)
        except ValueError:
            filter_date = date.today()

        q = (session.query(LabReport)
             .filter(LabReport.tenant_id == tid, LabReport.report_date == filter_date))

        patient_id = request.args.get('patient_id')
        if patient_id:
            q = q.filter(LabReport.patient_id == patient_id)

        test_name = request.args.get('test_name', '').strip()
        if test_name:
            q = q.filter(LabReport.test_name.ilike(f'%{test_name}%'))

        status = request.args.get('status')
        if status and status in REPORT_STATUSES:
            q = q.filter(LabReport.status == status)

        category = request.args.get('category', '').strip()
        if category:
            q = q.filter(LabReport.test_category.ilike(f'%{category}%'))

        # Technicians only see reports assigned to them (unless incharge/admin)
        if not _is_incharge():
            user_id = g.get('user_id')
            q = q.filter(
                (LabReport.technician_id == user_id) | (LabReport.lab_incharge_id == user_id)
            )

        total = q.count()

        page = max(1, int(request.args.get('page', 1)))
        per_page = min(100, max(10, int(request.args.get('per_page', 50))))
        reports = (q.order_by(LabReport.created_at.desc())
                   .offset((page - 1) * per_page)
                   .limit(per_page)
                   .all())

        return jsonify({
            'success': True,
            'reports': [r.to_dict() for r in reports],
            'total':    total,
            'page':     page,
            'per_page': per_page,
            'date':     filter_date.isoformat(),
        }), 200
    finally:
        session.close()


@lab_bp.route('/reports/range', methods=['GET'])
@lab_staff_required
def list_reports_range():
    """List reports across a date range (max 31 days). Params: from_date, to_date."""
    session = get_session_factory()()
    try:
        tid = _tid()
        try:
            from_date = date.fromisoformat(request.args.get('from_date', date.today().isoformat()))
            to_date   = date.fromisoformat(request.args.get('to_date',   date.today().isoformat()))
        except ValueError:
            return jsonify({'success': False, 'error': 'Invalid date format. Use YYYY-MM-DD'}), 400

        if (to_date - from_date).days > 31:
            return jsonify({'success': False, 'error': 'Date range cannot exceed 31 days'}), 400

        q = (session.query(LabReport)
             .filter(LabReport.tenant_id == tid,
                     LabReport.report_date >= from_date,
                     LabReport.report_date <= to_date))

        status = request.args.get('status')
        if status:
            q = q.filter(LabReport.status == status)

        if not _is_incharge():
            uid = g.get('user_id')
            q = q.filter(
                (LabReport.technician_id == uid) | (LabReport.lab_incharge_id == uid)
            )

        reports = q.order_by(LabReport.report_date.desc(), LabReport.created_at.desc()).all()
        return jsonify({'success': True, 'reports': [r.to_dict() for r in reports], 'total': len(reports)}), 200
    finally:
        session.close()


@lab_bp.route('/reports/<report_id>', methods=['GET'])
@lab_staff_required
def get_report(report_id):
    """Get a single lab report."""
    session = get_session_factory()()
    try:
        report = (session.query(LabReport)
                  .filter(LabReport.id == report_id, LabReport.tenant_id == _tid())
                  .first())
        if not report:
            return jsonify({'success': False, 'error': 'Report not found'}), 404
        return jsonify({'success': True, 'report': report.to_dict()}), 200
    finally:
        session.close()


@lab_bp.route('/reports', methods=['POST'])
@lab_staff_required
def create_report():
    """
    Create a new lab report order.
    Lab Incharge or Hospital Manager typically creates the order;
    technician is assigned (or self-assigned).
    """
    data = request.get_json() or {}
    test_name = (data.get('test_name', '') or '').strip()
    patient_id = (data.get('patient_id', '') or '').strip()
    if not test_name or not patient_id:
        return jsonify({'success': False, 'error': 'test_name and patient_id are required'}), 400

    session = get_session_factory()()
    try:
        tid = _tid()

        # Validate patient exists in this tenant
        patient = (session.query(User)
                   .filter(User.id == patient_id, User.tenant_id == tid)
                   .first())
        if not patient:
            return jsonify({'success': False, 'error': 'Patient not found in this tenant'}), 404

        report_date_str = data.get('report_date')
        try:
            report_date = date.fromisoformat(report_date_str) if report_date_str else date.today()
        except ValueError:
            report_date = date.today()

        urgency = data.get('urgency', 'normal')
        if urgency not in URGENCY_LEVELS:
            urgency = 'normal'

        report = LabReport(
            tenant_id        = tid,
            patient_id       = patient_id,
            doctor_id        = data.get('doctor_id') or None,
            lab_incharge_id  = data.get('lab_incharge_id') or None,
            technician_id    = data.get('technician_id') or None,
            test_name        = test_name,
            test_category    = (data.get('test_category', '') or '').strip() or None,
            test_code        = (data.get('test_code', '') or '').strip() or None,
            urgency          = urgency,
            status           = 'pending',
            sample_type      = (data.get('sample_type', '') or '').strip() or None,
            notes            = (data.get('notes', '') or '').strip() or None,
            report_date      = report_date,
        )
        session.add(report)
        session.flush()

        # Auto-bill if patient is admitted (IPD lab charge)
        try:
            from db.models.patient import PatientProfile
            from db.models.admission import Admission
            profile = session.query(PatientProfile).filter_by(user_id=patient_id).first()
            if profile and profile.current_admission_id:
                admission = session.query(Admission).filter_by(
                    id=profile.current_admission_id, status='admitted'
                ).first()
                if admission:
                    from services.billing_service import BillingService
                    BillingService().add_lab_charge(report, admission, session)
        except Exception as bill_err:
            logger.warning(f"Lab billing hook skipped: {bill_err}")

        session.commit()
        return jsonify({'success': True, 'report': report.to_dict()}), 201
    except Exception as e:
        session.rollback()
        logger.error(f"Create lab report error: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


@lab_bp.route('/reports/<report_id>', methods=['PUT'])
@lab_staff_required
def update_report(report_id):
    """
    Update a lab report — status transitions, add results, assign technician.
    Lab Incharge can update any field; technician can only update results/status of assigned reports.
    """
    data = request.get_json() or {}
    session = get_session_factory()()
    try:
        report = (session.query(LabReport)
                  .filter(LabReport.id == report_id, LabReport.tenant_id == _tid())
                  .first())
        if not report:
            return jsonify({'success': False, 'error': 'Report not found'}), 404

        uid = g.get('user_id') or get_jwt_identity()
        if not _is_incharge() and str(report.technician_id) != str(uid):
            return jsonify({'success': False, 'error': 'You are not assigned to this report'}), 403

        # Fields incharge can update
        if _is_incharge():
            for field in ['doctor_id', 'lab_incharge_id', 'technician_id', 'test_name',
                          'test_category', 'test_code', 'urgency', 'notes']:
                if field in data:
                    setattr(report, field, data[field] or None)

        # Fields any assigned lab staff can update
        for field in ['status', 'sample_type', 'result_text', 'result_values',
                      'reference_range', 'interpretation', 'result_file_url', 'notes']:
            if field in data:
                setattr(report, field, data[field] or None)

        # Track sample collection
        if data.get('status') == 'sample_collected' and not report.sample_collected_at:
            report.sample_collected_at = datetime.now(timezone.utc).isoformat()
            report.sample_collected_by = uid

        # Track completion
        if data.get('status') == 'completed' and not report.completed_at:
            report.completed_at = datetime.now(timezone.utc).isoformat()

        session.commit()
        return jsonify({'success': True, 'report': report.to_dict()}), 200
    except Exception as e:
        session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500
    finally:
        session.close()


# ── Stats ─────────────────────────────────────────────────────────────────────

@lab_bp.route('/stats', methods=['GET'])
@lab_staff_required
def get_lab_stats():
    """Lab statistics for today (or a given date) for this tenant."""
    session = get_session_factory()()
    try:
        tid = _tid()
        date_str = request.args.get('date', date.today().isoformat())
        try:
            filter_date = date.fromisoformat(date_str)
        except ValueError:
            filter_date = date.today()

        base = session.query(LabReport).filter(
            LabReport.tenant_id == tid,
            LabReport.report_date == filter_date,
        )

        stats = {
            'date':      filter_date.isoformat(),
            'total':     base.count(),
            'pending':   base.filter(LabReport.status == 'pending').count(),
            'in_progress': base.filter(LabReport.status == 'in_progress').count(),
            'completed': base.filter(LabReport.status == 'completed').count(),
            'urgent':    base.filter(LabReport.urgency.in_(['urgent', 'stat'])).count(),
        }
        return jsonify({'success': True, 'stats': stats}), 200
    finally:
        session.close()


# ── Search patients (for report creation form) ────────────────────────────────

@lab_bp.route('/patients/search', methods=['GET'])
@lab_staff_required
def search_patients():
    """Search patients in this tenant by name or patient_id."""
    session = get_session_factory()()
    try:
        q_str = request.args.get('q', '').strip()
        if len(q_str) < 2:
            return jsonify({'success': True, 'patients': []}), 200

        from db.models.patient import PatientProfile
        users = (session.query(User)
                 .join(Role)
                 .filter(Role.key == 'patient',
                         User.tenant_id == _tid(),
                         User.full_name.ilike(f'%{q_str}%') | User.email.ilike(f'%{q_str}%'))
                 .limit(20)
                 .all())

        result = [{'user_id': str(u.id), 'full_name': u.full_name, 'email': u.email or '',
                   'patient_id': u.patient_profile.patient_id if u.patient_profile else ''} for u in users]
        return jsonify({'success': True, 'patients': result}), 200
    finally:
        session.close()


# ── Chatbot ───────────────────────────────────────────────────────────────────

@lab_bp.route('/chatbot', methods=['POST'])
@lab_staff_required
def lab_chatbot():
    """AI assistant for lab staff using role-specific system prompt."""
    from services.chatbot import ask_with_system_prompt
    from services.role_prompts import get_system_prompt

    try:
        data     = request.get_json() or {}
        messages = data.get('messages', [])
        stats    = data.get('context', {})

        claims    = get_jwt()
        user_data = {
            'full_name':   claims.get('full_name', 'Lab Staff'),
            'department':  stats.get('lab_section', 'General Lab'),
            'lab_section': stats.get('lab_section', 'General Lab'),
        }

        system_prompt = get_system_prompt('lab_technician', user_data, stats)
        answer = ask_with_system_prompt(system_prompt, messages)
        return jsonify({'success': True, 'answer': answer}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Legacy — keep old /requests routes for backward compat ───────────────────

@lab_bp.route('/requests', methods=['GET'])
@role_required('lab_technician', 'lab_incharge', 'doctor', 'system_admin', 'hospital_manager')
def get_lab_requests():
    """Legacy: list LabRequest records. Prefer /reports for new code."""
    session = get_session_factory()()
    try:
        from db.models.lab_request import LabRequest
        q = session.query(LabRequest)
        status = request.args.get('status')
        if status:
            q = q.filter(LabRequest.status == status)
        items = q.order_by(LabRequest.created_at.desc()).limit(100).all()
        return jsonify({'success': True, 'requests': [r.to_dict() for r in items]}), 200
    finally:
        session.close()
