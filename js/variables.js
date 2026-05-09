const Variables = (() => {
  let _activeTab = 'entrada';

  /* ── Access project variables ────────────────────────────────────── */
  function getVars() {
    const proj = State.proyectoActivo;
    if (!proj) return { entrada: [], salida: [] };
    if (!proj.variables) proj.variables = { entrada: [], salida: [] };
    return proj.variables;
  }

  function save() {
    State.emit('proyectos:change', State.proyectos);
  }

  /* ── Distribution samplers ───────────────────────────────────────── */
  function normalSample(mu, sigma) {
    let u;
    do { u = Math.random(); } while (u === 0);
    return (mu ?? 0) + (sigma ?? 1) * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
  }

  function triangularSample(a, m, b) {
    a = +a; m = +m; b = +b;
    if (a >= b) return (a + b) / 2;
    const u = Math.random();
    const fc = (m - a) / (b - a);
    return u < fc
      ? a + Math.sqrt(u * (b - a) * (m - a))
      : b - Math.sqrt((1 - u) * (b - a) * (b - m));
  }

  function sampleOne(v) {
    switch (v.tipo) {
      case 'normal':
        return normalSample(+v.media, +v.std);
      case 'uniforme':
        return (+v.min || 0) + Math.random() * ((+v.max || 1) - (+v.min || 0));
      case 'triangular':
        return triangularSample(+v.min || 0, +v.moda || 0.5, +v.max || 1);
      default:
        return +v.valor || 0;
    }
  }

  /* Sample all entrada vars for one iteration → context object */
  function sampleEntrada() {
    const ctx = {};
    getVars().entrada.forEach(v => {
      if (v.id) ctx[v.id] = sampleOne(v);
    });
    return ctx;
  }

  /* Evaluate a formula expression safely with a variable context */
  function evalExpr(expr, ctx) {
    if (!expr || !expr.trim()) return NaN;
    try {
      const names  = Object.keys(ctx);
      const values = Object.values(ctx);
      /* eslint-disable no-new-func */
      const fn = new Function(
        ...names, 'random', 'normal', 'uniform', 'triangular', 'Math',
        `"use strict"; return (${expr})`
      );
      return +fn(
        ...values,
        Math.random,
        normalSample,
        (a, b) => (+a || 0) + Math.random() * ((+b || 1) - (+a || 0)),
        triangularSample,
        Math,
      );
    } catch (_) { return NaN; }
  }

  /* ── ID / escape helpers ─────────────────────────────────────────── */
  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  function genId(prefix, arr) {
    const ids = new Set(arr.map(v => v.id));
    let i = 1;
    while (ids.has(`${prefix}${i}`)) i++;
    return `${prefix}${i}`;
  }

  /* ── Mutations ───────────────────────────────────────────────────── */
  function addEntrada() {
    const v = getVars();
    v.entrada.push({ id: genId('var', v.entrada), nombre: '', tipo: 'constante', valor: 1 });
    save(); render();
  }

  function removeEntrada(i) {
    getVars().entrada.splice(i, 1);
    save(); render();
  }

  function setEntrada(i, campo, valor) {
    const v = getVars();
    v.entrada[i] = { ...v.entrada[i], [campo]: valor };
    save(); render();
  }

  function addSalida() {
    const v = getVars();
    v.salida.push({ id: genId('out', v.salida), nombre: '', expresion: 'tiempo_total' });
    save(); render();
  }

  function removeSalida(i) {
    getVars().salida.splice(i, 1);
    save(); render();
  }

  function setSalida(i, campo, valor) {
    const v = getVars();
    v.salida[i] = { ...v.salida[i], [campo]: valor };
    save(); render();
  }

  /* ── Tab switch ──────────────────────────────────────────────────── */
  function switchTab(tab) {
    _activeTab = tab;
    render();
  }

  /* ── Render ──────────────────────────────────────────────────────── */
  function render() {
    const el = document.getElementById('vars-body');
    if (!el) return;
    const { entrada, salida } = getVars();
    el.innerHTML = `
      <div class="vars-tabs">
        <button class="vars-tab${_activeTab === 'entrada' ? ' active' : ''}" onclick="Variables.switchTab('entrada')">Entrada</button>
        <button class="vars-tab${_activeTab === 'proceso' ? ' active' : ''}" onclick="Variables.switchTab('proceso')">Proceso</button>
        <button class="vars-tab${_activeTab === 'salida'  ? ' active' : ''}" onclick="Variables.switchTab('salida')">Salida</button>
      </div>
      ${_activeTab === 'entrada' ? renderEntrada(entrada) : ''}
      ${_activeTab === 'proceso' ? renderProceso()        : ''}
      ${_activeTab === 'salida'  ? renderSalida(salida)   : ''}`;
  }

  /* ── Entrada tab ─────────────────────────────────────────────────── */
  function renderEntrada(vars) {
    const rows = vars.map((v, i) => `
      <div class="vars-row">
        <div class="vars-row-top">
          <input class="vars-id" placeholder="id" title="Identificador — úsalo en fórmulas"
                 value="${esc(v.id)}"
                 onchange="Variables.setEntrada(${i},'id',this.value)">
          <select class="vars-tipo" onchange="Variables.setEntrada(${i},'tipo',this.value)">
            <option value="constante"  ${v.tipo === 'constante'  ? 'selected' : ''}>=  Cte</option>
            <option value="normal"     ${v.tipo === 'normal'     ? 'selected' : ''}>N(μ,σ)</option>
            <option value="uniforme"   ${v.tipo === 'uniforme'   ? 'selected' : ''}>U(a,b)</option>
            <option value="triangular" ${v.tipo === 'triangular' ? 'selected' : ''}>T(a,m,b)</option>
          </select>
          <button class="vars-del" onclick="Variables.removeEntrada(${i})">×</button>
        </div>
        <div class="vars-params">${renderEntradaParams(v, i)}</div>
        <input class="vars-nombre" placeholder="descripción (opcional)"
               value="${esc(v.nombre)}"
               onchange="Variables.setEntrada(${i},'nombre',this.value)">
      </div>`).join('');

    return `
      <div class="vars-content">
        <div class="vars-hint">El <strong>id</strong> es el nombre que usas en las fórmulas (ej: <code>velocidad</code>, <code>costo_hora</code>).</div>
        ${vars.length ? rows : '<div class="vars-empty">Sin variables de entrada</div>'}
        <button class="vars-add-btn" onclick="Variables.addEntrada()">+ Agregar variable</button>
      </div>`;
  }

  function renderEntradaParams(v, i) {
    if (v.tipo === 'normal') {
      return `
        <label class="vars-param"><span>μ</span>
          <input class="vars-num" type="number" step="any" value="${v.media ?? 0}"
                 onchange="Variables.setEntrada(${i},'media',+this.value)"></label>
        <label class="vars-param"><span>σ</span>
          <input class="vars-num" type="number" step="any" min="0" value="${v.std ?? 1}"
                 onchange="Variables.setEntrada(${i},'std',+this.value)"></label>`;
    }
    if (v.tipo === 'uniforme') {
      return `
        <label class="vars-param"><span>a</span>
          <input class="vars-num" type="number" step="any" value="${v.min ?? 0}"
                 onchange="Variables.setEntrada(${i},'min',+this.value)"></label>
        <label class="vars-param"><span>b</span>
          <input class="vars-num" type="number" step="any" value="${v.max ?? 1}"
                 onchange="Variables.setEntrada(${i},'max',+this.value)"></label>`;
    }
    if (v.tipo === 'triangular') {
      return `
        <label class="vars-param"><span>a</span>
          <input class="vars-num" type="number" step="any" value="${v.min ?? 0}"
                 onchange="Variables.setEntrada(${i},'min',+this.value)"></label>
        <label class="vars-param"><span>m</span>
          <input class="vars-num" type="number" step="any" value="${v.moda ?? 0.5}"
                 onchange="Variables.setEntrada(${i},'moda',+this.value)"></label>
        <label class="vars-param"><span>b</span>
          <input class="vars-num" type="number" step="any" value="${v.max ?? 1}"
                 onchange="Variables.setEntrada(${i},'max',+this.value)"></label>`;
    }
    /* constante */
    return `
      <label class="vars-param"><span>Valor</span>
        <input class="vars-num" type="number" step="any" value="${v.valor ?? 1}"
               onchange="Variables.setEntrada(${i},'valor',+this.value)"></label>`;
  }

  /* ── Proceso tab ─────────────────────────────────────────────────── */
  function renderProceso() {
    const acts = State.proceso
      .map((n, i) => ({ n, i }))
      .filter(({ n }) => n.tipo === 'actividad');

    const varIds = getVars().entrada
      .filter(v => v.id)
      .map(v => `<code>${esc(v.id)}</code>`)
      .join(', ');

    const rows = acts.map(({ n, i }) => {
      const hasFormula = !!n.tiempoFormula;
      return `
        <div class="vars-proc-row${hasFormula ? ' has-formula' : ''}">
          <div class="vars-proc-name">${esc(n.nombre || n.id)}</div>
          <input class="vars-expr" placeholder="ej: tiempo * normal(1, 0.2)"
                 value="${esc(n.tiempoFormula ?? '')}"
                 onchange="Editor.set(${i},'tiempoFormula',this.value)">
          <div class="vars-proc-default">
            por defecto: <code>${n.tiempo} × (1 + random())</code>
          </div>
        </div>`;
    }).join('');

    return `
      <div class="vars-content">
        <div class="vars-hint">
          Fórmula de tiempo por actividad. Disponible: <code>tiempo</code> (valor base), <code>random()</code>, <code>normal(μ,σ)</code>, <code>uniform(a,b)</code>, <code>triangular(a,m,b)</code>${varIds ? ', ' + varIds : ''}.
        </div>
        ${acts.length ? rows : '<div class="vars-empty">No hay actividades en el proceso</div>'}
      </div>`;
  }

  /* ── Salida tab ──────────────────────────────────────────────────── */
  function renderSalida(vars) {
    const varIds = getVars().entrada
      .filter(v => v.id)
      .map(v => `<code>${esc(v.id)}</code>`)
      .join(', ');

    const rows = vars.map((v, i) => `
      <div class="vars-row">
        <div class="vars-row-top">
          <input class="vars-id" placeholder="id"
                 value="${esc(v.id)}"
                 onchange="Variables.setSalida(${i},'id',this.value)">
          <input class="vars-nombre" placeholder="nombre / unidad" style="flex:1"
                 value="${esc(v.nombre)}"
                 onchange="Variables.setSalida(${i},'nombre',this.value)">
          <button class="vars-del" onclick="Variables.removeSalida(${i})">×</button>
        </div>
        <input class="vars-expr" placeholder="expresión, ej: tiempo_total * costo_hora"
               value="${esc(v.expresion ?? '')}"
               onchange="Variables.setSalida(${i},'expresion',this.value)">
      </div>`).join('');

    return `
      <div class="vars-content">
        <div class="vars-hint">Disponible: <code>tiempo_total</code>${varIds ? ', ' + varIds : ''}. Los resultados aparecen en el panel de simulación.</div>
        ${vars.length ? rows : '<div class="vars-empty">Sin variables de salida</div>'}
        <button class="vars-add-btn" onclick="Variables.addSalida()">+ Agregar métrica</button>
      </div>`;
  }

  /* ── Toggle panel ────────────────────────────────────────────────── */
  function toggle() {
    document.getElementById('vars-section')?.classList.toggle('open');
  }

  return {
    render, toggle, switchTab,
    addEntrada, removeEntrada, setEntrada,
    addSalida, removeSalida, setSalida,
    sampleEntrada, evalExpr, getVars,
  };
})();
