@echo off
cd /d "%~dp0"
echo Al-Amanah Hishab App chalu hocche...
start http://127.0.0.1:3000
call npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
pause
