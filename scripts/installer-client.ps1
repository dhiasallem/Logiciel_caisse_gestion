# =============================================================================
# Librairie ONS - Installation complete sur le PC du client
# A executer UNE SEULE FOIS en administrateur depuis le dossier livraison/
#
#   powershell -ExecutionPolicy Bypass -File scripts\installer-client.ps1
# =============================================================================

$ErrorActionPreference = 'Stop'
$Dossier   = Split-Path -Parent $PSScriptRoot   # dossier livraison/
$EnvFich   = Join-Path $Dossier ".env"
$ExeApp    = Join-Path $Dossier "librairie-ons.exe"
$PsqlExe   = "C:\Program Files\PostgreSQL\18\bin\psql.exe"
$PgDump    = "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe"

Write-Output ""
Write-Output "================================================"
Write-Output "  Installation - Librairie ONS"
Write-Output "================================================"
Write-Output ""

# ── Verifications prealables ─────────────────────────────────────────────────
if (-not (Test-Path $ExeApp)) {
    Write-Error "librairie-ons.exe introuvable. Assurez-vous d'etre dans le bon dossier."
    exit 1
}
if (-not (Test-Path $PsqlExe)) {
    Write-Error "PostgreSQL 18 introuvable. Installez-le depuis https://www.postgresql.org/download/"
    exit 1
}
if (-not (Test-Path $EnvFich)) {
    Write-Error "Fichier .env introuvable dans $Dossier"
    exit 1
}

# Lire la config
$config = @{}
Get-Content $EnvFich -Encoding UTF8 | ForEach-Object {
    if ($_ -match '^([A-Z_]+)=(.+)$') { $config[$Matches[1]] = $Matches[2].Trim('"').Trim("'") }
}
$pgHost = if ($config['PGHOST'])     { $config['PGHOST'] }     else { 'localhost' }
$pgPort = if ($config['PGPORT'])     { $config['PGPORT'] }     else { '5432' }
$pgUser = if ($config['PGUSER'])     { $config['PGUSER'] }     else { 'postgres' }
$pgPass = if ($config['PGPASSWORD']) { $config['PGPASSWORD'] } else { '' }
$pgBase = if ($config['PGDATABASE']) { $config['PGDATABASE'] } else { 'librairie' }

# Verifier la connexion PostgreSQL
$env:PGPASSWORD = $pgPass
Write-Output "[1/4] Connexion a PostgreSQL..."
& $PsqlExe "--host=$pgHost" "--port=$pgPort" "--username=$pgUser" --no-password `
    --command="SELECT 1;" postgres 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    $env:PGPASSWORD = ''
    Write-Error "Impossible de se connecter a PostgreSQL. Verifiez le mot de passe dans .env"
    exit 1
}
Write-Output "      OK"

# ── Creation de la base et du schema ─────────────────────────────────────────
Write-Output "[2/4] Creation de la base de donnees '$pgBase'..."

$basesExist = & $PsqlExe "--host=$pgHost" "--port=$pgPort" "--username=$pgUser" --no-password `
    --tuples-only --command="SELECT 1 FROM pg_database WHERE datname='$pgBase';" postgres 2>$null
if ($basesExist -match '1') {
    Write-Output "      La base '$pgBase' existe deja - ignoree."
} else {
    & $PsqlExe "--host=$pgHost" "--port=$pgPort" "--username=$pgUser" --no-password `
        "--command=CREATE DATABASE $pgBase;" postgres
    Write-Output "      Base '$pgBase' creee."
}

# Restaurer le dump initial s'il existe
$dumpInitial = Join-Path $PSScriptRoot "setup.dump"
if (Test-Path $dumpInitial) {
    Write-Output "      Restauration du schema et donnees initiales..."
    $pgRestoreExe = Join-Path (Split-Path $PsqlExe) "pg_restore.exe"
    & $pgRestoreExe "--host=$pgHost" "--port=$pgPort" "--username=$pgUser" `
        --no-password "--dbname=$pgBase" $dumpInitial 2>$null
    Write-Output "      OK - schema et compte gerant importes."
} else {
    Write-Output "      ATTENTION : aucun fichier setup.dump trouve."
    Write-Output "      Vous devez importer le schema manuellement."
}

$env:PGPASSWORD = ''

# ── Demarrage automatique ─────────────────────────────────────────────────────
Write-Output "[3/4] Installation du demarrage automatique..."
$scriptDemarrage = Join-Path $PSScriptRoot "installer-demarrage-exe.ps1"
if (Test-Path $scriptDemarrage) {
    & powershell -ExecutionPolicy Bypass -File $scriptDemarrage
} else {
    Write-Output "      ATTENTION : installer-demarrage-exe.ps1 introuvable."
}

# ── Sauvegarde automatique ────────────────────────────────────────────────────
Write-Output "[4/4] Installation de la sauvegarde automatique..."
$scriptSauvegarde = Join-Path $PSScriptRoot "installer-sauvegarde.ps1"
if (Test-Path $scriptSauvegarde) {
    & powershell -ExecutionPolicy Bypass -File $scriptSauvegarde
} else {
    Write-Output "      ATTENTION : installer-sauvegarde.ps1 introuvable."
}

Write-Output ""
Write-Output "================================================"
Write-Output "  Installation terminee !"
Write-Output ""
Write-Output "  Redemarrez le PC pour activer le demarrage"
Write-Output "  automatique de l'application."
Write-Output ""
Write-Output "  Apres le redemarrage :"
Write-Output "  -> Le navigateur s'ouvre sur http://localhost:3000"
Write-Output "  -> Connectez-vous avec le compte gerant cree"
Write-Output "================================================"
