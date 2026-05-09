const Storage = (() => {
  const PROYECTOS_KEY = 'flowsim_proyectos';
  const ACTIVO_KEY    = 'flowsim_activo';
  const HISTORIAL_KEY = 'flowsim_historial';
  const LEGACY_KEY    = 'proceso'; // old single-process format

  function saveProyectos(proyectos, activoId) {
    try {
      localStorage.setItem(PROYECTOS_KEY, JSON.stringify(proyectos));
      if (activoId) localStorage.setItem(ACTIVO_KEY, activoId);
    } catch(_) {}
  }

  function loadProyectos() {
    try {
      const raw = localStorage.getItem(PROYECTOS_KEY);
      if (raw) {
        const proyectos = JSON.parse(raw);
        const activoId  = localStorage.getItem(ACTIVO_KEY) ?? null;
        return { proyectos, activoId };
      }
    } catch(_) {}

    /* migrate old single-process format */
    try {
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        const proceso = JSON.parse(legacy);
        if (proceso?.length) {
          const id = 'proj_1';
          return {
            proyectos: [{ id, nombre: 'Mi proceso', proceso, ts: Date.now() }],
            activoId: id,
          };
        }
      }
    } catch(_) {}

    return null;
  }

  function saveHistorial(historial) {
    try { localStorage.setItem(HISTORIAL_KEY, JSON.stringify(historial)); } catch(_) {}
  }

  function loadHistorial() {
    try {
      const raw = localStorage.getItem(HISTORIAL_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch(_) { return []; }
  }

  return { saveProyectos, loadProyectos, saveHistorial, loadHistorial };
})();
