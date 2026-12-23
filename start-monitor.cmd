@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-monitor.ps1" -Detach %*
if errorlevel 1 pause
