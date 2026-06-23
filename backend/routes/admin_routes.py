from flask import Blueprint, Response, jsonify, request
from datetime import datetime, date
from flask_jwt_extended import get_jwt
import uuid
import logging

from db import get_session_factory
from db.models.user import User
from db.models.role import Role
from db.models.tenant import Tenant
from db.models.doctor_profile import DoctorProfile
from db.models.nurse_profile import NurseProfile
from db.models.staff_profile import StaffProfile
from db.models.patient import PatientProfile
from db.models.appointment import Appointment
from db.models.department import Department
from db.models.invoice import Invoice, Payment
from db.models.invoice_line_item import InvoiceLineItem
from db.models.handoff import Handoff
from db.models.audit_log import AuditLog
from db.models.vendor_profile import VendorProfile
from db.models.nurse_patient_assignment import NursePatientAssignment
from db.models.setting import SystemSetting
from db.models.task import Task
from auth import admin_required

logger = logging.getLogger(__name__)

# Initialize Blueprint
admin_bp = Blueprint('admin_bp', __name__)


def _enrich_patient(user: User) -> dict:
    row = user.to_dict()
    prof = user.patient_profile
    if prof:
        row.update(prof.to_dict())
    return row


def _enrich_vendor(user: User) -> dict:
    row = user.to_dict()
    vp = user.vendor_profile
    if vp:
        row.update(vp.to_dict())
    row['contact_person'] = (vp.contact_name if vp and vp.contact_name else None) or user.full_name
    row['category'] = (vp.business_type if vp else None) or 'general'
    row['gst_number'] = vp.gst_number if vp else ''
    row['is_rejected'] = bool(vp and vp.rejection_reason and not vp.is_approved)
    return row


def _enrich_audit_log(session, log: AuditLog) -> dict:
    row = log.to_dict()
    performer = session.query(User).filter_by(id=log.performed_by).first() if log.performed_by else None
    row['performed_by_name'] = performer.full_name if performer else 'System'
    details = log.details or {}
    row['description'] = details.get('note') or details.get('message') or f"{log.action} {log.target_type or ''}".strip()
    return row


# ═══════════════════════════════════════════════════════════════════════════════
# STATS
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/export/tally', methods=['GET'])
@admin_required
def export_tally_report():
    """Download CSV suited for ledger import mapping (invoice lines + payment rows)."""
    try:
        from services.tally_export_service import (
            build_tally_export_csv,
            filename_for_range,
            resolve_export_range,
        )

        from_date, to_date = resolve_export_range(
            request.args.get('from'),
            request.args.get('to'),
        )
        Session = get_session_factory()
        with Session() as s:
            payload = build_tally_export_csv(s, from_date, to_date)

        fname = filename_for_range(from_date, to_date)
        return Response(
            payload,
            mimetype='text/csv; charset=utf-8',
            headers={'Content-Disposition': f'attachment; filename="{fname}"'},
        )
    except Exception as e:
        logger.error('export_tally_report: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/dashboard-overview', methods=['GET'])
