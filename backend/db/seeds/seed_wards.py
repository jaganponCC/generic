"""
db/seeds/seed_wards.py
Creates default ward rows. No-op if wards already exist.
"""

import uuid
from db.models.ward import Ward

DEFAULTS = [
    dict(name='General Ward',  ward_code='WARD_GEN', total_beds=20, bed_rate_per_day=800.0,  nurse_rate_per_day=400.0),
    dict(name='Ward A',        ward_code='WARD_A',   total_beds=10, bed_rate_per_day=1000.0, nurse_rate_per_day=500.0),
    dict(name='Ward B',        ward_code='WARD_B',   total_beds=10, bed_rate_per_day=1000.0, nurse_rate_per_day=500.0),
    dict(name='ICU',           ward_code='ICU',      total_beds=6,  bed_rate_per_day=4000.0, nurse_rate_per_day=2000.0),
    dict(name='Pediatrics',    ward_code='PEDS',     total_beds=8,  bed_rate_per_day=1200.0, nurse_rate_per_day=600.0),
    dict(name='Emergency',     ward_code='EMRG',     total_beds=4,  bed_rate_per_day=2000.0, nurse_rate_per_day=800.0),
    dict(name='Maternity',     ward_code='MAT',      total_beds=6,  bed_rate_per_day=1500.0, nurse_rate_per_day=700.0),
]


def seed_wards(session):
    if session.query(Ward).count() > 0:
        return
    for w in DEFAULTS:
        session.add(Ward(id=uuid.uuid4(), **w))
    session.commit()
    print(f'  Wards seeded: {len(DEFAULTS)} wards')
