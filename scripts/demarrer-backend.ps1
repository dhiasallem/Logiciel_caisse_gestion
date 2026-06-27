# =============================================================================
# Librairie ONS - Demarrage du serveur backend
# Lance par Windows Task Scheduler au demarrage du PC.
# Ne pas fermer cette fenetre - elle maintient le serveur actif.
# =============================================================================

$BackendDir = Join-Path (Split-Path -Parent $PSScriptRoot) "backend"
$LogDir     = Join-Path (Split-Path -Parent $PSScriptRoot) "logs"
$LogFichier = Join-Path $LogDir "backend.log"
$MaxLogMo   = 10   # taille max du log avant rotation (Mo)

# Rotation du log s'il depasse la taille limite
if (Test-Path $LogFichier) {
    $tailleMo = (Get-Item $LogFichier).Length / 1MB
    if ($tailleMo -gt $MaxLogMo) {
        $archive = $LogFichier -replace '\.log$', "_$(Get-Date -Format 'yyyy-MM-dd').log"
        Move-Item $LogFichier $archive -Force
    }
}

if (-not (Test-Path $LogDir)) {
    New-Item -ItemType Directory -Force $LogDir | Out-Null
}

# Trouver node.exe
$NodeExe = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $NodeExe) {
    $msg = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] ERREUR : node.exe introuvable. Verifiez que Node.js est installe."
    Add-Content -Path $LogFichier -Value $msg -Encoding UTF8
    exit 1
}

Set-Location $BackendDir

$msg = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Demarrage du serveur (node $((node --version 2>&1)))..."
Add-Content -Path $LogFichier -Value $msg -Encoding UTF8

# Lancer node et rediriger stdout + stderr vers le log
& $NodeExe "src\server.js" 2>&1 | ForEach-Object {
    $ligne = "[$(Get-Date -Format 'HH:mm:ss')] $_"
    Add-Content -Path $LogFichier -Value $ligne -Encoding UTF8
    Write-Output $ligne
}

$msg = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] ARRET inattendu du serveur."
Add-Content -Path $LogFichier -Value $msg -Encoding UTF8
