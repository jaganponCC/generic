-- Columns expected by PatientProfile ORM but missing on legacy patient_profiles DDL
ALTER TABLE patient_profiles ADD COLUMN IF NOT EXISTS clinical_flags TEXT;
ALTER TABLE patient_profiles ADD COLUMN IF NOT EXISTS acuity_level VARCHAR(20);
ALTER TABLE patient_profiles ADD COLUMN IF NOT EXISTS current_admission_id UUID;

UPDATE patient_profiles SET clinical_flags = '{}' WHERE clinical_flags IS NULL;
