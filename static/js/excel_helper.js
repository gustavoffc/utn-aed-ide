/**
 * ExcelHelper - Lector y generador de archivos Excel (.xlsx y .csv)
 * UTN AED IDE - Algoritmos y Estructuras de Datos (UTN FRRe)
 * 100% nativo, sin dependencias externas.
 */

const ExcelHelper = (() => {
  // Tabla CRC32 para empaquetado ZIP de archivos .xlsx
  const CRC32_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    CRC32_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function strToUtf8(str) {
    return new TextEncoder().encode(str);
  }

  function utf8ToStr(bytes) {
    return new TextDecoder().decode(bytes);
  }

  function numToBytes(num, bytesCount) {
    const bytes = [];
    for (let i = 0; i < bytesCount; i++) {
      bytes.push((num >>> (i * 8)) & 0xFF);
    }
    return bytes;
  }

  /**
   * Crea un archivo ZIP sin compresión (STORE) compatible con Microsoft Excel (.xlsx)
   */
  function buildZip(files) {
    const localHeaders = [];
    const centralEntries = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = strToUtf8(file.name);
      const dataBytes = (typeof file.data === 'string') ? strToUtf8(file.data) : file.data;
      const fileCrc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 bytes + name)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      localHeader.set([0x50, 0x4B, 0x03, 0x04], 0); // Signatura
      localHeader.set([0x14, 0x00], 4);             // Versión requerida (2.0)
      localHeader.set([0x00, 0x00], 6);             // Flags
      localHeader.set([0x00, 0x00], 8);             // Compresión (0 = Stored)
      localHeader.set([0x00, 0x00, 0x00, 0x00], 10); // Hora/Fecha
      localHeader.set(numToBytes(fileCrc, 4), 14);  // CRC32
      localHeader.set(numToBytes(size, 4), 18);     // Tamaño comprimido
      localHeader.set(numToBytes(size, 4), 22);     // Tamaño no comprimido
      localHeader.set(numToBytes(nameBytes.length, 2), 26); // Longitud nombre
      localHeader.set([0x00, 0x00], 28);            // Longitud datos extra
      localHeader.set(nameBytes, 30);

      // Central Directory Header (46 bytes + name)
      const centralHeader = new Uint8Array(46 + nameBytes.length);
      centralHeader.set([0x50, 0x4B, 0x01, 0x02], 0); // Signatura
      centralHeader.set([0x14, 0x00], 4);              // Versión creada
      centralHeader.set([0x14, 0x00], 6);              // Versión requerida
      centralHeader.set([0x00, 0x00], 8);              // Flags
      centralHeader.set([0x00, 0x00], 10);             // Compresión 0
      centralHeader.set([0x00, 0x00, 0x00, 0x00], 12); // Hora/Fecha
      centralHeader.set(numToBytes(fileCrc, 4), 16);
      centralHeader.set(numToBytes(size, 4), 20);
      centralHeader.set(numToBytes(size, 4), 24);
      centralHeader.set(numToBytes(nameBytes.length, 2), 28);
      centralHeader.set([0x00, 0x00], 30); // Extra len
      centralHeader.set([0x00, 0x00], 32); // Comentario len
      centralHeader.set([0x00, 0x00], 34); // Disk start
      centralHeader.set([0x00, 0x00], 36); // Atributos internos
      centralHeader.set([0x00, 0x00, 0x00, 0x00], 38); // Atributos externos
      centralHeader.set(numToBytes(offset, 4), 42); // Offset relativo
      centralHeader.set(nameBytes, 46);

      localHeaders.push(localHeader, dataBytes);
      centralEntries.push(centralHeader);

      offset += localHeader.length + dataBytes.length;
    }

    const centralDirOffset = offset;
    let centralDirSize = 0;
    for (const h of centralEntries) centralDirSize += h.length;

    // End of Central Directory Record (22 bytes)
    const eocd = new Uint8Array(22);
    eocd.set([0x50, 0x4B, 0x05, 0x06], 0);
    eocd.set([0x00, 0x00], 4); // Número de disco
    eocd.set([0x00, 0x00], 6); // Disco donde comienza central dir
    eocd.set(numToBytes(files.length, 2), 8);  // Entradas en este disco
    eocd.set(numToBytes(files.length, 2), 10); // Total de entradas
    eocd.set(numToBytes(centralDirSize, 4), 12);
    eocd.set(numToBytes(centralDirOffset, 4), 16);
    eocd.set([0x00, 0x00], 20); // Comentario len

    // Concatenar todo en un solo Uint8Array
    const totalSize = offset + centralDirSize + eocd.length;
    const result = new Uint8Array(totalSize);
    let cur = 0;
    for (const part of localHeaders) {
      result.set(part, cur);
      cur += part.length;
    }
    for (const part of centralEntries) {
      result.set(part, cur);
      cur += part.length;
    }
    result.set(eocd, cur);

    return result;
  }

  /**
   * Genera el contenido binario de un archivo Excel .xlsx a partir de una matriz de datos (filas y columnas)
   */
  function createXlsxBuffer(rows, sheetName = 'Hoja1') {
    const escapeXml = (str) => String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

    let sheetRowsXml = '';
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const row = rows[rIdx];
      const rNum = rIdx + 1;
      let cellsXml = '';
      for (let cIdx = 0; cIdx < row.length; cIdx++) {
        const val = row[cIdx];
        if (val === null || val === undefined || val === '') continue;

        let colLetter = '';
        let temp = cIdx;
        while (temp >= 0) {
          colLetter = String.fromCharCode(65 + (temp % 26)) + colLetter;
          temp = Math.floor(temp / 26) - 1;
        }
        const cellRef = `${colLetter}${rNum}`;

        const isNum = typeof val === 'number' || (!isNaN(val) && !isNaN(parseFloat(val)) && typeof val !== 'boolean');
        if (isNum && typeof val !== 'boolean') {
          cellsXml += `<c r="${cellRef}"><v>${val}</v></c>`;
        } else {
          cellsXml += `<c r="${cellRef}" t="inlineStr"><is><t>${escapeXml(val)}</t></is></c>`;
        }
      }
      sheetRowsXml += `<row r="${rNum}">${cellsXml}</row>`;
    }

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

    const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    const wbRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

    const worksheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRowsXml}</sheetData>
