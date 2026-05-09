const Projects = (() => {
  let _open = false;

  /* ── Panel open / close ────────────────────────────── */
  function open() {
    _open = true;
    document.getElementById('projects-panel')?.classList.add('open');
    renderList();
    setTimeout(() => document.addEventListener('click', _closeOnOutside, { once: true }), 0);
  }

  function close() {
    _open = false;
    document.getElementById('projects-panel')?.classList.remove('open');
  }

  function toggle() { _open ? close() : open(); }

  function _closeOnOutside(e) {
    const wrap = document.getElementById('proj-selector-wrap');
    if (wrap && wrap.contains(e.target)) {
      /* click was inside — re-attach listener if panel still open */
      if (_open) setTimeout(() => document.addEventListener('click', _closeOnOutside, { once: true }), 0);
    } else {
      close();
    }
  }

  /* ── Render ─────────────────────────────────────────── */
  function render() {
    /* always update the header button label */
    const nameEl = document.getElementById('proj-current-name');
    if (nameEl) nameEl.textContent = State.proyectoActivo?.nombre ?? 'Sin título';

    if (_open) renderList();
  }

  function renderList() {
    const list = document.getElementById('projects-list');
    if (!list) return;
    const activeId = State.proyectoActivo?.id;

    list.innerHTML = State.proyectos.map(p => `
      <div class="proj-item ${p.id === activeId ? 'active' : ''}"
           onclick="Projects.activar('${p.id}')">
        <span class="proj-active-dot"></span>
        <span class="proj-name" ondblclick="event.stopPropagation();Projects.startRename('${p.id}',this)"
              title="Doble clic para renombrar">${esc(p.nombre)}</span>
        <span class="proj-node-count">${p.proceso.length} nodo${p.proceso.length !== 1 ? 's' : ''}</span>
        <button class="proj-del-btn" onclick="event.stopPropagation();Projects.eliminar('${p.id}')"
                title="Eliminar diagrama">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </button>
      </div>`).join('');
  }

  /* ── Actions ────────────────────────────────────────── */
  function activar(id) {
    if (State.proyectoActivo?.id === id) { close(); return; }
    Canvas.resetCenter();
    State.setProyectoActivo(id);
    close();
  }

  function nuevo() {
    const nombre = `Proceso ${State.proyectos.length + 1}`;
    Canvas.resetCenter();
    State.addProyecto(nombre, []);
    close();
    Toast.show(`Diagrama "${nombre}" creado`, 'success');
  }

  function eliminar(id) {
    if (State.proyectos.length <= 1) {
      Toast.show('No puedes eliminar el único diagrama', 'warning');
      return;
    }
    const nombre = State.proyectos.find(p => p.id === id)?.nombre ?? '';
    if (State.proyectoActivo?.id === id) Canvas.resetCenter();
    State.deleteProyecto(id);
    Toast.show(`"${nombre}" eliminado`, 'info');
  }

  function startRename(id, el) {
    const original = State.proyectos.find(p => p.id === id)?.nombre ?? '';
    const input = document.createElement('input');
    input.className = 'proj-rename-input';
    input.value = original;
    el.replaceWith(input);
    input.focus();
    input.select();

    const save = () => {
      const nombre = input.value.trim() || original;
      State.updateProyectoNombre(id, nombre);
    };
    input.addEventListener('blur', save);
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter')  { e.preventDefault(); input.blur(); }
      if (e.key === 'Escape') { input.value = original; input.blur(); }
    });
  }

  function esc(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  }

  return { render, open, close, toggle, activar, nuevo, eliminar, startRename };
})();
