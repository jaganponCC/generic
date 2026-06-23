-- OPD visit category: clinical patient vs general visitor vs sales rep
ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS visit_category VARCHAR(40) NOT NULL DEFAULT 'clinical';

CREATE INDEX IF NOT EXISTS ix_appt_visit_category ON appointments (visit_category);
