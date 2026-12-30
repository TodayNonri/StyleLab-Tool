@echo off
rem Style Lab viewer: start local server + open browser
cd /d "%~dp0"
echo Starting Style Lab server on http://localhost:5970 ...
echo (Close the "StyleLab server" window to stop it)
start "StyleLab server" cmd /k node tools\server.mjs 5970
timeout /t 2 /nobreak >nul
start "" http://localhost:5970/
