@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title CRF 2.8.1 - Construtor Android
color 0A
mode con cols=84 lines=34 >nul 2>nul
cls

echo ==================================================
echo       CRF ^| CONSTRUTOR APK 2.8.1
echo ==================================================
echo  O assistente confere o ambiente, sincroniza os arquivos Web e valida o APK.
echo.

echo [1/4] Conferindo Java 17 e Android SDK...
rem Detecta Java 17 instalado no Windows.
if not defined JAVA_HOME (
  where java.exe >nul 2>nul
  if errorlevel 1 (
    echo ERRO: Java nao encontrado no PATH.
    echo O JDK 17 precisa estar instalado.
    pause
    exit /b 1
  )
) else if not exist "%JAVA_HOME%\bin\java.exe" (
  echo AVISO: JAVA_HOME aponta para uma pasta sem java.exe. Usando Java do PATH.
  set "JAVA_HOME="
  where java.exe >nul 2>nul
  if errorlevel 1 (
    echo ERRO: Java nao encontrado.
    pause
    exit /b 1
  )
)

rem Detecta o SDK que foi instalado sem Android Studio.
if not defined ANDROID_HOME if exist "C:\Android\Sdk" set "ANDROID_HOME=C:\Android\Sdk"
if not defined ANDROID_HOME if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
if not defined ANDROID_SDK_ROOT if defined ANDROID_HOME set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
if not defined ANDROID_HOME (
  echo ERRO: Android SDK nao encontrado.
  echo Esperado em C:\Android\Sdk ou no caminho ANDROID_HOME.
  pause
  exit /b 1
)

if not exist "%ANDROID_HOME%\platforms\android-36\android.jar" (
  echo ERRO: Android SDK Platform 36 nao encontrado em:
  echo %ANDROID_HOME%
  pause
  exit /b 1
)
if not exist "%ANDROID_HOME%\build-tools\36.0.0\aapt2.exe" (
  echo ERRO: Android Build-Tools 36.0.0 nao encontrado.
  pause
  exit /b 1
)

rem Sempre atualiza local.properties para o SDK deste computador.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$sdk=$env:ANDROID_HOME; $normalized=$sdk.Replace('\','/'); [IO.File]::WriteAllText('local.properties','sdk.dir='+$normalized,[Text.Encoding]::ASCII)"
if errorlevel 1 (
  echo ERRO: nao foi possivel configurar local.properties.
  pause
  exit /b 1
)

rem Valida a configuracao antes de compilar. Nao abre seletor e nao pede para copiar a chave.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Validar Config APK.ps1" -ConfigPath "%~dp0..\js\sync-config.js"
if errorlevel 1 (
  echo.
  echo Corrija js\sync-config.js antes de compilar.
  pause
  exit /b 1
)

if not exist "gradle\wrapper\gradle-wrapper.jar" call "Preparar Gradle.bat"
if errorlevel 1 (
  pause
  exit /b 1
)

rem Atualiza todos os arquivos web usados pelo APK.
if not exist "app\src\main\assets\www" mkdir "app\src\main\assets\www"
if not exist "app\src\main\assets\www\js" mkdir "app\src\main\assets\www\js"
if not exist "app\src\main\assets\www\css" mkdir "app\src\main\assets\www\css"
if not exist "app\src\main\assets\www\images" mkdir "app\src\main\assets\www\images"
copy /Y "..\index.html" "app\src\main\assets\www\index.html" >nul
if errorlevel 1 goto :copy_error
xcopy "..\js\*" "app\src\main\assets\www\js\" /E /I /Y >nul
if errorlevel 2 goto :copy_error
xcopy "..\css\*" "app\src\main\assets\www\css\" /E /I /Y >nul
if errorlevel 2 goto :copy_error
xcopy "..\images\*" "app\src\main\assets\www\images\" /E /I /Y >nul
if errorlevel 2 goto :copy_error
fc /b "..\js\sync-config.js" "app\src\main\assets\www\js\sync-config.js" >nul
if errorlevel 1 goto :copy_error

echo.
echo [2/4] Configuracao e arquivos do Android conferidos.
echo [3/4] Compilando APK de depuracao...
echo O Gradle usa o cache existente; nao precisa reinstalar Java nem Android SDK.
echo.
call gradlew.bat --no-daemon --max-workers=2 assembleDebug
if errorlevel 1 (
  echo.
  echo A compilacao falhou. Guarde as ultimas linhas do erro.
  pause
  exit /b 1
)

set "APK_ORIGINAL=app\build\outputs\apk\debug\app-debug.apk"
set "APK=app\build\outputs\apk\debug\CRF 2.8.1.apk"
if not exist "%APK_ORIGINAL%" (
  echo ERRO: o Gradle terminou, mas o APK nao foi encontrado.
  pause
  exit /b 1
)

copy /Y "%APK_ORIGINAL%" "%APK%" >nul
if errorlevel 1 (
  echo ERRO: nao foi possivel copiar o APK para o nome de distribuicao.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Verificar APK.ps1" -ApkPath "%~dp0%APK%" -SourceConfig "%~dp0..\js\sync-config.js"
if errorlevel 1 (
  echo.
  echo ERRO: a verificacao final do APK falhou. Nao instale este arquivo.
  pause
  exit /b 1
)

echo.
echo [4/4] Validacao final concluida.
echo ==================================================
echo APK GERADO E CONFERIDO COM SUCESSO!
echo ==================================================
echo Arquivo: %APK%
echo Versao: 2.8.1 - codigo 40
echo.
for %%F in ("%APK%") do echo Tamanho: %%~zF bytes
certutil -hashfile "%APK%" SHA256
echo.
start "" explorer.exe /select,"%CD%\%APK%"
pause
exit /b 0

:copy_error
echo ERRO: nao foi possivel copiar ou conferir os arquivos web do APK.
pause
exit /b 1
