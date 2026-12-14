/**
 * Visualizers - Renderizado interactivo de:
 * 1. Simulación de Memoria Heap de Listas (Tabla Excel de 3 columnas fijas + Diagrama de Nodos y Flechas)
 * 2. Visualizador de Archivos y Registros estilo Planilla Excel con Paginación Inteligente
 * 3. Inspector de Variables en tiempo real con indicador de cambios
 * 
 * Sin emojis, estilo limpio y profesional.
 */

const AEDVisualizers = (() => {

  /**
   * Renderiza la tabla de Heap y el diagrama visual de listas enlazadas
   */
  function renderHeap(containerId, heapData, heapPointers, changedVars = []) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const pointers = heapPointers || {};
    const nodes = heapData || [];

    // Encontrar cabecera principal (Cabecera o Prim)
    const cabeceraVal = pointers['CABECERA'] ?? pointers['PRIM'] ?? pointers['Cabecera'] ?? pointers['Prim'] ?? 'NIL';

    // Generar badges de punteros activos
    const pointerBadges = Object.entries(pointers)
      .filter(([k, v]) => v !== undefined && v !== 'NIL' && v !== null && v !== '')
      .map(([k, v]) => `<span class="badge-pointer badge-${k.toLowerCase()}">${k}: <strong>${v}</strong></span>`)
      .join(' ');

    // 1. Renderizar tabla fija de 3 columnas (Dirección/ID | Dato | Puntero Siguiente (prox))
    let tableHtml = `
      <div class="heap-header-card">
        <div class="heap-cabecera-indicator">
          <span class="label">Cabecera de Lista:</span>
          <span class="val-cabecera ${cabeceraVal === 'NIL' ? 'nil' : 'active'}">
            ${cabeceraVal === 'NIL' ? 'NIL (0)' : cabeceraVal}
          </span>
        </div>
        <div class="heap-active-pointers">
          ${pointerBadges || '<span class="text-muted">Ningun puntero activo</span>'}
        </div>
      </div>

      <div class="table-responsive excel-grid-wrap">
        <table class="table-excel heap-table">
          <thead>
            <tr>
              <th style="width: 130px;">Direccion / ID</th>
              <th>Dato (o campos del Registro)</th>
              <th style="width: 160px;">Puntero Siguiente (prox)</th>
              <th style="width: 140px;">Punteros Apuntando</th>
            </tr>
          </thead>
          <tbody>
    `;

    if (nodes.length === 0) {
      tableHtml += `
        <tr>
          <td colspan="4" class="text-center py-4 text-muted">
            <em>El Heap de memoria esta vacio. Ejecuta una sentencia <code>NUEVO(P)</code> para crear un nodo.</em>
          </td>
        </tr>
      `;
    } else {
      nodes.forEach(node => {
        const isFree = !node.active;
        const pointingPointers = Object.entries(pointers)
          .filter(([_, v]) => Number(v) === Number(node.id))
          .map(([k]) => `<span class="badge-tag">[${k}]</span>`);

        const isJustChanged = changedVars.some(v => v.includes(String(node.id)));
        const proxVal = (node.prox === 'NIL' || node.prox === 0 || node.prox === null) ? 'NIL' : node.prox;

        tableHtml += `
          <tr class="${isFree ? 'row-freed' : ''} ${isJustChanged ? 'row-flash' : ''}">
            <td class="cell-address">
              <code>${node.id}</code>
            </td>
            <td class="cell-data">
              ${isFree ? '<span class="text-muted">[MEMORIA LIBERADA]</span>' : (escapeHtml(String(node.dato)) || '<em>vacio</em>')}
            </td>
            <td class="cell-prox ${proxVal === 'NIL' ? 'text-nil' : 'text-link'}">
              <strong>${proxVal}</strong> ${proxVal !== 'NIL' ? '->' : ''}
            </td>
            <td class="cell-badges">
              ${pointingPointers.join(' ') || '<span class="text-muted">-</span>'}
            </td>
          </tr>
        `;
      });
    }

    tableHtml += `
          </tbody>
        </table>
      </div>
    `;

    // 2. Renderizar Diagrama Visual de Nodos enlazados lógicamente
    let chainHtml = renderLinkedChain(nodes, cabeceraVal, pointers);

    container.innerHTML = `
      <div class="heap-visual-section">
        <div class="section-title-bar">
          <h4>Tabla de Memoria Heap (Enfoque Planilla Excel)</h4>
          <span class="subtext">Desmitifica el puntero: las filas no son contiguas pero se recorren saltando por 'prox'</span>
        </div>
        ${tableHtml}
      </div>

      <div class="heap-visual-section mt-3">
        <div class="section-title-bar">
          <h4>Diagrama Logico de Recorrido de la Lista</h4>
          <span class="subtext">Orden logico vs orden fisico en memoria</span>
        </div>
        ${chainHtml}
      </div>
    `;
  }

  /**
   * Construye el diagrama secuencial enlazado siguiendo el campo prox desde Cabecera
   */
  function renderLinkedChain(nodes, cabeceraVal, pointers) {
    if (!nodes || nodes.length === 0 || cabeceraVal === 'NIL' || cabeceraVal === 0) {
      return `
        <div class="chain-empty-state">
          <span>Cabecera = <strong>NIL</strong> (Lista vacia)</span>
        </div>
      `;
    }

    const nodeMap = new Map();
    nodes.forEach(n => nodeMap.set(Number(n.id), n));

    const visited = new Set();
    let currentId = Number(cabeceraVal);
    const chainItems = [];

    // Recorrer la lista siguiendo prox
    while (currentId && !visited.has(currentId) && nodeMap.has(currentId)) {
      visited.add(currentId);
      const node = nodeMap.get(currentId);
      chainItems.push(node);

      if (node.prox === 'NIL' || node.prox === 0 || node.prox === null || !node.prox) {
        break;
      }
      currentId = Number(node.prox);
    }

    let html = `<div class="chain-flow-container">`;
    html += `
      <div class="chain-node head-node">
        <div class="node-title">CABECERA</div>
        <div class="node-value">${cabeceraVal}</div>
      </div>
      <div class="chain-arrow">-></div>
    `;

    chainItems.forEach((node, idx) => {
      const pointing = Object.entries(pointers)
        .filter(([_, v]) => Number(v) === Number(node.id))
        .map(([k]) => `<span class="badge-mini">[${k}]</span>`)
        .join(' ');

      const proxDisplay = (node.prox === 'NIL' || node.prox === 0) ? 'NIL' : node.prox;

      html += `
        <div class="chain-node data-node ${!node.active ? 'node-freed' : ''}">
          <div class="node-header">
            <span class="node-id">Dir: ${node.id}</span>
            <span class="node-ptr-badge">${pointing}</span>
          </div>
          <div class="node-body">
            <div class="node-data">"${escapeHtml(String(node.dato))}"</div>
          </div>
          <div class="node-footer">
            <span class="prox-label">prox:</span>
            <span class="prox-val ${proxDisplay === 'NIL' ? 'text-nil' : ''}">${proxDisplay}</span>
          </div>
        </div>
      `;

      if (idx < chainItems.length - 1 || node.prox !== 'NIL') {
        html += `<div class="chain-arrow">-></div>`;
      }
    });

    // Nodo final NIL
    const lastNode = chainItems[chainItems.length - 1];
    if (lastNode && (lastNode.prox === 'NIL' || lastNode.prox === 0)) {
      html += `
        <div class="chain-node nil-node">
          <div class="node-title">FIN LISTA</div>
          <div class="node-value">NIL [0]</div>
        </div>
      `;
    }

    html += `</div>`;
    return html;
  }

  // Estado de páginas de archivos para paginación de alto rendimiento
  window._aedFilePages = window._aedFilePages || {};

  /**
   * Renderiza el visor de Archivos Secuenciales con registros en formato planilla Excel.
   * Con paginación inteligente (50 filas por página) para soportar 100,000+ filas a 60 FPS sin trabarse.
   */
  function renderFiles(containerId, filesData, activeFileName = null) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const fileEntries = Object.entries(filesData || {});
    if (fileEntries.length === 0) {
      container.innerHTML = `
        <div class="empty-files-placeholder">
          <p>No hay archivos abiertos ni cargados en este momento.</p>
          <small class="text-muted">Podes abrir un archivo en pseudocodigo con <code>ABRIR E/ (NombreArchivo)</code> o cargar un archivo Excel (.xlsx / .csv).</small>
        </div>
      `;
      return;
    }

    const currentFileKey = (activeFileName && filesData[activeFileName.toUpperCase()])
      ? activeFileName.toUpperCase()
      : fileEntries[0][0];

    const currentFile = filesData[currentFileKey];

    // Pestañas superiores para cambiar entre archivos abiertos
    let tabsHtml = `<div class="files-tabs-bar">`;
    for (const [key, f] of fileEntries) {
      const isActive = key === currentFileKey;
      const isOpen = f.open;
      const modeLabel = f.mode ? `[${f.mode}]` : '';
      tabsHtml += `
        <button class="file-tab-btn ${isActive ? 'active' : ''}" data-file-key="${key}">
          ${f.name} ${modeLabel} ${isOpen ? '<span class="status-dot dot-green"></span>' : '<span class="status-dot dot-gray"></span>'}
        </button>
      `;
    }
    tabsHtml += `</div>`;

    // Barra de estado del archivo actual
    const cursor = currentFile.cursor ?? 0;
    const totalRows = currentFile.rows ? currentFile.rows.length : 0;
    const isFda = cursor >= totalRows;

    // Lógica de Paginación Inteligente (50 filas por página)
    const PAGE_SIZE = 50;
    const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
    if (!window._aedFilePages[currentFileKey]) {
      window._aedFilePages[currentFileKey] = 1;
    }
    let currentPage = window._aedFilePages[currentFileKey];
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;
    window._aedFilePages[currentFileKey] = currentPage;

    const startIdx = totalRows > 0 ? (currentPage - 1) * PAGE_SIZE : 0;
    const endIdx = Math.min(totalRows, startIdx + PAGE_SIZE);
    const rowsSlice = (currentFile.rows || []).slice(startIdx, endIdx);

    let statusBar = `
      <div class="file-status-bar">
        <div class="file-info-group">
          <span><strong>Archivo:</strong> ${currentFile.name}</span>
          <span><strong>Modo:</strong> ${currentFile.mode ? (currentFile.mode === 'E' ? 'Lectura (E/)' : 'Escritura (/S)') : 'Sin abrir'}</span>
          <span><strong>Estado:</strong> ${currentFile.open ? '<span class="text-success">ABIERTO</span>' : '<span class="text-muted">CERRADO</span>'}</span>
          <span><strong>Cabezal:</strong> Fila ${cursor} de ${totalRows.toLocaleString()}</span>
          <span><strong>FDA:</strong> ${isFda ? '<span class="badge badge-warning">VERDADERO</span>' : '<span class="badge badge-info">FALSO</span>'}</span>
        </div>
        <div class="file-actions-group">
          <button class="btn btn-sm btn-outline-primary" id="btnExportCurrentExcel" data-file-key="${currentFileKey}">
            Exportar a Excel (.xlsx)
          </button>
        </div>
      </div>
    `;

    // Barra de paginación si hay más de 50 filas
    let paginationBar = '';
    if (totalRows > PAGE_SIZE) {
      paginationBar = `
        <div class="file-pagination-bar">
          <span class="pagination-info">
            Mostrando filas <strong>${(startIdx + 1).toLocaleString()}</strong> a <strong>${endIdx.toLocaleString()}</strong> de <strong>${totalRows.toLocaleString()}</strong> (Pagina ${currentPage} de ${totalPages})
          </span>
          <div class="pagination-controls">
            <button class="btn btn-sm btn-tool" id="btnPageFirst" ${currentPage <= 1 ? 'disabled' : ''}>|&lt;</button>
            <button class="btn btn-sm btn-tool" id="btnPagePrev" ${currentPage <= 1 ? 'disabled' : ''}>&lt; Anterior</button>
            <button class="btn btn-sm btn-tool" id="btnPageNext" ${currentPage >= totalPages ? 'disabled' : ''}>Siguiente &gt;</button>
            <button class="btn btn-sm btn-tool" id="btnPageLast" ${currentPage >= totalPages ? 'disabled' : ''}>&gt;|</button>
            <button class="btn btn-sm btn-tool" id="btnPageToCursor" title="Ir a la pagina de la fila que se esta leyendo">Ir al Cabezal</button>
          </div>
        </div>
      `;
    }

    // Cuadrícula Excel (A, B, C... y 1, 2, 3...)
    const headers = currentFile.headers || [];
    const maxCols = Math.max(headers.length, ...rowsSlice.map(r => r.length), 3);

    let gridHtml = `
      <div class="table-responsive excel-grid-wrap">
        <table class="table-excel file-grid-table">
          <thead>
            <tr>
              <th class="cell-corner"></th>
    `;

    for (let c = 0; c < maxCols; c++) {
      const colLetter = String.fromCharCode(65 + c);
      const hName = headers[c] ? `<br><small class="header-name">${headers[c]}</small>` : '';
      gridHtml += `<th>${colLetter}${hName}</th>`;
    }
    gridHtml += `
            </tr>
          </thead>
          <tbody>
    `;

    if (totalRows === 0) {
      gridHtml += `
        <tr>
          <td class="row-num">1</td>
          <td colspan="${maxCols}" class="text-center py-4 text-muted">
            <em>Archivo vacio (0 filas grabadas)</em>
          </td>
        </tr>
      `;
    } else {
      rowsSlice.forEach((row, offset) => {
        const actualIdx = startIdx + offset;
        const rNum = actualIdx + 1;
        const isCurrentReadingRow = currentFile.open && (actualIdx === cursor);
        const isPastReadingRow = currentFile.open && (actualIdx === cursor - 1);

        let rowClass = '';
        if (isCurrentReadingRow) rowClass = 'row-reading-next';
        if (isPastReadingRow) rowClass = 'row-just-read';

        gridHtml += `<tr class="${rowClass}">`;
        gridHtml += `
          <td class="row-num">
            ${isCurrentReadingRow ? '[>] ' : ''}${rNum}
          </td>
        `;

        for (let c = 0; c < maxCols; c++) {
          const val = row[c] !== undefined ? row[c] : '';
          gridHtml += `<td class="cell-val">${escapeHtml(String(val))}</td>`;
        }
        gridHtml += `</tr>`;
      });
    }

    gridHtml += `
          </tbody>
        </table>
      </div>
    `;

    container.innerHTML = `
      ${tabsHtml}
      ${statusBar}
      ${paginationBar}
      ${gridHtml}
    `;

    // Vincular clicks en pestañas
    container.querySelectorAll('.file-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-file-key');
        renderFiles(containerId, filesData, key);
      });
    });

    // Paginación
    const btnPageFirst = container.querySelector('#btnPageFirst');
    const btnPagePrev = container.querySelector('#btnPagePrev');
    const btnPageNext = container.querySelector('#btnPageNext');
    const btnPageLast = container.querySelector('#btnPageLast');
    const btnPageToCursor = container.querySelector('#btnPageToCursor');

    if (btnPageFirst) btnPageFirst.addEventListener('click', () => {
      window._aedFilePages[currentFileKey] = 1;
      renderFiles(containerId, filesData, currentFileKey);
    });
    if (btnPagePrev) btnPagePrev.addEventListener('click', () => {
      window._aedFilePages[currentFileKey] = Math.max(1, currentPage - 1);
      renderFiles(containerId, filesData, currentFileKey);
    });
    if (btnPageNext) btnPageNext.addEventListener('click', () => {
      window._aedFilePages[currentFileKey] = Math.min(totalPages, currentPage + 1);
      renderFiles(containerId, filesData, currentFileKey);
    });
    if (btnPageLast) btnPageLast.addEventListener('click', () => {
      window._aedFilePages[currentFileKey] = totalPages;
      renderFiles(containerId, filesData, currentFileKey);
    });
    if (btnPageToCursor) btnPageToCursor.addEventListener('click', () => {
      const targetPage = Math.min(totalPages, Math.max(1, Math.floor(cursor / PAGE_SIZE) + 1));
      window._aedFilePages[currentFileKey] = targetPage;
      renderFiles(containerId, filesData, currentFileKey);
    });

    // Vincular botón exportar
    const exportBtn = container.querySelector('#btnExportCurrentExcel');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const key = exportBtn.getAttribute('data-file-key');
        const f = filesData[key];
        if (f) {
          const fullData = [];
          if (f.headers && f.headers.length) fullData.push(f.headers);
          if (f.rows) fullData.push(...f.rows);
          ExcelHelper.downloadXlsx(fullData, `${f.name}.xlsx`, f.name);
        }
      });
    }
  }

  /**
   * Renderiza el Inspector de Variables en tiempo real con efecto visual de cambio
   */
  function renderVariables(containerId, variablesData, changedVars = []) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const entries = Object.entries(variablesData || {});
    if (entries.length === 0) {
      container.innerHTML = `
        <div class="empty-vars-placeholder">
          <small class="text-muted">No hay variables declaradas o inicializadas en el ambiente.</small>
        </div>
      `;
      return;
    }

    let html = `
      <table class="table-variables">
        <thead>
          <tr>
            <th>Variable</th>
            <th>Tipo</th>
            <th>Valor Actual</th>
          </tr>
        </thead>
        <tbody>
    `;

    entries.forEach(([varName, varObj]) => {
      const isChanged = changedVars.includes(varName);
      let displayVal = varObj.value;

      if (typeof displayVal === 'object' && displayVal !== null) {
        displayVal = Object.entries(displayVal)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ');
        displayVal = `{ ${displayVal} }`;
      } else if (displayVal === 'NIL') {
        displayVal = '<span class="text-nil">NIL (0)</span>';
      }

      html += `
        <tr class="${isChanged ? 'var-row-flash' : ''}">
          <td class="var-name">
            <strong>${varName}</strong>
            ${isChanged ? '<span class="badge-changed">MODIFICADO</span>' : ''}
          </td>
          <td class="var-type"><span class="badge-type">${varObj.type}</span></td>
          <td class="var-val"><code>${displayVal}</code></td>
        </tr>
      `;
    });

    html += `
        </tbody>
      </table>
    `;

    container.innerHTML = html;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  return {
    renderHeap,
    renderFiles,
    renderVariables
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AEDVisualizers;
}
