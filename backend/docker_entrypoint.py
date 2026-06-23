#!/usr/bin/env python3
"""Wait for Postgres, apply schema migrations, seed, then start gunicorn."""
import os
import sys
import time


def bootstrap_db() -> None:
    from db import init_db, get_session_factory
    from db.seeds.seed_roles import seed_roles_and_permissions
    from db.seeds.seed_admin import seed_default_admin
    from db.seeds.seed_demo_users import seed_demo_users
    from db.seeds.seed_front_desk import seed_front_desk_data
    from db.seeds.seed_doctor import seed_doctor_data
    from db.seeds.normalize_dental_data import normalize_dental_demo_data
    from services.inventory_service import seed_dental_inventory
    from services.audit_service import seed_demo_audit_logs

    init_db()
    session = get_session_factory()()
    try:
        seed_roles_and_permissions(session)
        seed_default_admin(session)
        seed_demo_users(session)
        seed_front_desk_data(session)
        seed_doctor_data(session)
        normalize_dental_demo_data(session)
        seed_dental_inventory(session)
        seed_demo_audit_logs(session)
        session.commit()
    finally:
        session.close()


def main() -> None:
    last_err = None
    for attempt in range(1, 8):
        try:
            bootstrap_db()
            print('Database schema + seeds OK')
            break
        except Exception as exc:
            last_err = exc
            print(f'DB init attempt {attempt}/7 failed: {exc}', file=sys.stderr)
            if attempt >= 7:
                sys.exit(1)
            time.sleep(2)
    else:
        print(f'DB init failed: {last_err}', file=sys.stderr)
        sys.exit(1)

    os.execvp(
        'gunicorn',
        [
            'gunicorn', '-w', '1', '--threads', '8', '-k', 'gthread',
            '-b', '0.0.0.0:5000', '--timeout', '120', 'app:app',
        ],
    )


if __name__ == '__main__':
    main()
