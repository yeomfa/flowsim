const State = (() => {
  let _proyectos      = [];
  let _proyectoActivo = null; // id string
  let _historial      = [];
  const _listeners    = {};

  function on(event, fn)   { (_listeners[event] ??= []).push(fn); }
  function emit(event, data) { (_listeners[event] ?? []).forEach(fn => fn(data)); }

  function _activeProj() {
    return _proyectos.find(p => p.id === _proyectoActivo) ?? _proyectos[0] ?? null;
  }

  return {
    on,
    emit,

    get proceso()        { return _activeProj()?.proceso ?? []; },
    get historial()      { return _historial; },
    get proyectos()      { return _proyectos; },
    get proyectoActivo() { return _activeProj(); },

    /* ── Proceso (delegates to active project) ─────────── */
    setProceso(p) {
      const proj = _activeProj();
      if (!proj) return;
      proj.proceso = p;
      emit('proceso:change', p);
      emit('proyectos:change', _proyectos);
    },

    /* ── Projects bulk set (used on init / storage load) ── */
    setProyectos(proyectos, activoId) {
      _proyectos      = proyectos;
      _proyectoActivo = activoId ?? proyectos[0]?.id ?? null;
      emit('proyectos:change', _proyectos);
      emit('proceso:change', _activeProj()?.proceso ?? []);
    },

    addProyecto(nombre, proceso = []) {
      const id = 'proj_' + Date.now();
      _proyectos.push({ id, nombre, proceso, ts: Date.now() });
      _proyectoActivo = id;
      emit('proyectos:change', _proyectos);
      emit('proceso:change', proceso);
      return id;
    },

    deleteProyecto(id) {
      if (_proyectos.length <= 1) return false;
      const idx = _proyectos.findIndex(p => p.id === id);
      if (idx < 0) return false;
      _proyectos.splice(idx, 1);
      if (_proyectoActivo === id) {
        _proyectoActivo = _proyectos[Math.max(0, idx - 1)].id;
        emit('proceso:change', _activeProj()?.proceso ?? []);
      }
      emit('proyectos:change', _proyectos);
      return true;
    },

    setProyectoActivo(id) {
      if (_proyectoActivo === id) return;
      _proyectoActivo = id;
      emit('proyectos:change', _proyectos);
      emit('proceso:change', _activeProj()?.proceso ?? []);
    },

    updateProyectoNombre(id, nombre) {
      const p = _proyectos.find(p => p.id === id);
      if (p) { p.nombre = nombre; emit('proyectos:change', _proyectos); }
    },

    /* ── Historial ─────────────────────────────────────── */
    setHistorial(h) {
      _historial = h;
      emit('historial:change', _historial);
    },

    addResult(result) {
      _historial.push(result);
      emit('historial:change', _historial);
    },

    removeResult(idx) {
      _historial.splice(idx, 1);
      emit('historial:change', _historial);
    },

    clearHistorial() {
      _historial = [];
      emit('historial:change', _historial);
    },

    updateResultName(idx, nombre) {
      if (_historial[idx]) {
        _historial[idx] = { ..._historial[idx], nombre };
        emit('historial:change', _historial);
      }
    },
  };
})();
