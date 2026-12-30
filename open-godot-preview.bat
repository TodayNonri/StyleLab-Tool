@echo off
rem Run the Godot preview (lineup of exported characters). Space = idle/work, click = react
rem Uses %GODOT% if set, then C:\godot, then godot on PATH
cd /d "%~dp0"
if not defined GODOT if exist "C:\godot\bin\godot.windows.editor.x86_64.exe" set "GODOT=C:\godot\bin\godot.windows.editor.x86_64.exe"
if not defined GODOT set "GODOT=godot"
"%GODOT%" --path "%~dp0godot"
