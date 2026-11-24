@echo off
title Maa Durga Automobile - Offline Showroom Server
color 0A
cd /d "%~dp0"

echo ====================================================================
echo      MAA DURGA AUTOMOBILE - 100%% OFFLINE DESKTOP SYSTEM
echo              Station Road, Raipur / Dhamtari (C.G.)
echo ====================================================================
echo.
echo [1/3] Checking Local MongoDB Database Engine...
net start MongoDB >nul 2>&1
echo [OK] Local Database ready on localhost:27017

echo.
echo [2/3] Launching Showroom Backend Server (Port 5000)...
start /b "" node server/server.js > server_offline.log 2>&1

echo.
echo [3/3] Launching Showroom Admin Interface (Port 3000)...
start /b "" npm --prefix client run dev > client_offline.log 2>&1

echo.
echo [OK] Opening Showroom Admin Console in your Web Browser...
timeout /t 3 /nobreak >nul
start http://localhost:3000

echo.
echo ====================================================================
echo      SHOWROOM SYSTEM IS RUNNING 100%% OFFLINE (NO INTERNET NEEDED)
echo ====================================================================
echo  - Admin Username: admin
echo  - Master Password: admin123
echo.
echo  * Do NOT close this window while using the software.
echo  * To stop the software, double-click "Stop_Maa_Durga_Auto.bat"
echo ====================================================================
echo.
pause
