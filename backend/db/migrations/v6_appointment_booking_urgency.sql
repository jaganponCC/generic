-- Casual vs urgent intent at booking time (separate from queue emergency priority)
ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS booking_urgency VARCHAR(20) NOT NULL DEFAULT 'casual';

CREATE INDEX IF NOT EXISTS ix_appt_booking_urgency ON appointments (booking_urgency);
