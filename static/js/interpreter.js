/**
 * AEDInterpreter - Motor de interpretación y depuración paso a paso
 * Sintaxis de Cátedra Algoritmos y Estructuras de Datos - UTN FRRe
 * Case-insensitive, con soporte de Memoria Heap de Listas (Excel 3 columnas)
 * y Archivos Secuenciales con Registros.
 */

class AEDInterpreter {
  constructor() {
    this.reset();
  }

  reset() {
    this.sourceCode = '';
    this.lines = [];
    this.pc = 0; // Program counter (índice en lista de sentencias)
    this.statements = []; // Sentencias aplanadas para el stepper
    this.variables = {}; // Tabla de variables { nombre: { tipo, valor, campos } }
    this.changedVariables = []; // Variables modificadas en el último paso
    this.recordsDef = {}; // Definiciones de tipos REGISTRO
    this.callStack = []; // Pila de llamadas / contextos

    // Simulación de Memoria Heap (Opción 1: Enfoque Excel)
    // 3 columnas fijas: Dirección/ID | Dato | Puntero Siguiente (prox)
    this.heap = []; // Lista de nodos { id: 1001, dato: '', prox: 'NIL', active: true, rawFields: {} }
    this.heapPointers = {
      Cabecera: 'NIL',
      Prim: 'NIL'
    };
    this.nextHeapId = 1001;

    // Simulación de Archivos Secuenciales (Excel)
    this.files = {}; // { nombre: { mode: 'E'|'S'|'ES', rows: [[]], headers: [], cursor: 1, open: true } }

    this.consoleOutput = [];
    this.waitingInput = null; // { varName, line, prompt }
    this.isDone = false;
    this.error = null;
    this.currentLineNumber = 1;
  }

  /**
   * Carga y parsea el código fuente en pseudocódigo
   */
  load(sourceCode, initialFiles = {}, initialHeap = null) {
    this.reset();
    this.sourceCode = sourceCode;

    // Inicializar archivos si se proveyeron tablas
    for (const [fName, fData] of Object.entries(initialFiles)) {
      this.files[fName.toUpperCase()] = {
        name: fName,
        mode: null,
        headers: fData.headers || [],
        rows: JSON.parse(JSON.stringify(fData.rows || [])),
        cursor: 0,
        open: false
      };
    }

    // Inicializar heap si se proveyó
    if (initialHeap && Array.isArray(initialHeap.nodes)) {
      this.heap = JSON.parse(JSON.stringify(initialHeap.nodes));
      this.heapPointers = { ...initialHeap.pointers };
      this.nextHeapId = Math.max(1001, ...this.heap.map(n => n.id + 1));
    }

    try {
      this.compile(sourceCode);
      return { success: true };
    } catch (err) {
      this.error = err.message;
      return { success: false, error: err.message, line: err.line || 1 };
    }
  }

  /**
   * Limpia y tokeniza líneas preservando información de números de línea original
   */
  compile(sourceCode) {
    const rawLines = sourceCode.split(/\r?\n/);
    this.lines = rawLines;

    const parsedStatements = [];
    let inAmbiente = false;
    let inAccion = false;

    for (let i = 0; i < rawLines.length; i++) {
      const lineNum = i + 1;
      let text = rawLines[i].trim();

      // Ignorar comentarios estilo // o { ... } o (* ... *)
      text = text.replace(/\/\/.*$/, '').replace(/\{.*?\}/g, '').replace(/\(\*.*?\*\)/g, '').trim();
      if (!text) continue;

      const upper = text.toUpperCase();

      // Detección de secciones
      if (upper.startsWith('ACCION ') || upper.startsWith('ALGORITMO ') || upper.startsWith('PROGRAMA ') || upper.startsWith('PROCESO ')) {
        inAccion = true;
        continue;
      }
      if (upper === 'AMBIENTE' || upper.startsWith('AMBIENTE:')) {
        inAmbiente = true;
        continue;
      }
      if (upper === 'ALGORITMO' || upper === 'ACCIONES' || upper === 'INICIO' || upper === 'COMIENZO' || upper === 'PROCESO') {
        inAmbiente = false;
        continue;
      }
      if (upper === 'FIN_ACCION' || upper === 'FINACCION' || upper === 'FACCIÓN' || upper === 'FACCION' || upper === 'FIN_ALGORITMO' || upper === 'FIN ALGORITMO' || upper === 'FIN_PROCESO' || upper === 'FINPROCESO' || upper === 'FIN PROCESO') {
        parsedStatements.push({ type: 'FIN_ACCION', line: lineNum, text });
        break;
      }

      // Si estamos en ambiente, procesar declaraciones
      if (inAmbiente) {
        this.parseDeclarationLine(text, lineNum);
        continue;
      }

      // Si son sentencias ejecutables
      this.parseStatementLine(text, lineNum, parsedStatements);
    }

    // Resolver saltos de bloques (SI, MIENTRAS, REPETIR, PARA, etc.)
    this.resolveControlFlow(parsedStatements);
    this.statements = parsedStatements;
  }

