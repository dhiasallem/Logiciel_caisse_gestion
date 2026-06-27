# =============================================================================
# Librairie ONS - Construction du frontend React pour la production
# A executer UNE SEULE FOIS lors de la livraison (et apres chaque mise a jour).
# =============================================================================

$FrontendDir = Join-Path (Split-Path -Parent $PSScriptRoot) "frontend"

Write-Output "Construction du frontend React..."
Write-Output "Dossier : $FrontendDir"
Write-Output ""

if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Output "Installation des dependances npm..."
    Set-Location $FrontendDir
    npm install
    if ($LASTEXITCODE -ne 0) { Write-Error "npm install a echoue."; exit 1 }
}

Set-Location $FrontendDir
npm run build

if ($LASTEXITCODE -ne 0) {
    Write-Error "La construction a echoue. Verifiez les erreurs ci-dessus."
    exit 1
}

$distDir = Join-Path $FrontendDir "dist"
Write-Output ""
Write-Output "Construction terminee : $distDir"
Write-Output "Le serveur backend peut maintenant servir l'interface."
