@echo off
title Aegis AI Smart Home Agent - Terminal Test Suite (BCS515B)
echo ======================================================================
echo    Aegis AI - Smart Home Intelligent Agent (Course BCS515B)
echo    Automated Python Test Case Verification Runner
echo ======================================================================
echo.

set PY_EXE=

if exist "C:\Users\Soumya\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe" (
    set "PY_EXE=C:\Users\Soumya\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
)

if "%PY_EXE%"=="" (
    py -3 --version >nul 2>nul
    if %errorlevel% equ 0 set "PY_EXE=py -3"
)

if "%PY_EXE%"=="" (
    python --version >nul 2>nul
    if %errorlevel% equ 0 set "PY_EXE=python"
)

if "%PY_EXE%"=="" (
    echo [ERROR] Python was not found. Please install Python 3.
    pause
    exit /b 1
)

%PY_EXE% "%~dp0agent.py"

echo.
echo ======================================================================
echo Execution complete.
echo ======================================================================
pause
