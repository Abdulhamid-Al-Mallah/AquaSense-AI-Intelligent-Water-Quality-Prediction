@echo off
rem Starts the database, backend and frontend, then opens the app in the browser.
rem Anything that is already running is left as it is.
setlocal
title AquaSense AI Launcher
set "ROOT=%~dp0"
set "MONGO_HOME=%USERPROFILE%\mongodb-local"

if not exist "%ROOT%backend\.env" (
  echo backend\.env is missing. Create it with MONGO_URI and JWT_SECRET first.
  goto failed
)

echo [1/3] Database
call :is_running 27017
if not errorlevel 1 goto backend
if not exist "%MONGO_HOME%\bin\mongod.exe" (
  echo       No local MongoDB found. Using the database set in backend\.env.
  goto backend
)
start "AquaSense Database" /min "%MONGO_HOME%\bin\mongod.exe" --dbpath "%MONGO_HOME%\data" --bind_ip 127.0.0.1 --port 27017
call :wait_for 27017 Database || goto failed

:backend
echo [2/3] Backend
call :is_running 5000
if not errorlevel 1 goto frontend
if not exist "%ROOT%backend\node_modules" call npm --prefix "%ROOT%backend" install
start "AquaSense Backend" /min /d "%ROOT%backend" cmd /k npm start
call :wait_for 5000 Backend || goto failed

:frontend
echo [3/3] Frontend
call :is_running 3000
if not errorlevel 1 goto ready
if not exist "%ROOT%frontend\node_modules" call npm --prefix "%ROOT%frontend" install
start "AquaSense Frontend" /min /d "%ROOT%frontend" cmd /k npm run dev
call :wait_for 3000 Frontend || goto failed

:ready
echo.
echo AquaSense is ready: http://localhost:3000
echo To stop it, close the minimized AquaSense windows in the taskbar.
start "" http://localhost:3000
exit /b 0

:failed
echo.
echo AquaSense did not start. Check the AquaSense windows in the taskbar for the error.
pause
exit /b 1

rem Succeeds when something accepts connections on port %1
:is_running
powershell -NoProfile -Command "try { (New-Object Net.Sockets.TcpClient('localhost', %1)).Close() } catch { exit 1 }"
exit /b %errorlevel%

rem Waits up to 60 seconds for port %1. %2 is the name shown in messages.
:wait_for
powershell -NoProfile -Command "$limit = (Get-Date).AddSeconds(60); while ((Get-Date) -lt $limit) { try { (New-Object Net.Sockets.TcpClient('localhost', %1)).Close(); exit 0 } catch { Start-Sleep -Milliseconds 500 } }; exit 1"
if errorlevel 1 echo       %2 did not answer on port %1.
exit /b %errorlevel%
