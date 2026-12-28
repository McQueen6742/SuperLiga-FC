@echo off
setlocal EnableExtensions
cd /d "%~dp0"
chcp 65001 >nul
title CRF 2.8.0 - Construtor do instalador
color 0C
mode con cols=92 lines=34 >nul 2>nul
cls
echo.
echo  +----------------------------------------------------------------------------------+
echo  ^|                  CRF  /  CONSTRUTOR DO INSTALADOR GRAFICO                         ^|
echo  ^|                        VERSAO 2.8.0  -  WINDOWS 64 BITS                           ^|
echo  +----------------------------------------------------------------------------------+
echo.
echo  [1/3] Preparando e validando o aplicativo Windows...
set "CRF_NO_PAUSE=1"
call "%~dp0..\WindowsApp\build-windows.bat"
cd /d "%~dp0"
if errorlevel 1 goto :build_error
if not exist "%~dp0..\WindowsApp\dist\SuperLigaFC.exe" goto :missing_exe

echo.
echo  [2/3] Localizando o Inno Setup 7 ou 6...
set "ISCC=%ProgramFiles%\Inno Setup 7\ISCC.exe"
if not exist "%ISCC%" set "ISCC=%ProgramFiles(x86)%\Inno Setup 7\ISCC.exe"
if not exist "%ISCC%" set "ISCC=%ProgramFiles%\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" set "ISCC=%ProgramFiles(x86)%\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" (
  echo  [FALHA] Inno Setup nao foi encontrado.
  echo          Instale Inno Setup 6.7.4 ou mais recente e tente novamente.
  echo          https://jrsoftware.org/isdl.php
  goto :error
)
if not exist "Output" mkdir "Output"

echo.
echo  [3/3] Montando o instalador CRF 2.8.0...
"%ISCC%" /O"%CD%\Output" "SuperLigaFC.iss"
if errorlevel 1 (
  echo  [FALHA] O Inno Setup nao conseguiu montar o instalador.
  goto :error
)
if not exist "Output\CRF-2.8.0-Instalador-Windows.exe" (
  echo  [FALHA] O instalador esperado nao foi localizado.
  goto :error
)
echo.
echo  +----------------------------------------------------------------------------------+
echo  ^|  CONCLUIDO! Instalador CRF 2.8.0 criado com sucesso.                              ^|
echo  +----------------------------------------------------------------------------------+
echo.
echo  Arquivo: %CD%\Output\CRF-2.8.0-Instalador-Windows.exe
echo.
pause
exit /b 0

:build_error
echo  [FALHA] A compilacao do aplicativo Windows nao foi concluida.
goto :error
:missing_exe
echo  [FALHA] SuperLigaFC.exe nao foi encontrado em WindowsApp\dist.
:error
echo.
pause
exit /b 1
