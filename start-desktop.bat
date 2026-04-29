@echo off
cd /d "%~dp0"

if exist "node_modules\.bin\electron.cmd" (
  call npm run desktop
  exit /b
)

echo Desktop dependencies were not found. Installing now...
set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"
call npm install
call npm run desktop
