#!/bin/bash
cd "$(dirname "$0")"
echo "========================================================"
echo "  UTN AED IDE - Algoritmos y Estructuras de Datos"
echo "  CREADOR: Gustavo Felix Fernandez Calvi"
echo "  GitHub: https://github.com/gustavoffc"
echo "  LinkedIn: https://www.linkedin.com/in/fernandezcalvi"
echo "========================================================"
echo ""

if command -v python3 &>/dev/null; then
    python3 app.py
elif command -v python &>/dev/null; then
    python app.py
else
    echo "Abriendo en navegador..."
    xdg-open index.html 2>/dev/null || sensible-browser index.html 2>/dev/null || firefox index.html 2>/dev/null
fi
