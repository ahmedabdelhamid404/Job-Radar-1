@echo off
echo running phase3 scan smoke
cd web
node scripts\phase3-scan-smoke.mjs
if errorlevel 1 exit /b 1
echo phase3 scan smoke returned
