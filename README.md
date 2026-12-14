# UTN AED IDE - Pseudocodigo UTN FRRe

[![Probalo online](https://img.shields.io/badge/probalo%20online-gustavoffc.github.io%2Futn--aed--ide-2f6bd8?style=flat-square)](https://gustavoffc.github.io/utn-aed-ide/)
![JavaScript](https://img.shields.io/badge/JavaScript-sin%20dependencias-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Python](https://img.shields.io/badge/Python-servidor%20local%20opcional-3776AB?style=flat-square&logo=python&logoColor=white)

> **Entorno de Programacion, Simulacion Didactica y Practica para Parciales**  
> Disenado para los alumnos de la materia *Algoritmos y Estructuras de Datos (AED)* de la **Universidad Tecnologica Nacional - Facultad Regional Resistencia (UTN FRRe)**.

---

### Creador y Contacto
* **Creador y Desarrollador:** Gustavo Felix Fernandez Calvi (Alumno de AED - UTN FRRe)
* **GitHub:** [github.com/gustavoffc](https://github.com/gustavoffc)
* **LinkedIn:** [linkedin.com/in/fernandezcalvi](https://www.linkedin.com/in/fernandezcalvi)
* **Licencia:** Uso Academico y Estudiantil Libre (Prohibida su venta o distribucion comercial).

---

## Caracteristicas Principales

1. **Sintaxis Oficial UTN FRRe (Pascal sin begin):**
   - **Case-insensitive:** Acepta mayusculas y minusculas indistintamente (`SI` = `si` = `Si`, `MIENTRAS` = `mientras`).
   - Soporta indistintamente `ACCION ... FIN_ACCION`, `ALGORITMO ... FIN_ALGORITMO` y **`PROCESO ... FIN_PROCESO`**.
   - Terminadores de bloque: `FIN_SI` (o `FINSI`, `FSI`), `FIN_MIENTRAS`, `REPETIR ... HASTA QUE`, `FIN_PARA`.

2. **Ejecucion Directa Instantanea (Maximo Rendimiento):**
   - El boton **Ejecutar Directo** corre todo el codigo a maxima velocidad en milisegundos.
   - Ideal para **archivos de 4,000 a 100,000+ filas** (como algoritmos de corte de control, ordenamiento o filtros masivos), sin congelar la pantalla.

3. **Modos Didacticos de Depuracion:**
   - **Paso a Paso:** Avanza sentencia por sentencia resaltando la linea exacta de ejecucion con `[>]`.
   - **Auto-Paso:** Avanza automaticamente a velocidad regulable con el deslizador.

4. **Archivos Excel y Registros con Paginacion Inteligente:**
   - Lee y graba planillas Excel comenzando en la casilla superior izquierda (A1) hacia abajo.
   - Cuenta con **Paginacion Inteligente (50 filas por pagina)** que permite visualizar planillas de mas de 100,000 filas de forma instantanea y fluida a 60 FPS.
   - Primitivas: `ABRIR E/ (Arch)`, `ABRIR /S (Arch)`, `LEER(Arch, Reg)`, `GRABAR(Arch, Reg)`, `RE-ESCRIBIR(Arch, Reg)`, `CERRAR(Arch)` y `FDA(Arch)`.
   - Boton para exportar el resultado a archivos `.xlsx` reales.

5. **Listas Enlazadas - Simulacion de Memoria Heap en Excel (3 Columnas):**
   - Modela el Heap como una tabla fija de 3 columnas:
     $$\text{Direccion / ID} \quad\mid\quad \text{Dato} \quad\mid\quad \text{Puntero Siguiente (prox)}$$
   - Muestra arriba `Cabecera = 1001` (o `Prim`).
   - Rompe la secuencialidad fisica y genera el **diagrama grafico de nodos enlazados con flechas**.
   - Primitivas: `NUEVO(P)`, `DISPONER(P)`, `P^.dato := valor`, `P^.prox := Q`.

6. **Terminal / Consola Integrada:**
   - Visualiza salidas de `ESCRIBIR(...)` y permite ingreso interactivo para `LEER(...)`.

7. **Inspector de Variables (Ambiente):**
   - Muestra cada variable y se ilumina al modificarse (`c := c + 1`).

8. **Modo Oscuro y Modo Claro:**
   - Diseno limpio, moderno y profesional sin emojis.

---

## Como Ejecutar la Aplicacion

### En Mac:
* Hace doble click en **`AlgoritmosIDE(Mac).app`** (Aplicacion nativa con icono oficial).
* O hace doble click en **`AlgoritmosIDE(Mac).command`**.

### En Windows:
* Hace doble click en **`AlgoritmosIDE(Windows).bat`**.
* Si la computadora no tiene Python, abrira automaticamente `index.html` en el navegador.

### En Linux:
* Hace doble click en **`AlgoritmosIDE(Linux).sh`** (o ejecuta `./AlgoritmosIDE(Linux).sh` en la terminal).

### Online, sin instalar nada:
* Entra a **https://gustavoffc.github.io/utn-aed-ide/**. Todo corre en tu navegador, incluida la lectura de archivos `.xlsx`.

### Sin Servidor (100% Offline):
* Podes abrir directamente **`index.html`** en cualquier navegador web. ¡Funciona de inmediato sin necesidad de instalar nada!

---

## Como Generar un Ejecutable `.exe` para Windows

Si queres compartirle a tus companeros un archivo `.exe` con el icono integrado:
1. En tu computadora con Windows, abri la carpeta del proyecto.
2. Hace doble click en **`build_windows.bat`**.
3. El script utilizara PyInstaller y el icono oficial `static/icons/app_icon.ico` para generar:
   ```
   dist/UTN_AED_IDE/UTN_AED_IDE.exe
   ```
4. Podes compartir esa carpeta o comprimirla en un `.zip` para que tus companeros hagan doble click y usen la aplicacion directamente.

---

## Preguntas Frecuentes

### ¿Por que pide permiso para redes domesticas al iniciar?
El script `app.py` crea un servidor local en tu propia maquina en `127.0.0.1` (`localhost`) para servir la interfaz y permitir exportar archivos Excel. Por seguridad, el Firewall de Windows/Mac siempre consulta cuando un programa abre un puerto local.
**No se conecta a internet ni envia datos al exterior**; es 100% privado y seguro.

### ¿Se pueden procesar archivos Excel gigantes?
Si. Gracias al motor de **Ejecucion Directa** y a la **Paginacion Inteligente**, podes procesar archivos de 4,000 a mas de 100,000 registros sin trabas.
