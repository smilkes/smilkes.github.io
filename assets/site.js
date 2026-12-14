// Mobile menu, scroll reveal, click-to-load video, image lightbox.
(function () {
  var btn = document.querySelector('.menu-btn');
  var nav = document.querySelector('.nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open);
      btn.textContent = open ? 'Close' : 'Menu';
    });
  }

  var els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) { io.observe(el); });
  } else {
    els.forEach(function (el) { el.classList.add('in'); });
  }

  // Videos load only when clicked (no third-party requests on page load).
  document.querySelectorAll('button.video').forEach(function (b) {
    b.addEventListener('click', function () {
      var f;
      if (b.dataset.kind === 'file') {
        f = document.createElement('video');
        f.src = b.dataset.src; f.controls = true; f.autoplay = true; f.playsInline = true;
      } else {
        f = document.createElement('iframe');
        f.src = b.dataset.src;
        f.allow = b.dataset.allow || 'autoplay; fullscreen; picture-in-picture';
        f.allowFullscreen = true;
      }
      f.title = b.dataset.title || 'Video';
      var wrap = document.createElement('div');
      wrap.className = 'video';
      wrap.appendChild(f);
      b.replaceWith(wrap);
    });
  });

  // Audio embeds load only when clicked; also restarts the paired loop video.
  document.querySelectorAll('button.audio').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = b.dataset.src;
      f.title = b.dataset.title || 'Audio player';
      f.allow = 'autoplay; encrypted-media';
      f.className = 'audio-frame';
      b.replaceWith(f);
      var v = document.querySelector('video.loop');
      if (v) { v.currentTime = 0; v.play(); }
    });
  });

  // Lightbox for gallery images.
  var dlg = document.querySelector('dialog.lightbox');
  if (dlg) {
    var img = dlg.querySelector('img'), cap = dlg.querySelector('p');
    document.querySelectorAll('.gallery button').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = b.querySelector('img');
        img.src = i.currentSrc || i.src; img.alt = i.alt; cap.textContent = i.alt;
        dlg.showModal();
      });
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.classList.contains('x')) dlg.close(); });
  }
})();

// Eye loop + music: matched to the beat by default, two independent speed sliders.
(function () {
  var sp = document.querySelector('.sync-player');
  if (!sp) return;
  var v = sp.querySelector('video'), a = sp.querySelector('audio');
  var play = sp.querySelector('.sp-play'), eye = sp.querySelector('#eye-speed'), mus = sp.querySelector('#music-speed');
  var eyeOut = sp.querySelector('output[for="eye-speed"]'), musOut = sp.querySelector('output[for="music-speed"]');
  var status = sp.querySelector('.sp-status'), resync = sp.querySelector('.sp-resync'), keep = sp.querySelector('.sp-pitch');
  var tracks = sp.querySelectorAll('.sp-track');
  var LOOP = 2.75, BEATS = 4;            // one loop = one bar of 4 beats
  var cur = { bpm: 120, down: 0.43 };
  var locked = true;

  function base() { return LOOP / (BEATS * 60 / cur.bpm); }
  function apply() {
    var e = +eye.value, m = +mus.value;
    locked = Math.abs(e - m) < 0.001;
    v.playbackRate = base() * e;
    a.playbackRate = m;
    a.preservesPitch = a.mozPreservesPitch = a.webkitPreservesPitch = keep.checked;
    eyeOut.textContent = e.toFixed(2) + '×';
    musOut.textContent = m.toFixed(2) + '×';
    sp.classList.toggle('locked', locked);
    status.textContent = locked
      ? 'In rhythm: one blink cycle per bar at ' + Math.round(cur.bpm * m) + ' BPM.'
      : 'Out of rhythm. Set both sliders to the same speed to lock them again.';
  }
  function tick() {
    if (locked && !a.paused && v.readyState > 1) {
      var beat = (a.currentTime - cur.down) * cur.bpm / 60;
      var phase = ((beat / BEATS) % 1 + 1) % 1;
      var target = phase * LOOP, drift = v.currentTime - target;
      if (drift > LOOP / 2) drift -= LOOP;
      if (drift < -LOOP / 2) drift += LOOP;
      if (Math.abs(drift) > 0.06) v.currentTime = target;
    }
    requestAnimationFrame(tick);
  }
  play.addEventListener('click', function () {
    if (a.paused) { a.play(); v.play(); } else { a.pause(); }
  });
  a.addEventListener('play', function () { play.setAttribute('aria-pressed', 'true'); play.querySelector('span').textContent = 'Pause'; });
  a.addEventListener('pause', function () { play.setAttribute('aria-pressed', 'false'); play.querySelector('span').textContent = 'Play with sound'; });
  tracks.forEach(function (t) {
    t.addEventListener('click', function () {
      var wasPlaying = !a.paused;
      tracks.forEach(function (x) { x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); });
      cur = { bpm: +t.dataset.bpm, down: +t.dataset.down };
      a.src = t.dataset.src;
      apply();
      if (wasPlaying) a.play();
    });
  });
  [eye, mus].forEach(function (s) { s.addEventListener('input', apply); });
  keep.addEventListener('change', apply);
  resync.addEventListener('click', function () { eye.value = 1; mus.value = 1; eye.dispatchEvent(new Event('input')); mus.dispatchEvent(new Event('input')); });
  a.addEventListener('ratechange', function () { a.preservesPitch = keep.checked; });
  apply();
  requestAnimationFrame(tick);
})();

