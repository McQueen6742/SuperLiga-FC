@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul
title CRF 2.8.0 - Instalação Windows
color 0A
cls
echo.
echo  +---------------------------------------------------------------+
echo  ^|            CRF - CONFEDERACAO REINALDO DE FUTEBOL              ^|
echo  ^|                 ASSISTENTE DE INSTALACAO 2.8.0                ^|
echo  +---------------------------------------------------------------+
echo.
echo  Abrindo o assistente de instalacao a partir deste pacote ZIP...
echo.
if not exist "%~dp0WindowsApp\Assistente-Instalacao.ps1" (
  echo ERRO: arquivo do assistente nao encontrado.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -File "%~dp0WindowsApp\Assistente-Instalacao.ps1"
if errorlevel 1 (
  echo.
  echo O assistente foi encerrado com erro. Confira os requisitos indicados.
  pause
  exit /b 1
)
exit /b 0