@admin_required
def get_dashboard_overview():
    try:
        from db import init_db
        init_db()
        from services.dashboard_overview import build_admin_overview
        period = (request.args.get('period') or 'weekly').strip().lower()
        if period not in ('daily', 'weekly', 'monthly'):
            period = 'weekly'
        Session = get_session_factory()
        with Session() as s:
            return jsonify({'success': True, 'overview': build_admin_overview(s, period=period)})
    except Exception as e:
        logger.error(f"Error in admin dashboard overview: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/reports', methods=['GET'])
@admin_required
def get_admin_reports():
    try:
        from db import init_db
        init_db()
        from services.dashboard_overview import build_admin_reports
        period = (request.args.get('period') or 'monthly').strip().lower()
        if period not in ('daily', 'weekly', 'monthly'):
            period = 'monthly'
        Session = get_session_factory()
        with Session() as s:
            return jsonify({'success': True, 'reports': build_admin_reports(s, period=period)})
    except Exception as e:
        logger.error(f"Error in admin reports: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/tasks', methods=['GET'])
@admin_required
def list_admin_tasks():
    try:
        Session = get_session_factory()
        with Session() as s:
            q = s.query(Task)
            status_scope = (request.args.get('status') or '').strip().lower()
            if status_scope == 'completed':
                q = q.filter(Task.status == 'completed').order_by(Task.updated_at.desc())
            elif status_scope == 'active':
                q = q.filter(Task.status.in_(('pending', 'in_progress', 'unassigned'))).order_by(
                    Task.created_at.desc(),
                )
            else:
                q = q.order_by(Task.created_at.desc())
            tasks = q.limit(50).all()
            items = []
            for t in tasks:
                row = t.to_dict()
                pat = s.query(User).filter_by(id=t.patient_id).first()
                prof = s.query(PatientProfile).filter_by(user_id=t.patient_id).first()
                doc = s.query(User).filter_by(id=t.doctor_id).first() if t.doctor_id else None
                row['patient_name'] = pat.full_name if pat else ''
                row['patient_display_id'] = prof.patient_id if prof else ''
                row['doctor_name'] = doc.full_name if doc else ''
                items.append(row)
            return jsonify({'success': True, 'tasks': items})
    except Exception as e:
        logger.error('list_admin_tasks: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/tasks', methods=['POST'])
@admin_required
def create_admin_task():
    try:
        data = request.get_json() or {}
        title = (data.get('title') or '').strip()
        if not title:
            return jsonify({'success': False, 'error': 'Task title is required'}), 400

        Session = get_session_factory()
        with Session() as s:
            patient_id = data.get('patient_id') or data.get('patient_user_id')
            if patient_id:
                try:
                    patient_uuid = uuid.UUID(str(patient_id))
                    pat = s.query(User).filter_by(id=patient_uuid).first()
                except (ValueError, AttributeError):
                    pat = None
            else:
                pat = s.query(User).join(Role).filter(Role.key == 'patient').first()
            if not pat:
                return jsonify({'success': False, 'error': 'No patient found to link task'}), 400

            admin_id = get_jwt().get('sub') or get_jwt().get('identity')
            task = Task(
                id=uuid.uuid4(),
                patient_id=pat.id,
                doctor_id=admin_id if data.get('assign_to_admin') else None,
                title=title,
                description=(data.get('description') or '').strip() or None,
                priority=(data.get('priority') or 'normal').strip(),
                status='pending',
            )
            s.add(task)
            s.commit()
            return jsonify({'success': True, 'task': task.to_dict(), 'message': 'Task created'})
    except Exception as e:
        logger.error('create_admin_task: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/tasks/<task_id>', methods=['PATCH'])
@admin_required
def update_admin_task(task_id):
    try:
        data = request.get_json() or {}
        new_status = (data.get('status') or '').strip().lower()
        if new_status not in ('pending', 'in_progress', 'completed', 'cancelled'):
            return jsonify({'success': False, 'error': 'Invalid status'}), 400

        Session = get_session_factory()
        with Session() as s:
            try:
                tid = uuid.UUID(str(task_id))
            except (ValueError, AttributeError):
                return jsonify({'success': False, 'error': 'Invalid task id'}), 400

            task = s.query(Task).filter_by(id=tid).first()
            if not task:
                return jsonify({'success': False, 'error': 'Task not found'}), 404

            task.status = new_status
            s.commit()
            return jsonify({'success': True, 'task': task.to_dict(), 'message': f'Task marked {new_status}'})
    except Exception as e:
        logger.error('update_admin_task: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/invoices/<invoice_id>/receipt-data', methods=['GET'])
@admin_required
def admin_invoice_receipt_data(invoice_id):
    """JSON for client-side receipt PDF (admin dashboard)."""
    try:
        from services.dental_domain import CLINIC_NAME

        Session = get_session_factory()
        with Session() as s:
            try:
                iid = uuid.UUID(str(invoice_id))
            except (ValueError, AttributeError):
                return jsonify({'success': False, 'error': 'Invalid invoice id'}), 400

            inv = s.query(Invoice).filter_by(id=iid).first()
            if not inv:
                return jsonify({'success': False, 'error': 'Invoice not found'}), 404

            pat = s.query(User).filter_by(id=inv.patient_id).first()
            prof = s.query(PatientProfile).filter_by(user_id=inv.patient_id).first()
            items = (
                s.query(InvoiceLineItem)
                .filter_by(invoice_id=inv.id)
                .order_by(InvoiceLineItem.created_at.asc())
                .all()
            )
            payments = s.query(Payment).filter_by(invoice_id=inv.id).order_by(Payment.created_at.asc()).all()
            paid_total = sum(float(p.amount or 0) for p in payments)

            return jsonify({
                'success': True,
                'clinic_name': CLINIC_NAME,
                'invoice': inv.to_dict(),
                'patient': {
                    'full_name': pat.full_name if pat else '',
                    'patient_display_id': prof.patient_id if prof else '',
                },
                'line_items': [li.to_dict() for li in items],
                'payments': [p.to_dict() for p in payments],
                'paid_total': round(paid_total, 2),
                'balance_due': round(max(0.0, float(inv.total or 0) - paid_total), 2),
            })
    except Exception as e:
        logger.error('admin_invoice_receipt_data: %s', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/stats', methods=['GET'])
@admin_required
def get_system_stats():
    try:
        from db import init_db
        init_db()
        Session = get_session_factory()
        with Session() as s:
            from services.clinical_doctor import clinical_practitioner_users
            from sqlalchemy import text
            total_doctors = len(clinical_practitioner_users(s, active_only=True))
            total_patients = s.query(User).join(Role).filter(Role.key == 'patient', User.is_active == True).count()
            total_handoffs = s.query(Handoff).filter_by(is_active=True).count()
            try:
                pending_vendors = s.query(VendorProfile).filter_by(is_approved=False).count()
            except Exception:
                s.rollback()
                pending_vendors = s.execute(
                    text('SELECT COUNT(*) FROM vendor_profiles WHERE is_approved = false')
                ).scalar() or 0
            total_vendors = s.query(User).join(Role).filter(Role.key == 'vendor', User.is_active == True).count()
            total_appts = s.query(Appointment).filter(Appointment.is_active == True).count()
            pending_appts = s.query(Appointment).filter(Appointment.status == 'pending', Appointment.is_active == True).count()

            today = date.today()
            today_q = s.query(Appointment).filter(
                Appointment.date == today,
                Appointment.is_active == True,
            )
            stats = {
                'total_doctors': total_doctors,
                'total_patients': total_patients,
                'total_handoffs': total_handoffs,
                'pending_vendors': pending_vendors,
                'total_vendors': total_vendors,
                'total_appointments': total_appts,
                'pending_appointments': pending_appts,
                'today_scheduled': today_q.count(),
                'today_completed': today_q.filter(Appointment.status == 'completed').count(),
                'today_in_progress': today_q.filter(
                    Appointment.status.in_(('in_progress', 'confirmed', 'pending_doctor_approval'))
                ).count(),
            }
            return jsonify({'success': True, 'stats': stats})
    except Exception as e:
        logger.error(f"Error in admin stats: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

# ═══════════════════════════════════════════════════════════════════════════════
# DOCTORS
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/doctors', methods=['GET'])
@admin_required
def get_all_doctors_admin():
    try:
        Session = get_session_factory()
        with Session() as s:
            from services.clinical_doctor import clinical_practitioner_users
            doctors = clinical_practitioner_users(s, active_only=True)
            doctor_list = []
            for d in doctors:
                row = d.to_dict()
                if d.doctor_profile:
                    row['specialization'] = d.doctor_profile.specialization or ''
                    row['department'] = d.doctor_profile.department or ''
                    row['license_number'] = d.doctor_profile.license_number or ''
                row['is_chief_admin'] = d.role_key in ('system_admin', 'super_admin')
                doctor_list.append(row)
            return jsonify({'success': True, 'doctors': doctor_list, 'count': len(doctor_list)})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ═══════════════════════════════════════════════════════════════════════════════
# NURSES
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/nurses', methods=['GET'])
@admin_required
def get_all_nurses_admin():
    try:
        Session = get_session_factory()
        with Session() as s:
            nurses = (
                s.query(User)
                .join(Role)
                .filter(Role.key.in_(('nurse', 'head_nurse')), User.is_active == True)
                .all()
            )
            nurse_list = []
            for n in nurses:
                nd = n.to_dict()
                if n.nurse_profile:
                    nd.update(n.nurse_profile.to_dict())
                nurse_list.append(nd)
            return jsonify({'success': True, 'nurses': nurse_list, 'count': len(nurse_list)})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/nurse-assignments', methods=['GET'])
@admin_required
def get_nurse_assignments_admin():
    try:
        Session = get_session_factory()
        with Session() as s:
            assignments = s.query(NursePatientAssignment).filter_by(is_active=True).all()
            result = []
            for a in assignments:
                ad = a.to_dict()
                pat = s.query(User).filter_by(id=a.patient_id).first()
                nurse = s.query(User).filter_by(id=a.nurse_id).first()
                ad['patient_name'] = pat.full_name if pat else 'Unknown'
                ad['nurse_name'] = nurse.full_name if nurse else 'Unknown'
                result.append(ad)
            return jsonify({'success': True, 'assignments': result, 'count': len(result)})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/doctors/<user_id>', methods=['DELETE'])
@admin_required
def delete_doctor_admin(user_id):
    try:
        Session = get_session_factory()
        with Session() as s:
            user = s.query(User).filter_by(id=user_id).first()
            if user:
                user.is_active = False
                s.commit()
                return jsonify({'success': True, 'message': 'Doctor deactivated successfully'})
            return jsonify({'success': False, 'error': 'Doctor not found'}), 404
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ═══════════════════════════════════════════════════════════════════════════════
# PATIENTS
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/patients', methods=['GET'])
@admin_required
def get_all_patients_admin():
    try:
        Session = get_session_factory()
        with Session() as s:
            patients = (
                s.query(User)
                .join(Role)
                .filter(Role.key == 'patient', User.is_active == True)
                .order_by(User.full_name)
                .all()
            )
            return jsonify({
                'success': True,
                'patients': [_enrich_patient(p) for p in patients],
                'count': len(patients),
            })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/patients/<patient_id>', methods=['DELETE'])
@admin_required
def delete_patient_admin(patient_id):
    try:
        Session = get_session_factory()
        with Session() as s:
            user = s.query(User).filter_by(id=patient_id).first()
            if user:
                user.is_active = False
                s.commit()
                return jsonify({'success': True, 'message': 'Patient deactivated successfully'})
            return jsonify({'success': False, 'error': 'Patient not found'}), 404
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ═══════════════════════════════════════════════════════════════════════════════
# VENDORS
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/vendors', methods=['GET'])
@admin_required
def get_all_vendors_admin():
    try:
        from db import init_db
        init_db()
        Session = get_session_factory()
        with Session() as s:
            vendors = (
                s.query(User)
                .join(Role)
                .filter(Role.key == 'vendor')
                .order_by(User.created_at.desc())
                .all()
            )
            vendor_list = [_enrich_vendor(v) for v in vendors]
            return jsonify({'success': True, 'vendors': vendor_list, 'count': len(vendor_list)})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/vendors/<user_id>', methods=['GET'])
@admin_required
def get_vendor_admin(user_id):
    try:
        Session = get_session_factory()
        with Session() as s:
            user = s.query(User).join(Role).filter(Role.key == 'vendor', User.id == user_id).first()
            if not user:
                return jsonify({'success': False, 'error': 'Vendor not found'}), 404
            return jsonify({'success': True, 'vendor': _enrich_vendor(user)})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/vendors', methods=['POST'])
@admin_required
def create_vendor_admin():
    try:
        data = request.get_json() or {}
        email = (data.get('email') or '').strip().lower()
        password = data.get('password') or 'vendor123'
        company = (data.get('company_name') or '').strip()
        if not email or not company:
            return jsonify({'success': False, 'error': 'email and company_name are required'}), 400

        Session = get_session_factory()
        with Session() as s:
            if s.query(User).filter_by(email=email).first():
                return jsonify({'success': False, 'error': 'Email already registered'}), 409

            role = s.query(Role).filter_by(key='vendor').first()
            tenant = s.query(Tenant).first()
            if not role or not tenant:
                return jsonify({'success': False, 'error': 'System not initialized'}), 500

            user = User(
                id=uuid.uuid4(),
                tenant_id=tenant.id,
                role_id=role.id,
                email=email,
                full_name=(data.get('contact_person') or data.get('full_name') or company).strip(),
                phone=(data.get('phone') or '').strip(),
                is_active=True,
            )
            user.set_password(password)
            s.add(user)
            s.flush()

            auto_approve = bool(data.get('auto_approve', True))
            s.add(VendorProfile(
                id=uuid.uuid4(),
                user_id=user.id,
                company_name=company,
                business_type=(data.get('category') or data.get('business_type') or 'general').strip(),
                contact_name=(data.get('contact_person') or user.full_name),
                gst_number=(data.get('gst_number') or '').strip(),
                is_approved=auto_approve,
            ))
            from services.audit_service import log_action
            log_action(
                s, 'create', 'vendor', str(user.id),
                performed_by_role='system_admin',
                details={'note': f'Vendor {company} created by admin'},
            )
            s.commit()
            return jsonify({'success': True, 'vendor': _enrich_vendor(user)}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/vendors/<user_id>', methods=['PUT'])
@admin_required
def update_vendor_admin(user_id):
    try:
        data = request.get_json() or {}
        Session = get_session_factory()
        with Session() as s:
            user = s.query(User).filter_by(id=user_id).first()
            vp = s.query(VendorProfile).filter_by(user_id=user_id).first()
            if not user or not vp:
                return jsonify({'success': False, 'error': 'Vendor not found'}), 404

            if 'email' in data:
                user.email = data['email'].strip().lower()
            if 'phone' in data:
                user.phone = data['phone']
            if 'contact_person' in data:
                user.full_name = data['contact_person']
                vp.contact_name = data['contact_person']
            if 'company_name' in data:
                vp.company_name = data['company_name']
            if 'category' in data or 'business_type' in data:
                vp.business_type = data.get('category') or data.get('business_type') or vp.business_type
            if 'gst_number' in data:
                vp.gst_number = data['gst_number']
            if data.get('password'):
                user.set_password(data['password'])
            if 'is_active' in data:
                user.is_active = bool(data['is_active'])

            s.commit()
            s.refresh(user)
            return jsonify({'success': True, 'vendor': _enrich_vendor(user)})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/vendors/<user_id>/approve', methods=['PUT'])
@admin_required
def approve_vendor(user_id):
    try:
        Session = get_session_factory()
        with Session() as s:
            vp = s.query(VendorProfile).filter_by(user_id=user_id).first()
            if vp:
                vp.is_approved = True
                s.query(User).filter_by(id=user_id).update({'is_active': True})
                s.commit()
                return jsonify({'success': True, 'message': 'Vendor approved successfully'})
            return jsonify({'success': False, 'error': 'Vendor not found'}), 404
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/vendors/<user_id>/reject', methods=['PUT'])
@admin_required
def reject_vendor(user_id):
    try:
        data = request.get_json() or {}
        reason = data.get('reason', '')
        Session = get_session_factory()
        with Session() as s:
            vp = s.query(VendorProfile).filter_by(user_id=user_id).first()
            if vp:
                vp.is_approved = False
                vp.rejection_reason = reason
                s.query(User).filter_by(id=user_id).update({'is_active': False})
                s.commit()
                return jsonify({'success': True, 'message': 'Vendor rejected successfully'})
            return jsonify({'success': False, 'error': 'Vendor not found'}), 404
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ═══════════════════════════════════════════════════════════════════════════════
# HANDOFFS & LOGS
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/handoffs', methods=['GET'])
@admin_required
def get_all_handoffs_admin():
    try:
        Session = get_session_factory()
        with Session() as s:
            handoffs = s.query(Handoff).filter_by(is_active=True).all()
            result = []
            for h in handoffs:
                hd = h.to_dict()
                p = s.query(User).filter_by(id=h.patient_id).first()
                n = s.query(User).filter_by(id=h.nurse_id).first()
                hd['patient_name'] = p.full_name if p else 'Unknown'
                hd['nurse_name'] = n.full_name if n else 'Unknown'
                result.append(hd)
            return jsonify({'success': True, 'handoffs': result})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@admin_bp.route('/audit-logs/seed', methods=['POST'])
@admin_required
def seed_audit_logs_admin():
    """Insert demo audit rows when the table is empty (dev/demo clinics)."""
    try:
        from services.audit_service import seed_demo_audit_logs
        Session = get_session_factory()
        with Session() as s:
            n = seed_demo_audit_logs(s)
            s.commit()
        return jsonify({
            'success': True,
            'seeded': n,
            'message': f'Added {n} sample audit log(s)' if n else 'Audit logs already exist',
        })
    except Exception as e:
        logger.error(f"seed audit logs: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/appointment-logs', methods=['GET'])
@admin_required
def get_appointment_logs_admin():
    try:
        Session = get_session_factory()
        with Session() as s:
            limit = min(int(request.args.get('limit', 200)), 500)
            logs = s.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
            return jsonify({
                'success': True,
                'logs': [_enrich_audit_log(s, l) for l in logs],
                'count': len(logs),
            })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ═══════════════════════════════════════════════════════════════════════════════
# BILLING SETTINGS
# ═══════════════════════════════════════════════════════════════════════════════

DEFAULT_BILLING_CFG = {
    'default_doctor_fee': 500,
    'medicine_default': 200,
    'doctor_fees': {},
    'lab_rates': [],
    'operation_costs': [],
}


def _enrich_billing_settings(session, cfg: dict) -> dict:
    """Merge DB config with dental treatment catalog and doctor fee table."""
    from services.dental_billing_service import get_treatment_catalog
    from services.dental_domain import DENTAL_IMAGING_RATES
    from db.models.user import User
    from db.models.role import Role

    out = {**DEFAULT_BILLING_CFG, **(cfg or {})}
    catalog = get_treatment_catalog(session, active_only=False)
    if catalog:
        out['operation_costs'] = catalog
    elif not out.get('operation_costs'):
        out['operation_costs'] = []

    if not out.get('lab_rates'):
        out['lab_rates'] = [{'name': r['name'], 'cost': r['cost']} for r in DENTAL_IMAGING_RATES]

    default_fee = float(out.get('default_doctor_fee') or 500)
    doctor_fees = out.get('doctor_fees') or {}
    doctors_enriched = []
    from services.clinical_doctor import clinical_practitioner_users
    for d in clinical_practitioner_users(session, active_only=True):
        prof = d.doctor_profile
        uid = str(d.id)
        fee = float(doctor_fees.get(uid, default_fee))
        spec = (prof.specialization if prof else '') or 'General Dentist'
        if spec.strip().lower() in ('general medicine', 'medicine', 'cardiology', 'internal medicine'):
            spec = 'General Dentist'
        doctors_enriched.append({
            'user_id': uid,
            'full_name': d.full_name or '',
            'specialization': spec,
            'fee': fee,
            'is_override': uid in doctor_fees,
            'is_chief_admin': d.role_key in ('system_admin', 'super_admin'),
        })
    out['doctors_enriched'] = doctors_enriched
    return out

@admin_bp.route('/treatments', methods=['GET', 'PUT'])
@admin_required
def admin_treatments():
    """CRUD dental treatment catalog (name, price, category)."""
    try:
        from services.dental_billing_service import get_treatment_catalog, save_treatment_catalog
        Session = get_session_factory()
        with Session() as s:
            if request.method == 'PUT':
                data = request.get_json() or {}
                treatments = save_treatment_catalog(s, data.get('treatments') or [])
                s.commit()
                return jsonify({'success': True, 'treatments': treatments})
            return jsonify({'success': True, 'treatments': get_treatment_catalog(s, active_only=False)})
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/opd-chair-config', methods=['GET', 'PUT'])
@admin_required
def opd_chair_config():
    """Consultation chair roster — chair count, default dentists, per-day overrides."""
    from services.opd_chair_service import get_opd_chair_config, save_opd_chair_config
    from db.models.role import Role
    from flask_jwt_extended import get_jwt_identity
    try:
        Session = get_session_factory()
        with Session() as s:
            if request.method == 'PUT':
                data = request.get_json() or {}
                admin_id = get_jwt_identity()
                cfg = save_opd_chair_config(s, data, updated_by=admin_id)
                s.commit()
            else:
                cfg = get_opd_chair_config(s)
            from services.clinical_doctor import clinical_practitioner_users, doctor_option_row
            doctor_options = [
                {'id': row['id'], 'name': row['name'], 'is_chief_admin': row['is_chief_admin']}
                for row in (doctor_option_row(d) for d in clinical_practitioner_users(s, active_only=True))
            ]
            return jsonify({
                'success': True,
                'config': cfg,
                'doctors': doctor_options,
            })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/billing-settings', methods=['GET', 'PUT'])
@admin_required
def billing_settings():
    try:
        Session = get_session_factory()
        with Session() as s:
            setting = s.query(SystemSetting).filter_by(key='billing_config').first()
            if request.method == 'PUT':
                data = request.get_json() or {}
                merged = {**DEFAULT_BILLING_CFG, **(setting.value if setting and setting.value else {})}
                for key in (
                    'default_doctor_fee', 'medicine_default',
                    'doctor_fees', 'lab_rates', 'operation_costs',
                ):
                    if key in data:
                        merged[key] = data[key]
                if data.get('operation_costs'):
                    from services.dental_billing_service import save_treatment_catalog
                    save_treatment_catalog(s, data['operation_costs'])
                if setting:
                    setting.value = merged
                else:
                    s.add(SystemSetting(key='billing_config', value=merged))
                s.commit()
                merged = _enrich_billing_settings(s, merged)
                return jsonify({'success': True, 'settings': merged})
            cfg = _enrich_billing_settings(
                s,
                setting.value if setting and setting.value else DEFAULT_BILLING_CFG,
            )
            return jsonify({'success': True, 'settings': cfg})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ═══════════════════════════════════════════════════════════════════════════════
# DEMO SEEDER
# ═══════════════════════════════════════════════════════════════════════════════

@admin_bp.route('/normalize-demo-data', methods=['POST'])
@admin_required
def normalize_demo_data():
    """Fix legacy hospital labels in appointments, notes, consultations, etc."""
    try:
        from db.seeds.normalize_dental_data import normalize_dental_demo_data
        Session = get_session_factory()
        with Session() as s:
            counts = normalize_dental_demo_data(s)
            s.commit()
        return jsonify({'success': True, 'counts': counts, 'message': 'Dental demo data normalized'})
    except Exception as e:
        logger.error(f"normalize demo: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/ai/business', methods=['POST'])
@admin_required
def admin_business_advisor():
    """Clinic pricing, billing, inventory, and operations advisor (system admin)."""
    try:
        from services.dental_expert_prompts import get_dental_expert_prompt
        from services.chatbot import ask_with_system_prompt
        from flask_jwt_extended import get_jwt_identity
        from core.config import Config

        data = request.get_json() or {}
        question = (data.get('question') or data.get('message') or '').strip()
        if not question:
            return jsonify({'success': False, 'error': 'question is required'}), 400

        user_id = get_jwt_identity()
        Session = get_session_factory()
        with Session() as s:
            user = s.query(User).filter_by(id=user_id).first()
            user_data = user.to_dict() if user else {'full_name': 'Clinic Administrator'}

        system_prompt = get_dental_expert_prompt('clinic_business', user_data, data.get('context'))
        if not Config.GROQ_API_KEY:
            return jsonify({
                'success': True,
                'answer': 'AI is not configured (set GROQ_API_KEY). Business advisor prompt is ready.',
                'expert_type': 'clinic_business',
            })

        answer = ask_with_system_prompt(system_prompt, [{'role': 'user', 'content': question}])
        return jsonify({'success': True, 'answer': answer, 'expert_type': 'clinic_business'})
    except Exception as e:
        logger.error(f"admin business ai: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@admin_bp.route('/seed-demo-data', methods=['POST'])
@admin_required
def seed_demo_data():
    try:
        from seed_sample_data import seed_sample_data
        from db.seeds.seed_front_desk import seed_front_desk_data
        from db import get_session_factory
        seed_sample_data()
        with get_session_factory()() as s:
            seed_front_desk_data(s, force=True)
        return jsonify({'success': True, 'message': 'Sample + front desk data seeded successfully.'})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
