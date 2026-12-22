// Motion layer: shader heroes, the Research / Studio switch, pointer light on cards,
// magnetic buttons, count-ups, and progress fill for the quieter sliders.
(function () {
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- shader ----------
  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision mediump float;',
    'uniform vec2 r;uniform float t;uniform vec2 m;uniform vec3 c0,c1,c2,c3;uniform float k;uniform float mode;',
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/r;vec2 p=uv*vec2(r.x/r.y,1.)*1.6;',
    ' vec2 mm=m*vec2(r.x/r.y,1.)*1.6;float d=length(p-mm);',
    ' vec2 q=vec2(fbm(p+t*.03),fbm(p+vec2(5.2,1.3)-t*.025));',
    ' q+=.18*exp(-d*d*2.2)*normalize(p-mm+.001);',
    ' float f=fbm(p+2.2*q+t*.02);',
    ' vec3 col=mix(c0,c1,smoothstep(.25,.75,f));',
    ' col=mix(col,c2,smoothstep(.45,.95,q.x*f*1.6));',
    ' col=mix(col,c3,smoothstep(.55,1.,q.y));',
    ' float g=h(gl_FragCoord.xy+fract(t))*.035-.0175;',
    ' if(mode<.5){float w=smoothstep(.0,1.,uv.x*.85+uv.y*.35);col=mix(c0,col,k*w);}',
    ' else{col=mix(c0,col,k);col+=.06*exp(-d*d*3.);}',
    ' gl_FragColor=vec4(col+g,1.);}'
  ].join('\n');

  var FRAG_WC = [
    'precision highp float;',
    'uniform vec2 r;uniform float t;uniform vec2 m;',
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(3.1,7.7);a*=.5;}return v;}',
    '// one brush stroke: origin o, angle an, length L, width w, curve amount k',
    '// returns vec2(pigment, tideline)',
    'vec2 stroke(vec2 p,vec2 o,float an,float L,float w,float k,float sd,vec2 wet){',
    ' float c=cos(an),s=sin(an);vec2 q=mat2(c,s,-s,c)*(p-o);',
    ' // water slowly moves the pigment: domain drifts with noise',
    ' q+=.035*vec2(fbm(p*3.+sd+t*.03),fbm(p*3.-sd-t*.025))+wet;',
    ' float u=q.x/L; if(u<-.08||u>1.08) return vec2(0.);',
    ' float uc=clamp(u,0.,1.);',
    ' float cy=k*sin(uc*3.1416)+.03*sin(uc*9.+sd);',
    ' float taper=pow(max(sin(uc*3.1416),0.),.55)*(1.-.35*uc)+.06;',
    ' float ww=w*taper*(.85+.3*fbm(vec2(uc*4.,sd)));',
    ' float d=abs(q.y-cy)/ww;',
    ' d+=.42*(fbm(q*7.+sd)-.5)+.18*(fbm(q*26.+sd)-.5);',
    ' d+=smoothstep(.85,1.08,u)*2.5*(fbm(q*9.)+.2)+smoothstep(.15,-.08,u)*1.5;',
    ' float body=1.-smoothstep(.72,1.,d);',
    ' float tide=smoothstep(.62,.93,d)*(1.-smoothstep(.93,1.02,d));',
    ' // pigment pools and bristle streaks inside the stroke',
    ' float pool=.55+.6*fbm(q*2.5+sd+t*.01);',
    ' float bristle=.85+.3*n(vec2(q.x*6./L,(q.y-cy)/ww*7.+sd));',
    ' // blooms / backruns: pale cauliflower patches with soft darker fringe',
    ' float bn=fbm(q*4.5+sd*2.+t*.015);',
    ' float bloom=smoothstep(.56,.66,bn);float fringe=smoothstep(.5,.56,bn)*(1.-bloom);',
    ' float pig=body*pool*bristle*(1.-.55*bloom)+body*.25*fringe;',
    ' float bleed=(1.-smoothstep(.95,1.7,d))*.22*(.6+.8*fbm(q*3.+sd));',
    ' return vec2(clamp(pig+bleed*(1.-body),0.,1.),tide*body*.9);',
    '}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/r;float ar=r.x/r.y;vec2 p=vec2(uv.x*ar,uv.y);vec2 mm=vec2(m.x*ar,m.y);',
    ' vec3 paper=vec3(.993,.982,.966);',
    ' float tooth=fbm(gl_FragCoord.xy*.11)*.6+n(gl_FragCoord.xy*.7)*.4;',
    ' vec3 col=paper*(.97+.04*tooth);',
    ' // cursor adds water: pushes pigment away and lightens it in an irregular puddle',
    ' vec2 dv=p-mm;float dm=length(dv)+.08*(fbm(p*8.+t*.05)-.5);',
    ' vec2 wet=-normalize(dv+1e-4)*.05*exp(-dm*dm*28.);',
    ' float puddle=1.-.6*(1.-smoothstep(.03,.16,dm));',
    ' float mk=.2+.8*smoothstep(.32,.68,uv.x);',
    ' float gran=.8+.4*tooth;',
    ' vec3 rose=vec3(.90,.48,.58),sky=vec3(.42,.64,.84),peach=vec3(.95,.62,.46),lilac=vec3(.70,.60,.88),sage=vec3(.62,.76,.62);',
    ' vec2 a;',
    ' a=stroke(p,vec2(ar*.58,.84),-.32,.62,.13,.05,1.3,wet); col*=mix(vec3(1.),rose,(a.x*.62+a.y*.35)*gran*puddle*mk);',
    ' a=stroke(p,vec2(ar*.66,.30),.38,.55,.11,-.06,4.1,wet); col*=mix(vec3(1.),sky,(a.x*.6+a.y*.35)*gran*puddle*mk);',
    ' a=stroke(p,vec2(ar*.74,.56),-.12,.48,.09,.04,7.7,wet); col*=mix(vec3(1.),lilac,(a.x*.55+a.y*.3)*gran*puddle*mk);',
    ' a=stroke(p,vec2(ar*.62,.10),.05,.50,.08,.03,2.2,wet); col*=mix(vec3(1.),peach,(a.x*.55+a.y*.3)*gran*puddle*mk);',
    ' a=stroke(p,vec2(ar*.84,.98),-.9,.42,.07,.04,9.4,wet); col*=mix(vec3(1.),sage,(a.x*.45+a.y*.25)*gran*puddle*mk);',
    ' a=stroke(p,vec2(-.05,.12),.12,.32,.06,.02,5.5,wet); col*=mix(vec3(1.),sky,(a.x*.35+a.y*.2)*gran*puddle);',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');
  function hex(c) { return [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255]; }
  var PALS = {
    research: { c: ['#ffffff', '#f8efe8', '#f2d6c8', '#f7e7dc'], k: 0.9, mode: 0 },
    studio: { c: ['#12142a', '#33307a', '#9a7fe0', '#3f9fb5'], k: 1.0, mode: 1 },
    iri: { c: ['#12142a', '#3a3580', '#c9b4f2', '#5fc9d6'], k: 0.85, mode: 1 }
  };
  function shader(canvas, palName) {
    var gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, alpha: false });
    if (!gl) return;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, palName === 'watercolor' ? FRAG_WC : FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['r', 't', 'm', 'c0', 'c1', 'c2', 'c3', 'k', 'mode'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    var P = PALS[palName] || PALS.research;
    if (palName !== 'watercolor') {
      P.c.forEach(function (c, i) { gl.uniform3fv(U['c' + i], hex(c)); });
      gl.uniform1f(U.k, P.k); gl.uniform1f(U.mode, P.mode);
    }
    var mx = 0.75, my = 0.6, tx = mx, ty = my, visible = true, raf = 0, t0 = performance.now();
    var scale = Math.min(window.devicePixelRatio || 1, 1.5) * (palName === 'watercolor' ? 0.75 : 0.5); // half resolution: soft and cheap
    function resize() {
      var w = canvas.clientWidth, hh = canvas.clientHeight;
      canvas.width = Math.max(2, Math.round(w * scale)); canvas.height = Math.max(2, Math.round(hh * scale));
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U.r, canvas.width, canvas.height);
      if (RM || !visible) frame(performance.now(), true);
    }
    function frame(now, once) {
      mx += (tx - mx) * 0.045; my += (ty - my) * 0.045;
      gl.uniform1f(U.t, RM ? 12 : (now - t0) / 1000);
      gl.uniform2f(U.m, mx, my);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!once && visible && !RM) raf = requestAnimationFrame(frame);
    }
    var host = canvas.parentElement;
    host.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width; ty = 1 - (e.clientY - r.top) / r.height;
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting && !document.hidden;
        cancelAnimationFrame(raf); if (visible && !RM) raf = requestAnimationFrame(frame);
      }).observe(canvas);
    }
    document.addEventListener('visibilitychange', function () {
      visible = !document.hidden; cancelAnimationFrame(raf); if (visible && !RM) raf = requestAnimationFrame(frame);
    });
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas); else window.addEventListener('resize', resize);
    resize(); frame(performance.now(), RM);
    requestAnimationFrame(function () { canvas.classList.add('on'); });
  }
  document.querySelectorAll('canvas[data-shader]').forEach(function (c) { if (c.dataset.shader !== 'watercolor') shader(c, c.dataset.shader); });

  // ---------- Research <-> Studio: crossing sides from the menu opens with a circle wipe ----------
  var curA = document.querySelector('.nav a[aria-current="page"][data-side]');
  var here = curA ? curA.dataset.side : 'research';
  document.querySelectorAll('a[data-side]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var to = a.dataset.side;
      if (to === here || e.metaKey || e.ctrlKey || e.shiftKey || RM) return;
      e.preventDefault();
      var w = document.createElement('div');
      w.className = 'side-wipe to-' + to;
      w.style.setProperty('--wx', e.clientX + 'px'); w.style.setProperty('--wy', e.clientY + 'px');
      document.body.appendChild(w);
      try { sessionStorage.setItem('sideWipe', JSON.stringify({ to: to, x: e.clientX, y: e.clientY })); } catch (er) {}
      requestAnimationFrame(function () { requestAnimationFrame(function () { w.classList.add('go'); }); });
      setTimeout(function () { location.href = a.href; }, 560);
    });
  });
  // arriving from the other side: the wipe opens onto this page
  try {
    var sv = JSON.parse(sessionStorage.getItem('sideWipe') || 'null');
    if (sv && !RM) {
      sessionStorage.removeItem('sideWipe');
      var w2 = document.createElement('div');
      w2.className = 'side-wipe go to-' + sv.to;
      w2.style.setProperty('--wx', sv.x + 'px'); w2.style.setProperty('--wy', sv.y + 'px');
      w2.style.transition = 'none';
      document.body.appendChild(w2);
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        w2.style.transition = ''; w2.classList.add('out');
        setTimeout(function () { w2.remove(); }, 700);
      }); });
    }
  } catch (er) {}
  window.addEventListener('pageshow', function (e) { if (e.persisted) document.querySelectorAll('.side-wipe').forEach(function (w) { w.remove(); }); });

  if (RM) return;

  // ---------- pointer light on cards ----------
  document.querySelectorAll('a.card').forEach(function (c) {
    c.addEventListener('pointermove', function (e) {
      var r = c.getBoundingClientRect();
      c.style.setProperty('--mx', (e.clientX - r.left + 14) + 'px');
      c.style.setProperty('--my', (e.clientY - r.top + 14) + 'px');
    });
  });

  // ---------- magnetic buttons ----------
  if (window.matchMedia && matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.btn').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height;
        b.style.transform = 'translate(' + (x * 6).toFixed(1) + 'px,' + (y * 5).toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  // ---------- count-ups ----------
  var counts = document.querySelectorAll('[data-count]');
  if (counts.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; io.unobserve(e.target);
        var el = e.target, end = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), suf = el.dataset.suffix || '', t0 = performance.now(), D = 1400;
        (function step(now) {
          var u = Math.min(1, (now - t0) / D), v = end * (1 - Math.pow(1 - u, 4));
          el.textContent = v.toFixed(dec) + suf;
          if (u < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: 0.6 });
    counts.forEach(function (c) { io.observe(c); });
  }

  // ---------- stagger reveals inside a group ----------
  document.querySelectorAll('.projects, .builds, .grid2').forEach(function (g) {
    g.querySelectorAll('.reveal').forEach(function (el, i) { el.style.transitionDelay = (i % 3) * 70 + 'ms'; });
  });
})();

// Slider fill: the gradient follows the value (works with reduced motion too).
(function () {
  document.querySelectorAll('.sp-slider input[type=range]').forEach(function (i) {
    function set() { i.style.setProperty('--p', ((i.value - i.min) / (i.max - i.min) * 100) + '%'); }
    i.addEventListener('input', set); set();
  });
})();

// Eye loop in cards: very slow, paused for reduced motion.
(function () {
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('video.slow-loop').forEach(function (v) {
    function slow() { v.playbackRate = 0.3; }
    v.addEventListener('loadedmetadata', slow); v.addEventListener('play', slow); slow();
    if (RM) { v.removeAttribute('autoplay'); v.pause(); }
  });
})();
