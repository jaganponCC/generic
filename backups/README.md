# Database & file backups

This folder holds **exports** created by the migration scripts. It is empty until you run an export.

## Create a full backup (source machine)

```powershell
# From repo root, Docker running
.\scripts\export_full_backup.ps1
```

Output: `backups/export_YYYYMMDD_HHMMSS/` and `backups/latest/`.

## Restore on another machine

See [update_system.md](../update_system.md).

```powershell
.\scripts\import_full_backup.ps1 -BackupDir "backups\latest"
```

## Files in each export

| File | Description |
|------|-------------|
| `hospital_db_full.sql` | PostgreSQL plain SQL dump |
| `hospital_db_full.dump` | PostgreSQL custom format (pg_restore) |
| `uploads/` | Backend user uploads |
| `backend.env.reference` | Copy of secrets file (optional) |
| `manifest.json` | Export metadata |

Large `.sql` / `.dump` files are gitignored; copy them via USB, SCP, or zip when moving servers.
