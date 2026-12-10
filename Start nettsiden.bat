@echo off
setlocal
cd /d "%~dp0"

where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js ma vaere installert for aa starte HamarTech lokalt.
  echo Installer Node.js 20 LTS fra https://nodejs.org/ og start denne filen igjen.
  pause
  exit /b 1
)

if not exist "dist\index.html" (
  echo Den ferdige nettsiden mangler. Bygg den med npm install og npm run build.
  pause
  exit /b 1
)

set "HT_OPEN_BROWSER=true"
node server.mjs
if errorlevel 1 pause
endlocal
