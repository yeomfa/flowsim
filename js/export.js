const Export = (() => {
  const menu = () => document.getElementById('export-menu');

  function toggle() { menu()?.classList.toggle('open'); }
  function close()  { menu()?.classList.remove('open'); }

  document.addEventListener('click', e => {
    if (!e.target.closest('#export-wrap')) close();
  });

  function svgElement() { return document.querySelector('#diagram-output svg'); }

  function svg() {
    const el = svgElement();
    if (!el) { Toast.show('Genera el diagrama primero', 'warning'); return; }

    const src = '<?xml version="1.0" encoding="utf-8"?>\n'
              + new XMLSerializer().serializeToString(el);
    _download(URL.createObjectURL(new Blob([src], { type: 'image/svg+xml' })), 'flowsim-diagrama.svg');
    Toast.show('SVG exportado', 'success');
    close();
  }

  function png() {
    const el = svgElement();
    if (!el) { Toast.show('Genera el diagrama primero', 'warning'); return; }

    const scale = 2;
    const { width, height } = el.getBoundingClientRect();
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(el)], { type: 'image/svg+xml' })
    );
    const img = new Image();
    img.onload = () => {
      const canvas = Object.assign(document.createElement('canvas'), {
        width:  width  * scale,
        height: height * scale,
      });
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      _download(canvas.toDataURL('image/png'), 'flowsim-diagrama.png');
      Toast.show('PNG exportado', 'success');
    };
    img.src = url;
    close();
  }

  function _download(href, name) {
    Object.assign(document.createElement('a'), { href, download: name }).click();
  }

  return { toggle, svg, png };
})();
