@echo off
title Maa Durga Automobile — Database Restore
echo ========================================================================
echo        MAA DURGA AUTOMOBILE — DATABASE RESTORE WIZARD
echo ========================================================================
echo.
echo Drag and drop your backup JSON file here, then press Enter:
set /p BACKUP_PATH="Backup file path: "

if not exist "%BACKUP_PATH%" (
    echo [ERROR] File does not exist. Please check the path.
    pause
    exit /b 1
)

echo.
echo Restoring data from %BACKUP_PATH%...
node server/scripts/offline_restore.js "%BACKUP_PATH%"

echo.
pause
