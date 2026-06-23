# Khincha Dental Centre — Setup & Configuration

Complete guide for **local development**, **Docker**, **seed data**, **voice (STT/TTS)**, and **production**.

**Production:** this project is intended to run in **Docker only**. Use Docker Compose builds for real deployments (same topology as documented below—`postgres`, `backend`, `frontend` behind nginx).

| Document | Use when |
|----------|----------|
| **setup.md** (this file) | Install, configure, seeds, voice stack |
| [update_system.md](update_system.md) | Move DB + uploads to another server |
| [credentials](credentials) | Demo login emails/passwords |

**App URL (Docker):** http://127.0.0.1:3001/login  
**API:** http://127.0.0.1:5000/api

---

## 1. Prerequisites

| Item | Version / notes |
|------|-----------------|
| Docker Desktop | Windows / macOS (includes Compose) |
| Git | Clone or copy repo |
| RAM | 8 GB+ recommended (Whisper + optional torch) |
| Ports | `3001` web, `5000` API, `5432` Postgres (optional host access) |

**Local Python (without Docker):** Python 3.10+, Node 20+ for frontend dev, PostgreSQL 15.

---

## 2. Quick start (Docker — recommended)

```powershell
cd D:\Projects\dental
copy backend\.env.example backend\.env
# Edit backend\.env — secrets below

docker compose up -d --build
```

Open http://127.0.0.1:3001/login — use accounts from `credentials`.

Backend on first start:

1. Creates PostgreSQL tables (`init_db`)
2. Runs all seed scripts (idempotent)
3. Normalizes dental demo labels

Check logs:

```powershell
docker compose logs backend --tail 40
```

Expect: `PostgreSQL: initialized + seeded`

---

## 3. Environment configuration (`backend/.env`)

Copy from `backend/.env.example`.

### Required (all environments)

| Variable | Purpose | Example |
|----------|---------|---------|
| `FLASK_SECRET_KEY` | Flask sessions | Long random string |
| `JWT_SECRET_KEY` | Login tokens | Different random string |
| `JWT_ACCESS_TOKEN_EXPIRES` | Token TTL (seconds) | `86400` |

Docker sets `DATABASE_URL` via Compose — do not point at `localhost` inside the backend container; use `postgres` host.

### Optional — AI chat (doctor expert, tasks)

| Variable | Purpose |
|----------|---------|
| `GROQ_API_KEY` | LLM via Groq |
| `GROQ_MODEL` | e.g. `llama-3.3-70b-versatile` |

### Optional — Cloud voice fallback (after local STT/TTS)

| Variable | Purpose |
|----------|---------|
| `SARVAM_API_KEY` | Sarvam STT/TTS/translate when local fails |
| `SARVAM_BASE_URL` | `https://api.sarvam.ai` |
| `SARVAM_MODEL` | Chat model for WhatsApp voice bot |

### Voice — local first (required packages in `requirements.txt`)

| Variable | Default | Purpose |
|----------|---------|---------|
| `VOICE_PREFER_LOCAL` | `true` | Use faster-whisper + kokoro before cloud |
| `VOICE_STT_FALLBACK` | `sarvam,groq` | Order after local STT fails |
| `VOICE_TTS_FALLBACK` | `sarvam` | Order after local TTS fails |
| `LOCAL_WHISPER_MODEL` | `base` | Whisper size: `tiny`, `base`, `small` |
| `LOCAL_WHISPER_DEVICE` | `cpu` | `cpu` or `cuda` |
| `LOCAL_WHISPER_COMPUTE_TYPE` | `int8` | CPU quantization |
| `LOCAL_KOKORO_MODEL` | `models/voice/kokoro-v1.0.onnx` | TTS weights |
| `LOCAL_KOKORO_VOICES` | `models/voice/voices-v1.0.bin` | Voice pack |
| `LOCAL_KOKORO_VOICE` | `af_sarah` | Default voice id |
| `LOCAL_KOKORO_SPEED` | `1.0` | Speech rate |

**Install voice libraries (local dev / AIML env):**

