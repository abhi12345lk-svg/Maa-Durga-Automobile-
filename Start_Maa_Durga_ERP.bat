@echo off
title Maa Durga Automobile ERP — Local Offline Server & Desktop
echo ========================================================================
echo        MAA DURGA AUTOMOBILE — DEALERSHIP MANAGEMENT SYSTEM
echo ========================================================================
echo.
echo [1/3] Checking Local MongoDB Service...
net start MongoDB >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [OK] MongoDB Service is active.
) else (
    echo [INFO] MongoDB service already active or running locally.
)

echo [2/3] Checking Node.js Environment...
node -v >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed or not in PATH. Please install Node.js.
    pause
    exit /b 1
)

echo [3/3] Launching Maa Durga Automobile Desktop ERP...
echo.
echo Application is opening in a standalone desktop window...
npm run electron:start

exit /b 0