// Art sliders: a painted track that morphs and changes color as you drag, and a thumb that changes shape.
(function () {
  var PAL = ['#5cd3c6', '#74c3ea', '#b39ae8', '#e889d6', '#ef8e94', '#f2b27e', '#b6e264'];
  var NS = 'http://www.w3.org/2000/svg';
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mix(t) {
    t = Math.max(0, Math.min(1, t));
    var x = t * (PAL.length - 1), i = Math.min(PAL.length - 2, Math.floor(x)), f = x - i;
    var a = rgb(PAL[i]), b = rgb(PAL[i + 1]);
    return 'rgb(' + a.map(function (v, k) { return Math.round(v + (b[k] - v) * f); }).join(',') + ')';
  }
  function rand(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function el(n, attrs) { var e = document.createElementNS(NS, n); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function smooth(f) { return f * f * (3 - 2 * f); }
  // Thumb shapes, blended in sequence: circle, drop, triangle, square, star, flower, burst.
  var K = [0, 1, 3, 4, 5, 7, 11], AMP = [0, 0.42, 0.34, 0.2, 0.55, 0.4, 0.32], SQ = [0, 0, 0, 0.12, 0, 0, 0];
  function thumbPath(cx, cy, t, scale) {
    scale = scale || 1;
    var seg = t * (K.length - 1), i = Math.min(K.length - 2, Math.floor(seg)), f = smooth(seg - i);
    var rot = t * Math.PI * 3, R = (13 + 4 * t + 2.5 * Math.sin(t * Math.PI * 3)) * scale, stretch = 1 + 0.16 * Math.sin(t * Math.PI * 5), d = '';
    for (var j = 0; j <= 96; j++) {
      var th = j / 96 * Math.PI * 2;
      var ra = 1 + AMP[i] * Math.cos(K[i] * (th + rot)) + SQ[i] * Math.cos(8 * (th + rot));
      var rb = 1 + AMP[i + 1] * Math.cos(K[i + 1] * (th + rot)) + SQ[i + 1] * Math.cos(8 * (th + rot));
      var r = R * ((1 - f) * ra + f * rb) * (1 + 0.06 * Math.sin(3 * th + t * 20));
      d += (j ? 'L' : 'M') + (cx + r * Math.cos(th) * stretch).toFixed(2) + ' ' + (cy + r * Math.sin(th) / stretch).toFixed(2);
    }
    return d + 'Z';
  }
  document.querySelectorAll('.sp-slider input[type="range"]').forEach(function (input, idx) {
    var wrap = document.createElement('span');
    wrap.className = 'art-range';
    input.parentNode.insertBefore(wrap, input);
    var COARSE = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    var H = COARSE ? 72 : 56, cy = H / 2, PAD = COARSE ? 26 : 20, id = 'ar' + idx, BIG = COARSE ? 1.35 : 1, dragging = false;
    var svg = el('svg', { height: H, 'aria-hidden': 'true', focusable: 'false' });
    var defs = el('defs', {}), grad = el('linearGradient', { id: id + 'g', x1: '0', x2: '1', y1: '0', y2: '0', gradientUnits: 'userSpaceOnUse' });
    var stops = []; for (var q = 0; q < 4; q++) { var st = el('stop', {}); stops.push(st); grad.appendChild(st); }
    var clip = el('clipPath', { id: id + 'c' }), crect = el('rect', { x: 0, y: -20, height: H + 40 });
    clip.appendChild(crect); defs.appendChild(grad); defs.appendChild(clip); svg.appendChild(defs);
    var bg = el('path', { class: 'ar-bg' }), fill = el('path', { fill: 'url(#' + id + 'g)', 'clip-path': 'url(#' + id + 'c)' });
    var thumb = el('path', { class: 'ar-thumb' });
    svg.appendChild(bg); svg.appendChild(fill); svg.appendChild(thumb);
    wrap.appendChild(svg); wrap.appendChild(input);
    var rnd = rand(97 + idx * 131), waves = [];
    for (var w = 0; w < 5; w++) waves.push([rnd() * 6.3, 1 + rnd() * 6, 0.35 + rnd() * 0.65, (rnd() - 0.5) * 9]);
    // n(u, o, t): layered sines whose phases drift with the slider value t, so the path morphs as you drag.
    function n(u, o, t) { var s = 0; waves.forEach(function (q) { s += q[2] * Math.sin(q[1] * u * 6.283 + q[0] + o + q[3] * t); }); return s / 2.4; }
    var W = 0;
    function track(t) {
      var x0 = PAD + t * (W - 2 * PAD), top = '', bot = '', N = 120;
      for (var k = 0; k <= N; k++) {
        var u = k / N, x = PAD + u * (W - 2 * PAD), taper = Math.min(1, u * 7, (1 - u) * 7);
        var near = Math.exp(-Math.pow((x - x0) / 38, 2));
        var half = Math.max(0.6, (2.4 + 5 * (0.5 + 0.5 * n(u, 0, t))) * (0.35 + 0.65 * taper) * (1 - 0.82 * near));
        var mid = cy + (3.5 + 4 * t) * n(u, 2.1, t * 1.7) * (1 - 0.7 * near);
        top += (k ? 'L' : 'M') + x.toFixed(1) + ' ' + (mid - half).toFixed(2);
        bot = 'L' + x.toFixed(1) + ' ' + (mid + half).toFixed(2) + bot;
      }
      return top + bot + 'Z';
    }
    function draw() {
      var t = (input.value - input.min) / (input.max - input.min), x = PAD + t * (W - 2 * PAD), c = mix(t);
      var d = track(t);
      bg.setAttribute('d', d); fill.setAttribute('d', d);
      crect.setAttribute('width', x);
      grad.setAttribute('x1', PAD); grad.setAttribute('x2', Math.max(PAD + 1, x));
      [mix(0), mix(t * 0.4), mix(t * 0.75), c].forEach(function (col, k) { stops[k].setAttribute('offset', k / 3); stops[k].setAttribute('stop-color', col); });
      thumb.setAttribute('d', thumbPath(x, cy, t, BIG * (dragging ? 1.15 : 1)));
      thumb.setAttribute('fill', c.replace(/\d+/g, function (v) { return Math.round(v * 0.86); }));
    }
    function resize() { W = wrap.clientWidth; svg.setAttribute('width', W); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); draw(); }
    input.addEventListener('input', draw);
    function setFromX(clientX) {
      var r = wrap.getBoundingClientRect(), t = (clientX - r.left - PAD) / (r.width - 2 * PAD);
      t = Math.max(0, Math.min(1, t));
      var min = +input.min, max = +input.max, step = +input.step || 0.01;
      var v = Math.round((min + t * (max - min)) / step) * step;
      input.value = v.toFixed(2);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    wrap.addEventListener('pointerdown', function (e) {
      dragging = true; wrap.classList.add('dragging');
      if (wrap.setPointerCapture) wrap.setPointerCapture(e.pointerId);
      setFromX(e.clientX); e.preventDefault();
    });
    wrap.addEventListener('pointermove', function (e) { if (dragging) setFromX(e.clientX); });
    function end() { if (!dragging) return; dragging = false; wrap.classList.remove('dragging'); draw(); }
    wrap.addEventListener('pointerup', end);
    wrap.addEventListener('pointercancel', end);
    wrap.addEventListener('lostpointercapture', end);
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(wrap); else window.addEventListener('resize', resize);
    resize();
  });
})();

// Art & Tech page: day shows the builds, night shows the art.
(function () {
  var switches = document.querySelectorAll('.daynight');
  if (!switches.length) return;
  var root = document.documentElement;
  var NIGHT = ['night', 'scavenging-selves', 'broken-algorithm', 'techne-vanitas', 'portrait-for-mark', 'birds-dont-have-lips', 'drawing', 'sculpture-painting'];
  function set(night, jump) {
    root.classList.toggle('night', night);
    switches.forEach(function (b) {
      b.setAttribute('aria-checked', night ? 'true' : 'false');
      b.setAttribute('aria-label', night ? 'Day mode: show the builds' : 'Night mode: show the art');
    });
    try { sessionStorage.setItem('artMode', night ? 'night' : 'day'); } catch (e) {}
    if (night) document.querySelectorAll('.mode-day audio').forEach(function (a) { a.pause(); });
    if (jump) {
      history.replaceState(null, '', night ? '#night' : location.pathname + location.search);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }
  switches.forEach(function (b) {
    b.addEventListener('click', function () { set(!root.classList.contains('night'), true); });
  });
  document.querySelectorAll('[data-to-night]').forEach(function (b) {
    b.addEventListener('click', function () { set(true, true); });
  });
  window.addEventListener('hashchange', function () {
    var id = location.hash.slice(1);
    if (!id) return;
    set(NIGHT.indexOf(id) > -1, false);
    var el = document.getElementById(id);
    if (el && id !== 'night') el.scrollIntoView();
  });
  set(root.classList.contains('night'), false);
  requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('dn-ready'); }); });
  window.addEventListener('load', function () {
    var id = location.hash.slice(1), el = id && id !== 'night' && document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'instant' });
  });
})();

