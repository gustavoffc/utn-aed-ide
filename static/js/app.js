/**
 * App - Controlador Principal del IDE de Pseudocodigo UTN FRRe
 * Orquesta el editor, interprete, depurador y visualizadores en tiempo real.
 * 
 * Sin emojis, estilo limpio y profesional.
 * Soporta Ejecucion Directa instantanea a maxima velocidad.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Instancias
  const interpreter = new AEDInterpreter();
  let editor = null;
  let autoStepTimer = null;
  let executionSpeedMs = 400;
  let currentFilesState = {};
  let currentHeapState = null;

  // Elementos DOM
  const editorContainer = document.getElementById('editorContainer');
  const btnRunDirect = document.getElementById('btnRunDirect');
  const btnStep = document.getElementById('btnStep');
  const btnAutoStep = document.getElementById('btnAutoStep');
  const btnPause = document.getElementById('btnPause');
  const btnStop = document.getElementById('btnStop');
  const speedSlider = document.getElementById('speedSlider');
  const selectExamples = document.getElementById('selectExamples');
  const btnThemeToggle = document.getElementById('btnThemeToggle');
  const btnAbout = document.getElementById('btnAbout');
  const btnClearConsole = document.getElementById('btnClearConsole');
  const btnLoadExcel = document.getElementById('btnLoadExcel');
  const fileExcelInput = document.getElementById('fileExcelInput');

  // Terminal e Input
  const terminalBody = document.getElementById('terminalBody');
  const terminalInputWrap = document.getElementById('terminalInputWrap');
  const terminalInput = document.getElementById('terminalInput');
  const btnSendInput = document.getElementById('btnSendInput');
  const inputPromptLabel = document.getElementById('inputPromptLabel');

  // Modales
  const welcomeModal = document.getElementById('welcomeModal');
  const btnCloseWelcome = document.getElementById('btnCloseWelcome');
  const chkDontShowWelcome = document.getElementById('chkDontShowWelcome');

  // Inicializar Editor
  editor = new AEDCodeEditor(editorContainer, AED_EXAMPLES.contador_basico.code);
  currentFilesState = { ...AED_EXAMPLES.contador_basico.initialFiles };
  currentHeapState = AED_EXAMPLES.contador_basico.initialHeap;

  // Cargar preferencias de Tema
  const savedTheme = localStorage.getItem('utn_aed_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcon(savedTheme);

  // Mostrar Modal de Bienvenida si no fue silenciado
  const hideWelcome = localStorage.getItem('utn_aed_hide_welcome') === 'true';
  if (!hideWelcome) {
    welcomeModal.classList.add('open');
  }

  // Inicializar Visualizadores
  updateAllVisualizers(interpreter.getState());

  // === EVENTOS DE CONTROL DE EJECUCION ===

  // 1. Ejecutar Directo (Instantaneo, max velocidad)
  btnRunDirect.addEventListener('click', () => {
    ensureLoaded();
    stopAutoStepping();
    runDirectly();
  });

  // 2. Paso a Paso (Step)
  btnStep.addEventListener('click', () => {
    ensureLoaded();
    stopAutoStepping();
    performSingleStep();
  });

  // 3. Auto-Paso (Auto Step continuo)
  btnAutoStep.addEventListener('click', () => {
    ensureLoaded();
    startAutoStepping();
  });

  // 4. Pausar
  btnPause.addEventListener('click', () => {
    stopAutoStepping();
    setExecutionUIState('paused');
  });

  // 5. Detener / Reiniciar
  btnStop.addEventListener('click', () => {
    resetExecution();
  });

  // Control de velocidad
  speedSlider.addEventListener('input', (e) => {
    executionSpeedMs = parseInt(e.target.value, 10);
    if (autoStepTimer) {
      stopAutoStepping();
      startAutoStepping();
    }
  });

  // === LOGICA DE EJECUCION ===

  function ensureLoaded() {
    if (interpreter.statements.length === 0 || interpreter.isDone || interpreter.error) {
      const code = editor.getValue();
      const loadRes = interpreter.load(code, currentFilesState, currentHeapState);

      if (!loadRes.success) {
        editor.setErrorLine(loadRes.line);
        logToTerminal(`[ERROR] ${loadRes.error}`, 'error');
        setExecutionUIState('error');
        throw new Error(loadRes.error);
      }
      editor.clearIndicators();
    }
  }

  function performSingleStep() {
    if (interpreter.waitingInput) {
      showInputPrompt(interpreter.waitingInput);
      return;
    }

    const state = interpreter.step();
    updateUIWithState(state);

    if (state.waitingInput) {
      stopAutoStepping();
      showInputPrompt(state.waitingInput);
      setExecutionUIState('paused');
      return;
    }

    if (state.error) {
      stopAutoStepping();
      editor.setErrorLine(state.currentLineNumber);
      logToTerminal(`[ERROR] ${state.error}`, 'error');
      setExecutionUIState('error');
      return;
    }

    if (state.isDone) {
      stopAutoStepping();
      editor.clearIndicators();
      logToTerminal('[OK] Ejecucion completada exitosamente.', 'success');
      setExecutionUIState('ready');
      return;
    }
  }

  function startAutoStepping() {
    stopAutoStepping();
    setExecutionUIState('running');
    autoStepTimer = setInterval(() => {
      if (interpreter.isDone || interpreter.error || interpreter.waitingInput) {
        stopAutoStepping();
        return;
      }
      performSingleStep();
    }, executionSpeedMs);
  }

  function stopAutoStepping() {
    if (autoStepTimer) {
      clearInterval(autoStepTimer);
      autoStepTimer = null;
    }
  }

  /**
   * Ejecucion Instantanea a Maxima Velocidad:
   * Procesa hasta 1,000,000 sentencias en memoria sin pausas de animacion,
   * permitiendo leer o procesar archivos de miles de registros en milisegundos.
   */
  function runDirectly() {
    setExecutionUIState('running');
    const startTime = performance.now();

    const BATCH_SIZE = 10000;
    let totalExecuted = 0;
    const MAX_STEPS = 5000000;

    function executeBatch() {
      let batchCount = 0;
      while (!interpreter.isDone && !interpreter.error && !interpreter.waitingInput && batchCount < BATCH_SIZE && totalExecuted < MAX_STEPS) {
        interpreter.step();
        batchCount++;
        totalExecuted++;
      }

      const state = interpreter.getState();

      if (state.waitingInput) {
        updateUIWithState(state);
        showInputPrompt(state.waitingInput);
        setExecutionUIState('paused');
        return;
      }

      if (state.error) {
        updateUIWithState(state);
        editor.setErrorLine(state.currentLineNumber);
        logToTerminal(`[ERROR] ${state.error}`, 'error');
        setExecutionUIState('error');
        return;
      }

      if (state.isDone) {
        const elapsed = (performance.now() - startTime).toFixed(1);
        updateUIWithState(state);
        editor.clearIndicators();
        logToTerminal(`[OK] Ejecucion directa finalizada en ${elapsed} ms (${totalExecuted.toLocaleString()} sentencias procesadas).`, 'success');
        setExecutionUIState('ready');
        return;
      }

      if (totalExecuted >= MAX_STEPS) {
        updateUIWithState(state);
        logToTerminal(`[AVISO] Se alcanzo el limite de seguridad de ${MAX_STEPS.toLocaleString()} sentencias. Verifique ciclos infinitos.`, 'error');
        setExecutionUIState('paused');
        return;
      }

      // Continuar siguiente lote sin trabar el navegador
      requestAnimationFrame(executeBatch);
    }

    executeBatch();
  }

  function resetExecution() {
    stopAutoStepping();
    hideInputPrompt();
    interpreter.reset();
    editor.clearIndicators();

    // Restaurar archivos y heap del ejemplo activo
    const exKey = selectExamples.value;
    if (AED_EXAMPLES[exKey]) {
      currentFilesState = JSON.parse(JSON.stringify(AED_EXAMPLES[exKey].initialFiles || {}));
      currentHeapState = JSON.parse(JSON.stringify(AED_EXAMPLES[exKey].initialHeap || null));
    }

    updateAllVisualizers(interpreter.getState());
    setExecutionUIState('ready');
    logToTerminal('[INFO] Entorno reiniciado. Listo para ejecutar.', 'info');
  }

  // === ENTRADA DE DATOS (LEER) ===

  function showInputPrompt(req) {
    terminalInputWrap.classList.add('visible');
    inputPromptLabel.textContent = req.prompt || `Ingrese valor para ${req.varName}:`;
    terminalInput.value = '';
    terminalInput.focus();
  }

  function hideInputPrompt() {
    terminalInputWrap.classList.remove('visible');
    terminalInput.value = '';
  }

  btnSendInput.addEventListener('click', submitInput);
  terminalInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitInput();
  });

  function submitInput() {
    const val = terminalInput.value;
    if (val === undefined || val === null) return;
    hideInputPrompt();
    interpreter.provideInput(val);
    const state = interpreter.getState();
    updateUIWithState(state);

    // Si estaba corriendo en ejecucion directa o automatica, continuar
    if (btnAutoStep.disabled) {
      runDirectly();
    }
  }

  // === ACTUALIZACION DE UI Y VISUALIZADORES ===

  function updateUIWithState(state) {
    if (state.currentLineNumber) {
      editor.setActiveLine(state.currentLineNumber);
    }

    renderTerminalOutput(state.consoleOutput);
    updateAllVisualizers(state);
  }

  function updateAllVisualizers(state) {
    AEDVisualizers.renderVariables('variablesContainer', state.variables, state.changedVariables);
    AEDVisualizers.renderHeap('heapContainer', state.heap, state.heapPointers, state.changedVariables);
    AEDVisualizers.renderFiles('filesContainer', state.files);
  }

  function renderTerminalOutput(outputList) {
    terminalBody.innerHTML = '';
    outputList.forEach(item => {
      const div = document.createElement('div');
      div.className = `terminal-line ${item.isInput ? 'input-line' : ''} ${item.isError ? 'error-line' : ''}`;
      div.textContent = item.text;
      terminalBody.appendChild(div);
    });
    terminalBody.scrollTop = terminalBody.scrollHeight;
  }

  function logToTerminal(text, type = 'info') {
    const div = document.createElement('div');
    div.className = `terminal-line ${type === 'error' ? 'error-line' : (type === 'success' ? 'text-success' : 'text-muted')}`;
    div.textContent = text;
    terminalBody.appendChild(div);
    terminalBody.scrollTop = terminalBody.scrollHeight;
  }

  btnClearConsole.addEventListener('click', () => {
    terminalBody.innerHTML = '';
  });

  // === ESTADOS DE LOS BOTONES ===

  function setExecutionUIState(state) {
    const statusPill = document.getElementById('statusPill');
    if (!statusPill) return;

    statusPill.className = `status-pill status-${state}`;
    switch (state) {
      case 'running':
        statusPill.textContent = 'Ejecutando...';
        btnRunDirect.disabled = true;
        btnStep.disabled = true;
        btnAutoStep.disabled = true;
        btnPause.disabled = false;
        btnStop.disabled = false;
        break;
      case 'paused':
        statusPill.textContent = 'Pausado';
        btnRunDirect.disabled = false;
        btnStep.disabled = false;
        btnAutoStep.disabled = false;
        btnPause.disabled = true;
        btnStop.disabled = false;
        break;
      case 'error':
        statusPill.textContent = 'Error';
        btnRunDirect.disabled = false;
        btnStep.disabled = false;
        btnAutoStep.disabled = false;
        btnPause.disabled = true;
        btnStop.disabled = false;
        break;
      case 'ready':
      default:
        statusPill.textContent = 'Listo';
        btnRunDirect.disabled = false;
        btnStep.disabled = false;
        btnAutoStep.disabled = false;
        btnPause.disabled = true;
        btnStop.disabled = false;
        break;
    }
  }

  // === PESTANAS (TABS) DEL PANEL DERECHO ===

  const tabBtns = document.querySelectorAll('.tab-nav-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-tab');

      tabBtns.forEach(b => b.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const pane = document.getElementById(targetId);
      if (pane) pane.classList.add('active');
    });
  });

  // === SELECTOR DE EJEMPLOS ===

  selectExamples.addEventListener('change', (e) => {
    const key = e.target.value;
    const example = AED_EXAMPLES[key];
    if (!example) return;

    resetExecution();
    editor.setValue(example.code);
    currentFilesState = JSON.parse(JSON.stringify(example.initialFiles || {}));
    currentHeapState = JSON.parse(JSON.stringify(example.initialHeap || null));

    if (key.includes('listas')) {
      document.querySelector('[data-tab="tabHeap"]')?.click();
    } else if (key.includes('archivos') || key.includes('corte')) {
      document.querySelector('[data-tab="tabFiles"]')?.click();
    } else {
      document.querySelector('[data-tab="tabTerminal"]')?.click();
    }

    updateAllVisualizers(interpreter.getState());
    logToTerminal(`[INFO] Ejemplo cargado: ${example.title}`, 'info');
  });

  // === CARGA DE ARCHIVOS EXCEL (.xlsx / .csv) ===

  btnLoadExcel.addEventListener('click', () => {
    fileExcelInput.click();
  });

  fileExcelInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const fileName = file.name.replace(/\.[^/.]+$/, '').toUpperCase();
    const reader = new FileReader();

    if (file.name.endsWith('.csv') || file.name.endsWith('.txt')) {
      reader.onload = (evt) => {
        const text = evt.target.result;
        const rows = ExcelHelper.parseCsv(text);
        const headers = rows.length > 0 ? rows[0] : [];
        const dataRows = rows.slice(1);

        currentFilesState[fileName] = {
          name: fileName,
          mode: 'E',
          headers,
          rows: dataRows,
          cursor: 0,
          open: true
        };

        interpreter.files[fileName] = currentFilesState[fileName];
        document.querySelector('[data-tab="tabFiles"]')?.click();
        AEDVisualizers.renderFiles('filesContainer', interpreter.files, fileName);
        logToTerminal(`[OK] Archivo CSV '${file.name}' cargado (${dataRows.length.toLocaleString()} filas).`, 'success');
      };
      reader.readAsText(file);
    } else {
      // Para archivos binarios .xlsx: se leen en el navegador; si no se puede, se usa el servidor local
      const leerEnServidor = () => {
        const formData = new FormData();
        formData.append('file', file);
        return fetch('/api/parse_excel', { method: 'POST', body: formData }).then(res => res.json());
      };
      const leerEnNavegador = () => (typeof DecompressionStream === 'undefined'
        ? Promise.reject(new Error('sin DecompressionStream'))
        : file.arrayBuffer().then(ExcelHelper.parseXlsx).then(r => ({ success: true, headers: r.headers, rows: r.rows })));
      leerEnNavegador()
        .catch(leerEnServidor)
        .then(data => {
          if (data.success) {
            currentFilesState[fileName] = {
              name: fileName,
              mode: 'E',
              headers: data.headers,
              rows: data.rows,
              cursor: 0,
              open: true
            };
            interpreter.files[fileName] = currentFilesState[fileName];
            document.querySelector('[data-tab="tabFiles"]')?.click();
            AEDVisualizers.renderFiles('filesContainer', interpreter.files, fileName);
            logToTerminal(`[OK] Archivo Excel '${file.name}' cargado (${data.rows.length.toLocaleString()} filas).`, 'success');
          } else {
            alert('Error al leer Excel: ' + data.error);
          }
        })
        .catch(() => {
          logToTerminal(`[ERROR] No se pudo leer '${file.name}'. Verifique que sea un .xlsx valido o use formato .csv.`, 'error');
        });
    }
  });

  // === TEMA (MODO OSCURO / CLARO) ===

  btnThemeToggle.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('utn_aed_theme', next);
    updateThemeIcon(next);
  });

  function updateThemeIcon(theme) {
    btnThemeToggle.textContent = theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro';
  }

  // === MODAL DE BIENVENIDA Y ACERCA DE ===

  btnAbout.addEventListener('click', () => {
    welcomeModal.classList.add('open');
  });

  btnCloseWelcome.addEventListener('click', () => {
    if (chkDontShowWelcome.checked) {
      localStorage.setItem('utn_aed_hide_welcome', 'true');
    }
    welcomeModal.classList.remove('open');
  });

  welcomeModal.addEventListener('click', (e) => {
    if (e.target === welcomeModal) {
      welcomeModal.classList.remove('open');
    }
  });
});