  /**
   * Parsea declaraciones en la sección AMBIENTE
   */
  parseDeclarationLine(text, lineNum) {
    const upper = text.toUpperCase();

    // Ver si es declaración de registro: Tipo = REGISTRO ... FIN_REGISTRO
    if (upper.includes('= REGISTRO') || upper.includes('=REGISTRO')) {
      const parts = text.split(/=\s*REGISTRO/i);
      const regName = parts[0].trim().toUpperCase();
      this.recordsDef[regName] = { name: regName, fields: [] };
      return;
    }

    // Declaraciones de variables: var1, var2: TIPO
    if (text.includes(':')) {
      const [varsPart, typePart] = text.split(':');
      const varNames = varsPart.split(',').map(v => v.trim().toUpperCase());
      const rawType = typePart.trim().toUpperCase().replace(/;$/, '');

      for (const vName of varNames) {
        if (!vName) continue;
        let defVal = 0;
        let kind = 'ENTERO';

        if (rawType.startsWith('N(') || rawType.startsWith('NUM') || rawType === 'ENTERO') {
          kind = 'ENTERO';
          defVal = 0;
        } else if (rawType.startsWith('REAL') || rawType.startsWith('R(')) {
          kind = 'REAL';
          defVal = 0.0;
        } else if (rawType.startsWith('AN(') || rawType.startsWith('ALFA') || rawType === 'CADENA' || rawType.startsWith('CARACTER')) {
          kind = 'CADENA';
          defVal = '';
        } else if (rawType.startsWith('LOG') || rawType.startsWith('BOOL')) {
          kind = 'LOGICO';
          defVal = false;
        } else if (rawType.includes('PUNTERO') || rawType.startsWith('^')) {
          kind = 'PUNTERO';
          defVal = 'NIL';
          this.heapPointers[vName] = 'NIL';
        } else if (rawType.startsWith('ARCHIVO')) {
          kind = 'ARCHIVO';
          defVal = null;
          if (!this.files[vName]) {
            this.files[vName] = { name: vName, mode: null, headers: [], rows: [], cursor: 0, open: false };
          }
        } else if (this.recordsDef[rawType]) {
          kind = 'REGISTRO';
          defVal = {};
        } else {
          kind = 'VARIABLE';
          defVal = 0;
        }

        this.variables[vName] = {
          name: vName,
          type: kind,
          value: defVal,
          rawType
        };
      }
    }
  }

  /**
   * Parsea líneas de código en sentencias primitivas
   */
  parseStatementLine(text, lineNum, list) {
    // Si la línea contiene múltiples sentencias separadas por ';'
    // Ej: `p^.prox:=Prim ; Prim:= P`
    const subParts = this.splitBySemicolonPreservingQuotes(text);
    for (const part of subParts) {
      const stmtText = part.trim();
      if (!stmtText) continue;
      this.tokenizeStatement(stmtText, lineNum, list);
    }
  }

