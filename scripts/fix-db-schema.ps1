# Re-apply dental clinic DB patches (safe to run multiple times)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$sql = Join-Path $root "backend\db\migrations\v6_inventory_vendor_audit.sql"
Write-Host "Applying $sql ..."
Get-Content $sql | docker exec -i hospital_postgres psql -U postgres -d hospital_db
Write-Host "Restarting backend..."
docker compose -f (Join-Path $root "docker-compose.yml") restart backend
Write-Host "Done. Hard-refresh browser: Ctrl+Shift+R on http://localhost:3001/admin-dashboard"
