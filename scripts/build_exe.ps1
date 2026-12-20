# Builds a standalone Windows app in dist\ForzaInfotainment\ (web app bundled).
# Usage (from the repo root):  powershell -ExecutionPolicy Bypass -File scripts\build_exe.ps1
# The Release workflow (.github/workflows/release.yml) runs this same script.
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

# $ErrorActionPreference does not cover native programs: stop on their exit codes too.
function Invoke-Step([string]$name, [scriptblock]$step) {
    & $step
    if ($LASTEXITCODE -ne 0) { throw "$name failed (exit code $LASTEXITCODE)" }
}

Push-Location web
Invoke-Step "npm ci" { npm ci }
Invoke-Step "npm run build" { npm run build }
Pop-Location

$py = ".\.venv\Scripts\python.exe"
if (-not (Test-Path $py)) { $py = "python" }
Invoke-Step "pip install" { & $py -m pip install -r requirements-dev.txt }

# Explorer shows the icon embedded in the .exe; the window icon is drawn at runtime,
# so render the same drawing to an .ico for PyInstaller.
Invoke-Step "Making the app icon" { & $py tools\make_app_icon.py build\app.ico }

Invoke-Step "PyInstaller" {
    & $py -m PyInstaller --noconfirm --clean --windowed `
        --name ForzaInfotainment `
        --icon build\app.ico `
        --add-data "web/dist;web" `
        --add-data "forza_infotainment/data;forza_infotainment/data" `
        --collect-submodules forza_infotainment `
        forza_infotainment/__main__.py
}

Write-Host "Done: dist\ForzaInfotainment\ForzaInfotainment.exe"
