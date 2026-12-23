@echo off
setlocal
cd /d "%~dp0" || exit /b 1
title IamBoss
if exist "runtime\" (
  if not exist "runtime\node.exe" goto :damaged
  if not exist "runtime\ccusage.exe" goto :damaged
  "runtime\node.exe" src\server.mjs %*
) else (
  where node.exe >nul 2>nul
  if errorlevel 1 (
    echo Install Node.js 20+ or download the portable Windows ZIP from Releases.
    pause
    exit /b 1
  )
  node.exe src\server.mjs %*
)
if errorlevel 1 (
  pause
  exit /b 1
)
exit /b 0
:damaged
echo Incomplete portable app. Extract all files from the IamBoss ZIP and try again.
pause
exit /b 1
