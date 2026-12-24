@echo off
cd /d "%~dp0"
start "" http://localhost:8123
py -3 -m http.server 8123 -d site
