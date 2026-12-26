@echo off
chcp 65001 >nul
title Impressao Cabine Bentur
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0impressao.ps1"
pause
