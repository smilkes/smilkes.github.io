/* Sketchbook lab helper. Every reworked sketch loads this after p5.
 *
 *   LAB.gate({title, uses, text, note, dark, choices:[{label, primary, run: async () => {}}]})
 *       Shows the start card. Nothing touches the camera or microphone until a
 *       choice is clicked; the click is also the gesture browsers need for sound.
 *   LAB.camera({width, height})  -> Promise<HTMLVideoElement>  (front camera, muted, playing)
 *   LAB.mic()                    -> Promise<MediaStreamAudioSourceNode>
 *   LAB.audio()                  -> the shared AudioContext (created/resumed on demand)
 *   LAB.loadAudio(urls, onProgress) -> Promise<AudioBuffer[]>
 *   LAB.vision() / LAB.task(Cls, modelFile, opts) / LAB.clock()   MediaPipe, after consent
 *   LAB.status(text)             short message at the top ('' hides it)
 *   LAB.running / LAB.visible    sketches can read these in draw()
 *
 * The sketch pauses (noLoop + audio suspended) whenever its frame is scrolled
 * off screen or the tab is hidden, and "Stop" releases camera and microphone.
 */
(function () {
  var q = new URLSearchParams(location.search);
  var inFrame = false;
  try { inFrame = window.self !== window.top; } catch (e) { inFrame = true; }

  var LAB = window.LAB = {
    embed: q.has('embed') || inFrame,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    coarse: matchMedia('(pointer: coarse)').matches,
    running: false, visible: true, ctx: null, streams: [], onstop: []
  };

  LAB.audio = function () {
    if (!LAB.ctx) LAB.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (LAB.ctx.state === 'suspended' && LAB.visible) LAB.ctx.resume();
    return LAB.ctx;
  };

  // MediaPipe tasks-vision, loaded once and only when a sketch asks (after consent).
  // LAB.vision() -> Promise<{mod, files}>; LAB.task(mod.HandLandmarker, 'hand_landmarker.task', {...})
  var MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0', visionP = null;
  LAB.vision = function () {
    if (!visionP) visionP = import(MP + '/vision_bundle.mjs').then(function (mod) {
      return mod.FilesetResolver.forVisionTasks(MP + '/wasm').then(function (files) { return { mod: mod, files: files }; });
    });
    return visionP;
  };
  LAB.task = function (Cls, model, opts) {
    return LAB.vision().then(function (v) {
      function make(d) {
        return Cls.createFromOptions(v.files, Object.assign({ runningMode: 'VIDEO' }, opts, {
          baseOptions: { modelAssetPath: '../lib/models/' + model, delegate: d }
        }));
      }
      return make('GPU').catch(function () { return make('CPU'); });
    });
  };
  // MediaPipe rejects timestamps that don't strictly increase; one clock per task.
  LAB.clock = function () { var t = 0; return function () { t = Math.max(Math.round(performance.now()), t + 1); return t; }; };

  function need(kind) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      var e = new Error('This browser can’t share a ' + kind + ' with web pages.'); e.name = 'Unsupported'; throw e;
    }
  }

  // ?fakecam swaps the camera for a moving test pattern (for checking sketches on machines without one)
  function fakeCam() {
    var c = document.createElement('canvas'); c.width = 320; c.height = 240;
    var g = c.getContext('2d'), t0 = performance.now();
    (function tick() {
      var t = (performance.now() - t0) / 1000;
      g.fillStyle = '#556'; g.fillRect(0, 0, 320, 240);
      g.fillStyle = '#f2d2b6';
      g.beginPath(); g.arc(160 + Math.sin(t * 0.7) * 110, 120 + Math.sin(t * 2.3) * 40, 42, 0, 7); g.fill();
      g.fillRect(40 + (Math.sin(t * 3) * 0.5 + 0.5) * 30, 150, 26, 70);
      requestAnimationFrame(tick);
    })();
    var s = c.captureStream(30); LAB.streams.push(s);
    var v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = s;
    return v.play().then(function () { return v; });
  }

  LAB.camera = function (o) {
    o = o || {};
    if (q.has('fakecam')) return fakeCam();
    need('camera');
    return navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: o.width || 640 }, height: { ideal: o.height || 480 } }
    }).then(function (s) {
      LAB.streams.push(s);
      var v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.srcObject = s;
      return v.play().then(function () { return v; });
    });
  };

  LAB.mic = function () {
    need('microphone');
    var ctx = LAB.audio();
    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false
    }).then(function (s) {
      LAB.streams.push(s);
      return ctx.createMediaStreamSource(s);
    });
  };

  LAB.loadAudio = function (urls, onProgress) {
    var ctx = LAB.audio(), done = 0;
    return Promise.all(urls.map(function (u) {
      return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.arrayBuffer(); })
        .then(function (b) { return new Promise(function (res, rej) { ctx.decodeAudioData(b, res, rej); }); })
        .then(function (buf) { done++; if (onProgress) onProgress(done / urls.length); return buf; });
    }));
  };

  LAB.release = function () {
    LAB.streams.forEach(function (s) { s.getTracks().forEach(function (t) { t.stop(); }); });
    LAB.streams = [];
  };

  var statusEl;
  LAB.status = function (t) { if (statusEl) statusEl.textContent = t || ''; };

  function friendly(err) {
    var n = err && err.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'Permission was declined, so nothing was turned on. You can try the other option, or allow access in your browser’s site settings.';
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No camera or microphone was found on this device.';
    if (n === 'NotReadableError') return 'Another app is using the camera or microphone right now.';
    return (err && err.message) || 'Something went wrong while starting.';
  }

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }

  LAB.gate = function (cfg) {
    var gate = el('div', { class: 'lab-gate' + (cfg.dark ? ' dark' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'lab-title' });
    var card = el('div', { class: 'lab-card' });
    if (cfg.uses && cfg.uses.length) card.appendChild(el('ul', { class: 'lab-uses', 'aria-label': 'Uses' }, cfg.uses.map(function (u) { return '<li>' + u + '</li>'; }).join('')));
    card.appendChild(el('h1', { id: 'lab-title' }, cfg.title));
    if (cfg.text) card.appendChild(el('p', {}, cfg.text));
    var btns = el('div', { class: 'lab-btns' });
    var msg = el('p', { class: 'lab-msg', role: 'alert' });
    (cfg.choices || []).forEach(function (c) {
      var b = el('button', { type: 'button', class: 'lab-btn' + (c.primary ? ' primary' : '') }, c.label);
      b.addEventListener('click', function () {
        var all = btns.querySelectorAll('button');
        all.forEach(function (x) { x.disabled = true; });
        msg.textContent = '';
        LAB.audio();                       // unlock sound inside this click
        Promise.resolve().then(c.run).then(function () {
          LAB.running = true;
          gate.classList.add('out');
          setTimeout(function () { gate.remove(); }, 400);
          bar.hidden = false;
          if (window.loop) window.loop();
        }).catch(function (err) {
          LAB.release();
          console.warn(err);
          msg.textContent = friendly(err);
          all.forEach(function (x) { x.disabled = false; });
        });
      });
      btns.appendChild(b);
    });
    card.appendChild(btns);
    card.appendChild(msg);
    if (cfg.note) card.appendChild(el('p', { class: 'lab-note' }, cfg.note));
    gate.appendChild(card);
    document.body.appendChild(gate);
    var first = btns.querySelector('button.primary') || btns.querySelector('button');
    if (first && !LAB.embed) first.focus({ preventScroll: true });
  };

  // corner controls
  var bar = el('div', { class: 'lab-bar' });
  bar.hidden = true;
  var stop = el('button', { type: 'button' }, '■ Stop');
  stop.addEventListener('click', function () {
    LAB.onstop.forEach(function (f) { try { f(); } catch (e) {} });
    LAB.release();
    location.reload();                    // back to the start card, devices off
  });
  bar.appendChild(stop);
  if (LAB.embed) {
    var open = el('a', { href: location.pathname, target: '_blank', rel: 'noopener' }, 'Full screen ↗');
    open.addEventListener('click', function () { LAB.release(); });
    bar.appendChild(open);
  }

  var offscreen = false, hidden = false;
  function update() {
    var vis = !offscreen && !hidden;
    if (vis === LAB.visible) return;
    LAB.visible = vis;
    if (!LAB.running) return;
    if (!vis) { if (window.noLoop) window.noLoop(); if (LAB.ctx && LAB.ctx.state === 'running') LAB.ctx.suspend(); }
    else { if (window.loop) window.loop(); if (LAB.ctx && LAB.ctx.state === 'suspended') LAB.ctx.resume(); }
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.body.appendChild(bar);
    statusEl = el('div', { class: 'lab-status', 'aria-live': 'polite' });
    document.body.appendChild(statusEl);
    if (!LAB.embed) {
      var back = el('a', { class: 'lab-back', href: '../../art.html#sketchbook' }, '← Sketchbook');
      document.body.appendChild(back);
    }
    // Implicit-root IntersectionObserver measures against the top-level viewport,
    // so an iframe can tell when it has been scrolled out of view.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { offscreen = !es[0].isIntersecting; update(); }).observe(document.body);
    }
    document.addEventListener('visibilitychange', function () { hidden = document.hidden; update(); });
  });
  window.addEventListener('pagehide', LAB.release);
})();
