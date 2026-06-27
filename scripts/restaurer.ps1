# =============================================================================
# Librairie ONS - Restauration d'une sauvegarde PostgreSQL
# Utilisation : powershell -ExecutionPolicy Bypass -File restaurer.ps1
# Avec un fichier precis :
#   powershell -ExecutionPolicy Bypass -File restaurer.ps1 -FichierDump "chemin\vers\dump"
# =============================================================================

param(
    [string]$FichierDump = ""
)

$ErrorActionPreference = 'Stop'

$RacineProjet       = Split-Path -Parent $PSScriptRoot
$EnvFichier = if (Test-Path (Join-Path $RacineProjet "backend\.env")) {
    Join-Path $RacineProjet "backend\.env"
} else {
    Join-Path $RacineProjet ".env"
}
$DossierSauvegardes = Join-Path $RacineProjet "sauvegardes"
$PgRestore          = "C:\Program Files\PostgreSQL\18\bin\pg_restore.exe"
$PsqlExe            = "C:\Program Files\PostgreSQL\18\bin\psql.exe"

# Selection du fichier a restaurer
if (-not $FichierDump) {
    $dumps = Get-ChildItem -Path $DossierSauvegardes -Filter "librairie_*.dump" |
             Sort-Object LastWriteTime -Descending

    if ($dumps.Count -eq 0) {
        Write-Error "Aucune sauvegarde trouvee dans $DossierSauvegardes"
        exit 1
    }

    Write-Output ""
    Write-Output "Sauvegardes disponibles :"
    Write-Output "--------------------------"
    $limite = [math]::Min($dumps.Count, 10)
    for ($i = 0; $i -lt $limite; $i++) {
        $f      = $dumps[$i]
        $taille = [math]::Round($f.Length / 1MB, 2)
        $num    = $i + 1
        Write-Output "  [$num] $($f.Name)  ($taille Mo)"
    }
    Write-Output ""
    $choix = Read-Host "Entrez le numero a restaurer (1-$limite)"

    $idx = [int]$choix - 1
    if ($idx -lt 0 -or $idx -ge $dumps.Count) {
        Write-Error "Choix invalide."
        exit 1
    }
    $FichierDump = $dumps[$idx].FullName
}

if (-not (Test-Path $FichierDump)) {
    Write-Error "Fichier introuvable : $FichierDump"
    exit 1
}

# Lecture du .env
$config = @{}
Get-Content $EnvFichier -Encoding UTF8 | ForEach-Object {
    if ($_ -match '^([A-Z_]+)=(.+)$') {
        $config[$Matches[1]] = $Matches[2].Trim('"').Trim("'")
    }
}

$pgHost = if ($config['PGHOST'])     { $config['PGHOST'] }     else { 'localhost' }
$pgPort = if ($config['PGPORT'])     { $config['PGPORT'] }     else { '5432' }
$pgUser = if ($config['PGUSER'])     { $config['PGUSER'] }     else { 'postgres' }
$pgPass = if ($config['PGPASSWORD']) { $config['PGPASSWORD'] } else { '' }
$pgBase = if ($config['PGDATABASE']) { $config['PGDATABASE'] } else { 'librairie' }

# Confirmation
Write-Output ""
Write-Output "ATTENTION : cette operation va remplacer toutes les donnees actuelles."
Write-Output "Base cible : $pgBase sur ${pgHost}:${pgPort}"
Write-Output "Fichier    : $FichierDump"
Write-Output ""
$confirmation = Read-Host "Tapez OUI pour confirmer"

if ($confirmation -ne "OUI") {
    Write-Output "Restauration annulee."
    exit 0
}

$env:PGPASSWORD = $pgPass

try {
    Write-Output "Restauration en cours..."

    # Terminer les connexions actives
    & $PsqlExe "--host=$pgHost" "--port=$pgPort" "--username=$pgUser" --no-password `
        --command="SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='$pgBase' AND pid <> pg_backend_pid();" `
        postgres 2>$null | Out-Null

    # Supprimer et recrer la base
    & $PsqlExe "--host=$pgHost" "--port=$pgPort" "--username=$pgUser" --no-password `
        "--command=DROP DATABASE IF EXISTS $pgBase;" postgres
    & $PsqlExe "--host=$pgHost" "--port=$pgPort" "--username=$pgUser" --no-password `
        "--command=CREATE DATABASE $pgBase;" postgres

    # Restaurer
    & $PgRestore `
        "--host=$pgHost" `
        "--port=$pgPort" `
        "--username=$pgUser" `
        --no-password `
        "--dbname=$pgBase" `
        $FichierDump

    Write-Output ""
    Write-Output "Restauration terminee avec succes."
    Write-Output "Redemarrez le serveur backend pour que les changements soient pris en compte."

} catch {
    Write-Error "Echec de la restauration : $_"
    exit 1
} finally {
    $env:PGPASSWORD = ''
}
