# =============================================================================
# Librairie ONS - Compilation en executable Windows (.exe)
# Utilise Node.js SEA (Single Executable Application) - Node 20+
# Resultat : dossier livraison/ pret a deposer chez le client
#
# A executer depuis la racine du projet :
#   powershell -ExecutionPolicy Bypass -File scripts\compiler-executable.ps1
# =============================================================================

$ErrorActionPreference = 'Stop'
$Racine      = Split-Path -Parent $PSScriptRoot
$Backend     = Join-Path $Racine "backend"
$Frontend    = Join-Path $Racine "frontend"
$Livraison   = Join-Path $Racine "livraison"
$Dist        = Join-Path $Backend "dist"
$Bundle      = Join-Path $Dist "bundle.cjs"
$BlobSEA     = Join-Path $Dist "sea-prep.blob"
$ExeFinal    = Join-Path $Livraison "librairie-ons.exe"
$NodeExe     = (Get-Command node).Source

Write-Output ""
Write-Output "=== Compilation Librairie ONS ==="
Write-Output ""

# ── Etape 1 : construire le frontend React ────────────────────────────────────
Write-Output "[1/5] Construction du frontend React..."
Set-Location $Frontend
if (-not (Test-Path (Join-Path $Frontend "node_modules"))) {
    npm install
}
npm run build
if ($LASTEXITCODE -ne 0) { Write-Error "Echec du build frontend."; exit 1 }
Write-Output "      OK"

# ── Etape 2 : bundler le backend avec esbuild ─────────────────────────────────
Write-Output "[2/5] Bundle du backend (esbuild)..."
New-Item -ItemType Directory -Force $Dist | Out-Null
Set-Location $Backend

# esbuild convertit ESM -> CJS, minifie, et regroupe tout en un seul fichier.
# pg-native est exclu car c'est un addon natif optionnel (pg fonctionne sans lui).
npx esbuild src/server.js `
    --bundle `
    --platform=node `
    --format=cjs `
    --outfile="$Bundle" `
    --minify `
    "--define:IS_SEA=true" `
    --external:pg-native `
    --external:node-gyp `
    --log-level=warning

if ($LASTEXITCODE -ne 0) { Write-Error "Echec du bundle esbuild."; exit 1 }
Write-Output "      OK - $Bundle"

# ── Etape 3 : generer le blob SEA ─────────────────────────────────────────────
Write-Output "[3/5] Generation du blob SEA..."

$seaConfig = @{
    main                          = $Bundle -replace '\\','/'
    output                        = $BlobSEA -replace '\\','/'
    disableExperimentalSEAWarning = $true
} | ConvertTo-Json
$seaConfigPath = Join-Path $Dist "sea-config.json"
$seaConfig | Out-File -FilePath $seaConfigPath -Encoding utf8

# Essayer --experimental-sea-config (fonctionne sur Node 18-24)
& $NodeExe "--experimental-sea-config" $seaConfigPath
if ($LASTEXITCODE -ne 0) {
    # Fallback : essayer sans le prefixe experimental (futures versions)
    & $NodeExe "--sea-config" $seaConfigPath
    if ($LASTEXITCODE -ne 0) { Write-Error "Echec de la generation du blob SEA."; exit 1 }
}
Write-Output "      OK - $BlobSEA"

# ── Etape 4 : injecter le blob dans une copie de node.exe ─────────────────────
Write-Output "[4/5] Injection dans l'executable..."
New-Item -ItemType Directory -Force $Livraison | Out-Null
Copy-Item $NodeExe $ExeFinal -Force

# Supprimer la signature Authenticode pour permettre l'injection
# (cherche signtool dans les emplacements habituels)
$signtool = Get-ChildItem "C:\Program Files (x86)\Windows Kits" -Recurse -Filter "signtool.exe" `
            -ErrorAction SilentlyContinue | Select-Object -First 1
if ($signtool) {
    & $signtool.FullName remove /s $ExeFinal 2>$null | Out-Null
}

# Injection du blob SEA
$fuse = "NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2"
npx --yes postject $ExeFinal NODE_SEA_BLOB $BlobSEA --sentinel-fuse $fuse
if ($LASTEXITCODE -ne 0) { Write-Error "Echec de l'injection postject."; exit 1 }
Write-Output "      OK - $ExeFinal"

# ── Etape 5 : assembler le dossier de livraison ───────────────────────────────
Write-Output "[5/5] Assemblage du dossier livraison/..."

# frontend/dist
$LivraisonFrontend = Join-Path $Livraison "frontend\dist"
New-Item -ItemType Directory -Force $LivraisonFrontend | Out-Null
Copy-Item (Join-Path $Frontend "dist\*") $LivraisonFrontend -Recurse -Force

# .env template (sans le vrai mot de passe)
$envTemplate = @"
PORT=3000
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGPASSWORD=MOT_DE_PASSE_POSTGRESQL
PGDATABASE=librairie
JWT_SECRET=REMPLACER_PAR_UNE_VALEUR_ALEATOIRE_LONGUE
"@
$envTemplate | Out-File -FilePath (Join-Path $Livraison ".env") -Encoding utf8

# Scripts PowerShell
$scriptsLivraison = Join-Path $Livraison "scripts"
New-Item -ItemType Directory -Force $scriptsLivraison | Out-Null
Copy-Item (Join-Path $PSScriptRoot "sauvegarde.ps1")            $scriptsLivraison
Copy-Item (Join-Path $PSScriptRoot "installer-sauvegarde.ps1") $scriptsLivraison
Copy-Item (Join-Path $PSScriptRoot "restaurer.ps1")             $scriptsLivraison
Copy-Item (Join-Path $PSScriptRoot "installer-demarrage-exe.ps1") $scriptsLivraison
Copy-Item (Join-Path $PSScriptRoot "installer-client.ps1")      $scriptsLivraison

# Dump initial de la base (schema + compte gerant) si disponible
$dumpSource = Join-Path $PSScriptRoot "setup.dump"
if (Test-Path $dumpSource) {
    Copy-Item $dumpSource $scriptsLivraison
    Write-Output "      Dump initial inclus : setup.dump"
} else {
    Write-Output "      INFO : Creez scripts\setup.dump avec 'scripts\exporter-setup.ps1'"
    Write-Output "             avant de livrer (contient le schema + le compte gerant)."
}

Write-Output "      OK"
Write-Output ""
Write-Output "=========================================="
Write-Output " Compilation terminee !"
Write-Output ""
Write-Output " Dossier de livraison : $Livraison"
Write-Output ""
Write-Output " Contenu :"
Write-Output "   librairie-ons.exe   <- le programme"
Write-Output "   .env                <- a configurer avec les vrais mots de passe"
Write-Output "   frontend\dist\      <- l'interface web"
Write-Output "   scripts\            <- sauvegarde et demarrage auto"
Write-Output "=========================================="
Write-Output ""
Write-Output "IMPORTANT : editer livraison\.env avec les vrais identifiants PostgreSQL"
Write-Output "            avant de deposer le dossier chez le client."
