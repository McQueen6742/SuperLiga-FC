@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul
title CRF 2.8.0 - Instalação para Windows
if not "%PROCESSOR_ARCHITECTURE%"=="AMD64" if not "%PROCESSOR_ARCHITEW6432%"=="AMD64" (
  echo Este instalador exige Windows de 64 bits.
  pause
  exit /b 1
)
where powershell.exe >nul 2>nul
if errorlevel 1 (
  echo O Windows PowerShell nao foi encontrado.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -File "%~dp0WindowsApp\Assistente-Instalacao.ps1"
exit /b %ERRORLEVEL%
