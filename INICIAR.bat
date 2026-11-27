@echo off
cd /d "%~dp0"
echo Iniciando Mi recorrido - Psicopedagogia...
echo Cuando se abra el navegador, entra a http://localhost:8000
start "" http://localhost:8000
py -m http.server 8000
pause
