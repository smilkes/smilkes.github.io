/*!
 * wet-on-wet 1.0.0
 * A wet-on-wet watercolor brush for the web. WebGL2, no dependencies.
 * MIT License, (c) 2026 Sara Milkes Espinosa
 *
 *   <canvas data-wet-on-wet></canvas>
 *   <script src="wet-on-wet.js"></script>
 *
 * or: const sheet = WetOnWet.create(canvas, { paperWet: 0 })
 */
(function (root) {
  'use strict';

  // Every setting, in painter's terms. The README has a table with ranges.
  var DEFAULTS = {
    // paper
    paperWet: 0.56,       // how wet the whole sheet is; it never dries below this. 0 = dry paper
    evaporation: 0.0004,  // how fast extra water soaks in, back toward the sheet's own wetness
    dryWick: 0.02,        // how fast water creeps into dry paper (matters when paperWet is low)
    fibers: 0.65,         // how much the paper fibers steer water and pigment
    grain: 1,             // granulation: pigment settling in the paper's valleys
    grainSize: 1.6,       // paper tooth size, in screen pixels
    wetStain: 0.1,        // the faint grey of freshly wet paper
    paper: '#fffefd',     // paper color

    // flow
    burst: 3.5,           // how hard fresh water pushes outward, carrying pigment
    reach: 0.8,           // how far the paint runs out from the brush
    waterSpread: 0.16,    // how fast water itself spreads through wet paper
    fingers: 1,           // 0 = round, even spread; 1 = branching fingers
    fingerSize: 0.185,    // finger detail: a bigger number gives smaller, more numerous fingers
    diffuse: 0.036,       // slow, even softening wherever the paper is wet
    diffuseFresh: 0.15,   // extra softening where fresh water was just laid

    // brush
    brushSize: 0.065,     // brush width, as a fraction of the canvas height
    brushPigment: 3.7,    // how much pigment the brush releases
    brushWater: 1.1,      // how much water the brush carries
    speedThin: 0.95,      // how much the brush swells when slow and narrows when fast
    edgePigment: 0.65,    // 0 = pigment evenly across the tuft; 1 = mostly at the edge of the bristles
    palette: ['#d63a17', '#ff8b6e', '#4b2fe0', '#10618a', '#3f7a33', '#ff6a48', '#d4649c'],

    // sheet
    washes: 0,            // strength of the pale pools laid when a sheet starts. 0 = clean, wet paper
    textFade: 0,          // 1 = paint is fainter on the left, so a headline there stays readable

    // input (read once, when the sheet is created)
    touch: false,         // true = fingers paint, and the page can't be scrolled from the canvas
    target: null          // element that listens for the pointer. Default: the canvas's parent
  };

  var PRESETS = {
    wet: {},
    damp: { paperWet: 0.18, evaporation: 0.0006, dryWick: 0.03, fibers: 1, burst: 12, reach: 1.8, waterSpread: 0.22, diffuse: 0.01, diffuseFresh: 0.1, edgePigment: 0.3 },
    dry: { paperWet: 0, evaporation: 0.003, dryWick: 0.005, grainSize: 2.2, burst: 1, reach: 0.2, diffuse: 0.002, diffuseFresh: 0, brushPigment: 3, brushWater: 0.6, edgePigment: 1 },
    bloom: { paperWet: 0.6, evaporation: 0.0002, fibers: 0.4, burst: 5, reach: 1.4, waterSpread: 0.2, diffuse: 0.06, diffuseFresh: 1.5, brushSize: 0.09, brushPigment: 5, brushWater: 1.8, edgePigment: 0.2 },
    sumi: { paperWet: 0.1, evaporation: 0.0009, fibers: 1, grain: 0.6, wetStain: 0.02, burst: 3, reach: 1.2, diffuse: 0.02, diffuseFresh: 0.4, brushSize: 0.07, brushPigment: 2.4, edgePigment: 0.2,
      paper: '#fdfbf6', palette: ['#26282c', '#4a4e55', '#1d1f24', '#70757c'] }
  };

  var DABS = 8; // most brush stamps laid in one pass

  // ---------------------------------------------------------------- shaders

  var VERTEX = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

  var NOISE = `
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0., a = .5;
  for (int i = 0; i < 4; i++) { v += a * n(p); p = p * 2.03 + vec2(3.1, 7.7); a *= .5; }
  return v;
}
// paper fibers: thin, long, randomly oriented strands
float fiberField(vec2 p) {
  float v = 0.;
  for (int i = 0; i < 4; i++) {
    float a = h(vec2(float(i), 3.)) * 6.283; vec2 d = vec2(cos(a), sin(a));
    vec2 q = vec2(dot(p, d), dot(p, vec2(-d.y, d.x)));
    v = max(v, smoothstep(.55, .95, n(vec2(q.x * .08, q.y * 1.6) + float(i) * 17.)));
  }
  return v;
}`;

  // The sheet. Each cell stores pigment as absorbance (rgb) and water (a).
  var SIMULATE = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D sheet; uniform vec2 res;
uniform float paperWet, evaporation, burst, waterSpread, dryWick, diffuse, diffuseFresh, fingers, fingerSize, fibers, reach;
// the brush, for this pass
uniform int mode;               // 0 = no brush, 1 = tuft, 2 = opening wash
uniform vec2 dabs[${DABS}]; uniform int dabCount;
uniform vec2 dir; uniform float len, rad, load, water, dryness, rim;
uniform vec2 washA, washB; uniform vec3 pigment;
${NOISE}
float conductivity(vec2 P) { return mix(1., .25 + .75 * fiberField(P), fibers); }
// Channels in the wet paper where water runs faster. Uneven flow is what splits
// a spreading drop into branching fingers instead of a round blur.
float permeability(vec2 P) {
  vec2 warp = vec2(fbm(P * fingerSize * .2), fbm(P * fingerSize * .2 + 9.));
  return mix(1., .45 + 1.1 * fbm(P * fingerSize * .45 + .6 * warp), fingers);
}
void main() {
  vec2 px = 1. / res, P = uv * res;
  vec4 c = texture(sheet, uv), change = vec4(0.);
  float kHere = conductivity(P), pHere = permeability(P);

  for (int i = 0; i < 4; i++) {
    vec2 d = i == 0 ? vec2(px.x, 0.) : i == 1 ? vec2(-px.x, 0.) : i == 2 ? vec2(0., px.y) : vec2(0., -px.y);
    vec4 nb = texture(sheet, uv + d); vec2 Q = P + d * res;
    float k = min(kHere, conductivity(Q));
    float kp = k * min(pHere, permeability(Q));
    float bothWet = smoothstep(.01, .12, min(c.a, nb.a));
    float fresh = max(c.a, nb.a) - paperWet;

    // 1. pigment softens: quickly in fresh water, slowly once it has settled
    change.rgb += min(.12, diffuse + diffuseFresh * max(fresh, 0.)) * bothWet * k * (nb.rgb - c.rgb);

    // 2. fresh water pushes outward and carries pigment with it (upwind). The push
    //    fades as the stroke settles, so no hard ring dries at its edge
    float push = burst * kp * smoothstep(.05 / reach, .16 / reach, fresh);
    change.rgb += min(.07, push * max(nb.a - c.a, 0.)) * nb.rgb - min(.07, push * max(c.a - nb.a, 0.)) * c.rgb;

    // 3. water spreads, slowly where the paper is dry
    change.a += min(.24, mix(dryWick, waterSpread, bothWet) * kp) * (nb.a - c.a); // past .25 the water would slosh
  }
  // 4. extra water soaks in, but the sheet never dries below its own wetness
  c += change; c.a = max(paperWet, c.a - evaporation);

  if (mode == 1) {
    // the footprint: a soft tuft, round when slow and long when fast, stamped along the path
    float r = rad * (.75 + .35 * fbm(P * .08)), rho = 9., tip = 0.;
    vec2 side = vec2(-dir.y, dir.x);
    for (int i = 0; i < ${DABS}; i++) {
      if (i >= dabCount) break;
      vec2 q = P - dabs[i]; float x = dot(q, dir) / len, y = dot(q, side) / max(r, 1.), d = length(vec2(x, y));
      if (d < rho) { rho = d; tip = smoothstep(.25, -1., x); }
    }
    rho *= 1. + .35 * (fbm(P * .05 + 3.1) - .5);              // never a clean circle
    float tuft = 1. - smoothstep(.78, 1., rho);
    // water reaches past the bristles, in lobes, so color has somewhere to run
    float halo = rho * (1. + .7 * (fbm(P * .035 + 11.) - .5));
    halo = (1. - smoothstep(.6, .9 + .85 * reach, halo)) * (.55 + .45 * (1. - smoothstep(0., .9, rho)));
    // bristles hold pigment at the edge of the tuft and in clumps. Where the brush
    // crosses water it already laid there is no edge to form, so color just bleeds in
    float laid = smoothstep(paperWet + .03, paperWet + .16, c.a);
    float edge = mix(1., .55 + .6 * smoothstep(.1, 1., rho), rim * (1. - laid));
    float bristle = .35 + 1.3 * smoothstep(.3, .75, fbm(P * .22 + 7.));
    float gap = smoothstep(dryness * .75, dryness * .75 + .25, fbm(P * .3 + 3.));
    float touching = tuft * mix(1., gap, dryness);
    c.a = max(c.a, max(paperWet, .15) + max(touching, .75 * halo) * water * .3 * (1. - .35 * tip));
    c.rgb += pigment * touching * load * bristle * edge * (.7 + .6 * tip) * .04;
  } else if (mode == 2) {
    float r = rad * (.75 + .35 * fbm(P * .08)); vec2 ab = washB - washA;
    float t = clamp(dot(P - washA, ab) / max(dot(ab, ab), 1e-6), 0., 1.);
    float pool = 1. - smoothstep(r * .45, r, length(P - washA - ab * t));
    c.a = max(c.a, max(paperWet, .15) + pool * water * .3);
    c.rgb += pigment * pool * load * (.35 + 1.3 * smoothstep(.3, .75, fbm(P * .22 + 7.))) * .04;
  }
  o = c;
}`;

  // Light passes through the pigment, bounces off the paper and passes through again.
  var DRAW = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D sheet; uniform vec3 paper;
uniform float grain, grainSize, wetStain, paperWet, textFade;
${NOISE}
void main() {
  vec4 c = texture(sheet, uv);
  vec2 F = gl_FragCoord.xy / grainSize;
  float tooth = n(F * .6) * .5 + n(F * 1.4) * .3 + n(F * .25) * .2;
  vec3 ground = paper * (.988 + .012 * tooth) - .007 * fiberField(F * .8);
  float granulation = 1. - grain * .5 + grain * (1. - tooth); // pigment settles in the valleys
  float fade = mix(1., .2 + .8 * smoothstep(.4, .66, uv.x), textFade);
  vec3 col = ground * exp(-c.rgb * granulation * fade);
  col *= 1. - wetStain * clamp((c.a - max(paperWet, .02)) * 4., 0., 1.);
  o = vec4(col, 1.);
}`;

  // ---------------------------------------------------------------- color

  function rgb(hex) {
    var s = String(hex).replace('#', '');
    if (s.length === 3) s = s.replace(/./g, '$&$&');
    if (!/^[0-9a-f]{6}$/i.test(s)) throw new Error('wet-on-wet: colors are hex, like #d63a17. Got ' + hex);
    return [0, 2, 4].map(function (i) { return parseInt(s.slice(i, i + 2), 16) / 255; });
  }
  // pigment is stored as absorbance: how much light it takes away from white paper
  function absorb(c) { return c.map(function (v) { return -Math.log(Math.max(v, 0.02)); }); }

  // ---------------------------------------------------------------- one sheet of paper

  function create(canvas, options) {
    if (canvas.__wetOnWet) canvas.__wetOnWet.destroy();
    var cfg = Object.assign({}, DEFAULTS, options);
    var target = cfg.target || canvas.parentElement || canvas;
    var calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;

    function program(fragment) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]].forEach(function (s) {
        var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(p, sh); gl.deleteShader(sh);
      });
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.warn('wet-on-wet: ' + gl.getAttachedShaders(p).map(function (s) { return gl.getShaderInfoLog(s); }).join('\n'));
        return null;
      }
      var at = {}, count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < count; i++) {
        var name = gl.getActiveUniform(p, i).name; at[name.replace('[0]', '')] = gl.getUniformLocation(p, name);
      }
      return { p: p, at: at };
    }
    var sim = program(SIMULATE), view = program(DRAW);
    if (!sim || !view) return null;
    var triangle = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    var inks, tints, paper;
    function mixColors() {
      var colors = cfg.palette.map(rgb);
      if (!colors.length) throw new Error('wet-on-wet: the palette needs at least one color');
      paper = rgb(cfg.paper);
      inks = colors.map(absorb);
      tints = colors.map(function (c) { return absorb(c.map(function (v) { return 1 - (1 - v) * 0.18; })); });
    }
    mixColors();

    // ---- the sheet: two textures, read one and write the other
    var W = 0, H = 0, tex = [], fbo = [], cur = 0;
    function wipe() {
      fbo.forEach(function (f) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, cfg.paperWet); gl.clear(gl.COLOR_BUFFER_BIT); });
    }
    function stretchTo(w, h) { // new size, same painting
      var oldTex = tex, oldFbo = fbo, from = cur, ow = W, oh = H;
      W = w; H = h; tex = []; fbo = []; cur = 0;
      for (var i = 0; i < 2; i++) {
        var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        tex.push(t); fbo.push(f);
      }
      wipe();
      if (oldFbo.length) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, oldFbo[from]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo[0]);
        gl.blitFramebuffer(0, 0, ow, oh, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      }
      oldTex.forEach(function (t) { gl.deleteTexture(t); }); oldFbo.forEach(function (f) { gl.deleteFramebuffer(f); });
    }

    var SIM_SETTINGS = ['paperWet', 'evaporation', 'burst', 'waterSpread', 'dryWick', 'diffuse', 'diffuseFresh', 'fingers', 'fingerSize', 'fibers'];
    var VIEW_SETTINGS = ['grain', 'grainSize', 'wetStain', 'paperWet', 'textFade'];

    // one step of water and pigment, with the brush touching the paper if there is one
    function step(b) {
      var at = sim.at;
      gl.useProgram(sim.p);
      gl.uniform2f(at.res, W, H);
      SIM_SETTINGS.forEach(function (k) { gl.uniform1f(at[k], cfg[k]); });
      gl.uniform1f(at.reach, Math.max(0.2, cfg.reach));
      gl.uniform1i(at.mode, b ? (b.dabs ? 1 : 2) : 0);
      if (b) {
        gl.uniform1f(at.rad, b.rad); gl.uniform1f(at.load, b.load); gl.uniform1f(at.water, b.water); gl.uniform3fv(at.pigment, b.pigment);
        if (b.dabs) {
          gl.uniform2fv(at.dabs, b.dabs); gl.uniform1i(at.dabCount, b.count); gl.uniform2fv(at.dir, b.dir);
          gl.uniform1f(at.len, b.len); gl.uniform1f(at.dryness, b.dryness); gl.uniform1f(at.rim, b.rim);
        } else { gl.uniform2fv(at.washA, b.from); gl.uniform2fv(at.washB, b.to); }
      }
      gl.uniform1i(at.sheet, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[cur]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[1 - cur]); gl.viewport(0, 0, W, H);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      cur = 1 - cur;
    }
    function draw() {
      gl.useProgram(view.p);
      VIEW_SETTINGS.forEach(function (k) { gl.uniform1f(view.at[k], cfg[k]); });
      gl.uniform3fv(view.at.paper, paper);
      gl.uniform1i(view.at.sheet, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[cur]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // ---- opening washes: broad, pale pools that keep spreading
    var pools = [], age = 0;
    function planWashes() {
      age = 0;
      pools = cfg.washes > 0 ? [[.70, .72, .34, .55], [.92, .82, .30, .5], [.86, .34, .36, .5], [.62, .22, .26, .45], [1, .10, .28, .45], [.54, .55, .22, .35]]
        .map(function (w, i) { return { x: w[0] * W, y: w[1] * H, r: w[2] * H, strength: w[3], at: i * 0.3, angle: Math.random() * 6.283, pigment: tints[i % tints.length] }; }) : [];
    }
    function layWashes(dt) {
      age += dt;
      pools = pools.filter(function (w) {
        if (age < w.at) return true;
        for (var i = 0; i < 3; i++) {
          var a = w.angle + i * 2.1, dx = Math.cos(a) * w.r * .45, dy = Math.sin(a) * w.r * .45;
          step({ from: [w.x - dx, w.y - dy], to: [w.x + dx, w.y + dy], pigment: w.pigment, rad: w.r * (.75 - .15 * i), load: w.strength * 6 * cfg.washes, water: 1 });
        }
        return false;
      });
    }

    // ---- the brush. Speed is measured in time: slow is wide, wet and full of pigment; fast is
    // thin, dry and streaky. Resting bleeds into a pool, a flick tapers off, and the brush
    // runs down over a long stroke and refills when idle.
    var prev = null, last = null, lastT = 0, travel = 0, vel = [0, 0], dir = [1, 0], speed = 0, flick = 0, reservoir = 1, hue = 0, wave = 0;

    function color() { // rotate through the palette, mixing neighbors
      var f = (hue % 1) * inks.length, i = Math.floor(f), A = inks[i], B = inks[(i + 1) % inks.length];
      return A.map(function (v, j) { return v + (B[j] - v) * (f - i); });
    }
    function lay(p0, p1, rad, len, load, water, dryness, resting) {
      var d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      var count = Math.max(1, Math.min(DABS, Math.ceil(d / Math.max(1, len * .35)))), dabs = new Float32Array(DABS * 2);
      for (var i = 0; i < count; i++) {
        var t = (i + 1) / count; dabs[2 * i] = p0[0] + (p1[0] - p0[0]) * t; dabs[2 * i + 1] = p0[1] + (p1[1] - p0[1]) * t;
      }
      step({ dabs: dabs, count: count, dir: dir, len: Math.max(len, d / count * 1.4), rad: rad, load: load, water: water, dryness: dryness,
        rim: resting ? 0 : cfg.edgePigment, pigment: color() });
    }
    // move the brush to a point, in CSS pixels from the canvas's top left corner
    function brush(x, y) {
      var p = [x / canvas.clientWidth * W, (1 - y / canvas.clientHeight) * H], now = performance.now();
      wake(4000);
      if (!prev || now - lastT > 600) { prev = p; travel = 0; lastT = now; speed = 0; reservoir = 1; return; }
      var dt = Math.max(4, Math.min(60, now - lastT)), d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      if (d < 1) return;
      lastT = now; vel = [p[0] - prev[0], p[1] - prev[1]]; dir = [vel[0] / d, vel[1] / d];
      speed = speed * .6 + (d / dt) * .4;
      var v = Math.min(1, speed / (H * .005)), thin = cfg.speedThin;
      travel += d; hue += d / (W * 1.6); wave += d / (H * .5);
      var pressed = Math.min(1, travel / (H * .1));
      var rad = H * cfg.brushSize * (.45 + .55 * pressed) * (1 + .4 * thin * (1 - v)) * (1 - .85 * thin * v);
      // pigment comes in waves; between them the brush is mostly water, which opens up the color beneath
      var release = .15 + .85 * Math.max(0, Math.sin(wave));
      var load = cfg.brushPigment * release * reservoir * (.5 + .5 * (1 - v)) * Math.max(.6, Math.sqrt(Math.min(2.2, dt / 16)));
      lay(prev, p, rad, rad * (1 + .5 * v), load, cfg.brushWater * (.6 + .4 * (1 - v)), .6 * v);
      reservoir = Math.max(.55, reservoir - d / (W * 6));
      prev = last = p; flick = v > .45 ? 8 : 0;
    }
    function lift() { prev = null; }

    function settleBrush(dt) {
      reservoir = Math.min(1, reservoir + dt * .5);
      var idle = performance.now() - lastT, size = H * cfg.brushSize;
      if (!last || idle < 90) return;
      if (flick > 0) { // the stroke tapers off in the direction of travel
        var k = flick / 8, p = [last[0] + vel[0] * .7, last[1] + vel[1] * .7];
        lay(last, p, size * .4 * k, size * k, cfg.brushPigment * .42 * k * reservoir, cfg.brushWater * .5 * k, .8);
        vel = [vel[0] * .75, vel[1] * .75]; last = p; flick--;
      } else if (prev && idle < 1600) { // resting: the brush keeps bleeding around its tip
        lay(last, [last[0] + dir[0] * .6, last[1] + dir[1] * .6], size * .6, size * .7, cfg.brushPigment * .13 * reservoir, cfg.brushWater * .35, 0, true);
        reservoir = Math.max(.55, reservoir - dt * .1);
      }
    }

    // ---- pointer. With reduced motion, the sheet only moves while someone presses to paint.
    function onMove(e) {
      if (e.pointerType === 'touch' && !cfg.touch) return;
      if (calm && !e.buttons) { lift(); return; }
      var r = canvas.getBoundingClientRect(); brush(e.clientX - r.left, e.clientY - r.top);
    }
    function onDown(e) { if (e.pointerType === 'touch') { lift(); onMove(e); } }
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerdown', onDown);
    target.addEventListener('pointerleave', lift);
    var touchAction = target.style.touchAction;
    if (cfg.touch) target.style.touchAction = 'none';

    // ---- the clock. It stops when the canvas is off screen or the tab is hidden.
    var raf = 0, onScreen = true, then = 0, awakeUntil = 0;
    function frame(now) {
      raf = 0;
      var dt = Math.max(0, Math.min(.05, (now - then) / 1000)); then = now;
      layWashes(dt); settleBrush(dt);
      step(); step(); draw();
      run();
    }
    function run() {
      var go = onScreen && !document.hidden && (!calm || performance.now() < awakeUntil);
      if (go && !raf) raf = requestAnimationFrame(frame);
      if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    function start() { then = performance.now(); run(); }
    function wake(ms) { if (calm) { awakeUntil = performance.now() + ms; if (!raf) start(); } }

    function resize() {
      var ratio = Math.min(root.devicePixelRatio || 1, 1.5), first = !W;
      var w = Math.max(2, Math.round(canvas.clientWidth * ratio * .5)), h = Math.max(2, Math.round(canvas.clientHeight * ratio * .5));
      canvas.width = canvas.clientWidth * ratio; canvas.height = canvas.clientHeight * ratio;
      if (w !== W || h !== H) { stretchTo(w, h); prev = last = null; }
      if (first) begin();
      draw();
    }
    function begin() {
      planWashes();
      if (calm && pools.length) { while (pools.length) layWashes(1 / 30); for (var i = 0; i < 400; i++) step(); }
    }
    resize();

    var watchSize = new ResizeObserver(resize); watchSize.observe(canvas);
    var watchView = new IntersectionObserver(function (es) { onScreen = es[es.length - 1].isIntersecting; start(); }); watchView.observe(canvas);
    document.addEventListener('visibilitychange', start);
    start();

    return (canvas.__wetOnWet = {
      canvas: canvas,
      /** A copy of the current settings. */
      get: function () { return Object.assign({}, cfg, { palette: cfg.palette.slice() }); },
      /** Change settings while the paint is still wet. */
      set: function (o) { Object.assign(cfg, o); if (o.palette || o.paper) mixColors(); wake(1000); },
      /** Start a new sheet. */
      clear: function () { wipe(); prev = last = null; flick = 0; hue = wave = 0; reservoir = 1; begin(); draw(); },
      /** Move the brush from code, in CSS pixels from the canvas's top left corner. */
      brush: brush,
      /** Take the brush off the paper. */
      lift: lift,
      /** The painting as a PNG data URL. */
      toDataURL: function () { draw(); return canvas.toDataURL('image/png'); },
      destroy: function () {
        cancelAnimationFrame(raf); onScreen = false;
        watchSize.disconnect(); watchView.disconnect(); document.removeEventListener('visibilitychange', start);
        target.removeEventListener('pointermove', onMove); target.removeEventListener('pointerdown', onDown); target.removeEventListener('pointerleave', lift);
        target.style.touchAction = touchAction;
        tex.forEach(function (t) { gl.deleteTexture(t); }); fbo.forEach(function (f) { gl.deleteFramebuffer(f); });
        gl.deleteBuffer(triangle); gl.deleteProgram(sim.p); gl.deleteProgram(view.p);
        delete canvas.__wetOnWet;
      }
    });
  }

  // ---------------------------------------------------------------- <canvas data-wet-on-wet>
  // The attribute can be empty, a preset name, or settings as JSON.
  function fromAttribute(canvas) {
    var v = canvas.getAttribute('data-wet-on-wet').trim();
    if (!v) return {};
    if (v[0] === '{') return JSON.parse(v);
    if (!PRESETS[v]) console.warn('wet-on-wet: no preset called "' + v + '"');
    return PRESETS[v];
  }
  function start() { document.querySelectorAll('canvas[data-wet-on-wet]').forEach(function (c) { if (!c.__wetOnWet) create(c, fromAttribute(c)); }); }

  root.WetOnWet = { create: create, defaults: DEFAULTS, presets: PRESETS, version: '1.0.0' };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
