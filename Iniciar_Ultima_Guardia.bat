@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto no_node
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 18 ? 0 : 1)" >nul 2>nul
if errorlevel 1 goto old_node

rem If the local game server is already running, reuse it.
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/' -TimeoutSec 1 | Out-Null; exit 0 } catch { exit 1 }" >nul 2>nul
if not errorlevel 1 goto open_game

start "Terminal Cero - servidor local" /min /D "%~dp0" node tools\server.mjs
set /a attempts=0

:wait_server
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/' -TimeoutSec 1 | Out-Null; exit 0 } catch { exit 1 }" >nul 2>nul
if not errorlevel 1 goto open_game
set /a attempts+=1
if %attempts% geq 20 goto server_error
timeout /t 1 /nobreak >nul
goto wait_server

:open_game
start "" "http://127.0.0.1:3000/"
exit /b 0

:no_node
echo No se encontro Node.js. Instala Node.js 18 o posterior y vuelve a ejecutar este archivo.
pause
exit /b 1

:old_node
echo Se requiere Node.js 18 o posterior.
pause
exit /b 1

:server_error
echo No se pudo iniciar el servidor local en el puerto 3000.
echo Comprueba si otro programa esta usando ese puerto y vuelve a intentarlo.
pause
exit /b 1
