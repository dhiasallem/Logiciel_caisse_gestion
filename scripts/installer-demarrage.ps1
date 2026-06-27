# =============================================================================
# Librairie ONS - Installation du demarrage automatique
# A executer UNE SEULE FOIS en tant qu'administrateur lors de la livraison.
# Cree deux taches Windows :
#   1. Backend Node.js  -> demarre au demarrage du PC (compte SYSTEM)
#   2. Navigateur       -> ouvre http://localhost:3000 quand l'utilisateur se connecte
# =============================================================================

$NomTacheBackend    = "LibrairieONS-Backend"
$NomTacheNavigateur = "LibrairieONS-Navigateur"
$ScriptBackend      = Join-Path $PSScriptRoot "demarrer-backend.ps1"
$PortApp            = 3000
$DelaiNavigateur    = 12   # secondes d'attente avant d'ouvrir le navigateur

if (-not (Test-Path $ScriptBackend)) {
    Write-Error "Script introuvable : $ScriptBackend"
    exit 1
}

# Trouver PowerShell
$PsExe = "$PSHOME\powershell.exe"

# ── Tache 1 : Backend au demarrage ───────────────────────────────────────────
Write-Output "Installation de la tache backend..."

if (Get-ScheduledTask -TaskName $NomTacheBackend -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $NomTacheBackend -Confirm:$false
}

$declencheur = New-ScheduledTaskTrigger -AtStartup
$action      = New-ScheduledTaskAction `
    -Execute  $PsExe `
    -Argument "-NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$ScriptBackend`""

$parametres = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 1) `
    -ExecutionTimeLimit (New-TimeSpan -Hours 0)   # pas de limite de temps

Register-ScheduledTask `
    -TaskName  $NomTacheBackend `
    -Trigger   $declencheur `
    -Action    $action `
    -Settings  $parametres `
    -RunLevel  Highest `
    -User      "SYSTEM" `
    -Force | Out-Null

Write-Output "  OK - Backend demarre automatiquement au demarrage du PC."

# ── Tache 2 : Navigateur a la connexion utilisateur ──────────────────────────
Write-Output "Installation de la tache navigateur..."

if (Get-ScheduledTask -TaskName $NomTacheNavigateur -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $NomTacheNavigateur -Confirm:$false
}

$declencheurNav = New-ScheduledTaskTrigger -AtLogOn
$declencheurNav.Delay = "PT${DelaiNavigateur}S"   # delai en format ISO 8601

$actionNav = New-ScheduledTaskAction `
    -Execute  "cmd.exe" `
    -Argument "/c start http://localhost:$PortApp"

$parametresNav = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 1)

Register-ScheduledTask `
    -TaskName  $NomTacheNavigateur `
    -Trigger   $declencheurNav `
    -Action    $actionNav `
    -Settings  $parametresNav `
    -RunLevel  Highest `
    -Force | Out-Null

Write-Output "  OK - Navigateur s'ouvre $DelaiNavigateur secondes apres la connexion."

# ── Verification ─────────────────────────────────────────────────────────────
Write-Output ""
Write-Output "=========================================="
Write-Output " Demarrage automatique configure."
Write-Output ""
Write-Output " Backend  : demarre avec Windows (SYSTEM)"
Write-Output " Frontend : http://localhost:$PortApp"
Write-Output " Log      : $(Join-Path (Split-Path $PSScriptRoot) 'logs\backend.log')"
Write-Output "=========================================="
Write-Output ""
Write-Output "Pour demarrer le backend immediatement sans redemarrer :"
Write-Output "  Start-ScheduledTask -TaskName '$NomTacheBackend'"
Write-Output ""
Write-Output "Pour consulter le statut :"
Write-Output "  Get-ScheduledTask -TaskName '$NomTacheBackend' | Get-ScheduledTaskInfo"
