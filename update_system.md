# Update & migrate Khincha Dental to another system

Move the running clinic (database + uploads + config) to a new server, or update an existing deployment without losing data.

**Fresh install (no migration):** use [setup.md](setup.md) only.

---

## Part A — Export from the OLD system

### 1. Start Docker

```powershell
cd D:\Projects\dental
docker compose up -d
docker compose ps
```

Postgres must be **healthy**.

### 2. Create full backup

```powershell
.\scripts\export_full_backup.ps1
```

Creates:

```
backups/export_YYYYMMDD_HHMMSS/
├── hospital_db_full.sql
├── hospital_db_full.dump
├── uploads/
├── backend.env.reference
└── manifest.json

backups/latest/    ← copy of newest export
```

### 3. Copy to new machine

- Folder `backups/export_*` or `backups/latest`
- Full `dental` repo (or git clone + backup folder)
- `backend/models/voice/` (Kokoro ONNX files — not in git)
- Note: `credentials` for team logins (keep private)

---

## Part B — Install on the NEW system

Follow [setup.md](setup.md) sections 1–3:

1. Install Docker  
2. Clone/copy project  
3. `copy backend\.env.example backend\.env` — merge secrets from `backend.env.reference` in backup  

**Voice on new server:**

```powershell
# Place Kokoro files in backend\models\voice\
pip install -r backend\requirements.txt
docker exec hospital_backend python scripts/check_voice_deps.py
```

Ensure `docker-compose.yml` mounts:

- `./backend/uploads:/app/uploads`
- `./backend/models/voice:/app/models/voice`

---

## Part C — Restore database & files

```powershell
docker compose up -d postgres
# wait until healthy
.\scripts\import_full_backup.ps1
# or: .\scripts\import_full_backup.ps1 -BackupDir "backups\export_20260522_120000"

docker compose up -d --build
```

Open http://127.0.0.1:3001/login — data should match the old system.

---

## Part D — Update code on SAME machine (keep data)

1. **Backup first:** `.\scripts\export_full_backup.ps1`  
2. Pull/copy new code  
3. Rebuild:

```powershell
docker compose build backend frontend
docker compose up -d
```

4. If release notes mention Alembic:

```powershell
docker exec hospital_backend alembic upgrade head
```

**Do not run** `docker compose down -v` unless you intend to wipe the database.

### After voice stack update

New dependencies are in `backend/requirements.txt` (`faster-whisper`, `kokoro-onnx`, etc.). Rebuild backend image:

```powershell
docker compose build backend
docker compose up -d backend
docker exec hospital_backend python scripts/check_voice_deps.py
```

STT/TTS order is configured in `backend/.env` (`VOICE_PREFER_LOCAL`, fallbacks). See [setup.md](setup.md) §3.

---

## Part E — Seed data reference (post-restore)

After a **restore**, you normally **do not** re-seed. Demo seeds only apply on empty DB at first `app.py` startup.

| Script | When to run manually |
|--------|----------------------|
| `seed_demo_users.py` | Reset all demo passwords |
| `seed_front_desk.py --force` | Rebuild today's OPD queue/appointments |
| `seed_doctor.py --force` | Rebuild doctor demo clinical data |
| `normalize_dental_data.py` | Fix old hospital labels in DB |

Full table: [setup.md](setup.md) §4.

---

## Part F — Production migration checklist

- [ ] Export backup from old production  
- [ ] Copy `uploads/`, DB dump, `models/voice/`, `.env` secrets  
- [ ] New server: strong Postgres password + JWT secrets  
- [ ] Restore import script succeeded  
- [ ] `check_voice_deps.py` passes  
- [ ] Login + front desk + admin dashboards verified  
- [ ] Schedule weekly `export_full_backup.ps1`  

---

## Manual SQL restore

```powershell
docker exec hospital_postgres psql -U postgres -d postgres -c "DROP DATABASE IF EXISTS hospital_db;"
docker exec hospital_postgres psql -U postgres -d postgres -c "CREATE DATABASE hospital_db;"
Get-Content backups\latest\hospital_db_full.sql -Raw | docker exec -i hospital_postgres psql -U postgres -d hospital_db
```

Then `docker compose up -d`.

---

## Troubleshooting

| Issue | Action |
|-------|--------|
| Restore errors | Stop backend; drop/recreate DB; re-run import |
| Empty data after restore | Import failed; check logs — avoid `down -v` |
| Voice broken on new server | Install Kokoro files; rebuild backend image |
| JWT invalid after migrate | Copy same `JWT_SECRET_KEY` from old `.env` or re-login all users |

See also [setup.md](setup.md) §9.
