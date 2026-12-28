@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title CRF 2.8.0 - Preparacao do aplicativo Windows
color 0A
mode con cols=92 lines=32 >nul 2>nul
cls
call :banner
echo  [01/04] Conferindo ferramentas e ambiente...
where dotnet >nul 2>nul
if errorlevel 1 (
  call :fail "SDK .NET nao encontrado. Instale o SDK .NET 8 para Windows."
  echo  https://dotnet.microsoft.com/download/dotnet/8.0
  goto :error
)
for /f "tokens=1" %%V in ('dotnet --version') do set "DOTNET_VERSION=%%V"
echo          .NET SDK: %DOTNET_VERSION%
echo.
echo  [02/04] Conferindo e atualizando os arquivos internos do site...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Update-SiteBundle.ps1"
if errorlevel 1 (
  call :fail "O pacote interno nao passou na validacao."
  goto :error
)
echo.
echo  [03/04] Compilando CRF para Windows 64 bits...
dotnet publish SuperLigaFC.Windows.csproj -c Release -r win-x64 --self-contained true /p:PublishSingleFile=true /p:IncludeNativeLibrariesForSelfExtract=true /p:EnableCompressionInSingleFile=true
if errorlevel 1 (
  call :fail "A compilacao .NET falhou. O pacote interno validado foi preservado."
  echo          Confira a conexao e tente novamente para restaurar o WebView2.
  goto :error
)
echo.
echo  [04/04] Instalando o executavel na pasta dist...
if not exist "dist" mkdir "dist"
copy /Y "bin\Release\net8.0-windows\win-x64\publish\SuperLigaFC.exe" "dist\SuperLigaFC.exe" >nul
if errorlevel 1 (
  call :fail "Nao foi possivel copiar o executavel para dist."
  goto :error
)
echo.
call :success "Aplicativo CRF compilado com sucesso!"
echo  Arquivo: %CD%\dist\SuperLigaFC.exe
echo  Requisito de execucao: Microsoft Edge WebView2 Runtime.
echo.
if not defined CRF_NO_PAUSE pause
exit /b 0

:error
echo.
if not defined CRF_NO_PAUSE pause
exit /b 1

:banner
echo.
echo  +----------------------------------------------------------------------------------+
echo  ^|                         CRF  -  CONFEDERACAO REINALDO                           ^|
echo  ^|                         CENTRAL DE INSTALACAO  /  2.8.0                         ^|
echo  +----------------------------------------------------------------------------------+
echo.
exit /b 0
:fail
echo  [FALHA] %~1
exit /b 0
:success
echo  [  OK  ] %~1
exit /b 0
