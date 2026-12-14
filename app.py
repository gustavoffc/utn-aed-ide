#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
UTN AED IDE - Entorno de Desarrollo y Simulacion de Pseudocodigo
Facultad Regional Resistencia (UTN FRRe)
Creador y Desarrollador: Gustavo Felix Fernandez Calvi
GitHub: https://github.com/gustavoffc
LinkedIn: https://www.linkedin.com/in/fernandezcalvi

Lanzador y Servidor Local Multiplataforma (Mac, Windows, Linux).
100% local (127.0.0.1, offline) sin dependencias obligatorias.
"""

import sys
import os
import json
import socket
import threading
import webbrowser
import subprocess
from http.server import HTTPServer, SimpleHTTPRequestHandler
import urllib.parse
import zipfile
import xml.etree.ElementTree as ET
import io

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

def find_free_port(start_port=8080):
    for port in range(start_port, start_port + 50):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(('127.0.0.1', port))
                return port
            except OSError:
                continue
    return start_port

def parse_xlsx_bytes(content_bytes):
    """Extrae las filas y celdas de un archivo Excel .xlsx usando solo biblioteca estándar."""
    with zipfile.ZipFile(io.BytesIO(content_bytes), 'r') as z:
        shared_strings = []
        if 'xl/sharedStrings.xml' in z.namelist():
            tree = ET.fromstring(z.read('xl/sharedStrings.xml'))
            ns = {'ns': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
            for si in tree.findall('.//ns:si', ns):
                t = si.find('.//ns:t', ns)
                shared_strings.append(t.text if (t is not None and t.text) else '')

        # Leer la primera hoja
        sheet_target = 'xl/worksheets/sheet1.xml'
        if sheet_target not in z.namelist():
            sheets = [n for n in z.namelist() if n.startswith('xl/worksheets/sheet')]
            sheet_target = sheets[0] if sheets else None

        if not sheet_target:
            return [], []

        sheet_xml = z.read(sheet_target)
        tree = ET.fromstring(sheet_xml)
        ns = {'ns': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
        rows = []
        for row in tree.findall('.//ns:row', ns):
            r_vals = []
            for c in row.findall('.//ns:c', ns):
                cell_type = c.get('t')
                v = c.find('.//ns:v', ns)
                t = c.find('.//ns:t', ns)
                if t is not None and t.text:
                    r_vals.append(t.text)
                elif cell_type == 's' and v is not None and v.text:
                    idx = int(v.text)
                    r_vals.append(shared_strings[idx] if idx < len(shared_strings) else '')
                elif cell_type == 'inlineStr':
                    it = c.find('.//ns:is/ns:t', ns)
                    r_vals.append(it.text if (it is not None and it.text) else '')
                elif v is not None and v.text:
                    val_str = v.text
                    try:
                        if '.' in val_str:
                            r_vals.append(float(val_str))
                        else:
                            r_vals.append(int(val_str))
                    except ValueError:
                        r_vals.append(val_str)
                else:
                    r_vals.append('')
            rows.append(r_vals)

        headers = rows[0] if rows else []
        data_rows = rows[1:] if len(rows) > 1 else []
        return headers, data_rows

class AEDRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == '/api/parse_excel':
            try:
                content_length = int(self.headers.get('Content-Length', 0))
                body = self.rfile.read(content_length)

                # Si es multipart/form-data
                content_type = self.headers.get('Content-Type', '')
                if 'boundary=' in content_type:
                    boundary = content_type.split('boundary=')[1].encode()
                    parts = body.split(b'--' + boundary)
                    file_bytes = b''
                    for part in parts:
                        if b'filename=' in part:
                            header_end = part.find(b'\r\n\r\n')
                            if header_end != -1:
                                file_bytes = part[header_end + 4:]
                                if file_bytes.endswith(b'\r\n'):
                                    file_bytes = file_bytes[:-2]  # solo el separador multipart, no bytes del archivo
                                break
                    if file_bytes:
                        headers, rows = parse_xlsx_bytes(file_bytes)
                        self.send_json({'success': True, 'headers': headers, 'rows': rows})
                        return
                self.send_json({'success': False, 'error': 'No se encontró archivo en el cuerpo'})
            except Exception as e:
                self.send_json({'success': False, 'error': str(e)})
            return

        self.send_error(404, "Not Found")

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == '/api/ping':
            self.send_json({'status': 'ok', 'app': 'UTN AED IDE', 'version': '1.0.0'})
            return
        super().do_GET()

    def send_json(self, data):
        response_bytes = json.dumps(data).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(response_bytes)))
        self.end_headers()
        self.wfile.write(response_bytes)

    def log_message(self, format, *args):
        # Desactivar logs ruidosos para una consola limpia
        pass

def launch_desktop_window(url):
    """Intenta abrir la aplicación en modo ventana nativa sin barra de direcciones."""
    # 1. Probar pywebview si está instalado
    try:
        import webview
        webview.create_window('UTN AED IDE - Pseudocódigo UTN FRRe', url, width=1280, height=800)
        webview.start()
        return True
    except ImportError:
        pass

    # 2. Probar Chrome / Edge en modo aplicación (--app=URL)
    browsers = []
    if sys.platform == 'darwin': # Mac
        browsers = [
            ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', f'--app={url}'],
            ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', f'--app={url}'],
            ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', f'--app={url}']
        ]
    elif sys.platform.startswith('win'): # Windows
        local_app_data = os.environ.get('LOCALAPPDATA', '')
        program_files = os.environ.get('ProgramFiles', 'C:\\Program Files')
        program_files_x86 = os.environ.get('ProgramFiles(x86)', 'C:\\Program Files (x86)')

        browsers = [
            [os.path.join(program_files, 'Google\\Chrome\\Application\\chrome.exe'), f'--app={url}'],
            [os.path.join(program_files_x86, 'Google\\Chrome\\Application\\chrome.exe'), f'--app={url}'],
            [os.path.join(program_files, 'Microsoft\\Edge\\Application\\msedge.exe'), f'--app={url}'],
            [os.path.join(program_files_x86, 'Microsoft\\Edge\\Application\\msedge.exe'), f'--app={url}']
        ]

    for cmd in browsers:
        if os.path.exists(cmd[0]):
            try:
                subprocess.Popen(cmd)
                return True
            except Exception:
                continue

    # 3. Fallback: Abrir en navegador predeterminado
    webbrowser.open(url)
    return True

def main():
    port = find_free_port(8080)
    server_address = ('127.0.0.1', port)
    httpd = HTTPServer(server_address, AEDRequestHandler)
    url = f"http://127.0.0.1:{port}"

    print("=" * 65)
    print("   UTN AED IDE - Pseudocodigo UTN FRRe")
    print("   CREADOR: Gustavo Felix Fernandez Calvi")
    print("   GitHub: https://github.com/gustavoffc")
    print("   LinkedIn: https://www.linkedin.com/in/fernandezcalvi")
    print("=" * 65)
    print(f"\nServidor local iniciado en: {url}")
    print("100% offline (sin envio de datos a internet ni redes externas).")
    print("Abriendo la aplicacion en tu pantalla...")
    print("Presiona Ctrl+C para salir.\n")

    threading.Timer(0.8, lambda: launch_desktop_window(url)).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nCerrando UTN AED IDE. ¡Hasta pronto!")
        httpd.server_close()
        sys.exit(0)

if __name__ == '__main__':
    main()