// AI-disclosure ghost: opens the disclosure dialog.
(function () {
  var g = document.querySelector('.ghost'), d = document.getElementById('ai-disclosure');
  if (!g || !d) return;
  var closing = false;
  function once(el, fn) { var done = false; function h() { if (done) return; done = true; el.removeEventListener('animationend', h); fn(); } el.addEventListener('animationend', h); setTimeout(h, 900); }
  g.addEventListener('click', function () {
    if (d.open) return;
    d.classList.remove('fog-out', 'fog-in');
    d.showModal(); g.setAttribute('aria-expanded', 'true');
    var gr = g.getBoundingClientRect(), dr = d.getBoundingClientRect();
    d.style.transformOrigin = (gr.left + gr.width / 2 - dr.left) + 'px ' + (gr.top + gr.height * .35 - dr.top) + 'px';
    void d.offsetWidth; d.classList.add('fog-in');
    g.classList.remove('unpoof'); g.classList.add('poof');
    once(d, function () { d.classList.remove('fog-in'); });
  });
  var viaKey = false;
  function fogClose() {
    if (!d.open || closing) return; closing = true;
    d.classList.remove('fog-in'); void d.offsetWidth; d.classList.add('fog-out');
    g.classList.remove('poof'); g.classList.add('unpoof');
    once(d, function () { d.classList.remove('fog-out'); closing = false; d.close(); });
  }
  d.addEventListener('cancel', function (e) { e.preventDefault(); viaKey = true; fogClose(); });
  d.addEventListener('close', function () { g.classList.remove('poof'); g.setAttribute('aria-expanded', 'false'); g.focus({ preventScroll: true, focusVisible: viaKey }); if (!viaKey) g.blur(); viaKey = false; });
  d.addEventListener('click', function (e) { if (e.target === d || e.target.classList.contains('x')) { viaKey = e.detail === 0; fogClose(); } });
  g.addEventListener('animationend', function (e) { if (e.animationName === 'ghost-unpoof') g.classList.remove('unpoof'); });
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var svg = g.querySelector('svg'); if (svg && svg.pauseAnimations) svg.pauseAnimations();
  }
})();

