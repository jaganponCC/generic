-- v3_profile_schedule.sql — Add date_of_birth/emergency_contact to users, create doctor_schedules
-- Run: psql hospital_db < backend/db/migrations/v3_profile_schedule.sql

BEGIN;

-- ── 1. Users table additions ──────────────────────────────────────────────────

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS date_of_birth     DATE,
    ADD COLUMN IF NOT EXISTS emergency_contact  VARCHAR(100);

-- ── 2. Doctor schedules ───────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS doctor_schedules (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doctor_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day_of_week   VARCHAR(10) NOT NULL,
    start_time    VARCHAR(5)  NOT NULL,
    end_time      VARCHAR(5)  NOT NULL,
    slot_duration INTEGER     NOT NULL DEFAULT 30,
    is_available  BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_doctor_day_start UNIQUE (doctor_id, day_of_week, start_time)
);

CREATE INDEX IF NOT EXISTS ix_doctor_schedules_doctor_id ON doctor_schedules(doctor_id);

COMMIT;

-- ── Verify ────────────────────────────────────────────────────────────────────
-- SELECT column_name FROM information_schema.columns WHERE table_name='users' AND column_name IN ('date_of_birth','emergency_contact');
-- SELECT count(*) FROM doctor_schedules;
