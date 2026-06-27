# =============================================================================
# Librairie ONS — Installation de la tâche de sauvegarde automatique
# À exécuter UNE SEULE FOIS en tant qu'administrateur :
#   powershell -ExecutionPolicy Bypass -File installer-sauvegarde.ps1
# =============================================================================

$NomTache         = "LibrairieONS-Sauvegarde"
$ScriptSauvegarde = Join-Path $PSScriptRoot "sauvegarde.ps1"

if (-not (Test-Path $ScriptSauvegarde)) {
    Write-Error "Script de sauvegarde introuvable : $ScriptSauvegarde"
    exit 1
}

# Supprimer l'ancienne tâche si elle existe
if (Get-ScheduledTask -TaskName $NomTache -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $NomTache -Confirm:$false
    Write-Output "Ancienne tâche supprimée."
}

# Deux déclencheurs : midi (12:00) et minuit (00:00)
$declencheurMidi   = New-ScheduledTaskTrigger -Daily -At "12:00"
$declencheurMinuit = New-ScheduledTaskTrigger -Daily -At "00:00"

# Action : lancer PowerShell avec le script
$action = New-ScheduledTaskAction `
    -Execute  "powershell.exe" `
    -Argument "-NonInteractive -ExecutionPolicy Bypass -File `"$ScriptSauvegarde`""

# Paramètres : lancer même si personne n'est connecté, relancer si raté
$parametres = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -RunOnlyIfNetworkAvailable:$false `
    -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 10)

# Enregistrement (compte SYSTEM = pas besoin de session ouverte)
Register-ScheduledTask `
    -TaskName   $NomTache `
    -Trigger    @($declencheurMidi, $declencheurMinuit) `
    -Action     $action `
    -Settings   $parametres `
    -RunLevel   Highest `
    -User       "SYSTEM" `
    -Force | Out-Null

$dossierLocal   = Join-Path (Split-Path $PSScriptRoot) "sauvegardes"
$dossierOneDrive = "$env:USERPROFILE\OneDrive\Sauvegardes_ONS"

Write-Output ""
Write-Output "=============================================="
Write-Output " Tâche '$NomTache' installée avec succès."
Write-Output " Sauvegarde automatique 2x/jour :"
Write-Output "   - 12h00 (mi-journée)"
Write-Output "   - 00h00 (minuit)"
Write-Output " Dossier local   : $dossierLocal"
Write-Output " Dossier OneDrive: $dossierOneDrive"
Write-Output " Rétention       : 60 fichiers (30 jours x 2)"
Write-Output "=============================================="
Write-Output ""
Write-Output "Pour lancer une sauvegarde immédiate :"
Write-Output "  Start-ScheduledTask -TaskName '$NomTache'"
Write-Output ""
Write-Output "Pour vérifier le statut :"
Write-Output "  Get-ScheduledTask -TaskName '$NomTache' | Get-ScheduledTaskInfo"