// The menu line takes the color of the area you're reading.
(function () {
  var header = document.querySelector('.site-header');
  if (!header || !document.elementFromPoint) return;
  var AREAS = 'a.card, .case-hero, .contact, .section, .hero';
  var current = '', ticking = false;
  function update() {
    ticking = false;
    var y = header.getBoundingClientRect().bottom + 40;
    var el = document.elementFromPoint(window.innerWidth / 2, y);
    var area = el && el.closest ? el.closest(AREAS) : null;
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) area = document.querySelector('.contact') || area;
    var sec = area ? getComputedStyle(area).getPropertyValue('--sec').trim() : '';
    if (sec && sec !== current) { current = sec; header.style.borderBottomColor = sec; }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  window.addEventListener('load', update);
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.daynight')) setTimeout(update, 60); });
  update();
})();

// Accessibility: pause control for the looping eye animation; respect reduced motion.
(function () {
  var b = document.querySelector('.sp-anim'), v = document.querySelector('.sync-player video');
  if (!b || !v) return;
  function sync() { var p = v.paused; b.textContent = p ? 'Play animation' : 'Pause animation'; }
  b.addEventListener('click', function () { if (v.paused) v.play(); else v.pause(); });
  v.addEventListener('play', sync); v.addEventListener('pause', sync);
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { v.removeAttribute('autoplay'); v.pause(); }
  sync();
})();

