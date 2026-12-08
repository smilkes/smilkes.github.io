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
