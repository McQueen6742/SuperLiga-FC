@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title CRF 2.8.0 - Compilacao Windows com atualizador
color 0A
mode con cols=92 lines=34 >nul 2>nul
cls
call :banner
echo  [01/05] Conferindo SDK .NET 8...
where dotnet >nul 2>nul
if errorlevel 1 (
  call :fail "SDK .NET nao encontrado. Instale o SDK .NET 8."
  echo  https://dotnet.microsoft.com/download/dotnet/8.0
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
echo  [02/05] Atualizando e validando o site interno...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Update-SiteBundle.ps1"
if errorlevel 1 (
  call :fail "O pacote interno nao passou na validacao."
  goto :error
)
echo.
echo  [03/05] Compilando o aplicativo autocontido...
if not exist "dist" mkdir "dist"
dotnet publish SuperLigaFC.Windows.csproj -c Release -r win-x64 --self-contained true -o "dist\publish"
if errorlevel 1 (
  call :fail "A compilacao .NET falhou."
  goto :error
)
echo.
echo  [04/05] Preparando o gerador de instalador Velopack...
set "PATH=%PATH%;%USERPROFILE%\.dotnet\tools"
where vpk >nul 2>nul
if errorlevel 1 (
  dotnet tool install --global vpk --version 1.2.161
  if errorlevel 1 (
    call :fail "Nao foi possivel instalar o gerador Velopack."
    goto :error
  )
  set "PATH=%PATH%;%USERPROFILE%\.dotnet\tools"
) else (
  dotnet tool update --global vpk --version 1.2.161 >nul 2>nul
  if errorlevel 1 (
    dotnet tool install --global vpk --version 1.2.161 >nul 2>nul
  )
)
where vpk >nul 2>nul
if errorlevel 1 (
  call :fail "O comando vpk nao ficou disponivel."
  goto :error
)
echo.
echo  [05/05] Gerando o instalador com atualizacao automatica...
if not exist "dist\Releases" mkdir "dist\Releases"
vpk pack --packId "CRF.ConfederacaoReinaldo" --packVersion "%APP_VERSION%" --packDir "%CD%\dist\publish" --mainExe "SuperLigaFC.exe" --packTitle "CRF" --packAuthors "CRF" --icon "%CD%\Assets\superliga.ico" --outputDir "%CD%\dist\Releases" --shortcuts "Desktop,StartMenuRoot" --releaseNotes "%CD%\RELEASE_NOTES.md"
if errorlevel 1 (
  call :fail "O pacote Velopack nao foi gerado."
  goto :error
)
if not exist "dist\Releases\CRF.ConfederacaoReinaldo-Setup.exe" (
  call :fail "O Setup nao apareceu na pasta Releases."
  goto :error
)
echo.
call :success "Instalador CRF %APP_VERSION% gerado com atualizador!"
echo  Arquivo: %CD%\dist\Releases\CRF.ConfederacaoReinaldo-Setup.exe
echo  Para atualizacoes delta, publique a versao no GitHub Releases.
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
echo  ^|                         COMPILACAO WINDOWS  /  2.8.0                            ^|
echo  +----------------------------------------------------------------------------------+
echo.
exit /b 0
:fail
echo  [FALHA] %~1
exit /b 0
:success
echo  [  OK  ] %~1
exit /b 0
