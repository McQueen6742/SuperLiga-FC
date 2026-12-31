@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title CRF 2.9.2 - Compilacao Windows
color 0A
mode con cols=92 lines=34 >nul 2>nul
cls
call :banner
echo  [01/04] Conferindo SDK .NET 8...
where dotnet >nul 2>nul
if errorlevel 1 (
  call :fail "SDK .NET nao encontrado. Instale o SDK .NET 8."
  echo  https://dotnet.microsoft.com/pt-br/download/dotnet/8.0
  goto :error
)
dotnet --list-sdks | findstr /R "^8\." >nul
if errorlevel 1 (
  call :fail "O SDK .NET 8 nao foi encontrado neste computador."
  goto :error
)
for /f "tokens=1" %%V in ('dotnet --version') do set "DOTNET_VERSION=%%V"
echo          .NET SDK: %DOTNET_VERSION%
for /f "usebackq tokens=*" %%V in (`powershell -NoProfile -Command "$p=[xml](Get-Content -Raw 'SuperLigaFC.Windows.csproj'); $p.Project.PropertyGroup.Version"`) do set "APP_VERSION=%%V"
if not defined APP_VERSION (
  call :fail "Nao foi possivel ler a versao do projeto."
  goto :error
)
echo          Versao: %APP_VERSION%
echo.
echo  [02/04] Atualizando e validando os arquivos do site...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Update-SiteBundle.ps1"
if errorlevel 1 (
  call :fail "O pacote interno do site nao passou na validacao."
  goto :error
)
echo.
echo  [03/04] Preparando a compilacao limpa...
if exist "dist" rmdir /s /q "dist"
mkdir "dist"
if errorlevel 1 (
  call :fail "Nao foi possivel preparar a pasta de saida."
  goto :error
)
echo.
echo  [04/04] Compilando o aplicativo Windows autocontido...
dotnet publish SuperLigaFC.Windows.csproj -c Release -r win-x64 --self-contained true -o "%CD%\dist"
if errorlevel 1 (
  call :fail "A compilacao .NET falhou."
  goto :error
)
if not exist "dist\SuperLigaFC.exe" (
  call :fail "O executavel nao foi encontrado na pasta dist."
  goto :error
)
echo.
call :success "Aplicativo CRF compilado com sucesso!"
echo  Arquivo: %CD%\dist\SuperLigaFC.exe
echo  Versao: %APP_VERSION%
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
echo  ^|                         COMPILACAO WINDOWS  /  2.9.2                            ^|
echo  +----------------------------------------------------------------------------------+
echo.
exit /b 0
:fail
echo  [FALHA] %~1
exit /b 0
:success
echo  [  OK  ] %~1
exit /b 0
