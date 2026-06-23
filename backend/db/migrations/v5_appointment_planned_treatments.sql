-- Planned treatments and estimated chair time (from doctor next-visit plan)
ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS planned_treatments TEXT;

ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS estimated_duration_min INTEGER;
