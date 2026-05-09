const Results = (() => {

  function render() {
    const h   = State.historial;
    const wrap = document.getElementById('results-table-wrap');
    const cnt  = document.getElementById('results-count');

    if (cnt) cnt.textContent = h.length ? `${h.length} escenario${h.length !== 1 ? 's' : ''}` : '';

    if (!wrap) return;

    if (!h.length) {
      wrap.innerHTML = `
        <div class="results-empty empty-state">
          <div class="empty-state-icon">📋</div>
          <div class="empty-state-title">Sin resultados aún</div>
          <div class="empty-state-desc">Configura el escenario en la barra inferior y presiona ▶ Simular.</div>
        </div>`;
      return;
    }

    /* find best (lowest mean) */
    const bestIdx = h.reduce((bi, r, i) => r.stats.prom < h[bi].stats.prom ? i : bi, 0);

    wrap.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="col-num">#</th>
              <th>Escenario</th>
              <th class="col-num-right">Iter.</th>
              <th class="col-num-right">Promedio</th>
              <th class="col-num-right">Mínimo</th>
              <th class="col-num-right">Máximo</th>
              <th class="col-num-right">Desv. Std</th>
              <th class="col-num-right">P90</th>
              <th class="col-icon"></th>
            </tr>
          </thead>
          <tbody>
            ${h.map((r, i) => rowHtml(r, i, i === bestIdx)).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function rowHtml(r, i, best) {
    const s   = r.stats;
    const fmt = v => v.toFixed(1);
    return `
      <tr class="${best ? 'row-best' : ''}">
        <td class="col-num">${i + 1}</td>
        <td class="col-name" ondblclick="Results.editName(${i}, this)">
          <span class="col-name-text">${escHtml(r.nombre)}</span>
          ${best ? '<span class="best-badge">Mejor</span>' : ''}
          <svg class="edit-hint" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </td>
        <td class="col-value">${r.iter.toLocaleString()}</td>
        <td class="col-value ${best ? 'col-best' : ''}">${fmt(s.prom)}</td>
        <td class="col-value">${fmt(s.min)}</td>
        <td class="col-value">${fmt(s.max)}</td>
        <td class="col-value">${fmt(s.std)}</td>
        <td class="col-value">${fmt(s.p90)}</td>
        <td class="col-actions">
          <button class="btn btn-danger btn-icon btn-sm" onclick="Results.remove(${i})" title="Eliminar fila">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </td>
      </tr>`;
  }

  function editName(i, cell) {
    const span = cell.querySelector('.col-name-text');
    if (!span || cell.querySelector('input')) return;
    const original = State.historial[i].nombre;
    const input = document.createElement('input');
    input.className = 'inline-edit-input';
    input.value = original;
    span.replaceWith(input);
    input.focus();
    input.select();
    const save = () => {
      const name = input.value.trim() || original;
      State.updateResultName(i, name);
    };
    input.addEventListener('blur', save);
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter')  { e.preventDefault(); input.blur(); }
      if (e.key === 'Escape') { input.value = original; input.blur(); }
    });
  }

  function remove(i) {
    State.removeResult(i);
    Toast.show('Fila eliminada', 'info');
  }

  function clear() {
    if (!State.historial.length) return;
    State.clearHistorial();
    Toast.show('Tabla limpiada', 'info');
  }

  function exportCSV() {
    if (!State.historial.length) {
      Toast.show('No hay resultados para exportar', 'warning');
      return;
    }
    const header = ['#','Escenario','Iteraciones','Promedio','Mínimo','Máximo','Desv.Std','P90'];
    const rows = State.historial.map((r, i) => {
      const s = r.stats;
      return [i+1, r.nombre, r.iter, s.prom.toFixed(2), s.min.toFixed(2),
              s.max.toFixed(2), s.std.toFixed(2), s.p90.toFixed(2)];
    });
    const csv = [header, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'flowsim-resultados.csv'; a.click();
    URL.revokeObjectURL(url);
    Toast.show('CSV exportado', 'success');
  }

  function escHtml(str) {
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  return { render, editName, remove, clear, exportCSV };
})();
