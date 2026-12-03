@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

where powershell.exe >nul 2>nul
if errorlevel 1 goto no_powershell

rem Reuse the game server if it is already running.
powershell -NoProfile -Command "try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/' -TimeoutSec 1; if ($r.Headers['X-Local-Game'] -eq 'Ultima Guardia') { exit 0 }; exit 1 } catch { exit 1 }" >nul 2>nul
if not errorlevel 1 goto open_game

start "Terminal Cero - servidor local" /min /D "%~dp0" powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File tools\server.ps1
set /a attempts=0

:wait_server
powershell -NoProfile -Command "try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/' -TimeoutSec 1; if ($r.Headers['X-Local-Game'] -eq 'Ultima Guardia') { exit 0 }; exit 1 } catch { exit 1 }" >nul 2>nul
if not errorlevel 1 goto open_game
set /a attempts+=1
if %attempts% geq 20 goto server_error
timeout /t 1 /nobreak >nul
goto wait_server

:open_game
start "" "http://127.0.0.1:3000/"
exit /b 0

:no_powershell
echo No se encontro Windows PowerShell, necesario para iniciar el servidor local.
pause
exit /b 1

:server_error
echo No se pudo iniciar el servidor local en el puerto 3000.
echo Comprueba si otro programa esta usando ese puerto y vuelve a intentarlo.
pause
exit /b 1
