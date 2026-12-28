@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title CRF 2.9.0 - Atualizacao Android
color 0A
cls
echo ==========================================================
echo       CRF ^| ATUALIZADOR ANDROID 2.9.0
echo ==========================================================
echo.
echo Este processo compila o APK neste notebook para reutilizar
echo a assinatura local ja usada pelo aplicativo instalado.
echo.

set "DEBUG_KEYSTORE=%USERPROFILE%\.android\debug.keystore"
if not exist "%DEBUG_KEYSTORE%" (
  echo ERRO: a chave de assinatura local nao foi encontrada:
  echo %DEBUG_KEYSTORE%
  echo.
  echo Por seguranca, o script nao vai criar outra chave.
  echo Nao desinstale a CRF do celular. Recupere a chave usada
  echo para compilar o APK instalado antes de continuar.
  pause
  exit /b 1
)

echo [1/2] Chave local encontrada. Ela sera reutilizada.
echo [2/2] Compilando e validando o APK 2.9.0...
echo.
call "%~dp0Gerar APK Windows.bat"
if errorlevel 1 (
  echo.
  echo A compilacao nao foi concluida. Nenhum aplicativo foi desinstalado.
  pause
  exit /b 1
)
echo.
echo ==========================================================
echo APK 2.9.0 pronto.
echo Transfira CRF 2.9.0.apk para o celular e abra o arquivo.
echo Escolha ATUALIZAR. Nao escolha desinstalar.
echo ==========================================================
pause
exit /b 0
