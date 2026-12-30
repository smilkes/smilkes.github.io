/* Studio: the wet-on-wet section is itself the sheet. The paper starts at the dotted line and runs behind the title and the text;
   papers and the main sliders are a menu on the right. The other settings are on the project's own page. */
(function () {
  var section = document.getElementById('wet-on-wet'); if (!section) return;
  var canvas = section.querySelector('.wow-paper'), open = section.querySelector('.wow-open'), menu = section.querySelector('.wow-menu');
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches, sheet = null, playing = 0, size = 0;
  function scale() { return Math.min(1, 440 / canvas.clientHeight); }      // the brush is sized by the sheet's height, and this sheet is tall
  function stop() { cancelAnimationFrame(playing); playing = 0; sheet.lift(); }
  function stroke() {                                        // one slow stroke, so the sheet is never blank and papers can be compared
    stop(); if (calm) return; var begun = 0, c = canvas.getBoundingClientRect(), o = open.getBoundingClientRect(), m = menu.getBoundingClientRect();
    var left = o.left - c.left, width = (m.top < o.bottom && m.left > o.left + 200 ? m.left - 30 : o.right) - o.left, mid = o.top - c.top + o.height / 2;
    playing = requestAnimationFrame(function go(now) {
      begun = begun || now; var t = (now - begun) / 3200; if (t >= 1) { playing = 0; sheet.lift(); return; }
      sheet.brush(left + (.05 + .88 * t) * width, mid - o.height * .3 * Math.sin(t * 10.5)); playing = requestAnimationFrame(go);
    });
  }
  function fresh() { stop(); sheet.clear(); stroke(); }
  function show() { var now = sheet.get(); now.brushSize = size; menu.querySelectorAll('input').forEach(function (i) { i.value = now[i.name]; }); }
  function press(which) { menu.querySelectorAll('[data-paper]').forEach(function (b) { b.setAttribute('aria-pressed', b === which); }); }
  function setBrush(v) { size = v; sheet.set({ brushSize: v * scale() }); }
  function start() {
    sheet = window.WetOnWet && WetOnWet.create(canvas, { touch: true, target: section });
    if (!sheet) { section.classList.add('still'); return; }                 // no WebGL2: a picture of the paint instead
    section.style.touchAction = 'pan-y';                     // a finger paints sideways; up and down still scrolls the page
    section.classList.add('live'); setBrush(WetOnWet.defaults.brushSize); show();
    section.addEventListener('pointermove', function (e) {
      if (e.target.closest('[data-dry]')) { e.stopPropagation(); if (!playing) sheet.lift(); return; }      // no paint over the menu and the small text
      if (e.pointerType === 'mouse' && !e.movementX && !e.movementY) { e.stopPropagation(); return; }      // the page moved, not the hand
      if (playing) stop();
    }, true);
    section.addEventListener('pointercancel', function () { sheet.lift(); });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('.wow-new')) { stop(); sheet.clear(); return; }
      var b = e.target.closest('[data-paper]'); if (!b) return;
      var look = Object.assign({}, WetOnWet.defaults, WetOnWet.presets[b.dataset.paper]); delete look.touch; delete look.target;
      sheet.set(look); setBrush(look.brushSize); show(); press(b); fresh();
    });
    menu.addEventListener('input', function (e) { var o = {}; o[e.target.name] = +e.target.value; if (e.target.name === 'brushSize') setBrush(+e.target.value); else sheet.set(o); press(null); });
    menu.addEventListener('change', function (e) { if (e.target.name === 'paperWet') fresh(); });      // wetness belongs to the whole sheet; the others change the next stroke
    new ResizeObserver(function () { setBrush(size); }).observe(canvas);
    stroke();
  }
  new IntersectionObserver(function (es, io) { if (es[es.length - 1].isIntersecting) { io.disconnect(); start(); } }, { threshold: .3 }).observe(open);
})();
