-- ============================================================================
-- v2_multi_tenant.sql — Upgrade single-tenant HMS to Multi-Tenant SaaS
-- Run ONCE against the existing hospital_db PostgreSQL database.
-- Safe to run on an empty DB (CREATE TABLE IF NOT EXISTS pattern).
-- ============================================================================

BEGIN;

-- ── 1. TENANTS ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tenants (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    name              VARCHAR(200) NOT NULL,
    slug              VARCHAR(100) NOT NULL UNIQUE,
    license_number    VARCHAR(100),
    address           TEXT,
    phone             VARCHAR(20),
    email             VARCHAR(200),
    logo_url          VARCHAR(500),
    subscription_plan VARCHAR(50)  NOT NULL DEFAULT 'professional',
    is_active         BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_tenants_slug ON tenants(slug);

-- ── 2. ADD tenant_id TO USERS ────────────────────────────────────────────────
-- NULL = platform admin (system_admin). All hospital users have a tenant_id.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS ix_users_tenant_id ON users(tenant_id);

-- ── 3. DEPARTMENTS ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS departments (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id      UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name           VARCHAR(200) NOT NULL,
    code           VARCHAR(50),
    description    TEXT,
    head_doctor_id UUID        REFERENCES users(id) ON DELETE SET NULL,
    is_active      BOOLEAN     NOT NULL DEFAULT TRUE,
    is_custom      BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_departments_tenant_id ON departments(tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS ix_departments_tenant_name ON departments(tenant_id, name);

-- ── 4. SPECIALIZATIONS ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS specializations (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id     UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    department_id UUID        REFERENCES departments(id) ON DELETE CASCADE,
    name          VARCHAR(200) NOT NULL,
    is_active     BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_specializations_tenant_id ON specializations(tenant_id);
CREATE INDEX IF NOT EXISTS ix_specializations_dept_id   ON specializations(department_id);

-- ── 5. STAFF KYC ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS staff_kyc (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID        NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    tenant_id        UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    photo_url        VARCHAR(500),
    id_proof_url     VARCHAR(500),
    id_number        VARCHAR(100),
    id_type          VARCHAR(50),
    business_id      VARCHAR(100),
    business_name    VARCHAR(200),
    license_number   VARCHAR(100),
    license_url      VARCHAR(500),
    status           VARCHAR(20)  NOT NULL DEFAULT 'pending',
    rejection_reason TEXT,
    verified_by_id   UUID        REFERENCES users(id) ON DELETE SET NULL,
    verified_at      VARCHAR(50),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_staff_kyc_tenant_id ON staff_kyc(tenant_id);
CREATE INDEX IF NOT EXISTS ix_staff_kyc_status     ON staff_kyc(status);

-- ── 6. LAB REPORTS (comprehensive, replaces simple lab_requests for labs) ────
CREATE TABLE IF NOT EXISTS lab_reports (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    patient_id          UUID        NOT NULL REFERENCES users(id),
    doctor_id           UUID        REFERENCES users(id),
    lab_incharge_id     UUID        REFERENCES users(id),
    technician_id       UUID        REFERENCES users(id),
    sample_collected_by UUID        REFERENCES users(id),

    test_name           VARCHAR(200) NOT NULL,
    test_category       VARCHAR(100),
    test_code           VARCHAR(50),
    urgency             VARCHAR(20)  NOT NULL DEFAULT 'normal',
    status              VARCHAR(30)  NOT NULL DEFAULT 'pending',

    sample_type         VARCHAR(50),
    sample_collected_at VARCHAR(50),

    result_text         TEXT,
    result_values       JSONB,
    reference_range     VARCHAR(200),
    interpretation      VARCHAR(30),
    result_file_url     VARCHAR(500),

    report_date         DATE        NOT NULL DEFAULT CURRENT_DATE,
    completed_at        VARCHAR(50),
    notes               TEXT,

    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast date-wise retrieval (the primary lab access pattern)
CREATE INDEX IF NOT EXISTS ix_lab_reports_tenant_date   ON lab_reports(tenant_id, report_date DESC);
CREATE INDEX IF NOT EXISTS ix_lab_reports_patient_date  ON lab_reports(patient_id, report_date DESC);
CREATE INDEX IF NOT EXISTS ix_lab_reports_test_name     ON lab_reports(test_name);
CREATE INDEX IF NOT EXISTS ix_lab_reports_status        ON lab_reports(status);
CREATE INDEX IF NOT EXISTS ix_lab_reports_category      ON lab_reports(test_category);
CREATE INDEX IF NOT EXISTS ix_lab_reports_tech          ON lab_reports(technician_id);

-- ── 7. SEED DEFAULT TENANT (for existing single-tenant data) ─────────────────
-- Creates "MediCare+ Demo Hospital" as tenant id=00000000-0000-0000-0000-000000000001
-- and migrates all existing users (except system_admin) to it.

INSERT INTO tenants (id, name, slug, license_number, subscription_plan, is_active, created_at, updated_at)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'MediCare+ Demo Hospital',
    'medicare-demo',
    'HOSP-DEMO-001',
    'enterprise',
    TRUE,
    NOW(),
    NOW()
) ON CONFLICT (id) DO NOTHING;

-- Assign all non-system_admin users to the demo tenant
UPDATE users
SET tenant_id = '00000000-0000-0000-0000-000000000001'
WHERE tenant_id IS NULL
  AND role_id != (SELECT id FROM roles WHERE key = 'system_admin' LIMIT 1);

-- ── 8. SEED DEPARTMENTS FOR DEMO TENANT ──────────────────────────────────────
DO $$
DECLARE
    demo_tenant_id UUID := '00000000-0000-0000-0000-000000000001';
    dept_data TEXT[][] := ARRAY[
        ARRAY['Cardiology','CARD'],
        ARRAY['Neurology','NEURO'],
        ARRAY['Oncology','ONCO'],
        ARRAY['Pediatrics','PED'],
        ARRAY['Orthopedics','ORTHO'],
        ARRAY['Obstetrics & Gynecology','OBG'],
        ARRAY['Gastroenterology','GASTRO'],
        ARRAY['Pulmonology','PULM'],
        ARRAY['Nephrology','NEPH'],
        ARRAY['Endocrinology','ENDO'],
        ARRAY['Ophthalmology','OPHTH'],
        ARRAY['ENT (Otorhinolaryngology)','ENT'],
        ARRAY['Dermatology','DERM'],
        ARRAY['Psychiatry','PSY'],
        ARRAY['Emergency Medicine','EM'],
        ARRAY['Radiology','RAD'],
        ARRAY['Pathology & Laboratory','PATH'],
        ARRAY['Anesthesiology','ANES'],
        ARRAY['General Surgery','GS'],
        ARRAY['Urology','URO'],
        ARRAY['Rheumatology','RHEUM'],
        ARRAY['Hematology','HEM'],
        ARRAY['Immunology & Allergy','IMM'],
        ARRAY['Neonatology','NEO'],
        ARRAY['Geriatrics','GER'],
        ARRAY['Physiotherapy & Rehabilitation','PHYSIO'],
        ARRAY['Nutrition & Dietetics','NUTR'],
        ARRAY['Pharmacy','PHARM'],
        ARRAY['Nursing Administration','NRS'],
        ARRAY['Medical Records & Health Info','MR']
    ];
    dept TEXT[];
BEGIN
    FOREACH dept SLICE 1 IN ARRAY dept_data LOOP
        INSERT INTO departments (tenant_id, name, code, is_active, is_custom, created_at, updated_at)
        VALUES (demo_tenant_id, dept[1], dept[2], TRUE, FALSE, NOW(), NOW())
        ON CONFLICT (tenant_id, name) DO NOTHING;
    END LOOP;
END $$;

COMMIT;

-- ── POST-MIGRATION CHECKLIST ──────────────────────────────────────────────────
-- 1. Verify: SELECT count(*) FROM tenants;              → 1
-- 2. Verify: SELECT count(*) FROM departments;          → 30
-- 3. Verify: SELECT count(*) FROM users WHERE tenant_id IS NULL AND role_id != (SELECT id FROM roles WHERE key='system_admin');  → 0
-- 4. Add hospital_manager role via /api/hm/... endpoints
-- 5. Update MongoDB collections to include tenant_id via the seed script
