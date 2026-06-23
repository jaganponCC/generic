# db/__init__.py — Database engine, session factory, and initialization

import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session

from db.config import get_database_url, get_engine_options
from db.base import Base

logger = logging.getLogger(__name__)

# Module-level singletons (initialized on first call)
_engine = None
_SessionLocal = None


def get_engine():
    """Create or return the singleton SQLAlchemy engine."""
    global _engine
    if _engine is None:
        url = get_database_url()
        opts = get_engine_options()
        _engine = create_engine(url, **opts)
        logger.info(f"PostgreSQL engine created — {url.split('@')[-1] if '@' in url else url}")
    return _engine


def get_session_factory() -> sessionmaker:
    """Return the session factory (creates one if needed)."""
    global _SessionLocal
    if _SessionLocal is None:
        _SessionLocal = sessionmaker(bind=get_engine(), autocommit=False, autoflush=False)
    return _SessionLocal


def get_db() -> Session:
    """Yield a database session for request-scoped usage (Flask)."""
    factory = get_session_factory()
    session = factory()
    try:
        yield session
    finally:
        session.close()


def init_db():
    """Create all tables from registered models. Call once at startup."""
    # Import all models so Base.metadata knows about them
    import db.models  # noqa: F401
    engine = get_engine()
    Base.metadata.create_all(bind=engine)
    _apply_schema_patches(engine)
    _verify_critical_columns(engine)
    logger.info("PostgreSQL tables created/verified")


def _verify_critical_columns(engine):
    """Re-apply v6 if columns are still missing (e.g. first boot before Postgres was ready)."""
    from pathlib import Path
    from sqlalchemy import inspect, text

    try:
        insp = inspect(engine)
        inv = {c['name'] for c in insp.get_columns('inventory_items')}
        ven = {c['name'] for c in insp.get_columns('vendor_profiles')}
    except Exception as exc:
        logger.warning('Schema verify skipped: %s', exc)
        return

    missing = []
    if 'is_active' not in inv:
        missing.append('inventory_items.is_active')
    if 'contact_name' not in ven:
        missing.append('vendor_profiles.contact_name')
    if 'gst_number' not in ven:
        missing.append('vendor_profiles.gst_number')

    try:
        appt_cols = {c['name'] for c in insp.get_columns('appointments')}
        if 'booking_urgency' not in appt_cols:
            missing.append('appointments.booking_urgency')
    except Exception:
        pass

    try:
        pp_cols = {c['name'] for c in insp.get_columns('patient_profiles')}
        if 'clinical_flags' not in pp_cols:
            missing.append('patient_profiles.clinical_flags')
    except Exception:
        pass

    if not missing:
        return

    migrations_dir = Path(__file__).parent / 'migrations'
    logger.warning('Missing columns %s — re-applying SQL migrations', missing)
    patches = []
    if any(x.startswith('inventory_items.') or x.startswith('vendor_profiles.') for x in missing):
        patches.append(migrations_dir / 'v6_inventory_vendor_audit.sql')
    if any(x == 'appointments.booking_urgency' for x in missing):
        patches.append(migrations_dir / 'v6_appointment_booking_urgency.sql')
    if any(x == 'patient_profiles.clinical_flags' for x in missing):
        patches.append(migrations_dir / 'v7_patient_profile_columns.sql')
    for patch in patches:
        if patch.is_file():
            with engine.begin() as conn:
                conn.execute(text(patch.read_text(encoding='utf-8')))


def _apply_schema_patches(engine):
    """Lightweight migrations for columns added after initial deploy."""
    from pathlib import Path
    from sqlalchemy import text

    migrations_dir = Path(__file__).parent / 'migrations'
    for name in (
        'v4_appointment_visit_category.sql',
        'v5_appointment_planned_treatments.sql',
        'v6_appointment_booking_urgency.sql',
        'v6_inventory_vendor_audit.sql',
        'v7_patient_profile_columns.sql',
    ):
        patch = migrations_dir / name
        if not patch.is_file():
            continue
        try:
            with engine.begin() as conn:
                conn.execute(text(patch.read_text(encoding='utf-8')))
            logger.info("Applied migration %s", patch.name)
        except Exception as exc:
            logger.warning("Migration %s skipped or partial: %s", patch.name, exc)
