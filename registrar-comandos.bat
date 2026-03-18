@echo off
setlocal

cd /d "%~dp0"

echo Registrando slash commands...
node dist\registerCommands.js
if errorlevel 1 (
  echo Falha ao registrar os slash commands.
  pause
  exit /b 1
)

echo Slash commands registrados com sucesso.

pause
