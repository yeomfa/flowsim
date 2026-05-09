/* ── Toast ───────────────────────────────────────────────────────────── */
const Toast = (() => {
  const ICONS = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };

  function show(msg, type = 'info', ms = 2800) {
    const ct = document.getElementById('toast-container');
    if (!ct) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="toast-icon">${ICONS[type] ?? 'ℹ'}</span> ${msg}`;
    ct.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 220);
    }, ms);
  }
  return { show };
})();

/* ── Drawer ──────────────────────────────────────────────────────────── */
const Drawer = (() => {
  let isOpen  = false;
  let bodyH   = 310;
  let resizing = false, ry0 = 0, rh0 = 0;

  function apply() {
    const body   = document.getElementById('drawer-body');
    const resize = document.getElementById('drawer-resize');
    if (!body) return;
    body.style.height      = isOpen ? bodyH + 'px' : '0';
    if (resize) resize.style.display = isOpen ? 'flex' : 'none';
  }

  function toggle() { isOpen = !isOpen; apply(); }
  function show()   { if (!isOpen) { isOpen = true; apply(); } }

  function init() {
    /* click anywhere on the bar (not on inputs or buttons) to toggle */
    const bar = document.querySelector('.drawer-bar');
    if (bar) {
      bar.addEventListener('click', e => {
        if (e.target.closest('input, button')) return;
        toggle();
      });
    }

    /* resize by dragging the top handle */
    const handle = document.getElementById('drawer-resize');
    if (handle) {
      handle.addEventListener('mousedown', e => {
        resizing = true;
        ry0 = e.clientY;
        rh0 = bodyH;
        e.preventDefault();
      });
    }
    document.addEventListener('mousemove', e => {
      if (!resizing) return;
      const body = document.getElementById('drawer-body');
      bodyH = Math.max(140, Math.min(window.innerHeight * 0.75, rh0 + (ry0 - e.clientY)));
      if (body) { body.style.transition = 'none'; body.style.height = bodyH + 'px'; }
    });
    document.addEventListener('mouseup', () => {
      if (resizing) {
        resizing = false;
        const body = document.getElementById('drawer-body');
        if (body) body.style.transition = '';
      }
    });
    apply();
  }

  return { toggle, show, init };
})();

/* ── Modal ───────────────────────────────────────────────────────────── */
function toggleModal() {
  document.getElementById('help-modal')?.classList.toggle('open');
}
function onModalOverlayClick(e) {
  if (e.target === e.currentTarget) toggleModal();
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.getElementById('help-modal')?.classList.remove('open');
    Export.close?.();
    Projects.close?.();
  }
});

/* ── State → UI ──────────────────────────────────────────────────────── */
State.on('proceso:change', () => {
  Editor.render();
  Variables.render();
  Diagram.schedule();
});

State.on('proyectos:change', () => {
  Projects.render();
  Variables.render();
  Storage.saveProyectos(State.proyectos, State.proyectoActivo?.id);
});

State.on('historial:change', () => {
  Results.render();
  Storage.saveHistorial(State.historial);
});

/* ── Init ────────────────────────────────────────────────────────────── */
(function init() {
  mermaid.initialize({ startOnLoad: false, securityLevel: 'loose', theme: 'default' });

  const EJEMPLO = [
    { id: 'inicio1', tipo: 'inicio',    next: 'act1' },
    { id: 'act1',   tipo: 'actividad', nombre: 'Diagnóstico',        tiempo: 20, next: 'dec1' },
    { id: 'dec1',   tipo: 'decision',  nombre: '¿Hay repuesto?',     prob: 0.7, true: 'act3', false: 'act2' },
    { id: 'act2',   tipo: 'actividad', nombre: 'Espera de repuesto', tiempo: 45, next: 'act3' },
    { id: 'act3',   tipo: 'actividad', nombre: 'Reparación',         tiempo: 30, next: 'fin1' },
    { id: 'fin1',   tipo: 'fin' },
  ];

  const saved = Storage.loadProyectos();
  if (saved?.proyectos?.length) {
    State.setProyectos(saved.proyectos, saved.activoId);
  } else {
    State.addProyecto('Proceso de ejemplo', EJEMPLO);
  }

  const hist = Storage.loadHistorial();
  if (hist.length) State.setHistorial(hist);

  Drawer.init();
  Canvas.init();
})();
