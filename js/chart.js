const ChartModule = (() => {
  let _instance  = null;
  let _type      = 'bar';
  let _lastData  = null;
  let _lastStats = null;

  const BINS = 20;
  const C    = { primary: '#2d6a4f', accent: '#84cc16', muted: '#7a9c72', border: '#d6e8d0', bg: '#eff5ec' };

  /* ── Bin data into BINS buckets ──────────────────────── */
  function buildBins(data, stats) {
    const { min, max } = stats;
    const size   = (max - min) / BINS || 1;
    const counts = new Array(BINS).fill(0);
    data.forEach(v => {
      const idx = Math.min(Math.floor((v - min) / size), BINS - 1);
      counts[idx]++;
    });
    const labels = counts.map((_, i) =>
      `${(min + i * size).toFixed(0)}–${(min + (i + 1) * size).toFixed(0)}`
    );
    const pcts = counts.map(c => +((c / data.length) * 100).toFixed(1));
    return { counts, labels, pcts };
  }

  /* ── Interpolate forest-green → lime palette ─────────── */
  function color(i, alpha = 0.82) {
    const t = i / (BINS - 1);
    const r = Math.round(45  + (132 - 45)  * t);
    const g = Math.round(106 + (204 - 106) * t);
    const b = Math.round(79  + (22  - 79)  * t);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  /* ── Shared scale / plugin config ────────────────────── */
  function baseOptions(pcts) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 380, easing: 'easeOutQuart' },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1b3a2d',
          titleColor: '#d1f5df',
          bodyColor: '#95d5b2',
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            title: c => `${c[0].label} min`,
            label: c => [
              `Frecuencia: ${c.raw.toLocaleString()}`,
              `${pcts[c.dataIndex]}% del total`,
            ],
          },
        },
      },
      scales: {
        x: {
          title: { display: true, text: 'Tiempo (min)', color: C.muted, font: { size: 10, weight: '600' } },
          grid: { display: false },
          ticks: { maxRotation: 40, font: { size: 9 }, color: C.muted },
          border: { color: C.border },
        },
        y: {
          title: { display: true, text: 'Frecuencia', color: C.muted, font: { size: 10, weight: '600' } },
          beginAtZero: true,
          grid: { color: C.bg, lineWidth: 1 },
          ticks: { font: { size: 9 }, color: C.muted },
          border: { dash: [4, 4], color: C.border },
        },
      },
    };
  }

  /* ── Build dataset per type ──────────────────────────── */
  function buildDataset(type, counts) {
    if (type === 'bar') {
      return {
        type: 'bar',
        data: counts,
        backgroundColor: counts.map((_, i) => color(i, 0.78)),
        borderColor:     counts.map((_, i) => color(i, 1)),
        borderWidth: 1,
        borderRadius: 4,
        borderSkipped: false,
      };
    }
    return {
      type: 'line',
      data: counts,
      borderColor: C.primary,
      borderWidth: 2.5,
      backgroundColor: type === 'area' ? 'rgba(45,106,79,.12)' : 'transparent',
      fill: type === 'area',
      tension: 0.42,
      pointRadius: 3,
      pointHoverRadius: 5,
      pointBackgroundColor: C.primary,
      pointBorderColor: '#fff',
      pointBorderWidth: 1.5,
    };
  }

  /* ── Draw / redraw ───────────────────────────────────── */
  function draw() {
    if (!_lastData) return;
    const { counts, labels, pcts } = buildBins(_lastData, _lastStats);

    requestAnimationFrame(() => {
      const ctx = document.getElementById('sim-chart');
      if (!ctx) return;
      if (_instance) { _instance.destroy(); _instance = null; }

      _instance = new window.Chart(ctx, {
        type: _type === 'bar' ? 'bar' : 'line',
        data: { labels, datasets: [buildDataset(_type, counts)] },
        options: baseOptions(pcts),
      });
    });
  }

  /* ── Public API ──────────────────────────────────────── */
  function render(data, stats) {
    _lastData  = data;
    _lastStats = stats;
    draw();
  }

  function setType(type) {
    _type = type;
    document.querySelectorAll('.chart-type-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.type === type)
    );
    draw();
  }

  return { render, setType };
})();
