# =============================================================================
# Librairie ONS - Export du dump initial (schema + compte gerant)
# A executer sur votre machine APRES avoir cree le compte gerant.
# Le fichier setup.dump sera automatiquement inclus dans le livrable.
#
#   powershell -ExecutionPolicy Bypass -File scripts\exporter-setup.ps1
# =============================================================================

$ErrorActionPreference = 'Stop'
$Racine   = Split-Path -Parent $PSScriptRoot
$EnvFich  = Join-Path $Racine "backend\.env"
$SortDump = Join-Path $PSScriptRoot "setup.dump"
$PgDump   = "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe"

if (-not (Test-Path $PgDump))  { Write-Error "pg_dump introuvable."; exit 1 }
if (-not (Test-Path $EnvFich)) { Write-Error ".env introuvable."; exit 1 }

$config = @{}
Get-Content $EnvFich -Encoding UTF8 | ForEach-Object {
    if ($_ -match '^([A-Z_]+)=(.+)$') { $config[$Matches[1]] = $Matches[2].Trim('"').Trim("'") }
}
$pgHost = if ($config['PGHOST'])     { $config['PGHOST'] }     else { 'localhost' }
$pgPort = if ($config['PGPORT'])     { $config['PGPORT'] }     else { '5432' }
$pgUser = if ($config['PGUSER'])     { $config['PGUSER'] }     else { 'postgres' }
$pgPass = if ($config['PGPASSWORD']) { $config['PGPASSWORD'] } else { '' }
$pgBase = if ($config['PGDATABASE']) { $config['PGDATABASE'] } else { 'librairie' }

Write-Output "Export du dump initial depuis '$pgBase'..."
$env:PGPASSWORD = $pgPass

& $PgDump `
    "--host=$pgHost" `
    "--port=$pgPort" `
    "--username=$pgUser" `
    "--format=custom" `
    "--compress=9" `
    "--no-password" `
    "--file=$SortDump" `
    $pgBase

$env:PGPASSWORD = ''

if ($LASTEXITCODE -ne 0) { Write-Error "pg_dump a echoue."; exit 1 }

$taille = [math]::Round((Get-Item $SortDump).Length / 1KB, 0)
Write-Output "OK - $SortDump ($taille Ko)"
Write-Output ""
Write-Output "Vous pouvez maintenant relancer compiler-executable.ps1"
Write-Output "pour inclure ce dump dans le livrable."