</worksheet>`;

    const files = [
      { name: '[Content_Types].xml', data: contentTypesXml },
      { name: '_rels/.rels', data: relsXml },
      { name: 'xl/_rels/workbook.xml.rels', data: wbRelsXml },
      { name: 'xl/workbook.xml', data: workbookXml },
      { name: 'xl/worksheets/sheet1.xml', data: worksheetXml }
    ];

    return buildZip(files);
  }

  /**
   * Lee un archivo CSV o TSV y lo convierte en matriz de filas
   */
  function parseCsv(text) {
    const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
    const result = [];
    for (const line of lines) {
      // Detección automática de delimitador: coma, punto y coma o tabulador
      const sep = line.includes(';') ? ';' : (line.includes('\t') ? '\t' : ',');
      // Parser básico respetando comillas
      const row = [];
      let current = '';
      let insideQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          insideQuotes = !insideQuotes;
        } else if (char === sep && !insideQuotes) {
          row.push(current.trim().replace(/^"|"$/g, ''));
          current = '';
        } else {
          current += char;
        }
      }
      row.push(current.trim().replace(/^"|"$/g, ''));
      result.push(row);
    }
    return result;
  }

  /**
   * Exporta una matriz de filas a archivo CSV
   */
  function toCsv(rows) {
    return rows.map(r => r.map(c => {
      const s = String(c ?? '');
      return (s.includes(',') || s.includes(';') || s.includes('"') || s.includes('\n'))
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    }).join(';')).join('\r\n');
  }

  /**
   * Descarga un buffer o texto como archivo en el navegador
   */
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }


  // ===== Lectura de .xlsx en el navegador (sin servidor) =====
  // Un .xlsx es un ZIP: se ubica el directorio central, se descomprime cada entrada
  // con DecompressionStream('deflate-raw') y se leen las hojas como XML.
  async function inflateRaw(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function readZipEntries(buffer, wanted) {
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('El archivo no es un .xlsx valido');
    const count = view.getUint16(eocd + 10, true);
    let ptr = view.getUint32(eocd + 16, true);
    const out = {};
    for (let n = 0; n < count; n++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localOffset = view.getUint32(ptr + 42, true);
      const name = utf8ToStr(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      ptr += 46 + nameLen + extraLen + commentLen;
      if (!wanted(name)) continue;
      const lNameLen = view.getUint16(localOffset + 26, true);
      const lExtraLen = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + lNameLen + lExtraLen;
      const data = bytes.subarray(start, start + compSize);
      if (method === 0) out[name] = data;
      else if (method === 8) out[name] = await inflateRaw(data);
      else throw new Error('Compresion ZIP no soportada: ' + method);
    }
    return out;
  }

  function columnIndex(ref) {
    const letters = (ref || '').replace(/[0-9]/g, '');
    let idx = 0;
    for (const ch of letters) idx = idx * 26 + (ch.charCodeAt(0) - 64);
    return idx - 1;
  }

  async function parseXlsx(buffer) {
    const entries = await readZipEntries(buffer, n => n === 'xl/sharedStrings.xml' || n.startsWith('xl/worksheets/sheet'));
    const xml = bytes => new DOMParser().parseFromString(utf8ToStr(bytes), 'application/xml');
    const shared = [];
    if (entries['xl/sharedStrings.xml']) {
      for (const si of xml(entries['xl/sharedStrings.xml']).getElementsByTagName('si')) {
        shared.push(Array.from(si.getElementsByTagName('t')).map(t => t.textContent).join(''));
      }
    }
    const sheetName = entries['xl/worksheets/sheet1.xml'] ? 'xl/worksheets/sheet1.xml'
      : Object.keys(entries).filter(n => n.startsWith('xl/worksheets/sheet')).sort()[0];
    if (!sheetName) return { headers: [], rows: [] };
    const rows = [];
    for (const row of xml(entries[sheetName]).getElementsByTagName('row')) {
      const vals = [];
      for (const c of row.getElementsByTagName('c')) {
        const col = c.getAttribute('r') ? columnIndex(c.getAttribute('r')) : vals.length;
        while (vals.length < col) vals.push('');
        const type = c.getAttribute('t');
        const v = c.getElementsByTagName('v')[0];
        let value = '';
        if (type === 's' && v) value = shared[parseInt(v.textContent, 10)] ?? '';
        else if (type === 'inlineStr') value = Array.from(c.getElementsByTagName('t')).map(t => t.textContent).join('');
        else if (type === 'str' && v) value = v.textContent;
        else if (type === 'b' && v) value = v.textContent === '1';
        else if (v && v.textContent !== '') {
          const num = Number(v.textContent);
          value = Number.isNaN(num) ? v.textContent : num;
        }
        vals.push(value);
      }
      rows.push(vals);
    }
    return { headers: rows[0] || [], rows: rows.slice(1) };
  }

  return {
    createXlsxBuffer,
    parseXlsx,
    parseCsv,
    toCsv,
    downloadXlsx: (rows, filename = 'Archivo_Salida.xlsx', sheetName = 'Datos') => {
      const bytes = createXlsxBuffer(rows, sheetName);
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      downloadBlob(blob, filename);
    },
    downloadCsv: (rows, filename = 'Archivo_Salida.csv') => {
      const csvText = toCsv(rows);
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      downloadBlob(blob, filename);
    }
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ExcelHelper;
}
