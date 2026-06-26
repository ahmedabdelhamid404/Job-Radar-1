@echo off
echo calling hello
node scripts\call-hello.js
if errorlevel 1 exit /b 1
echo hello callable returned