// The ghost can be dragged anywhere (the spot is remembered). Hold it for 3.5 s and it heats up
// and pops into a "plouf!" dust cloud, back a minute later. Fling it off a screen edge and it
// slides away, back three minutes later. Both carry across pages.
(function () {
  var g = document.querySelector('.ghost');
  if (!g || !window.PointerEvent) return;
  var HOLD = 3500, AWAY = 60000, FLUNG = 180000, MOVE = 6, POS = 'ghost-pos', BACK = 'ghost-back';
  var store = { get: function (s, k) { try { return s.getItem(k); } catch (e) { return null; } },
                set: function (s, k, v) { try { s.setItem(k, v); } catch (e) {} } };
  var press = null, suppress = false, backTimer = 0;
  var IRI = '<stop offset="0" stop-color="#9fe7f0"/><stop offset=".3" stop-color="#c9b4f2"/><stop offset=".55" stop-color="#f6b3e3"/><stop offset=".8" stop-color="#d8f59b"/><stop offset="1" stop-color="#9fd0f5"/>';

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function place(left, top, free) {
    var w = g.offsetWidth, h = g.offsetHeight;
    left = free ? clamp(left, -w * .9, innerWidth - w * .1) : clamp(left, 4, innerWidth - w - 4);
    top = free ? clamp(top, -h * .9, innerHeight - h * .1) : clamp(top, 64, innerHeight - h - 4);
    g.style.left = left + 'px'; g.style.top = top + 'px'; g.style.right = 'auto'; g.style.bottom = 'auto';
    g.classList.toggle('say-r', left + g.offsetWidth / 2 < innerWidth * .4);
    g.classList.toggle('say-b', top < 140);
    return [left, top];
  }
  function save(p) { store.set(localStorage, POS, JSON.stringify([p[0] / innerWidth, p[1] / innerHeight])); }
  var saved = store.get(localStorage, POS);
  if (saved) { try { var f = JSON.parse(saved); place(f[0] * innerWidth, f[1] * innerHeight); } catch (e) {} }
  addEventListener('resize', function () {
    var s = store.get(localStorage, POS); if (!s) return;
    try { var f = JSON.parse(s); place(f[0] * innerWidth, f[1] * innerHeight); } catch (e) {}
  });

  function home() {
    var s = store.get(localStorage, POS);
    if (s) { try { var f = JSON.parse(s); place(f[0] * innerWidth, f[1] * innerHeight); return; } catch (e) {} }
    g.style.left = g.style.top = g.style.right = g.style.bottom = ''; g.classList.remove('say-r', 'say-b');
  }
  function comeBack() { home(); g.classList.remove('gone', 'lifted'); g.classList.add('unpoof'); }
  function away(ms) {
    g.classList.add('gone'); clearTimeout(backTimer);
    backTimer = setTimeout(comeBack, ms);
  }
  var until = +store.get(sessionStorage, BACK) || 0;
  if (until > Date.now()) away(until - Date.now());

  function plouf() {
    var r = g.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    // A cartoon dust explosion: a quick starburst, then puffs that fly out, swell and drift off,
    // with "plouf!" as six separate letters popping in the middle.
    var PUFF = [[20, 28, 14], [32, 19, 15], [43, 29, 13], [30, 35, 13]];
    var pc = function (cls) { return '<g class="' + cls + '">' + PUFF.map(function (b) { return '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '"/>'; }).join('') + '</g>'; };
    var puffSvg = '<svg viewBox="0 0 62 52">' + pc('pl-cy') + pc('pl-mg') + pc('pl-line') + pc('pl-bg') + pc('pl-fill') + '</svg>';
    var html = '<svg class="pl-defs" width="0" height="0"><defs><linearGradient id="pl-iri" x1="0" y1="0" x2="1" y2="1">' + IRI +
      '<animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="2s" repeatCount="indefinite"/></linearGradient>' +
      '<linearGradient id="pl-lt" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="150" y2="50">' + IRI + '</linearGradient></defs></svg>';
    // starburst
    var pts = [];
    for (var k = 0; k < 24; k++) { var a = k * Math.PI / 12, rr = k % 2 ? 34 : 58 + (k % 4) * 6; pts.push((70 + Math.cos(a) * rr).toFixed(1) + ',' + (70 + Math.sin(a) * rr * .8).toFixed(1)); }
    html += '<svg class="pl-star" viewBox="0 0 140 140"><polygon class="pl-starfill" points="' + pts.join(' ') + '"/></svg>';
    // puffs: an outer ring that flies far, an inner ring that stays near the letters
    var n = 0;
    [[11, 62, 34, 1.15], [7, 26, 14, .95]].forEach(function (ring, ri) {
      for (var i = 0; i < ring[0]; i++) {
        var ang = (i / ring[0]) * Math.PI * 2 + (ri ? .4 : 0) + Math.sin(i * 7.3) * .25;
        var dist = ring[1] + ((i * 37) % ring[2]);
        var sc = ring[3] * (.75 + ((i * 53) % 50) / 100);
        html += '<div class="pf" style="--dx:' + Math.round(Math.cos(ang) * dist * 1.25) + 'px;--dy:' + Math.round(Math.sin(ang) * dist) +
          'px;--s:' + sc.toFixed(2) + ';--rot:' + ((i * 47) % 90 - 45) + 'deg;animation-delay:' + ((ri ? 30 : 0) + (n % 5) * 18) + 'ms">' + puffSvg + '</div>';
        n++;
      }
    });
    // flying droplets
    var drops = '';
    [-160, -120, -75, -35, 10, 50, 100, 145, 200].forEach(function (a, i) {
      var rad = a * Math.PI / 180, d = 110 + (i % 3) * 30;
      drops += '<circle class="pd" cx="' + (100 + Math.cos(rad) * 30) + '" cy="' + (100 + Math.sin(rad) * 24) + '" r="' + (4 + (i % 3) * 1.6) +
        '" style="--dx:' + Math.round(Math.cos(rad) * d) + 'px;--dy:' + Math.round(Math.sin(rad) * d + 24) + 'px;animation-delay:' + (40 + i * 14) + 'ms"/>';
    });
    html += '<svg class="pl-drops" viewBox="0 0 200 200">' + drops + '</svg>';
    // letters
    var L = [['M5 14V52M5 27a9 11 0 1 0 18 0a9 11 0 1 0 -18 0', 0, -2, -8],
             ['M5 0V33q0 7 6 7', 33, 2, 5],
             ['M2.5 27a9.5 12.5 0 1 0 19 0a9.5 12.5 0 1 0 -19 0', 52, -3, -4],
             ['M3 14V29a9 11 0 0 0 18 0V14M21 28V40', 83, 1, 7],
             ['M16 3q-9 -3 -9 9V40M1 17H15', 114, -1, -6],
             ['M5 1L5.5 26M5.5 39v.1', 140, -4, 10]];
    var word = '';
    L.forEach(function (l, i) {
      var d = '<path d="' + l[0] + '"/>';
      word += '<g transform="translate(' + l[1] + ' ' + l[2] + ') rotate(' + l[3] + ' 12 27)"><g class="pl-l" style="animation-delay:' + (120 + i * 55) + 'ms,' + (640 + i * 55) + 'ms">' +
        '<g class="pl-lcy">' + d + '</g><g class="pl-lmg">' + d + '</g><g class="pl-lout">' + d + '</g><g class="pl-lin">' + d + '</g><g class="pl-lhi">' + d + '</g></g></g>';
    });
    html += '<svg class="pl-word" viewBox="-10 -10 172 74">' + word + '</svg>';
    var el = document.createElement('div');
    el.className = 'plouf'; el.setAttribute('aria-hidden', 'true');
    el.style.left = cx + 'px'; el.style.top = cy + 'px';
    el.innerHTML = html;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 2400);
    store.set(sessionStorage, BACK, String(Date.now() + AWAY));
    away(AWAY);
  }

  // Slide off the screen along the throw (or toward the nearest edge), then stay away 3 minutes.
  function fling(vx, vy) {
    var r = g.getBoundingClientRect(), w = r.width, h = r.height, l = r.left, t = r.top;
    if (Math.hypot(vx, vy) < .4) {
      var cx = l + w / 2, cy = t + h / 2, d = [cx, innerWidth - cx, cy, innerHeight - cy], m = Math.min.apply(null, d);
      vx = m === d[0] ? -1 : m === d[1] ? 1 : 0; vy = m === d[2] ? -1 : m === d[3] ? 1 : 0;
    }
    var n = Math.hypot(vx, vy) || 1, far = innerWidth + innerHeight;
    var cs = getComputedStyle(g), l0 = parseFloat(cs.left), t0 = parseFloat(cs.top);
    g.classList.add('flung');
    var a = g.animate([{ left: l0 + 'px', top: t0 + 'px' }, { left: (l0 + vx / n * far) + 'px', top: (t0 + vy / n * far) + 'px' }],
                      { duration: 650, easing: 'cubic-bezier(.35,.2,.7,1)', fill: 'forwards' });
    a.onfinish = function () {
      g.classList.add('gone'); g.classList.remove('flung'); a.cancel();
      store.set(sessionStorage, BACK, String(Date.now() + FLUNG));
      away(FLUNG);
    };
  }
  function velocity() {
    var tr = press.trail, now = performance.now();
    while (tr.length > 2 && now - tr[0][2] > 80) tr.shift();
    if (tr.length < 2) return [0, 0];
    var a = tr[0], b = tr[tr.length - 1], dt = Math.max(b[2] - a[2], 1);
    return [(b[0] - a[0]) / dt, (b[1] - a[1]) / dt];
  }
  function offscreen() {
    var r = g.getBoundingClientRect();
    var vis = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
    return 1 - vis / (r.width * r.height);
  }
  function towardEdge(v) {
    var r = g.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    // the throw points at the side of the screen it is already closer to
    return (v[0] < 0 && cx < innerWidth * .5) || (v[0] > 0 && cx > innerWidth * .5) ||
           (v[1] < 0 && cy < innerHeight * .5) || (v[1] > 0 && cy > innerHeight * .5);
  }

  function end() {
    if (!press) return;
    clearTimeout(press.hold); clearTimeout(press.charge);
    g.classList.remove('charging', 'dragging');
    heat(false); lift(false);
    if (press.touch && navigator.vibrate) navigator.vibrate(0);
    press = null;
  }
  g.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || g.classList.contains('gone')) return;
    var cs = getComputedStyle(g);
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, left: parseFloat(cs.left), top: parseFloat(cs.top), drag: false,
              trail: [[e.clientX, e.clientY, performance.now()]], touch: e.pointerType !== 'mouse', buzz: 0 };
    if (press.touch) lift(true);
    try { g.setPointerCapture(e.pointerId); } catch (err) {}
    heat(true);
    press.charge = setTimeout(function () { g.classList.add('charging'); }, 600);
    press.hold = setTimeout(function () { var t = press.touch; suppress = true; plouf(); end(); if (t) buzz([40, 30, 90]); }, HOLD);
  });
  g.addEventListener('pointermove', function (e) {
    if (!press || e.pointerId !== press.id) return;
    var dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (!press.drag && Math.hypot(dx, dy) > MOVE) {
      press.drag = true; clearTimeout(press.hold); clearTimeout(press.charge);
      g.classList.remove('charging'); heat(false); g.classList.add('dragging');
    }
    press.trail.push([e.clientX, e.clientY, performance.now()]);
    if (press.trail.length > 12) press.trail.shift();
    if (press.drag) press.pos = place(press.left + dx, press.top + dy, true);
  });
  g.addEventListener('pointerup', function (e) {
    if (!press || e.pointerId !== press.id) return;
    if (press.drag) {
      suppress = true;
      var v = velocity(), speed = Math.hypot(v[0], v[1]);
      if (offscreen() > .45 || (speed > 1.1 && towardEdge(v))) { end(); fling(v[0], v[1]); setTimeout(function () { suppress = false; }, 60); return; }
      if (press.pos) save(place(press.pos[0], press.pos[1]));
    }
    end();
    setTimeout(function () { suppress = false; }, 60);
  });
  g.addEventListener('pointercancel', end);
  g.addEventListener('lostpointercapture', end);
  g.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  // A drag or a pop is not a click: keep the dialog closed.
  document.addEventListener('click', function (e) {
    if (suppress && e.target.closest && e.target.closest('.ghost')) { e.preventDefault(); e.stopImmediatePropagation(); suppress = false; }
  }, true);
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Heat: while it is held, the edge wiggle speeds up exponentially and grows a little, as if
  // what is inside the blob were getting hotter. The SMIL wiggle is set aside and its own
  // frames are played by hand; on release the SMIL wiggle comes back.
  var body = g.querySelector('#gh-b'), wig = body && body.querySelector('animate[attributeName="d"]');
  var heatRaf = 0, hot = null;
  if (wig) {
    var frames = wig.getAttribute('values').split(';').map(function (f) { return f.match(/-?\d*\.?\d+/g).map(Number); });
    var tmpl = wig.getAttribute('values').split(';')[0].split(/-?\d*\.?\d+/);
    var mean = frames[0].map(function (_, i) { return frames.reduce(function (sum, f) { return sum + f[i]; }, 0) / frames.length; });
    var period = parseFloat(wig.getAttribute('dur')) || 4;
  }
  // Phones: the thumb covers the blob, so while a finger is on it the blob hops above the thumb
  // (sideways when it sits near the top of the screen) and drops back on release.
  function lift(on) {
    if (!on) { g.classList.remove('lifted'); return; }
    var r = g.getBoundingClientRect();
    g.style.setProperty('--lift', r.top > 110 ? '0px -76px' : (r.left > innerWidth / 2 ? '-84px 0px' : '84px 0px'));
    g.classList.add('lifted');
  }
  // Android phones buzz along with the heat; iPhones ignore this (no vibration API in Safari).
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function heat(on) {
    if (!wig || reduce) return;
    if (on && !hot) {
      var svgEl = body.ownerSVGElement, now = svgEl && svgEl.getCurrentTime ? svgEl.getCurrentTime() : 0;
      hot = { t0: performance.now(), last: performance.now(), phase: ((now % period) / period) * (frames.length - 1) };
      hot.d = body.getAttribute('d'); wig.remove();
      heatRaf = requestAnimationFrame(tick);
    } else if (!on && hot) {
      cancelAnimationFrame(heatRaf); body.setAttribute('d', hot.d); hot = null;
      body.appendChild(wig);
    }
  }
  // a small squeeze when a press becomes a hold, so it feels caught
  function squeeze() {
    g.querySelectorAll('svg').forEach(function (sv) {
      sv.animate([{ transform: 'none' }, { transform: 'scale(1.07,.92)', offset: .35 }, { transform: 'scale(.97,1.04)', offset: .7 }, { transform: 'none' }],
                 { duration: 260, easing: 'ease-out', composite: 'add' });
    });
  }
  function tick(ts) {
    if (!hot) return;
    var t = (ts - hot.t0) / 1000, dt = Math.min((ts - hot.last) / 1000, .05); hot.last = ts;
    // a normal click is over in ~0.2 s; past that it is a hold, so the wiggle jumps to 3x at once, then climbs
    var held = t > .2, rate = held ? Math.min(3 * Math.exp((t - .2) / 1.1), 60) : 1;
    var amp = held ? 1.15 + .55 * Math.min((t - .2) / 3.3, 1) : 1, n = frames.length - 1;
    if (held && !hot.felt) { hot.felt = true; squeeze(); if (press && press.touch) buzz(12); }
    if (held && press && press.touch && ts - press.buzz > Math.max(70, 700 / rate)) { press.buzz = ts; buzz(Math.round(Math.min(10 + rate, 30))); }
    hot.phase = (hot.phase + dt / period * n * rate) % n;
    var k = Math.floor(hot.phase), x = hot.phase - k, e = x * x * (3 - 2 * x), A = frames[k], B = frames[k + 1];
    var d = tmpl[0];
    for (var i = 0; i < A.length; i++) { var v = A[i] + (B[i] - A[i]) * e; d += (mean[i] + (v - mean[i]) * amp).toFixed(1) + tmpl[i + 1]; }
    body.setAttribute('d', d);
    heatRaf = requestAnimationFrame(tick);
  }

  // Hover: the jelly gives way where the pointer comes in, wobbles, and its edge turns red.
  var svgs = g.querySelectorAll('svg');
  g.addEventListener('pointerenter', function (e) {
    if (e.pointerType !== 'mouse' || reduce || press || g.classList.contains('gone')) return;
    var r = g.getBoundingClientRect(), ux = e.clientX - (r.left + r.width / 2), uy = e.clientY - (r.top + r.height / 2);
    var n = Math.hypot(ux, uy) || 1; ux /= n; uy /= n;
    var deg = Math.atan2(uy, ux) * 180 / Math.PI;
    var sq = function (a, b, push) { return 'translate(' + (-ux * push).toFixed(1) + 'px,' + (-uy * push).toFixed(1) + 'px) rotate(' + deg + 'deg) scale(' + a + ',' + b + ') rotate(' + (-deg) + 'deg)'; };
    var frames = [{ transform: 'none' }, { transform: sq(.84, 1.1, 4), offset: .14 }, { transform: sq(1.09, .93, -1.5), offset: .34 },
                  { transform: sq(.95, 1.05, .8), offset: .54 }, { transform: sq(1.03, .98, 0), offset: .74 }, { transform: 'none' }];
    svgs.forEach(function (s) { s.animate(frames, { duration: 560, easing: 'ease-out' }); });
  });
  // Keyboard: arrow keys move it too.
  g.addEventListener('keydown', function (e) {
    var k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!k) return;
    e.preventDefault();
    var cs = getComputedStyle(g), step = e.shiftKey ? 96 : 24;
    save(place(parseFloat(cs.left) + k[0] * step, parseFloat(cs.top) + k[1] * step));
  });
})();
