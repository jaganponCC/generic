"""Audit log helpers."""

from __future__ import annotations

import uuid
import logging

from db.models.audit_log import AuditLog

logger = logging.getLogger(__name__)


def log_action(
    session,
    action: str,
    target_type: str = None,
    target_id: str = None,
    performed_by=None,
    performed_by_role: str = None,
    details: dict = None,
    ip_address: str = None,
) -> AuditLog:
    row = AuditLog(
        id=uuid.uuid4(),
        action=action,
        target_type=target_type,
        target_id=str(target_id) if target_id else None,
        performed_by=performed_by,
        performed_by_role=performed_by_role,
        details=details or {},
        ip_address=ip_address,
    )
    session.add(row)
    return row


def seed_demo_audit_logs(session) -> int:
    """Sample audit entries when table is empty."""
    if session.query(AuditLog).count() > 0:
        return 0
    from db.models.user import User
    from db.models.role import Role

    admin = (
        session.query(User)
        .join(Role)
        .filter(Role.key == 'system_admin', User.is_active == True)
        .first()
    )
    aid = admin.id if admin else None
    samples = [
        ('login', 'user', 'admin', 'Clinic admin signed in'),
        ('create', 'appointment', None, 'Front desk booked OPD appointment'),
        ('update', 'billing_config', None, 'Treatment catalog updated'),
        ('create', 'vendor', None, 'New supply vendor registered'),
        ('consume', 'inventory', 'crown-zirconia-unit', 'Stock used for crown procedure'),
        ('approve', 'vendor', None, 'Vendor account approved'),
    ]
    for action, ttype, tid, note in samples:
        log_action(
            session,
            action=action,
            target_type=ttype,
            target_id=tid,
            performed_by=aid,
            performed_by_role='system_admin',
            details={'note': note},
        )
    return len(samples)
