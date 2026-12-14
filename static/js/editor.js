/**
 * AEDCodeEditor - Editor de código con resaltado de sintaxis tipo VS Code
 * Case-insensitive para pseudocódigo UTN FRRe, números de línea,
 * y resaltador de línea de ejecución en tiempo real.
 */

class AEDCodeEditor {
  constructor(containerElement, initialCode = '') {
    this.container = containerElement;
    this.initialCode = initialCode;
    this.activeLine = null;
    this.errorLine = null;
    this.init();
  }

  init() {
    this.container.innerHTML = `
      <div class="aed-editor-wrapper">
        <div class="editor-gutter" id="editorGutter"></div>
        <div class="editor-area">
          <pre class="editor-highlight-layer" id="editorHighlight" aria-hidden="true"><code></code></pre>
          <textarea class="editor-textarea" id="editorTextarea" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea>
        </div>
      </div>
    `;

    this.gutter = this.container.querySelector('#editorGutter');
    this.highlightLayer = this.container.querySelector('#editorHighlight code');
    this.textarea = this.container.querySelector('#editorTextarea');

    this.setValue(this.initialCode);
    this.bindEvents();
  }

  bindEvents() {
    this.textarea.addEventListener('input', () => {
      this.updateHighlight();
      this.updateGutter();
    });

    this.textarea.addEventListener('scroll', () => {
      this.syncScroll();
    });

    // Soporte para Tab y auto-indentación
    this.textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = this.textarea.selectionStart;
        const end = this.textarea.selectionEnd;
        const val = this.textarea.value;
        this.textarea.value = val.substring(0, start) + '   ' + val.substring(end);
        this.textarea.selectionStart = this.textarea.selectionEnd = start + 3;
        this.updateHighlight();
        this.updateGutter();
      } else if (e.key === 'Enter') {
        // Auto-indentación: preservar espacios de la línea anterior
        const start = this.textarea.selectionStart;
        const val = this.textarea.value;
        const currentLine = val.substring(0, start).split('\n').pop();
        const matchIndent = currentLine.match(/^\s*/);
        let extraIndent = '';
        const trimmed = currentLine.trim().toUpperCase();
        if (trimmed.endsWith('ENTONCES') || trimmed.endsWith('HACER') || trimmed === 'AMBIENTE' || trimmed === 'ALGORITMO' || trimmed.endsWith('REGISTRO') || trimmed.endsWith('PROCESO')) {
          extraIndent = '   ';
        }

        if (matchIndent && (matchIndent[0].length > 0 || extraIndent.length > 0)) {
          e.preventDefault();
          const indentStr = '\n' + matchIndent[0] + extraIndent;
          this.textarea.value = val.substring(0, start) + indentStr + val.substring(this.textarea.selectionEnd);
          this.textarea.selectionStart = this.textarea.selectionEnd = start + indentStr.length;
          this.updateHighlight();
          this.updateGutter();
        }
      }
    });
  }

  syncScroll() {
    const top = this.textarea.scrollTop;
    const left = this.textarea.scrollLeft;
    this.highlightLayer.parentElement.scrollTop = top;
    this.highlightLayer.parentElement.scrollLeft = left;
    this.gutter.scrollTop = top;
  }

  setValue(code) {
    this.textarea.value = code;
    this.updateHighlight();
    this.updateGutter();
  }

  getValue() {
    return this.textarea.value;
  }

  updateGutter() {
    const lines = this.textarea.value.split('\n');
    const lineCount = lines.length;
    let gutterHtml = '';

    for (let i = 1; i <= lineCount; i++) {
      let lineClass = 'gutter-line';
      let icon = '';

      if (this.activeLine === i) {
        lineClass += ' gutter-active-line';
        icon = '<span class="exec-pointer">▶</span>';
      }
      if (this.errorLine === i) {
        lineClass += ' gutter-error-line';
        icon = '<span class="error-pointer">❌</span>';
      }

      gutterHtml += `<div class="${lineClass}" data-line="${i}">${icon}<span class="line-num">${i}</span></div>`;
    }

    this.gutter.innerHTML = gutterHtml;
  }

  /**
   * Resalta la línea que se está ejecutando actualmente en el depurador
   */
  setActiveLine(lineNum) {
    this.activeLine = lineNum;
    this.errorLine = null;
    this.updateGutter();
    this.updateHighlight();

    if (lineNum) {
      // Auto-scroll para mantener visible la línea activa
      const lineHeight = 21; // aprox px por línea
      const targetScroll = (lineNum - 4) * lineHeight;
      if (Math.abs(this.textarea.scrollTop - targetScroll) > lineHeight * 5) {
        this.textarea.scrollTop = Math.max(0, targetScroll);
      }
    }
  }

  setErrorLine(lineNum) {
    this.errorLine = lineNum;
    this.updateGutter();
    this.updateHighlight();
  }

  clearIndicators() {
    this.activeLine = null;
    this.errorLine = null;
    this.updateGutter();
    this.updateHighlight();
  }

  /**
   * Motor de Resaltado de Sintaxis (Highlighter)
   * Colorea palabras clave estilo VS Code (case-insensitive)
   */
  updateHighlight() {
    const rawCode = this.textarea.value;
    const lines = rawCode.split('\n');
    let highlightedLines = [];

    for (let i = 0; i < lines.length; i++) {
      const lineNum = i + 1;
      const lineText = lines[i];
      let formattedLine = this.highlightSyntaxLine(lineText);

      let lineDivClass = 'code-line';
      if (this.activeLine === lineNum) {
        lineDivClass += ' code-line-exec-active';
      }
      if (this.errorLine === lineNum) {
        lineDivClass += ' code-line-error-active';
      }

      highlightedLines.push(`<div class="${lineDivClass}">${formattedLine || '&nbsp;'}</div>`);
    }

    this.highlightLayer.innerHTML = highlightedLines.join('');
  }

  highlightSyntaxLine(text) {
    // 1. Escapar HTML
    let escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // 2. Extraer comentarios (// o { ... } o (* ... *))
    const commentMatches = [];
    escaped = escaped.replace(/(\/\/.*$|\{.*?\}|\(\*.*?\*\))/g, (m) => {
      const token = `__COMMENT_${commentMatches.length}__`;
      commentMatches.push(m);
      return token;
    });

    // 3. Extraer cadenas ("..." o '...')
    const stringMatches = [];
    escaped = escaped.replace(/(&quot;.*?&quot;|&#039;.*?&#039;|".*?"|'.*?')/g, (m) => {
      const token = `__STRING_${stringMatches.length}__`;
      stringMatches.push(m);
      return token;
    });

    // 4. Palabras Clave Principales (Estructuras de Control y Acciones)
    const keywords = [
      'ACCION', 'ALGORITMO', 'PROGRAMA', 'PROCESO', 'AMBIENTE',
      'FIN_ACCION', 'FINACCION', 'FACCIÓN', 'FACCION', 'FIN_ALGORITMO', 'FIN_PROCESO', 'FINPROCESO',
      'SI', 'ENTONCES', 'SINO', 'CONTRARIO', 'FIN_SI', 'FINSI', 'FSI',
      'MIENTRAS', 'HACER', 'FIN_MIENTRAS', 'FINMIENTRAS',
      'REPETIR', 'HASTA QUE', 'HASTA',
      'PARA', 'PASO', 'FIN_PARA', 'FINPARA',
      'SEGUN', 'CASO', 'DE OTRO MODO', 'FIN_SEGUN', 'FINSEGUN',
      'REGISTRO', 'FIN_REGISTRO', 'FIN',
      'PROCEDIMIENTO', 'FIN_PROCEDIMIENTO', 'FUNCION', 'FIN_FUNCION'
    ];

    // 5. Primitivas de Archivos, Memoria y E/S
    const primitives = [
      'ABRIR', 'CERRAR', 'LEER', 'ESCRIBIR', 'GRABAR',
      'RE-ESCRIBIR', 'RE_ESCRIBIR', 'REESCRIBIR',
      'FDA', 'NUEVO', 'DISPONER', 'NIL', 'NULL', 'PRIM', 'CABECERA'
    ];

    // 6. Tipos de Datos
    const types = [
      'ENTERO', 'REAL', 'CADENA', 'CARACTER', 'ALFANUMERICO',
      'LOGICO', 'BOOLEANO', 'PUNTERO', 'ARCHIVO', 'ARREGLO'
    ];

    // 7. Operadores lógicos
    const logicalOps = [
      'DIV', 'MOD', 'Y', 'AND', 'O', 'OR', 'NO', 'NOT', 'VERDADERO', 'FALSO'
    ];

    // Resaltar palabras clave (case-insensitive)
    const kwRegex = new RegExp(`\\b(${keywords.join('|')})\\b`, 'gi');
    escaped = escaped.replace(kwRegex, '<span class="token-keyword">$1</span>');

    const primRegex = new RegExp(`\\b(${primitives.join('|')})\\b`, 'gi');
    escaped = escaped.replace(primRegex, '<span class="token-primitive">$1</span>');

    const typesRegex = new RegExp(`\\b(${types.join('|')})\\b`, 'gi');
    escaped = escaped.replace(typesRegex, '<span class="token-type">$1</span>');

    const opsRegex = new RegExp(`\\b(${logicalOps.join('|')})\\b`, 'gi');
    escaped = escaped.replace(opsRegex, '<span class="token-operator-word">$1</span>');

    // Números
    escaped = escaped.replace(/\b([0-9]+(?:\.[0-9]+)?)\b/g, '<span class="token-number">$1</span>');

    // Operador de asignación y flechas
    escaped = escaped.replace(/:=/g, '<span class="token-assign">:=</span>');
    escaped = escaped.replace(/\^/g, '<span class="token-caret">^</span>');

    // Restaurar cadenas
    stringMatches.forEach((str, idx) => {
      escaped = escaped.replace(`__STRING_${idx}__`, `<span class="token-string">${str}</span>`);
    });

    // Restaurar comentarios
    commentMatches.forEach((com, idx) => {
      escaped = escaped.replace(`__COMMENT_${idx}__`, `<span class="token-comment">${com}</span>`);
    });

    return escaped;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AEDCodeEditor;
}
