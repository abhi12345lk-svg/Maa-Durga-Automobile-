@echo off
title Maa Durga Automobile — Database Restore Wizard
color 0F
cls
echo ========================================================================
echo        MAA DURGA AUTOMOBILE — DATABASE RESTORE WIZARD
echo ========================================================================
echo.
echo Drag and drop your backup JSON file here, then press Enter:
set /p BACKUP_PATH="Backup file path: "

:: Remove outer quotes if operator pasted with quotes
set BACKUP_PATH=%BACKUP_PATH:"=%

if not exist "%BACKUP_PATH%" (
    echo.
    echo [ERROR] Specified backup file does not exist.
    echo Path checked: "%BACKUP_PATH%"
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================================================
echo                      CRITICAL RESTORE CONFIRMATION
echo ========================================================================
echo Selected Backup: %BACKUP_PATH%
echo Target Database: mongodb://127.0.0.1:27017/maa_durga_automobile
echo.
echo WARNING:
echo Restoring will REPLACE records in the local showroom database!
echo An automatic safeguard snapshot will be saved to server\data\safeguards\
echo before any data is replaced.
echo.
echo If you wish to proceed, type YES and press Enter.
echo Any other input will cancel immediately.
echo ========================================================================
echo.
set /p CONFIRM="Type YES to confirm database restore: "

if /i not "%CONFIRM%"=="YES" (
    echo.
    echo [CANCELLED] Restore aborted by operator. No changes were made.
    echo.
    pause
    exit /b 0
)

echo.
echo Initializing safe database restoration...
node server/scripts/offline_restore.js "%BACKUP_PATH%"

echo.
pause
