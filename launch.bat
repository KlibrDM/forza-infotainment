@echo off
rem ---------------------------------------------------------------------------
rem  Forza Infotainment launcher
rem
rem    launch.bat               open the desktop app (no console window)
rem    launch.bat --headless    run without the window, in this console
rem    launch.bat --help        any other options are passed to the app
rem
rem  First run: creates .venv, installs Python dependencies and builds the
rem  web app if it has not been built yet (needs Node.js for that step).
rem ---------------------------------------------------------------------------
setlocal EnableExtensions
cd /d "%~dp0"

set "VENV=%~dp0.venv"
set "PY=%VENV%\Scripts\python.exe"
set "PYW=%VENV%\Scripts\pythonw.exe"

rem ---- 1. Python virtual environment -----------------------------------------
if not exist "%PY%" (
    echo [setup] Creating Python virtual environment...
    where py >nul 2>&1 && (py -3 -m venv "%VENV%") || (python -m venv "%VENV%")
    if not exist "%PY%" (
        echo [error] Could not create the virtual environment. Install Python 3.10+ from https://www.python.org/
        pause
        exit /b 1
    )
    echo [setup] Installing dependencies...
    "%PY%" -m pip install --disable-pip-version-check -q --use-feature=truststore -r requirements.txt
    if errorlevel 1 (
        echo [error] Dependency installation failed.
        rmdir /s /q "%VENV%"
        pause
        exit /b 1
    )
)

rem ---- 2. Web app build ---------------------------------------------------------
if not exist "web\dist\index.html" (
    where npm >nul 2>&1
    if errorlevel 1 (
        echo [warn] Web app is not built and Node.js was not found.
        echo        Install Node.js, then run: cd web ^&^& npm install ^&^& npm run build
        echo        Starting anyway - the browser will show a "not built" page.
    ) else (
        echo [setup] Building the web app...
        pushd web
        call npm install --no-audit --no-fund && call npm run build
        popd
    )
)

rem ---- 3. Launch --------------------------------------------------------------
if "%~1"=="" (
    start "" "%PYW%" -m forza_infotainment
    exit /b 0
)

"%PY%" -m forza_infotainment %*
exit /b %errorlevel%
