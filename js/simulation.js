const Simulation = (() => {

  /* ── Find the entry node ─────────────────────────────────────────
     Uses the first 'inicio'-type node found.
     If there are multiple, the extras are independent branches
     that the user has connected manually. ─────────────────────── */
  function entryNode() {
    return State.proceso.find(n => n.tipo === 'inicio') ?? null;
  }

  /* ── Monte Carlo run ─────────────────────────────────────────── */
  function ejecutar(iter, startId) {
    const salidaVars = Variables.getVars().salida;
    const salidas = {};
    salidaVars.forEach(v => { salidas[v.id] = []; });
    const tiempos = [];

    for (let i = 0; i < iter; i++) {
      /* sample entrada variables for this iteration */
      const ctx = Variables.sampleEntrada();

      let actual = startId;
      let tiempo = 0, steps = 0;

      while (steps++ < 2000) {
        const nodo = State.proceso.find(n => n.id === actual);
        if (!nodo) break;
        if (nodo.tipo === 'fin') break;

        if (nodo.tipo === 'actividad') {
          let t;
          if (nodo.tiempoFormula) {
            const exprCtx = { ...ctx, tiempo: nodo.tiempo ?? 0 };
            t = Variables.evalExpr(nodo.tiempoFormula, exprCtx);
            if (isNaN(t) || t < 0) t = (nodo.tiempo ?? 0) * (1 + Math.random());
          } else {
            t = (nodo.tiempo ?? 0) * (1 + Math.random());
          }
          tiempo += t;
          actual = nodo.next;
        } else if (nodo.tipo === 'decision') {
          actual = Math.random() < nodo.prob ? nodo.true : nodo.false;
        } else if (nodo.tipo === 'inicio') {
          actual = nodo.next;
        } else break;
      }

      tiempos.push(tiempo);

      /* evaluate salida expressions */
      const outCtx = { ...ctx, tiempo_total: tiempo };
      salidaVars.forEach(v => {
        const val = Variables.evalExpr(v.expresion, outCtx);
        salidas[v.id].push(isNaN(val) ? 0 : val);
      });
    }

    return { tiempos, salidas };
  }

  /* ── Stats ───────────────────────────────────────────────────── */
  function calcStats(data) {
    const n    = data.length;
    const prom = data.reduce((a, b) => a + b, 0) / n;
    const min  = Math.min(...data);
    const max  = Math.max(...data);
    const std  = Math.sqrt(data.reduce((s, v) => s + (v - prom) ** 2, 0) / n);
    const sorted = [...data].sort((a, b) => a - b);
    const p90  = sorted[Math.floor(n * 0.9)];
    return { n, prom, min, max, std, p90 };
  }

  /* ── Validate process before running ────────────────────────── */
  function validar() {
    const p = State.proceso;
    if (!p.length) return 'Define un proceso antes de simular.';

    const inicios = p.filter(n => n.tipo === 'inicio');
    if (!inicios.length) return 'El proceso necesita al menos un nodo Inicio.';

    const fines = p.filter(n => n.tipo === 'fin');
    if (!fines.length) return 'El proceso necesita al menos un nodo Fin.';

    /* check that the chosen entry node has a next */
    const entry = inicios[0];
    if (!entry.next) return `El nodo "${entry.id}" no tiene conexión de salida.`;

    return null; /* ok */
  }

  /* ── Main public method ──────────────────────────────────────── */
  function simular() {
    const error = validar();
    if (error) { Toast.show(error, 'warning'); return; }

    const iterEl = document.getElementById('sim-iter');
    const nameEl = document.getElementById('sim-name');
    const iter   = Math.max(1, parseInt(iterEl?.value) || 1000);
    const nombre = nameEl?.value.trim() || `Escenario ${State.historial.length + 1}`;

    const inicios = State.proceso.filter(n => n.tipo === 'inicio');
    const entry   = inicios[0];

    const { tiempos, salidas } = ejecutar(iter, entry.id);
    const stats = calcStats(tiempos);

    /* compute stats for each output variable */
    const varsStats = {};
    Variables.getVars().salida.forEach(v => {
      if (salidas[v.id]?.length) varsStats[v.id] = calcStats(salidas[v.id]);
    });

    renderStats(stats, varsStats);
    ChartModule.render(tiempos, stats);
    State.addResult({ nombre, iter, stats, varsStats, ts: Date.now() });
    if (nameEl) nameEl.value = '';

    const extra = inicios.length > 1
      ? ` · Simulado desde <strong>${entry.id}</strong>`
      : '';
    Toast.show(`Completado — ${iter.toLocaleString()} iteraciones${extra}`, 'success');
    Drawer.show();
  }

  /* ── Render stat cards ───────────────────────────────────────── */
  function renderStats(s, varsStats = {}) {
    const empty      = document.getElementById('sim-empty');
    const chartWrap  = document.getElementById('sim-chart-wrap');
    const grid       = document.getElementById('stats-grid');
    const salidaGrid = document.getElementById('stats-salida-grid');
    if (empty)     empty.style.display     = 'none';
    if (chartWrap) chartWrap.style.display = 'block';
    if (!grid) return;

    const items = [
      { label: 'Promedio',  value: s.prom.toFixed(1), unit: 'min' },
      { label: 'Mínimo',    value: s.min.toFixed(1),  unit: 'min' },
      { label: 'Máximo',    value: s.max.toFixed(1),  unit: 'min' },
      { label: 'Desv. Std', value: s.std.toFixed(1),  unit: 'min' },
      { label: 'P90',       value: s.p90.toFixed(1),  unit: 'min' },
    ];

    grid.innerHTML = items.map(it => `
      <div class="stat-card">
        <div class="stat-label">${it.label}</div>
        <div class="stat-value">${it.value}</div>
        <div class="stat-unit">${it.unit}</div>
      </div>`).join('');
    grid.style.display = 'grid';

    /* output variable stat cards */
    if (salidaGrid) {
      const salidaVars = Variables.getVars().salida;
      const cards = salidaVars
        .filter(v => varsStats[v.id])
        .map(v => {
          const vs = varsStats[v.id];
          return `
            <div class="stat-card stat-card-salida">
              <div class="stat-label">${escStat(v.nombre || v.id)}</div>
              <div class="stat-value">${fmtNum(vs.prom)}</div>
              <div class="stat-unit">prom · p90: ${fmtNum(vs.p90)}</div>
            </div>`;
        });
      salidaGrid.innerHTML = cards.join('');
      salidaGrid.style.display = cards.length ? 'grid' : 'none';
    }
  }

  function escStat(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  }

  function fmtNum(n) {
    if (!isFinite(n)) return '—';
    const abs = Math.abs(n);
    if (abs >= 1000) return n.toFixed(0);
    if (abs >= 10)   return n.toFixed(1);
    return n.toFixed(2);
  }

  return { simular, ejecutar, calcStats, renderStats, validar, entryNode };
})();
