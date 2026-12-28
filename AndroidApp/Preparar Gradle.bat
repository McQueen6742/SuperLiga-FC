@echo off
setlocal
cd /d "%~dp0"
if not exist "gradle\wrapper" mkdir "gradle\wrapper"
if exist "gradle\wrapper\gradle-wrapper.jar" (
  echo Gradle Wrapper ja esta preparado.
  exit /b 0
)
echo Baixando o pequeno componente oficial do Gradle Wrapper...
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/gradle/gradle/v8.13.0/gradle/wrapper/gradle-wrapper.jar' -OutFile 'gradle/wrapper/gradle-wrapper.jar' -UseBasicParsing; if ((Get-Item 'gradle/wrapper/gradle-wrapper.jar').Length -lt 10000) { throw 'Arquivo baixado parece incompleto.' } } catch { Write-Host $_.Exception.Message -ForegroundColor Red; exit 1 }"
if errorlevel 1 (
  echo Nao foi possivel baixar o Gradle Wrapper. Verifique a internet e tente novamente.
  exit /b 1
)
echo Gradle Wrapper preparado com sucesso.
exit /b 0
