const Diagram = (() => {
  let _debounce = null;

  /* Bosque palette — must be hex for Mermaid style directives */
  const STYLE = {
    inicio:    { fill: '#d1f5df', stroke: '#1a7a4a', color: '#162412' },
    actividad: { fill: '#d4eaf8', stroke: '#1d6fa8', color: '#162412' },
    decision:  { fill: '#fdeec8', stroke: '#c47c1a', color: '#162412' },
    fin:       { fill: '#fad4d4', stroke: '#b83232', color: '#162412' },
    cuello:    { fill: '#fca5a5', stroke: '#b83232', color: '#7f1d1d' },
  };

  function cuelloDeBotella() {
    let max = 0, nodo = null;
    State.proceso.forEach(n => {
      if (n.tipo === 'actividad' && n.tiempo > max) { max = n.tiempo; nodo = n.id; }
    });
    return nodo;
  }

  function generarCodigo() {
    const cuello  = cuelloDeBotella();
    const inicios = State.proceso.filter(n => n.tipo === 'inicio');
    const entry   = inicios[0]?.id; /* first inicio = simulation entry point */
    const lines   = ['graph TD'];

    /* nodes */
    State.proceso.forEach(n => {
      if (n.tipo === 'inicio') {
        /* mark the simulation entry with a star when there are multiple inicios */
        const label = inicios.length > 1
          ? (n.id === entry ? `Inicio ▶` : `Inicio`)
          : 'Inicio';
        lines.push(`${n.id}([${label}])`);
      }
      else if (n.tipo === 'actividad') lines.push(`${n.id}["${esc(n.nombre || n.id)} (${n.tiempo} min)"]`);
      else if (n.tipo === 'decision')  lines.push(`${n.id}{"${esc(n.nombre || 'Decisión')}"}`);
      else if (n.tipo === 'fin')       lines.push(`${n.id}([Fin])`);
    });

    /* edges */
    State.proceso.forEach(n => {
      if ((n.tipo === 'inicio' || n.tipo === 'actividad') && n.next)
        lines.push(`${n.id} --> ${n.next}`);
      else if (n.tipo === 'decision') {
        if (n.true)  lines.push(`${n.id} -- Sí --> ${n.true}`);
        if (n.false) lines.push(`${n.id} -- No --> ${n.false}`);
      }
    });

    /* per-node styles */
    State.proceso.forEach(n => {
      const isEntry = n.tipo === 'inicio' && n.id === entry && inicios.length > 1;
      const s = (n.tipo === 'actividad' && n.id === cuello)
        ? STYLE.cuello
        : isEntry
          ? { ...STYLE.inicio, stroke: '#1a7a4a', fill: '#a7f3c0' } /* highlighted entry */
          : STYLE[n.tipo] ?? STYLE.actividad;
      lines.push(`style ${n.id} fill:${s.fill},stroke:${s.stroke},stroke-width:2px,color:${s.color}`);
    });

    return lines.join('\n') + '\n';
  }

  function schedule() {
    clearTimeout(_debounce);
    _debounce = setTimeout(render, 400);
  }

  function setEmptyVisible(v) {
    const el = document.getElementById('canvas-empty');
    if (el) el.style.display = v ? '' : 'none';
  }

  async function render() {
    const container = document.getElementById('diagram-output');
    if (!container) return;

    if (!State.proceso.length) { setEmptyVisible(true); container.innerHTML = ''; return; }

    setEmptyVisible(false);
    container.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;color:var(--text-muted);
                  font-size:13px;padding:28px;justify-content:center">
        <div class="spinner"></div> Generando diagrama…
      </div>`;

    try {
      const { svg } = await mermaid.render('mermaid-' + Date.now(), generarCodigo());
      container.innerHTML = svg;

      const svgEl = container.querySelector('svg');
      if (svgEl) {
        /* Mermaid sets width="100%" which collapses in our canvas (no fixed container width).
           Use the natural max-width value as an explicit pixel width instead. */
        const mw = parseFloat(svgEl.style.maxWidth);
        if (mw) svgEl.setAttribute('width', mw);
        svgEl.style.maxWidth       = 'none';
        svgEl.style.display        = 'block';
        svgEl.style.background     = 'transparent';
        svgEl.style.borderRadius   = '0';
      }
      requestAnimationFrame(() => Canvas.centerOnce());
    } catch(e) {
      console.error('MERMAID:', e);
      setEmptyVisible(true);
      container.innerHTML = '';
    }
  }

  function getSVG() { return document.querySelector('#diagram-output svg'); }

  function esc(str) { return String(str).replace(/"/g, "'"); }

  return { schedule, render, getSVG, generarCodigo };
})();
