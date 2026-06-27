# =============================================================================
# Librairie ONS - Demarrage automatique (version executable .exe)
# A executer UNE SEULE FOIS en administrateur sur le PC du client.
# L'executable librairie-ons.exe doit se trouver dans le meme dossier.
# =============================================================================

$NomTacheApp        = "LibrairieONS-App"
$NomTacheNavigateur = "LibrairieONS-Navigateur"
$DossierLivraison   = Split-Path -Parent $PSScriptRoot
$ExeApp             = Join-Path $DossierLivraison "librairie-ons.exe"
$FichierLog         = Join-Path $DossierLivraison "logs\app.log"
$PortApp            = 3000
$DelaiNavigateur    = 12

if (-not (Test-Path $ExeApp)) {
    Write-Error "Executable introuvable : $ExeApp"
    Write-Error "Assurez-vous que librairie-ons.exe est dans $DossierLivraison"
    exit 1
}

New-Item -ItemType Directory -Force (Join-Path $DossierLivraison "logs") | Out-Null

# ── Tache 1 : App au demarrage ────────────────────────────────────────────────
Write-Output "Installation de la tache application..."

if (Get-ScheduledTask -TaskName $NomTacheApp -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $NomTacheApp -Confirm:$false
}

$action = New-ScheduledTaskAction `
    -Execute  $ExeApp `
    -WorkingDirectory $DossierLivraison

$declencheur = New-ScheduledTaskTrigger -AtStartup

$parametres = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 1) `
    -ExecutionTimeLimit (New-TimeSpan -Hours 0)

Register-ScheduledTask `
    -TaskName  $NomTacheApp `
    -Trigger   $declencheur `
    -Action    $action `
    -Settings  $parametres `
    -RunLevel  Highest `
    -User      "SYSTEM" `
    -Force | Out-Null

Write-Output "  OK - Application demarre automatiquement au demarrage du PC."

# ── Tache 2 : Navigateur a la connexion ──────────────────────────────────────
Write-Output "Installation de la tache navigateur..."

if (Get-ScheduledTask -TaskName $NomTacheNavigateur -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $NomTacheNavigateur -Confirm:$false
}

$declencheurNav = New-ScheduledTaskTrigger -AtLogOn
$declencheurNav.Delay = "PT${DelaiNavigateur}S"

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

Write-Output "  OK - Navigateur s'ouvre ${DelaiNavigateur}s apres connexion."

Write-Output ""
Write-Output "=========================================="
Write-Output " Demarrage automatique configure."
Write-Output " Application : $ExeApp"
Write-Output " Interface   : http://localhost:$PortApp"
Write-Output "=========================================="
Write-Output ""
Write-Output "Pour demarrer l'application immediatement :"
Write-Output "  Start-ScheduledTask -TaskName '$NomTacheApp'"
