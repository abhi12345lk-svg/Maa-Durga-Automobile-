@echo off
title Create Desktop Shortcut - Maa Durga Automobile
color 0E
cd /d "%~dp0"

echo Creating desktop shortcut for Maa Durga Automobile...
powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $desk = [Environment]::GetFolderPath('Desktop'); if (-not $desk) { $desk = [IO.Path]::Combine($env:USERPROFILE, 'Desktop') }; $lnk = Join-Path $desk 'Maa Durga Automobile.lnk'; $s = $ws.CreateShortcut($lnk); $s.TargetPath = (Join-Path '%~dp0' 'Start_Maa_Durga_Auto.bat'); $s.WorkingDirectory = '%~dp0'; $s.IconLocation = '%SystemRoot%\System32\shell32.dll,23'; $s.Description = 'Maa Durga Automobile - 100% Offline Desktop Console'; $s.Save(); Write-Host 'Shortcut created at:' $lnk"

echo.
echo ====================================================================
echo  [SUCCESS] Desktop Shortcut "Maa Durga Automobile" Created!
echo  You can now launch the software directly from your Windows Desktop.
echo ====================================================================
echo.
pause
