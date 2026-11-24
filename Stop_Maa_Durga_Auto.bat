@echo off
title Stop Maa Durga Automobile Server
color 0C
cd /d "%~dp0"

echo ====================================================================
echo      STOPPING MAA DURGA AUTOMOBILE OFFLINE SERVER
echo ====================================================================
echo.

echo Stopping backend & frontend node processes on port 5000 and 3000...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5000" ^| findstr "LISTENING"') do taskkill /f /pid %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000" ^| findstr "LISTENING"') do taskkill /f /pid %%a >nul 2>&1

echo.
echo [OK] All offline showroom services stopped successfully.
echo ====================================================================
timeout /t 3
exit