  splitBySemicolonPreservingQuotes(text) {
    const res = [];
    let cur = '';
    let inQuote = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"' || c === "'") {
        inQuote = !inQuote;
        cur += c;
      } else if (c === ';' && !inQuote) {
        res.push(cur);
        cur = '';
      } else {
        cur += c;
      }
    }
    if (cur.trim()) res.push(cur);
    return res;
  }

  tokenizeStatement(text, lineNum, list) {
    const upper = text.toUpperCase();

    // 1. Condicional SI
    // Ej: SI condicion ENTONCES
    if (upper.startsWith('SI ') || upper.startsWith('SI(')) {
      const entIdx = upper.indexOf('ENTONCES');
      let condition = '';
      if (entIdx !== -1) {
        condition = text.substring(2, entIdx).trim();
      } else {
        condition = text.substring(2).trim();
      }
      list.push({ type: 'SI', condition, line: lineNum, text });
      return;
    }
    if (upper === 'SINO' || upper === 'CONTRARIO') {
      list.push({ type: 'SINO', line: lineNum, text });
      return;
    }
    if (upper === 'FINSI' || upper === 'FIN_SI' || upper === 'FIN SI' || upper === 'FSI') {
      list.push({ type: 'FIN_SI', line: lineNum, text });
      return;
    }

    // 2. Ciclo MIENTRAS
    // Ej: MIENTRAS condicion HACER
    if (upper.startsWith('MIENTRAS ') || upper.startsWith('MIENTRAS(')) {
      const hacIdx = upper.indexOf('HACER');
      let condition = '';
      if (hacIdx !== -1) {
        condition = text.substring(8, hacIdx).trim();
      } else {
        condition = text.substring(8).trim();
      }
      list.push({ type: 'MIENTRAS', condition, line: lineNum, text });
      return;
    }
    if (upper === 'FINMIENTRAS' || upper === 'FIN_MIENTRAS' || upper === 'FIN MIENTRAS') {
      list.push({ type: 'FIN_MIENTRAS', line: lineNum, text });
      return;
    }

    // 3. Ciclo REPETIR ... HASTA QUE
    if (upper === 'REPETIR') {
      list.push({ type: 'REPETIR', line: lineNum, text });
      return;
    }
    if (upper.startsWith('HASTA QUE ') || upper.startsWith('HASTA(') || upper.startsWith('HASTA ')) {
      const cond = text.replace(/^HASTA\s+(QUE\s+)?/i, '').trim();
      list.push({ type: 'HASTA_QUE', condition: cond, line: lineNum, text });
      return;
    }

    // 4. Ciclo PARA
    // Ej: PARA i := 1 HASTA n [PASO p] HACER
    if (upper.startsWith('PARA ')) {
      const m = text.match(/PARA\s+([A-Za-z0-9_]+)\s*:=\s*(.*?)\s+HASTA\s+(.*?)(?:\s+PASO\s+(.*?))?(?:\s+HACER)?$/i);
      if (m) {
        list.push({
          type: 'PARA',
          varName: m[1].toUpperCase(),
          startExpr: m[2],
          endExpr: m[3],
          stepExpr: m[4] || '1',
          line: lineNum,
          text
        });
        return;
      }
    }
    if (upper === 'FINPARA' || upper === 'FIN_PARA' || upper === 'FIN PARA') {
      list.push({ type: 'FIN_PARA', line: lineNum, text });
      return;
    }

    // 5. I/O Consola: ESCRIBIR y LEER
    if (upper.startsWith('ESCRIBIR(') || upper.startsWith('ESCRIBIR ') || upper.startsWith('WRITE(') || upper.startsWith('WRITELN(')) {
      const argsStr = this.extractParenthesesArgs(text);
      list.push({ type: 'ESCRIBIR', argsStr, line: lineNum, text });
      return;
    }
    if (upper.startsWith('LEER(') || upper.startsWith('LEER ') || upper.startsWith('INGRESAR(') || upper.startsWith('READ(') || upper.startsWith('READLN(')) {
      const argsStr = this.extractParenthesesArgs(text);
      list.push({ type: 'LEER', argsStr, line: lineNum, text });
      return;
    }

    // 6. Archivos: ABRIR, CERRAR, GRABAR, RE_ESCRIBIR
    if (upper.startsWith('ABRIR ') || upper.startsWith('ABRIR(')) {
      list.push({ type: 'ABRIR', raw: text, line: lineNum, text });
      return;
    }
    if (upper.startsWith('CERRAR(') || upper.startsWith('CERRAR ')) {
      const arch = this.extractParenthesesArgs(text).trim().toUpperCase();
      list.push({ type: 'CERRAR', file: arch, line: lineNum, text });
      return;
    }
    if (upper.startsWith('GRABAR(') || upper.startsWith('GRABAR ')) {
      const args = this.extractParenthesesArgs(text).split(',').map(s => s.trim());
      list.push({ type: 'GRABAR', file: args[0]?.toUpperCase(), reg: args[1]?.toUpperCase(), line: lineNum, text });
      return;
    }
    if (upper.startsWith('RE-ESCRIBIR(') || upper.startsWith('RE_ESCRIBIR(') || upper.startsWith('REESCRIBIR(')) {
      const args = this.extractParenthesesArgs(text).split(',').map(s => s.trim());
      list.push({ type: 'RE_ESCRIBIR', file: args[0]?.toUpperCase(), reg: args[1]?.toUpperCase(), line: lineNum, text });
      return;
    }

    // 7. Memoria Dinámica / Punteros: NUEVO y DISPONER
    if (upper.startsWith('NUEVO(') || upper.startsWith('NUEVO ') || upper.startsWith('CREAR(')) {
      const ptr = this.extractParenthesesArgs(text).trim().toUpperCase();
      list.push({ type: 'NUEVO', pointer: ptr, line: lineNum, text });
      return;
    }
    if (upper.startsWith('DISPONER(') || upper.startsWith('DISPONER ') || upper.startsWith('BORRAR(')) {
      const ptr = this.extractParenthesesArgs(text).trim().toUpperCase();
      list.push({ type: 'DISPONER', pointer: ptr, line: lineNum, text });
      return;
    }

    // 8. Asignación: variable := expresion (o var = expr)
    if (text.includes(':=') || text.includes('=')) {
      const op = text.includes(':=') ? ':=' : '=';
      const parts = text.split(op);
      const lhs = parts[0].trim();
      const rhs = parts.slice(1).join(op).trim();
      list.push({ type: 'ASIGNACION', lhs, rhs, line: lineNum, text });
      return;
    }

    // Sentencia genérica o llamada
    list.push({ type: 'EXPR', expr: text, line: lineNum, text });
  }

  extractParenthesesArgs(text) {
    const openP = text.indexOf('(');
    const closeP = text.lastIndexOf(')');
    if (openP !== -1 && closeP !== -1 && closeP > openP) {
      return text.substring(openP + 1, closeP);
    }
    // Si no tiene paréntesis, tomar después del comando
    return text.replace(/^[A-Za-z_]+\s+/i, '');
  }

  /**
   * Resuelve saltos condicionales y ciclos para navegación rápida del Program Counter (PC)
   */
  resolveControlFlow(statements) {
    const stack = [];

    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];

      if (stmt.type === 'SI') {
        stack.push({ type: 'SI', index: i });
      } else if (stmt.type === 'SINO') {
        const top = stack[stack.length - 1];
        if (!top || top.type !== 'SI') {
          throw { message: `Error de sintaxis: 'SINO' sin 'SI' correspondiente en línea ${stmt.line}`, line: stmt.line };
        }
        statements[top.index].elseTarget = i + 1;
        top.hasElse = true;
        top.elseIndex = i;
      } else if (stmt.type === 'FIN_SI') {
        const top = stack.pop();
        if (!top || top.type !== 'SI') {
          throw { message: `Error de sintaxis: 'FINSI' sin 'SI' correspondiente en línea ${stmt.line}`, line: stmt.line };
        }
        if (top.hasElse) {
          statements[top.elseIndex].jumpTarget = i + 1;
        } else {
          statements[top.index].jumpTarget = i + 1;
        }
      } else if (stmt.type === 'MIENTRAS') {
        stack.push({ type: 'MIENTRAS', index: i });
      } else if (stmt.type === 'FIN_MIENTRAS') {
        const top = stack.pop();
        if (!top || top.type !== 'MIENTRAS') {
          throw { message: `Error de sintaxis: 'FINMIENTRAS' sin 'MIENTRAS' en línea ${stmt.line}`, line: stmt.line };
        }
        stmt.loopTarget = top.index; // Volver al test del mientras
        statements[top.index].exitTarget = i + 1; // Salto cuando la condición sea falsa
      } else if (stmt.type === 'REPETIR') {
        stack.push({ type: 'REPETIR', index: i });
      } else if (stmt.type === 'HASTA_QUE') {
        const top = stack.pop();
        if (!top || top.type !== 'REPETIR') {
          throw { message: `Error de sintaxis: 'HASTA QUE' sin 'REPETIR' en línea ${stmt.line}`, line: stmt.line };
        }
        stmt.loopTarget = top.index + 1; // Si es falso, repetir desde adentro
      } else if (stmt.type === 'PARA') {
        stack.push({ type: 'PARA', index: i });
      } else if (stmt.type === 'FIN_PARA') {
        const top = stack.pop();
        if (!top || top.type !== 'PARA') {
          throw { message: `Error de sintaxis: 'FINPARA' sin 'PARA' en línea ${stmt.line}`, line: stmt.line };
        }
        stmt.loopTarget = top.index;
        statements[top.index].exitTarget = i + 1;
      }
    }

    if (stack.length > 0) {
      const unclosed = stack.pop();
      const openStmt = statements[unclosed.index];
      throw {
        message: `Error de sintaxis: Estructura '${openStmt.type}' en línea ${openStmt.line} no fue cerrada con su correspondiente FIN`,
        line: openStmt.line
      };
    }
  }

  /**
   * Ejecuta un único paso en el depurador y retorna el estado del sistema
   */
  step() {
    if (this.isDone || this.error) {
      return this.getState();
    }

    if (this.waitingInput) {
      return this.getState();
    }

    if (this.pc >= this.statements.length) {
      this.isDone = true;
      return this.getState();
    }

    const stmt = this.statements[this.pc];
    this.currentLineNumber = stmt.line;
    this.changedVariables = [];

    try {
      this.executeStatement(stmt);
      return this.getState();
    } catch (err) {
      this.error = err.message || String(err);
      this.isDone = true;
      return this.getState();
    }
  }

  executeStatement(stmt) {
    switch (stmt.type) {
      case 'ASIGNACION': {
        this.executeAssignment(stmt.lhs, stmt.rhs);
        this.pc++;
        break;
      }
      case 'SI': {
        const condVal = this.evaluateCondition(stmt.condition);
        if (condVal) {
          // Entra al bloque verdadero
          this.pc++;
        } else {
          // Salta al SINO o al FIN_SI
          this.pc = stmt.elseTarget || stmt.jumpTarget;
        }
        break;
      }
      case 'SINO': {
        // Al llegar al SINO habiendo ejecutado la rama verdadera, saltar al FIN_SI
        this.pc = stmt.jumpTarget;
        break;
      }
      case 'FIN_SI': {
        this.pc++;
        break;
      }
      case 'MIENTRAS': {
        const condVal = this.evaluateCondition(stmt.condition);
        if (condVal) {
          this.pc++;
        } else {
          this.pc = stmt.exitTarget;
        }
        break;
      }
      case 'FIN_MIENTRAS': {
        this.pc = stmt.loopTarget; // Vuelve a evaluar la condición
        break;
      }
      case 'REPETIR': {
        this.pc++;
        break;
      }
      case 'HASTA_QUE': {
        const condVal = this.evaluateCondition(stmt.condition);
        if (condVal) {
          this.pc++; // Sale del ciclo si la condición es verdadera
        } else {
          this.pc = stmt.loopTarget; // Repite
        }
        break;
      }
      case 'PARA': {
        const varName = stmt.varName;
        if (stmt.isInitialized) {
          // Incrementar paso
          const stepVal = Number(this.evaluateExpression(stmt.stepExpr));
          const currentVal = Number(this.getVarValue(varName)) + stepVal;
          this.setVarValue(varName, currentVal);
          const endVal = Number(this.evaluateExpression(stmt.endExpr));

          const cont = stepVal >= 0 ? (currentVal <= endVal) : (currentVal >= endVal);
          if (cont) {
            this.pc++;
          } else {
            stmt.isInitialized = false;
            this.pc = stmt.exitTarget;
          }
        } else {
          // Inicializar variable de ciclo
          const startVal = Number(this.evaluateExpression(stmt.startExpr));
          this.setVarValue(varName, startVal);
          stmt.isInitialized = true;
          const endVal = Number(this.evaluateExpression(stmt.endExpr));
          if (startVal <= endVal) {
            this.pc++;
          } else {
            stmt.isInitialized = false;
            this.pc = stmt.exitTarget;
          }
        }
        break;
      }
      case 'FIN_PARA': {
        this.pc = stmt.loopTarget;
        break;
      }
      case 'ESCRIBIR': {
        const out = this.evaluateEscribir(stmt.argsStr);
        this.consoleOutput.push({ text: out, time: new Date().toLocaleTimeString(), line: stmt.line });
        this.pc++;
        break;
      }
      case 'LEER': {
        this.handleLeer(stmt.argsStr, stmt.line);
        // Si no es lectura de archivo, handleLeer pausa esperando input
        break;
      }
      case 'NUEVO': {
        this.handleNuevo(stmt.pointer);
        this.pc++;
        break;
      }
      case 'DISPONER': {
        this.handleDisponer(stmt.pointer);
        this.pc++;
        break;
      }
      case 'ABRIR': {
        this.handleAbrir(stmt.raw);
        this.pc++;
        break;
      }
      case 'CERRAR': {
        this.handleCerrar(stmt.file);
        this.pc++;
        break;
      }
      case 'GRABAR': {
        this.handleGrabar(stmt.file, stmt.reg);
        this.pc++;
        break;
      }
      case 'RE_ESCRIBIR': {
        this.handleReEscribir(stmt.file, stmt.reg);
        this.pc++;
        break;
      }
      case 'FIN_ACCION': {
        this.isDone = true;
        this.pc++;
        break;
      }
      default: {
        this.pc++;
        break;
      }
    }
  }

  /**
   * Ejecuta asignaciones complejas:
   * c := c + 1
   * P^.dato := "Ana"  o  P.dato := "Ana"
   * P^.prox := 1003   o  P.prox := 1003
   * reg.campo := valor
   * Prim := P
   */
  executeAssignment(lhsRaw, rhsRaw) {
    const lhs = lhsRaw.trim();
    const val = this.evaluateExpression(rhsRaw);

    // Caso 1: Acceso a puntero o registro (P^.dato, P^.prox, P.dato, P.prox, reg.campo)
    if (lhs.includes('.') || lhs.includes('^')) {
      const cleanLhs = lhs.replace(/\^/g, '');
      const [targetName, fieldName] = cleanLhs.split('.').map(s => s.trim().toUpperCase());

      // Verificar si targetName es un puntero al Heap
      const ptrVal = this.getVarValue(targetName);
      if (ptrVal !== undefined && (typeof ptrVal === 'number' || ptrVal === 'NIL' || !isNaN(Number(ptrVal)))) {
        const addr = Number(ptrVal);
        if (!addr || ptrVal === 'NIL' || isNaN(addr)) {
          throw new Error(`Error en línea ${this.currentLineNumber}: Acceso a puntero nulo o no asignado (${targetName} es ${ptrVal})`);
        }
        const node = this.heap.find(n => n.id === addr);
        if (!node) {
          throw new Error(`Error en línea ${this.currentLineNumber}: Dirección de memoria no válida en Heap: ${addr}`);
        }

        if (fieldName === 'PROX' || fieldName === 'SIGUIENTE' || fieldName === 'SIG') {
          node.prox = (val === 'NIL' || val === 0 || val === null) ? 'NIL' : val;
        } else if (fieldName === 'DATO' || fieldName === 'VALOR') {
          node.dato = val;
        } else {
          // Campos personalizados dentro del nodo (ej: P^.nombre := 'Juan')
          if (!node.rawFields) node.rawFields = {};
          node.rawFields[fieldName] = val;
          // Si dato estaba vacío, reflejar el valor o nombre
          if (!node.dato || typeof node.dato === 'object') {
            node.dato = `${fieldName}: ${val}`;
          }
        }
        this.changedVariables.push(`Heap[${addr}].${fieldName}`);
        return;
      }

      // Registro estándar en memoria (reg.campo)
      let regObj = this.getVarValue(targetName);
      if (typeof regObj !== 'object' || regObj === null) {
        regObj = {};
        this.setVarValue(targetName, regObj);
      }
      regObj[fieldName] = val;
      this.changedVariables.push(`${targetName}.${fieldName}`);
      return;
    }

    // Caso 2: Variable escalar o puntero directo (c := c + 1, Prim := P)
    const varUpper = lhs.toUpperCase();
    this.setVarValue(varUpper, val);

    // Si es un puntero (Prim, Cabecera, P, Q, A...), actualizar también el rastreador de punteros
    if (this.heapPointers.hasOwnProperty(varUpper) || varUpper === 'PRIM' || varUpper === 'CABECERA' || ['P', 'Q', 'A', 'ANT', 'ACT'].includes(varUpper)) {
      this.heapPointers[varUpper] = val;
    }
  }

  /**
   * Manejo de Memoria Dinámica: NUEVO(P)
   * Asigna una nueva dirección en el Heap (1001, 1002, 1003...)
   */
  handleNuevo(ptrName) {
    const varUpper = ptrName.trim().toUpperCase();
    const newId = this.nextHeapId++;
    const newNode = {
      id: newId,
      dato: '',
      prox: 'NIL',
      active: true,
      rawFields: {}
    };
    this.heap.push(newNode);
    this.setVarValue(varUpper, newId);
    this.heapPointers[varUpper] = newId;
    this.changedVariables.push(varUpper, `Heap[${newId}]`);
  }

  /**
   * Manejo de Memoria Dinámica: DISPONER(P)
   */
  handleDisponer(ptrName) {
    const varUpper = ptrName.trim().toUpperCase();
    const addr = Number(this.getVarValue(varUpper));
    if (!addr || isNaN(addr)) {
      throw new Error(`Error en línea ${this.currentLineNumber}: No se puede disponer un puntero NIL o inválido (${varUpper})`);
    }
    const node = this.heap.find(n => n.id === addr);
    if (node) {
      node.active = false; // Marcar como liberado
      node.dato = '[LIBERADO]';
      node.prox = 'NIL';
    }
    this.setVarValue(varUpper, 'NIL');
    this.heapPointers[varUpper] = 'NIL';
    this.changedVariables.push(varUpper, `Heap[${addr}]`);
  }

  /**
   * Manejo de Archivos: ABRIR
   * Soporta:
   * ABRIR E/ (Arch)
   * ABRIR /S (Arch)
   * ABRIR E/S (Arch)
   * ABRIR(Arch)
   */
  handleAbrir(rawText) {
    const upper = rawText.toUpperCase();
    let mode = 'E';
    if (upper.includes('/S') || upper.includes('S/')) mode = 'S';
    else if (upper.includes('E/S') || upper.includes('ES')) mode = 'ES';
    else if (upper.includes('E/') || upper.includes('/E')) mode = 'E';

    const archName = this.extractParenthesesArgs(rawText).trim().toUpperCase();
    if (!this.files[archName]) {
      this.files[archName] = {
        name: archName,
        mode,
        headers: ['Campo1', 'Campo2', 'Campo3'],
        rows: [],
        cursor: 0,
        open: true
      };
    }

    const f = this.files[archName];
    f.mode = mode;
    f.open = true;
    f.cursor = 0; // Posición de lectura/escritura al inicio

    if (mode === 'S' && f.rows.length === 0) {
      // Iniciar archivo de salida vacío
      f.rows = [];
    }
  }

  handleCerrar(archName) {
    const f = this.files[archName];
    if (f) {
      f.open = false;
    }
  }

  /**
   * Manejo de I/O: LEER
   * Puede ser:
   * 1. LEER(arch, reg) -> Lee el siguiente registro del archivo Excel
   * 2. LEER(var1, var2) -> Pide entrada por consola/pantalla al usuario
   */
  handleLeer(argsStr, lineNum) {
    const parts = argsStr.split(',').map(s => s.trim());

    // Chequear si el primer argumento es un archivo abierto
    const firstUpper = parts[0]?.toUpperCase();
    if (parts.length >= 2 && this.files[firstUpper] && this.files[firstUpper].open) {
      const archName = firstUpper;
      const regName = parts[1].toUpperCase();
      const f = this.files[archName];

      if (f.cursor < f.rows.length) {
        const row = f.rows[f.cursor];
        const regObj = {};
        // Asignar campos según las cabeceras o nombres genéricos
        const headers = f.headers && f.headers.length ? f.headers : row.map((_, idx) => `CAMPO${idx + 1}`);
        for (let i = 0; i < headers.length; i++) {
          const hName = headers[i].toUpperCase();
          regObj[hName] = row[i] !== undefined ? row[i] : '';
        }
        // Asignar también campo1, campo2 genéricos
        for (let i = 0; i < row.length; i++) {
          regObj[`CAMPO${i + 1}`] = row[i];
        }
        this.setVarValue(regName, regObj);
        f.cursor++;
        this.changedVariables.push(regName, `${archName}.cursor`);
      } else {
        // Fin de archivo alcanzado
        f.cursor = f.rows.length;
      }
      this.pc++;
      return;
    }

    // Entrada estándar por consola (LEER de teclado)
    const varName = parts[0].toUpperCase();
    this.waitingInput = {
      varName,
      line: lineNum,
      prompt: `Ingrese valor para '${varName}':`
    };
    // No incrementa pc todavía; se incrementará en provideInput()
  }

  /**
   * Provee el valor de entrada solicitado por LEER(...)
   */
  provideInput(inputValue) {
    if (!this.waitingInput) return;
    const { varName } = this.waitingInput;
    let parsedVal = inputValue;
    if (!isNaN(inputValue) && inputValue.trim() !== '') {
      parsedVal = inputValue.includes('.') ? parseFloat(inputValue) : parseInt(inputValue, 10);
    }
    this.setVarValue(varName, parsedVal);
    this.consoleOutput.push({
      text: `> ${varName} = ${inputValue}`,
      time: new Date().toLocaleTimeString(),
      line: this.currentLineNumber,
      isInput: true
    });
    this.waitingInput = null;
    this.pc++;
  }

  /**
   * Manejo de Archivos: GRABAR(arch, reg)
   */
  handleGrabar(archName, regName) {
    const f = this.files[archName];
    if (!f || !f.open) {
      throw new Error(`Error en línea ${this.currentLineNumber}: El archivo '${archName}' no está abierto para escritura`);
    }

    const reg = this.getVarValue(regName);
    let newRow = [];

    if (typeof reg === 'object' && reg !== null) {
      if (f.headers && f.headers.length > 0) {
        newRow = f.headers.map(h => reg[h.toUpperCase()] ?? reg[h] ?? '');
      } else {
        newRow = Object.values(reg);
      }
    } else {
      newRow = [reg];
    }

    f.rows.push(newRow);
    f.cursor = f.rows.length;
    this.changedVariables.push(`${archName}.rows`);
  }

  /**
   * Manejo de Archivos: RE_ESCRIBIR(arch, reg)
   */
  handleReEscribir(archName, regName) {
    const f = this.files[archName];
    if (!f || !f.open) {
      throw new Error(`Error en línea ${this.currentLineNumber}: El archivo '${archName}' no está abierto`);
    }

    const targetIdx = Math.max(0, f.cursor - 1);
    const reg = this.getVarValue(regName);
    let updatedRow = [];

    if (typeof reg === 'object' && reg !== null) {
      if (f.headers && f.headers.length > 0) {
        updatedRow = f.headers.map(h => reg[h.toUpperCase()] ?? reg[h] ?? '');
      } else {
        updatedRow = Object.values(reg);
      }
    } else {
      updatedRow = [reg];
    }

    if (targetIdx < f.rows.length) {
      f.rows[targetIdx] = updatedRow;
    } else {
      f.rows.push(updatedRow);
    }
    this.changedVariables.push(`${archName}.rows[${targetIdx}]`);
  }

  /**
   * Evalúa la función de Fin De Archivo FDA(arch)
   */
  checkFDA(archName) {
    const f = this.files[archName.trim().toUpperCase()];
    if (!f) return true;
    return f.cursor >= f.rows.length;
  }

  /**
   * Evalúa expresiones de salida en ESCRIBIR(...)
   */
  evaluateEscribir(argsStr) {
    const parts = this.splitArgsPreservingQuotes(argsStr);
    const evaluated = parts.map(p => {
      const trimmed = p.trim();
      if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
        return trimmed.substring(1, trimmed.length - 1);
      }
      try {
        const val = this.evaluateExpression(trimmed);
        if (typeof val === 'object' && val !== null) return JSON.stringify(val);
        return String(val);
      } catch {
        return trimmed;
      }
    });
    return evaluated.join(' ');
  }

  splitArgsPreservingQuotes(str) {
    const res = [];
    let cur = '';
    let inQuote = false;
    let quoteChar = '';
    for (let i = 0; i < str.length; i++) {
      const c = str[i];
      if ((c === '"' || c === "'") && (!inQuote || quoteChar === c)) {
        inQuote = !inQuote;
        quoteChar = inQuote ? c : '';
        cur += c;
      } else if (c === ',' && !inQuote) {
        res.push(cur);
        cur = '';
      } else {
        cur += c;
      }
    }
    if (cur.trim()) res.push(cur);
    return res;
  }

  /**
   * Evalúa condiciones lógicas (soporta NO, Y, O, =, <>, <, >, <=, >=, FDA)
   */
  evaluateCondition(condText) {
    let expr = condText.trim();
    if (!expr) return true;

    // Sustituir FDA(...)
    expr = expr.replace(/\bFDA\s*\(\s*([A-Za-z0-9_]+)\s*\)/gi, (m, arch) => {
      return this.checkFDA(arch) ? 'true' : 'false';
    });

    // Sustituir operadores lógicos en español por JavaScript
    expr = expr.replace(/\bNO\b/gi, ' ! ');
    expr = expr.replace(/\bNOT\b/gi, ' ! ');
    expr = expr.replace(/\bY\b/gi, ' && ');
    expr = expr.replace(/\bAND\b/gi, ' && ');
    expr = expr.replace(/\bO\b/gi, ' || ');
    expr = expr.replace(/\bOR\b/gi, ' || ');
    expr = expr.replace(/<>/g, ' !== ');
    expr = expr.replace(/(?<![=<>!]):=(?!=)/g, ' === ');
    expr = expr.replace(/(?<![=<>!])=(?!=)/g, ' === ');

    return Boolean(this.evaluateExpression(expr));
  }

  /**
   * Evalúa una expresión matemática, relacional o acceso a variables
   */
  evaluateExpression(rawExpr) {
    let expr = String(rawExpr).trim();
    if (!expr) return 0;

    // Manejar NIL
    if (expr.toUpperCase() === 'NIL' || expr.toUpperCase() === 'NULL') {
      return 'NIL';
    }

    // Si es una cadena literal
    if ((expr.startsWith('"') && expr.endsWith('"')) || (expr.startsWith("'") && expr.endsWith("'"))) {
      return expr.substring(1, expr.length - 1);
    }

    // Reemplazos de operadores aritméticos de pseudocódigo
    expr = expr.replace(/\bDIV\b/gi, ' / ');
    expr = expr.replace(/\bMOD\b/gi, ' % ');

    // Sustituir accesos a punteros y registros:
    // P^.dato o P^.prox o P.dato o reg.campo
    expr = expr.replace(/([A-Za-z0-9_]+)\s*\^?\s*\.\s*([A-Za-z0-9_]+)/g, (match, target, field) => {
      const tUpper = target.toUpperCase();
      const fUpper = field.toUpperCase();
      const ptrVal = this.getVarValue(tUpper);

      // Si es puntero en el Heap
      if (typeof ptrVal === 'number' || ptrVal === 'NIL' || !isNaN(Number(ptrVal))) {
        const addr = Number(ptrVal);
        if (!addr || ptrVal === 'NIL' || isNaN(addr)) {
          return 'null';
        }
        const node = this.heap.find(n => n.id === addr);
        if (!node) return 'null';
        if (fUpper === 'PROX' || fUpper === 'SIGUIENTE' || fUpper === 'SIG') {
          return node.prox === 'NIL' ? '"NIL"' : String(node.prox);
        }
        if (fUpper === 'DATO' || fUpper === 'VALOR') {
          return typeof node.dato === 'string' ? `"${node.dato}"` : String(node.dato);
        }
        const val = node.rawFields?.[fUpper];
        return typeof val === 'string' ? `"${val}"` : String(val ?? 0);
      }

      // Si es un registro
      if (typeof ptrVal === 'object' && ptrVal !== null) {
        const val = ptrVal[fUpper] ?? ptrVal[field];
        return typeof val === 'string' ? `"${val}"` : String(val ?? 0);
      }
      return '0';
    });

    // Sustituir identificadores por valores de variables
    // Evitar palabras clave de JS como true, false, Math, etc.
    const jsKeywords = new Set(['true', 'false', 'null', 'undefined', 'Math']);
    expr = expr.replace(/\b([A-Za-z_][A-Za-z0-9_]*)\b/g, (match, id) => {
      const upper = id.toUpperCase();
      if (jsKeywords.has(id)) return id;
      if (upper === 'NIL' || upper === 'NULL') return '"NIL"';
      if (upper === 'VERDADERO') return 'true';
      if (upper === 'FALSO') return 'false';
      if (upper === 'HIGH_VALUE' || upper === 'HIGHVALUE') return '999999999';

      const v = this.getVarValue(upper);
      if (v !== undefined) {
        if (typeof v === 'string') return `"${v}"`;
        if (typeof v === 'boolean') return v ? 'true' : 'false';
        if (typeof v === 'object' && v !== null) return JSON.stringify(v);
        return String(v);
      }
      return match;
    });

    try {
      // Uso controlado de Function para evaluar expresión aritmética limpia
      const res = Function(`"use strict"; return (${expr});`)();
      return res;
    } catch {
      // Si la evaluación falló, retornar como cadena o 0
      return expr;
    }
  }

  getVarValue(varName) {
    const v = this.variables[varName.toUpperCase()];
    return v ? v.value : undefined;
  }

  setVarValue(varName, val) {
    const upper = varName.toUpperCase();
    if (!this.variables[upper]) {
      this.variables[upper] = {
        name: upper,
        type: typeof val === 'number' ? 'ENTERO' : (typeof val === 'boolean' ? 'LOGICO' : 'CADENA'),
        value: val
      };
    } else {
      this.variables[upper].value = val;
    }
    if (!this.changedVariables.includes(upper)) {
      this.changedVariables.push(upper);
    }
  }

  /**
   * Retorna el estado global del sistema para renderizado en UI
   */
  getState() {
    return {
      currentLineNumber: this.currentLineNumber,
      pc: this.pc,
      totalStatements: this.statements.length,
      variables: { ...this.variables },
      changedVariables: [...this.changedVariables],
      heap: JSON.parse(JSON.stringify(this.heap)),
      heapPointers: { ...this.heapPointers },
      files: JSON.parse(JSON.stringify(this.files)),
      consoleOutput: [...this.consoleOutput],
      waitingInput: this.waitingInput ? { ...this.waitingInput } : null,
      isDone: this.isDone,
      error: this.error
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AEDInterpreter;
}
