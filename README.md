# Khincha Dental Centre — Clinic Management

AI-powered **dental clinic** management: appointments, treatment planning, billing, dental lab/imaging, inventory, and multilingual patient booking.

## Features

1. **Dental consultations** — Diagnosis, treatment, teeth affected (FDI), next steps (not generic hospital SOAP).
2. **Treatment catalog & pricing** — Admin-managed procedure costs; doctors select treatments at chair-side.
3. **Front desk & OPD queue** — Book, check-in, billing, patient contact.
4. **Dentist dashboard** — Patients, consultations, prescriptions, lab orders, treatment planning.
5. **Dental expert AI** — Senior dentist, surgeon, consultant, and clinic business advisor personas.
6. **Clinic manager** — Staff, departments, revenue and operations KPIs.
7. **Procurement & inventory** — Dental supplies and vendor workflow.
8. **WhatsApp booking** — Conversational appointment booking (dental services).
9. **Real-time notifications** — Socket.IO across roles.

## Roles

| Role | Purpose |
|------|---------|
| Clinic Administrator | Users, billing config, vendors, treatment prices |
| Clinic Manager | Operations, staff, financial overview |
| Dentist | Clinical care, treatment plans, lab requests |
| Dental Assistant | Chair-side support (optional) |
| Front Desk | Appointments, billing, queue |
| Dental Lab | Imaging & prosthetic cases |
| Dispensary | Medication inventory (optional) |
| Patient | Portal for own appointments & bills |
| Vendor | Dental supply procurement |

## Dental product API

- `GET /api/public/dental-catalog` — departments, specializations, treatments, expert personas
- `POST /api/doctor/ai/expert` — consult clinical/business expert (`expert_type`: `dental_doctor`, `dental_surgeon`, `dental_consultant`, `clinic_business`)

## Tech stack

* **Frontend:** React, Vite, Material UI
* **Backend:** Python / Flask, PostgreSQL, Socket.IO
* **AI:** Groq (optional), Sarvam (voice), offline STT/TTS (`faster-whisper` + `kokoro-onnx`)

## Quick start (Docker)

```bash
cp backend/.env.example backend/.env
docker compose up -d --build
```

Open the app URL from compose (e.g. http://127.0.0.1:3001/login). See `credentials` for demo logins.

**Full setup, seeds, production:** [setup.md](setup.md) · **Migrate server:** [update_system.md](update_system.md)

### Production

**Production deployments use Docker only.** Build and run the stack with Docker Compose (`frontend` nginx image, `backend`, `postgres`); do not treat bare-metal installs as the supported production topology. Tune env files and Compose overrides for each environment; API paths (`VITE_API_BASE`, etc.) are resolved for container networking.

### Offline voice (local STT/TTS)

```bash
pip install faster-whisper kokoro-onnx soundfile sounddevice numpy onnxruntime
```

Download Kokoro model files into `backend/models/voice/` — see `backend/models/voice/README.md`. Agent rules: [.github/agents/11-local-voice-offline-agent.md](.github/agents/11-local-voice-offline-agent.md).

## Out of scope

Inpatient wards, ICU, hospital specialties (cardiology, etc.), and generic pathology lab panels are **not** part of this product.
