const Canvas = (() => {
  let scale = 1;
  let ox = 0, oy = 0;
  let panning = false;
  let panX0 = 0, panY0 = 0, panOx = 0, panOy = 0;

  const MIN = 0.15, MAX = 4;

  const canvas  = () => document.querySelector('.diagram-canvas');
  const content = () => document.getElementById('canvas-content');
  const label   = () => document.querySelector('.zoom-label');

  function applyTransform() {
    const c = content(), l = label();
    if (c) c.style.transform = `translate(${ox}px,${oy}px) scale(${scale})`;
    if (l) l.textContent = Math.round(scale * 100) + '%';
  }

  /* ── Wheel zoom toward cursor ─────────────────────── */
  function onWheel(e) {
    e.preventDefault();
    const r = canvas()?.getBoundingClientRect();
    if (!r) return;
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    const ns = Math.min(MAX, Math.max(MIN, scale * (e.deltaY < 0 ? 1.1 : 0.9)));
    ox = mx - (mx - ox) * (ns / scale);
    oy = my - (my - oy) * (ns / scale);
    scale = ns;
    applyTransform();
  }

  /* ── Mouse pan ───────────────────────────────────── */
  function onMouseDown(e) {
    if (e.button !== 0) return;
    panning = true;
    panX0 = e.clientX; panY0 = e.clientY;
    panOx = ox;        panOy = oy;
    canvas()?.classList.add('grabbing');
    e.preventDefault();
  }

  function onMouseMove(e) {
    if (!panning) return;
    ox = panOx + (e.clientX - panX0);
    oy = panOy + (e.clientY - panY0);
    applyTransform();
  }

  function onMouseUp() {
    if (!panning) return;
    panning = false;
    canvas()?.classList.remove('grabbing');
  }

  /* ── Zoom buttons ─────────────────────────────────── */
  function zoomBy(f) {
    const r = canvas()?.getBoundingClientRect();
    if (!r) return;
    const cx = r.width / 2, cy = r.height / 2;
    const ns = Math.min(MAX, Math.max(MIN, scale * f));
    ox = cx - (cx - ox) * (ns / scale);
    oy = cy - (cy - oy) * (ns / scale);
    scale = ns;
    applyTransform();
  }

  function zoomIn()    { zoomBy(1.2); }
  function zoomOut()   { zoomBy(1 / 1.2); }
  function zoomReset() { scale = 1; center(); }

  /* ── Center diagram in viewport ──────────────────────
     Uses the explicit px width we set on the SVG after render,
     and offsetHeight (computed from the viewBox aspect ratio). */
  let _centered = false;

  function center() {
    const cv = canvas();
    if (!cv) return;
    const svgEl = document.querySelector('#diagram-output svg');
    if (!svgEl) return;
    const cr  = cv.getBoundingClientRect();
    const pad = 40;
    const w   = parseFloat(svgEl.getAttribute('width')) || svgEl.offsetWidth;
    const h   = svgEl.offsetHeight || svgEl.getBoundingClientRect().height / scale;
    if (!w) return;
    ox = Math.round((cr.width  - (w + pad * 2) * scale) / 2);
    oy = h ? Math.round((cr.height - (h + pad * 2) * scale) / 2) : pad;
    _centered = true;
    applyTransform();
  }

  /* Only centers once; subsequent renders preserve position */
  function centerOnce() {
    if (!_centered) center();
  }

  /* Call before switching diagrams so the new one centers on first render */
  function resetCenter() { _centered = false; }

  /* ── Init ─────────────────────────────────────────── */
  function init() {
    const cv = canvas();
    if (!cv) return;
    cv.addEventListener('wheel',     onWheel,     { passive: false });
    cv.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup',   onMouseUp);
    applyTransform();
  }

  return { init, zoomIn, zoomOut, zoomReset, center, centerOnce, resetCenter };
})();
