# Builds a standalone Windows app in dist\ForzaInfotainment\ (web app bundled).
# Usage (from the repo root):  powershell -ExecutionPolicy Bypass -File scripts\build_exe.ps1
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

Push-Location web
npm ci
npm run build
Pop-Location

$py = ".\.venv\Scripts\python.exe"
if (-not (Test-Path $py)) { $py = "python" }
& $py -m pip install -r requirements-dev.txt

& $py -m PyInstaller --noconfirm --clean --windowed `
    --name ForzaInfotainment `
    --add-data "web/dist;web" `
    --add-data "forza_infotainment/data;forza_infotainment/data" `
    --collect-submodules forza_infotainment `
    forza_infotainment/__main__.py

Write-Host "Done: dist\ForzaInfotainment\ForzaInfotainment.exe"
