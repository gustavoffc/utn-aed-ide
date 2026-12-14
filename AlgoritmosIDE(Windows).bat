@echo off
title UTN AED IDE - Pseudocodigo UTN FRRe
echo ========================================================
echo   UTN AED IDE - Algoritmos y Estructuras de Datos
echo   CREADOR: Gustavo Felix Fernandez Calvi
echo   GitHub: https://github.com/gustavoffc
echo   LinkedIn: https://www.linkedin.com/in/fernandezcalvi
echo ========================================================
echo.

where python >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo Iniciando con Python...
    python app.py
) else (
    where py >nul 2>nul
    if %ERRORLEVEL% equ 0 (
        echo Iniciando con Py Launcher...
        py app.py
    ) else (
        echo Python no detectado en el PATH del sistema.
        echo Abriendo directamente en tu navegador web...
        start index.html
    )
)
