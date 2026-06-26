@echo off
cd /d "%~dp0"
curl -s -o NUL "http://127.0.0.1:5000/" 2>NUL
if %errorlevel% neq 0 (
    start /B pythonw dashboard.py
    timeout /t 3 /nobreak >NUL
)
start http://127.0.0.1:5000/
