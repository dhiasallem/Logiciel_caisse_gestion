# =============================================================================
# Librairie ONS - Sauvegarde automatique PostgreSQL
# Utilisation : powershell -ExecutionPolicy Bypass -File sauvegarde.ps1
# =============================================================================

$ErrorActionPreference = 'Stop'

# Chemins
$RacineProjet       = Split-Path -Parent $PSScriptRoot
# Compatible source (backend/.env) et livrable (.env a la racine)
$EnvFichier = if (Test-Path (Join-Path $RacineProjet "backend\.env")) {
    Join-Path $RacineProjet "backend\.env"
} else {
    Join-Path $RacineProjet ".env"
}
$DossierSauvegardes = Join-Path $RacineProjet "sauvegardes"
$DossierOneDrive    = "$env:USERPROFILE\OneDrive\Sauvegardes_ONS"
$FichierLog         = Join-Path $DossierSauvegardes "sauvegarde.log"
$PgDump             = "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe"
$MaxSauvegardes     = 60   # 2 sauvegardes/jour x 30 jours

# Verifications
if (-not (Test-Path $PgDump)) {
    Write-Error "pg_dump introuvable : $PgDump"
    exit 1
}
if (-not (Test-Path $EnvFichier)) {
    Write-Error "Fichier .env introuvable : $EnvFichier"
    exit 1
}
if (-not (Test-Path $DossierSauvegardes)) {
    New-Item -ItemType Directory -Force $DossierSauvegardes | Out-Null
}
if (-not (Test-Path $DossierOneDrive)) {
    New-Item -ItemType Directory -Force $DossierOneDrive | Out-Null
}

# Lecture du fichier .env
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

# Nom du fichier horodate
$horodatage  = Get-Date -Format "yyyy-MM-dd_HH-mm"
$fichierDump = Join-Path $DossierSauvegardes "librairie_$horodatage.dump"

# Execution du dump
$env:PGPASSWORD = $pgPass

try {
    $debut = Get-Date

    & $PgDump `
        "--host=$pgHost" `
        "--port=$pgPort" `
        "--username=$pgUser" `
        "--format=custom" `
        "--compress=9" `
        "--no-password" `
        "--file=$fichierDump" `
        $pgBase

    if ($LASTEXITCODE -ne 0) {
        throw "pg_dump a echoue (code $LASTEXITCODE)"
    }

    $duree    = [int]((Get-Date) - $debut).TotalSeconds
    $tailleMo = [math]::Round((Get-Item $fichierDump).Length / 1MB, 2)
    $message  = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm')] OK - $fichierDump ($tailleMo Mo, ${duree}s)"
    Write-Output $message
    Add-Content -Path $FichierLog -Value $message -Encoding UTF8

    # Copie vers OneDrive (cloud)
    $nomFichier    = Split-Path $fichierDump -Leaf
    $cibleOneDrive = Join-Path $DossierOneDrive $nomFichier
    Copy-Item -Path $fichierDump -Destination $cibleOneDrive -Force
    $msgOD = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm')] OneDrive - copie OK : $cibleOneDrive"
    Write-Output $msgOD
    Add-Content -Path $FichierLog -Value $msgOD -Encoding UTF8

} catch {
    $errMsg  = $_.ToString()
    $message = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm')] ERREUR - $errMsg"
    Write-Error $message
    Add-Content -Path $FichierLog -Value $message -Encoding UTF8
    exit 1

} finally {
    $env:PGPASSWORD = ''
}

# Rotation : garder seulement les $MaxSauvegardes fichiers les plus recents
$dumps = Get-ChildItem -Path $DossierSauvegardes -Filter "librairie_*.dump" |
         Sort-Object LastWriteTime -Descending

if ($dumps.Count -gt $MaxSauvegardes) {
    $aSupprimer = $dumps | Select-Object -Skip $MaxSauvegardes
    foreach ($f in $aSupprimer) {
        Remove-Item $f.FullName -Force
        $msg = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm')] Rotation - supprime $($f.Name)"
        Add-Content -Path $FichierLog -Value $msg -Encoding UTF8
        Write-Output $msg
    }
}

# Rotation OneDrive : même règle que le dossier local
$dumpsOD = Get-ChildItem -Path $DossierOneDrive -Filter "librairie_*.dump" -ErrorAction SilentlyContinue |
           Sort-Object LastWriteTime -Descending
if ($dumpsOD.Count -gt $MaxSauvegardes) {
    $dumpsOD | Select-Object -Skip $MaxSauvegardes | ForEach-Object {
        Remove-Item $_.FullName -Force
        $msg = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm')] Rotation OneDrive - supprime $($_.Name)"
        Add-Content -Path $FichierLog -Value $msg -Encoding UTF8
    }
}

Write-Output "Sauvegarde terminee avec succes."