```bash
cd backend
pip install -r requirements.txt
python scripts/check_voice_deps.py
```

**Kokoro model files** — download into `backend/models/voice/`:

- [kokoro-v1.0.onnx](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx)
- [voices-v1.0.bin](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin)

See `backend/models/voice/README.md`.

**STT/TTS routing:** All features use `services/voice_provider.py`:

1. **STT:** `faster-whisper` → Sarvam (if key) → Groq Whisper  
2. **TTS:** `kokoro-onnx` → Sarvam (if key)

Used by: patient voice booking, nurse transcribe, Twilio voice stream, voice booking service.

### Optional — WhatsApp / Twilio

| Variable | Purpose |
|----------|---------|
| `WHATSAPP_TOKEN` | Meta Cloud API |
| `PHONE_NUMBER_ID` | WhatsApp phone |
| `VERIFY_TOKEN` | Webhook verify |

---

## 4. Seed data (automatic on startup)

Seeds run from `backend/app.py` after `init_db()`. Safe to re-run; demo users/passwords refresh from `seed_demo_users`.

| Order | Script | What it creates |
|-------|--------|-----------------|
| 1 | `db/seeds/seed_roles.py` | 11 roles + permissions (clinic admin, manager, dentist, assistants, lab, pharmacy, front desk, patient, vendor) |
| 2 | `db/seeds/seed_admin.py` | Default platform admin if missing |
| 3 | `db/seeds/seed_demo_users.py` | **All demo logins** — see `credentials` |
| 4 | `db/seeds/seed_front_desk.py` | OPD patients, today’s appointments, queue, billing config, OPD chair roster, consultation fees |
| 5 | `db/seeds/seed_doctor.py` | Consultations, prescriptions, lab orders, schedules, handoffs (per dentist) |
| 6 | `db/seeds/normalize_dental_data.py` | Fixes legacy hospital labels → dental terminology |

### Demo users (passwords reset when seed runs)

| Role | Email | Password |
|------|-------|----------|
| Clinic Admin (Chief Dentist) | `admin@hospital.com` | `admin123` |
| Clinic Manager | `manager@hospital.com` | `manager123` |
| Dentists | `doctor@hospital.com`, `doctor2@`…`doctor4@` | `doctor123` |
| Front Desk | `frontdesk@hospital.com` | `frontdesk123` |
| Patient | `patient@hospital.com` | `patient123` |
| … | See `credentials` | … |

Chief admin (`admin@hospital.com`) has a **doctor profile** and appears in OPD chairs / doctor lists.

### Manual seed commands

```powershell
# Re-apply demo user passwords only
docker exec hospital_backend python db/seeds/seed_demo_users.py

# Rebuild front desk today queue/appointments (destructive for today’s FD data)
docker exec hospital_backend python db/seeds/seed_front_desk.py --force

# Rebuild doctor demo charts
docker exec hospital_backend python db/seeds/seed_doctor.py --force

# Fix dental labels in DB
docker exec hospital_backend python -c "from db import init_db,get_session_factory; from db.seeds.normalize_dental_data import normalize_dental_demo_data; init_db(); s=get_session_factory()(); normalize_dental_demo_data(s); s.commit(); print('done')"
```

### System settings created by seeds

| Key | Purpose |
|-----|---------|
| `billing_config` | Treatment prices, doctor fees, lab rates |
| `opd_chair_config` | Chair count + dentist roster |
| `opd_doctor_attendance` | Front desk on-duty toggles |
| `front_desk_demo_seeded` | Marker — skips heavy re-seed unless `--force` |
| `doctor_demo_seeded` | Marker for doctor seed |

---

## 5. Local development (without Docker)

### 5.1 PostgreSQL

