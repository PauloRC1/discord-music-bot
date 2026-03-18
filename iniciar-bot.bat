@echo off
setlocal

cd /d "%~dp0"

echo [1/2] Subindo Lavalink...
docker compose up -d
if errorlevel 1 (
  echo Falha ao subir o Lavalink.
  pause
  exit /b 1
)

echo Aguardando o Lavalink ficar pronto...
timeout /t 8 /nobreak >nul

echo [2/2] Iniciando bot...
node dist\index.js
if errorlevel 1 (
  echo O bot fechou com erro.
  pause
  exit /b 1
)

echo Bot encerrado.
pause
