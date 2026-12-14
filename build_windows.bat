@echo off
title Compilar UTN AED IDE a Ejecutable Windows (.exe)
echo ========================================================
echo   Compilador de UTN AED IDE a Ejecutable (.exe)
echo   Creador: Gustavo Felix Fernandez Calvi
echo   GitHub: https://github.com/gustavoffc
echo ========================================================
echo.

where pyinstaller >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo Instalando PyInstaller...
    pip install pyinstaller
)

echo.
echo Compilando aplicacion con icono oficial...
pyinstaller --noconfirm --onedir --windowed ^
    --name "UTN_AED_IDE" ^
    --icon "static\icons\app_icon.ico" ^
    --add-data "index.html;." ^
    --add-data "static;static" ^
    --add-data "ejemplos_datos;ejemplos_datos" ^
    app.py

echo.
echo ========================================================
echo  Compilacion exitosa!
echo  El ejecutable se encuentra en: dist\UTN_AED_IDE\UTN_AED_IDE.exe
echo ========================================================
pause
