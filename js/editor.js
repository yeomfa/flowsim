const Editor = (() => {

  let dragSrcIdx  = null;
  let _expandedId = null;   // id of the currently expanded row

  /* ── Tiny SVG icons per type ──────────────────────────────────────── */
  const ICON = {
    inicio:    `<svg width="14" height="14" viewBox="0 0 22 22"><ellipse cx="11" cy="11" rx="9" ry="7" fill="var(--c-inicio-light)" stroke="var(--c-inicio)" stroke-width="1.8"/></svg>`,
    actividad: `<svg width="14" height="14" viewBox="0 0 22 22"><rect x="2" y="5" width="18" height="12" rx="2" fill="var(--c-actividad-light)" stroke="var(--c-actividad)" stroke-width="1.8"/></svg>`,
    decision:  `<svg width="14" height="14" viewBox="0 0 22 22"><polygon points="11,2 20,11 11,20 2,11" fill="var(--c-decision-light)" stroke="var(--c-decision)" stroke-width="1.8"/></svg>`,
    fin:       `<svg width="14" height="14" viewBox="0 0 22 22"><ellipse cx="11" cy="11" rx="9" ry="7" fill="var(--c-fin-light)" stroke="var(--c-fin)" stroke-width="1.8"/><ellipse cx="11" cy="11" rx="5.5" ry="4" fill="var(--c-fin)" opacity=".3"/></svg>`,
  };

  /* ── Render ──────────────────────────────────────────────────────── */
  function render() {
    const container = document.getElementById('visual-editor');
    container.innerHTML = '';
    const ids = State.proceso.map(n => n.id);

    if (!State.proceso.length) {
      container.innerHTML = `
        <div class="layers-empty">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="1.5" opacity=".25">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <path d="M12 8v8M8 12h8"/>
          </svg>
          <span>Agrega nodos desde los botones de abajo</span>
        </div>`;
      const ta = document.getElementById('json-textarea');
      if (ta) ta.value = '[]';
      return;
    }

    State.proceso.forEach((nodo, i) => {
      container.appendChild(buildRow(nodo, i, ids));
    });

    const ta = document.getElementById('json-textarea');
    if (ta) ta.value = JSON.stringify(State.proceso, null, 2);
  }

  /* ── Row builder ─────────────────────────────────────────────────── */
  function buildRow(nodo, i, ids) {
    const row = document.createElement('div');
    row.className = 'layer-row' + (nodo.id === _expandedId ? ' open' : '');
    row.dataset.tipo  = nodo.tipo;
    row.dataset.index = i;
    row.dataset.id    = nodo.id;

    /* display name/label for the collapsed header */
    const displayName = nodo.nombre || nodo.id || '—';

    /* secondary meta shown in the row */
    let meta = '';
    if (nodo.tipo === 'actividad' && nodo.tiempo != null) meta = `${nodo.tiempo} min`;
    if (nodo.tipo === 'decision'  && nodo.prob   != null) meta = `${Math.round(nodo.prob * 100)}%`;

    const missingConn = (nodo.tipo === 'inicio' || nodo.tipo === 'actividad') ? !nodo.next
                      : nodo.tipo === 'decision' ? (!nodo.true || !nodo.false)
                      : false;

    row.innerHTML = `
      <div class="layer-hd">
        <span class="layer-drag">⠿</span>
        <span class="layer-icon">${ICON[nodo.tipo]}</span>
        <span class="layer-name">${esc(displayName)}</span>
        ${meta ? `<span class="layer-meta">${meta}</span>` : ''}
        ${missingConn ? '<span class="layer-warn" title="Conexiones incompletas">!</span>' : ''}
        <svg class="layer-chevron" width="11" height="11" viewBox="0 0 24 24"
             fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="9 18 15 12 9 6"/>
        </svg>
        <button class="layer-del" onclick="event.stopPropagation();Editor.eliminar(${i})"
                title="Eliminar nodo">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="2.5">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </button>
      </div>
      <div class="layer-body">
        ${buildBody(nodo, i, ids)}
      </div>`;

    /* click header to toggle expand */
    row.querySelector('.layer-hd').addEventListener('click', () => toggleExpand(i));

    /* drag & drop — solo el handle inicia el drag, nunca la fila completa */
    const handle = row.querySelector('.layer-drag');
    handle.draggable = true;
    handle.addEventListener('dragstart', e => {
      dragSrcIdx = i;                                    // usa el closure, no el DOM
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(i));
      setTimeout(() => row.classList.add('dragging'), 0);
    });
    handle.addEventListener('dragend', () => {
      row.classList.remove('dragging');
      document.querySelectorAll('.layer-row').forEach(r => r.classList.remove('drag-over'));
      dragSrcIdx = null;
    });

    row.addEventListener('dragover',  onDragOver);
    row.addEventListener('dragleave', onDragLeave);
    row.addEventListener('drop',      onDrop);

    return row;
  }

  /* ── Property body per type ──────────────────────────────────────── */
  function buildBody(nodo, i, ids) {
    const esActividad = nodo.tipo === 'actividad';
    const esDecision  = nodo.tipo === 'decision';
    const esInicio    = nodo.tipo === 'inicio';
    const esFin       = nodo.tipo === 'fin';

    if (esActividad) {
      const missing = !nodo.next;
      return `
        <div class="bp-field">
          <label class="bp-label">Nombre</label>
          <input class="bp-input" placeholder="Nombre o descripción…"
                 value="${esc(nodo.nombre ?? '')}"
                 onchange="Editor.set(${i},'nombre',this.value)">
        </div>
        <div class="bp-row">
          <div class="bp-field bp-field-fixed">
            <label class="bp-label">Tiempo</label>
            <div class="bp-input-group">
              <input class="bp-num" type="number" value="${nodo.tiempo ?? 10}" min="0"
                     onchange="Editor.set(${i},'tiempo',+this.value)">
              <span class="bp-unit">min</span>
            </div>
          </div>
          <div class="bp-field bp-field-grow ${missing ? 'bp-unset' : ''}">
            <label class="bp-label">Siguiente</label>
            ${mkSelect(i, 'next', nodo.next, ids)}
          </div>
        </div>
        <div class="bp-field">
          <label class="bp-label" style="gap:4px">
            Fórmula de tiempo
            <span style="font-size:9px;font-weight:400;text-transform:none;letter-spacing:0;color:var(--text-muted)">(opcional — sobreescribe Tiempo)</span>
          </label>
          <input class="bp-input bp-mono" placeholder="ej: tiempo * normal(1, 0.2)"
                 value="${esc(nodo.tiempoFormula ?? '')}"
                 onchange="Editor.set(${i},'tiempoFormula',this.value)">
        </div>`;
    }

    if (esDecision) {
      const prob = nodo.prob ?? 0.5;
      const pct  = Math.round(prob * 100);
      const siMissing = !nodo.true;
      const noMissing = !nodo.false;
      return `
        <div class="bp-field">
          <label class="bp-label">Pregunta</label>
          <input class="bp-input" placeholder="Pregunta de decisión…"
                 value="${esc(nodo.nombre ?? '')}"
                 onchange="Editor.set(${i},'nombre',this.value)">
        </div>
        <div class="bp-field">
          <label class="bp-label">
            Probabilidad
            <span class="bp-prob-legend">
              <span class="bp-prob-si">Sí <strong id="prob-pct-si-${i}">${pct}%</strong></span>
              <span class="bp-prob-no">No <strong id="prob-pct-no-${i}">${100 - pct}%</strong></span>
            </span>
          </label>
          <input class="prob-slider" type="range" min="0" max="1" step="0.01"
                 value="${prob}" style="--v:${prob}"
                 oninput="Editor.onProbInput(this,${i})">
        </div>
        <div class="bp-row">
          <div class="bp-field bp-field-grow ${siMissing ? 'bp-unset' : ''}">
            <label class="bp-label bp-label-si">✓ Sí</label>
            ${mkSelect(i, 'true', nodo.true, ids)}
          </div>
          <div class="bp-field bp-field-grow ${noMissing ? 'bp-unset' : ''}">
            <label class="bp-label bp-label-no">✕ No</label>
            ${mkSelect(i, 'false', nodo.false, ids)}
          </div>
        </div>`;
    }

    if (esInicio) {
      const missing = !nodo.next;
      return `
        <div class="bp-field">
          <label class="bp-label">Identificador</label>
          <input class="bp-input bp-mono" placeholder="id"
                 value="${esc(nodo.id)}"
                 onchange="Editor.renombrar(${i},this.value)">
        </div>
        <div class="bp-field ${missing ? 'bp-unset' : ''}">
          <label class="bp-label">Primer nodo</label>
          ${mkSelect(i, 'next', nodo.next, ids)}
        </div>`;
    }

    if (esFin) {
      return `
        <div class="bp-field">
          <label class="bp-label">Identificador</label>
          <input class="bp-input bp-mono" placeholder="id"
                 value="${esc(nodo.id)}"
                 onchange="Editor.renombrar(${i},this.value)">
        </div>`;
    }

    return '';
  }

  /* ── Toggle expand ───────────────────────────────────────────────── */
  function toggleExpand(i) {
    const nodo = State.proceso[i];
    if (!nodo) return;
    _expandedId = (_expandedId === nodo.id) ? null : nodo.id;
    document.querySelectorAll('.layer-row').forEach(row => {
      row.classList.toggle('open', row.dataset.id === _expandedId);
    });
  }

  /* ── Helpers ─────────────────────────────────────────────────────── */
  function mkSelect(nodeIdx, field, current, ids) {
    const labelOf = id => {
      if (!id) return '— seleccionar —';
      const n = State.proceso.find(x => x.id === id);
      return n?.nombre ? `${n.nombre} (${id})` : id;
    };
    const opts = ['', ...ids].map(id =>
      `<option value="${id}" ${id === current ? 'selected' : ''}>${labelOf(id)}</option>`
    ).join('');
    return `<select class="bp-select" onchange="Editor.set(${nodeIdx},'${field}',this.value)">${opts}</select>`;
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;');
  }

  /* ── Probability slider ──────────────────────────────────────────── */
  function onProbInput(el, i) {
    const val = +el.value;
    const pct = Math.round(val * 100);
    el.style.setProperty('--v', val);
    const siEl = document.getElementById(`prob-pct-si-${i}`);
    const noEl = document.getElementById(`prob-pct-no-${i}`);
    if (siEl) siEl.textContent = pct + '%';
    if (noEl) noEl.textContent = (100 - pct) + '%';
    /* update the collapsed-row meta without full re-render */
    const metaEl = document.querySelector(`.layer-row[data-id="${State.proceso[i]?.id}"] .layer-meta`);
    if (metaEl) metaEl.textContent = pct + '%';
    Editor.set(i, 'prob', val);
  }

  /* ── Mutations ───────────────────────────────────────────────────── */
  function set(i, campo, valor) {
    const p = [...State.proceso];
    p[i] = { ...p[i], [campo]: valor };
    State.setProceso(p);
  }

  function renombrar(i, nuevoId) {
    const oldId = State.proceso[i].id;
    const p = State.proceso.map(n => ({
      ...n,
      ...(n.next  === oldId ? { next:  nuevoId } : {}),
      ...(n.true  === oldId ? { true:  nuevoId } : {}),
      ...(n.false === oldId ? { false: nuevoId } : {}),
    }));
    p[i] = { ...p[i], id: nuevoId };
    State.setProceso(p);
  }

  function eliminar(i) {
    const nodo = State.proceso[i];
    if (nodo?.id === _expandedId) _expandedId = null;
    const p = [...State.proceso];
    p.splice(i, 1);
    State.setProceso(p);
  }

  function nuevoId(prefijo) {
    const ids = new Set(State.proceso.map(n => n.id));
    let i = 1;
    while (ids.has(`${prefijo}${i}`)) i++;
    return `${prefijo}${i}`;
  }

  function agregar(tipo) {
    if (tipo === 'inicio' && State.proceso.some(n => n.tipo === 'inicio')) {
      Toast.show('Solo puede haber un nodo Inicio por proceso', 'warning');
      return;
    }
    const id = tipo === 'inicio'    ? 'inicio'
             : tipo === 'actividad' ? nuevoId('act')
             : tipo === 'decision'  ? nuevoId('dec')
             : nuevoId('fin');
    const plantillas = {
      inicio:    { id, tipo: 'inicio',    next: '' },
      actividad: { id, tipo: 'actividad', nombre: '', tiempo: 10, next: '' },
      decision:  { id, tipo: 'decision',  nombre: '', prob: 0.5, true: '', false: '' },
      fin:       { id, tipo: 'fin' },
    };
    _expandedId = id;   // auto-expand the newly added node
    State.setProceso([...State.proceso, plantillas[tipo]]);
  }

  function aplicarJSON() {
    const ta = document.getElementById('json-textarea');
    try {
      State.setProceso(JSON.parse(ta.value));
      Toast.show('JSON aplicado correctamente', 'success');
    } catch(_) {
      Toast.show('JSON inválido — revisa la sintaxis', 'error');
    }
  }

  function toggleJSON() {
    document.querySelector('.json-section').classList.toggle('open');
  }

  /* ── Drag & drop ─────────────────────────────────────────────────── */
  function onDragStart(e) {
    dragSrcIdx = +e.currentTarget.dataset.index;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(dragSrcIdx));
    /* defer class so the drag-image captures the normal look */
    setTimeout(() => e.currentTarget.classList.add('dragging'), 0);
  }
  function onDragOver(e) {
    e.preventDefault();
    e.currentTarget.classList.add('drag-over');
  }
  function onDragLeave(e) { e.currentTarget.classList.remove('drag-over'); }
  function onDrop(e) {
    e.preventDefault();
    const targetIdx = +e.currentTarget.dataset.index;
    if (dragSrcIdx !== null && dragSrcIdx !== targetIdx) {
      const p = [...State.proceso];
      const [moved] = p.splice(dragSrcIdx, 1);
      p.splice(targetIdx, 0, moved);
      State.setProceso(p);
    }
  }
  function onDragEnd(e) {
    e.currentTarget.classList.remove('dragging');
    document.querySelectorAll('.layer-row').forEach(r => r.classList.remove('drag-over'));
    dragSrcIdx = null;
  }

  return { render, set, renombrar, eliminar, agregar, aplicarJSON, toggleJSON, onProbInput, toggleExpand };
})();
