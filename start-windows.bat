@echo off
setlocal
cd /d "%~dp0"
if not exist "engine\stockfish-19-single.js" goto install_engine
if not exist "engine\stockfish-19-single.wasm" goto install_engine
for %%A in ("engine\stockfish-19-single.wasm") do if %%~zA LSS 10000000 goto install_engine
goto start_server

:install_engine
echo.
echo Full Stockfish 19 single-threaded engine is not installed.
echo The official engine download is about 94 MB and only happens once.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-full-stockfish.ps1"
if errorlevel 1 (
  echo.
  echo Engine installation failed. Check your internet connection and rerun this file.
  pause
  exit /b 1
)

:start_server
echo.
echo Quiet Square Chess is running at http://127.0.0.1:8000/index.html
echo Press Ctrl+C to stop the server.
start "" powershell -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:8000/index.html'"
py -3 start_server.py
if errorlevel 1 python start_server.py
pause
