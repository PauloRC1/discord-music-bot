@echo off
setlocal

cd /d "%~dp0"

echo Parando Lavalink...
docker compose down
if errorlevel 1 (
  echo Falha ao parar o Lavalink.
  pause
  exit /b 1
)

echo Lavalink parado.

pause