Create database `hospital_db`, user/password matching `.env`:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/hospital_db
FLASK_ENV=development
FLASK_DEBUG=True
```

### 5.2 Backend

```powershell
cd backend
pip install -r requirements.txt
python scripts/check_voice_deps.py
python app.py
```

API: http://127.0.0.1:5000

### 5.3 Frontend (dev server)

```powershell
cd frontend
npm install
npm run dev
```

Use the URL Vite prints (often http://localhost:5173). For production-like testing, use Docker on port **3001** instead.

---

## 6. Production configuration

### 6.1 Docker Compose changes

1. **Secrets** — strong `FLASK_SECRET_KEY`, `JWT_SECRET_KEY`; change Postgres password in `docker-compose.yml`:

```yaml
environment:
  POSTGRES_PASSWORD: <strong-password>
```

And `DATABASE_URL` in backend service accordingly.

2. **No debug** — `FLASK_ENV=production`, `FLASK_DEBUG=False` (already set in compose for backend).

3. **HTTPS** — put nginx/Caddy/Traefik in front of port 3001; do not expose 5000 publicly.

4. **Volumes** (persist data):

| Host path | Container | Data |
|-----------|-----------|------|
| `postgres_data` volume | Postgres | All clinic DB |
| `./backend/uploads` | `/app/uploads` | Files, TTS cache |
| `./backend/models/voice` | `/app/models/voice` | Kokoro ONNX files |
| `./backend/logs` | `/app/logs` | Application logs |

5. **Backups** — weekly:

```powershell
.\scripts\export_full_backup.ps1
```

See [update_system.md](update_system.md).

### 6.2 Production checklist

- [ ] Unique JWT/Flask secrets  
- [ ] Postgres password not `postgres`  
- [ ] `GROQ_API_KEY` / `SARVAM_API_KEY` only if cloud features needed  
- [ ] Kokoro model files on server under `backend/models/voice/`  
- [ ] `pip install -r requirements.txt` in image (Dockerfile)  
- [ ] Firewall: only 443 (and 22 admin) public  
- [ ] `credentials` not deployed to public servers  

### 6.3 Resource notes

| Component | CPU RAM hint |
|-----------|----------------|
| faster-whisper `base` int8 | ~1–2 GB on first STT |
| kokoro-onnx | ~300 MB model file |
| torch (optional) | Large; faster-whisper works CPU-only without GPU |

---

## 7. Verify installation

```powershell
docker compose ps
curl http://127.0.0.1:3001/api/health
docker exec hospital_backend python scripts/check_voice_deps.py
```

Login: `frontdesk@hospital.com` / `frontdesk123` — check dashboard chairs, queue, appointments.

---

## 8. Project layout

```
dental/
├── backend/
│   ├── app.py                 # Entry + auto-seed
│   ├── requirements.txt       # Includes faster-whisper, kokoro-onnx, …
│   ├── .env                   # Secrets (not in git)
│   ├── db/seeds/              # Seed scripts
│   ├── models/voice/          # Kokoro ONNX (download separately)
│   ├── services/
│   │   ├── voice_provider.py  # STT/TTS router (use this)
│   │   ├── local_voice_service.py
│   │   └── sarvam_service.py  # Cloud fallback + LLM chat
│   └── uploads/
├── frontend/
├── docker-compose.yml
├── scripts/
│   ├── export_full_backup.ps1
│   ├── import_full_backup.ps1
│   └── check_voice_deps.py
├── setup.md
├── update_system.md
└── credentials
```

---

## 9. Troubleshooting

| Issue | Fix |
|-------|-----|
| Port 3001 in use | Change frontend ports in `docker-compose.yml` |
| Login → immediate logout | Hard refresh; check backend logs for 500 on `/dashboard-overview` |
| STT always fails | `pip install faster-whisper`; run `check_voice_deps.py` |
| TTS always fails | Add Kokoro files to `backend/models/voice/` or set `SARVAM_API_KEY` |
| Chief dentist missing from chairs | Restart backend; run `seed_front_desk.py` |
| Reset everything | `docker compose down -v` then `up -d --build` (deletes DB) |

---

## 10. Related docs

- [README.md](README.md) — product overview  
- [.github/agents/11-local-voice-offline-agent.md](.github/agents/11-local-voice-offline-agent.md) — offline voice agent rules  
- [update_system.md](update_system.md) — migrate to another machine  
