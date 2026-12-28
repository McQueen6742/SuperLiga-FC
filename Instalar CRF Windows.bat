@echo off
rem Assistente-Instalacao.ps1 foi substituido pelo Setup Velopack oficial em GitHub Releases.
setlocal EnableExtensions
chcp 65001 >nul
title CRF 2.8.0 - Instalador oficial
color 0A
cls
echo.
echo  +---------------------------------------------------------------+
echo  ^|            CRF - CONFEDERACAO REINALDO DE FUTEBOL              ^|
echo  ^|                    INSTALADOR OFICIAL                         ^|
echo  +---------------------------------------------------------------+
echo.
echo  Abrindo a pagina da versao oficial da CRF para Windows...
echo  Baixe o arquivo de instalacao (Setup.exe) mais recente.
echo.
start "" "https://github.com/McQueen6742/SuperLiga-FC/releases/latest"
echo  Depois de instalar uma vez, a CRF verificara as atualizacoes sozinha.
echo.
if not defined CRF_NO_PAUSE pause
exit /b 0
