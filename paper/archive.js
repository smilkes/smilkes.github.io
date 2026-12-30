/* The archive: study cards filed in a steel card tray, modelled after photographs of a real one. Plain WebGL2, no library.
   Pull a card out, turn it over for what the study did, drag it down to file it again.
   The <p class="punch">s stay for screen readers, and are what shows if WebGL2 is missing. */
(() => {
const still = matchMedia('(prefers-reduced-motion: reduce)');

/* rows top to bottom: 12 11 0 1 2 3 4 5 6 7 8 9 */
const ROW = {12:0, 11:1, 0:2, 1:3, 2:4, 3:5, 4:6, 5:7, 6:8, 7:9, 8:10, 9:11};
function punches(ch) {
  ch = ch.toUpperCase();
  const at = (s) => s.indexOf(ch);
  if (ch === ' ') return [];
  if (at('ABCDEFGHI') >= 0) return [12, at('ABCDEFGHI') + 1];
  if (at('JKLMNOPQR') >= 0) return [11, at('JKLMNOPQR') + 1];
  if (at('STUVWXYZ') >= 0) return [0, at('STUVWXYZ') + 2];
  if (at('0123456789') >= 0) return [+ch];
  return {'.':[12,8,3], ',':[0,8,3], '-':[11], "'":[8,5], '?':[0,8,7]}[ch] || [];
}

/* The letters are real: typed on a 1971 Hermes 3000 and cut out of a scan (paper/archive-type.png).
   16 per row, 96 x 128 each, baseline at 88; one typewriter step is 70 px of the scan. Common letters come in several strikes. */
const TYPED = "\"()+,-.00011234566789?ABCDEEEEFGHHHHIJKLMNOOOOPQRRSTTUUVWXYZaabccdeeeeeeefghhijklmmmnoooooppqrrrrsssttuuvwxyz\u00b7\u2192\ue041\ue041\ue041\ue041\ue041\ue041\ue041\ue042\ue042\ue043\ue044\ue044\ue044\ue045\ue045\ue045\ue045\ue045\ue045\ue045\ue046\ue046\ue047\ue047\ue048\ue049\ue049\ue049\ue049\ue04c\ue04c\ue04c\ue04c\ue04d\ue04d\ue04d\ue04e\ue04e\ue04e\ue04e\ue04f\ue04f\ue04f\ue04f\ue04f\ue050\ue050\ue052\ue052\ue052\ue052\ue053\ue053\ue053\ue053\ue053\ue053\ue053\ue053\ue053\ue054\ue054\ue054\ue054\ue054\ue055\ue059";
const sheet = new Image(), inks = {};
const TEL = .5, telegraph = (c, t, size, x, y, color) => [...t.toUpperCase()].forEach((ch, j) => {
  const own = String.fromCharCode(0xE000 + ch.charCodeAt(0)), has = TYPED.includes(own);
  strike(c, has ? own : ch, x + (j + .5) * size * TEL, y, has ? size * 1.12 : size * .95, color, (j * .37) % 1);
});
const EM = .6;                                       // one step, per px of type size
function strike(c, ch, x, y, size, color, pick = 0) {    // x is the middle of the letter, y the baseline
  if (ch === ':') { strike(c, '.', x, y, size, color, pick); strike(c, '.', x, y - size * .33, size, color, pick); return; }      // the sample has no colon: two full stops
  if (ch === ';') { strike(c, ',', x, y, size, color, pick); strike(c, '.', x, y - size * .33, size, color, pick); return; }
  if (/[–—]/.test(ch)) ch = '-';
  if (ch === '$') { strike(c, 'S', x, y, size * .94, color, pick); c.save(); c.strokeStyle = color; c.lineWidth = size * .06; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - size * .7); c.lineTo(x, y + size * .1); c.stroke(); c.restore(); return; }      // nor a dollar sign: an S struck through
  if (/[‘’']/.test(ch)) { strike(c, ',', x, y - size * .5, size, color, pick); return; }                                          // and an apostrophe is a comma, higher up
  ch = ch.replace(/[“”]/, '"').replace(/[‘’]/, ',').replace(/[–—]/, '-');
  const first = TYPED.indexOf(ch); if (first < 0) return;
  const i = first + Math.floor(pick * (TYPED.lastIndexOf(ch) - first + 1)), k = size * EM / 70;
  let s = inks[color];
  if (!s) {
    s = inks[color] = document.createElement('canvas'); s.width = sheet.width; s.height = sheet.height;
    const g = s.getContext('2d'); g.drawImage(sheet, 0, 0); g.globalCompositeOperation = 'source-in';
    g.fillStyle = color; g.fillRect(0, 0, s.width, s.height);
  }
  c.imageSmoothingQuality = 'high';
  c.drawImage(s, i % 16 * 96, Math.floor(i / 16) * 128, 96, 128, x - 48 * k, y - 88 * k, 96 * k, 128 * k);
}


const LIGHT = `
uniform highp sampler2DShadow shade; uniform mat4 LVP; uniform vec3 Ld, eye;
float lit(vec3 p, vec3 n, float r){                       // soft shadow
  vec4 q = LVP * vec4(p + n * .05, 1.); vec3 u = q.xyz * .5 + .5; float s = 0.;
  float t0 = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283;
  for (int i = 0; i < 11; i++) { float f = sqrt((float(i) + .5) / 11.), t = float(i) * 2.39996 + t0; s += texture(shade, vec3(u.xy + f * r * vec2(cos(t), sin(t)), u.z - .0012)); }
  return s / 11.;
}
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); } vec3 out_(vec3 c){ return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
`;
/* the tray and the packed cards */
const VS1 = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 m;
uniform mat4 VP; out vec3 P, N; out vec3 M; void main(){ P = p; N = n; M = m; gl_Position = VP * vec4(p, 1.); }`;
const FS1 = `#version 300 es
precision highp float; in vec3 P, N, M; out vec4 o; uniform float ground, len;
${LIGHT}
float h1(float x){ return fract(sin(x * 91.17) * 43758.5453); }
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  if (ground > .5) {                                      // what the tray throws on the page: only shadow, no floor
    vec2 e = max(abs(vec2(P.x, P.z + len * .5)) - vec2(4.12, len * .5 + .2), 0.); float d = length(e); if (d > 3.4) discard;
    float a = max(.30 * (1. - lit(P, vec3(0,1,0), .02)) * smoothstep(3.4, .6, d), .42 * exp(-d * 3.2));
    o = vec4(vec3(.17, .14, .1) * a, a); return;
  }
  vec3 n = normalize(N), v = normalize(eye - P), h = normalize(Ld + v); if (dot(n, v) < 0.) n = -n;
  float s = lit(P, n, .0035), df = max(dot(n, Ld), 0.) * s, sky = n.y * .5 + .5, sp = 0.; vec3 c;
  float in_ = step(abs(P.x), 4.) * step(P.z, -.1) * step(-len, P.z), ao = mix(1., mix(.34, 1., smoothstep(0., 3.1, P.y)), in_);
  if (M.x < .5) {                                         // blue-grey enamel on steel
    float big = vn(P * 1.3), fine = vn(P * 38.), w = M.y * M.y * smoothstep(.5, .95, vn(P * 1.7 + 4.) * .55 + vn(P * vec3(7., 11., 5.)) * .3 + vn(P * 30.) * .3);
    c = lin(vec3(.318, .364, .392) * (.93 + .11 * big + .05 * fine));
    vec3 q = vec3(P.x + P.y * .6, P.z + P.y * .3, 0.);
    float scr = smoothstep(.972, .995, vn(vec3(q.x * .9 + q.y * .5, q.y * 34. - q.x * 19., 3.))) * smoothstep(.55, .8, vn(P * .9 + 7.)); c = mix(c, lin(vec3(.62, .66, .67)), scr * .5);
    c = mix(c, lin(vn(P * 5. + 3.) < .36 ? vec3(.43, .29, .21) : vec3(.60, .63, .64)), w * .7);
    sp = pow(max(dot(n, h), 0.), 34.) * .2 * s + pow(1. - max(dot(n, v), 0.), 4.) * .05;
  } else if (M.x < 1.5) {                                 // edges of hundreds of cards
    float u = M.y * 105., k = h1(floor(u)), g = fract(u), aa = clamp(1.1 - fwidth(u) * .75, 0., 1.);
    float band = vn(vec3(M.y * 9., M.z * .12, 1.)) * .6 + vn(vec3(M.y * 26., M.z * .3, 5.)) * .4;
    c = lin(vec3(.925, .868, .755)); c *= .84 + .3 * band; c *= mix(1., (.8 + .3 * k) * (1. - .42 * smoothstep(.72, 1., g)), aa);
    c *= mix(vec3(1.), vec3(1.03, .95, .84), smoothstep(.45, .85, vn(vec3(M.y * .8, M.z * .7, 9.))));
  } else if (M.x < 2.5) c = lin(vec3(.09, .105, .115));
  else { o = vec4(.95, .95, .93, 1.); return; }
  c = c * ao * (mix(.34, .62, sky) + .62 * df) + sp;
  o = vec4(out_(c), 1.);
}`;
/* one card, or anything flat with a picture on it */
const VS2 = `#version 300 es
layout(location=0) in vec2 a; uniform mat4 VP; uniform vec3 O, X, Y; uniform vec2 size; uniform float bend, curl, off; out vec2 uv; out vec3 P, N;
vec3 at(vec2 u){ float q = u.x * 2. - 1.; vec3 Z = cross(X, -Y); return O + X * (u.x - .5) * size.x + Y * u.y * size.y + Z * (bend * q * abs(q) + curl * q * q); }
void main(){ uv = a; P = at(a); N = normalize(cross(at(a + vec2(.01, 0)) - P, P - at(a + vec2(0, .01)))); P += N * off; gl_Position = VP * vec4(P, 1.); }`;
const FS2 = `#version 300 es
precision highp float; in vec2 uv; in vec3 P, N; out vec4 o; uniform sampler2D front, back, mask; uniform float flat_, aoV, two, side; uniform vec3 face;
${LIGHT}
void main(){
  if (flat_ < .001 && P.y < .06) discard;                // the bottom of the tray
  float m = texture(mask, uv).r; m = clamp((m - .5) / max(fwidth(m), .02) + .5, 0., 1.); if (m < .02) discard;
  vec3 n = normalize(N); bool f = dot(n, eye - P) > 0.; if (side * (f ? 1. : -1.) < 0.) discard; if (!f) n = -n;
  vec3 c = lin(f || two < .5 ? texture(front, uv).rgb : texture(back, vec2(1. - uv.x, uv.y)).rgb);
  float s = lit(P, n, .003), l = mix(.42, .60, n.y * .5 + .5) + .58 * max(dot(n, Ld), 0.) * s;
  l *= 1. - .3 * smoothstep(aoV - .09, aoV, uv.y);
  float h = .80 + .22 * max(dot(n, face), 0.) + .10 * dot(n, vec3(-.3, .3, 0.));      // in the hand: even light, enough shading to feel it turn
  o = vec4(out_(c * mix(l, h, flat_)), m);
}`;
const VSd = `#version 300 es
layout(location=0) in vec3 p; uniform mat4 VP; void main(){ gl_Position = VP * vec4(p, 1.); }`, FSd = `#version 300 es
precision mediump float; void main(){}`, FSc = `#version 300 es
precision highp float; in vec2 uv; in vec3 P; uniform sampler2D mask; void main(){ if (P.y < .06 || texture(mask, uv).r < .5) discard; }`;

/* the shadow of the card in your hand: soft around it, dark right behind it so the punched holes read */
const FSs = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 size; uniform float pad, k;
void main(){ vec2 p = abs(uv - .5) * size - (size * .5 - pad); float d = length(max(p, 0.)) + min(max(p.x, p.y), 0.);
  float a = k * max(.34 * pow(smoothstep(pad, -.2, d), 2.), .86 * smoothstep(-.12, -.3, d)); o = vec4(vec3(.09, .085, .08) * a, a); }`;

/* small vector and mesh kit. Units are inches: x right, y up, z toward you; the front of the tray is at z = 0 */
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const mixv = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
function rounded(pts, r, seg = 6, closed = false) {         // corners become arcs; third value: 1 where the metal is folded
  const out = [], n = pts.length;
  pts.forEach((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) { out.push([p[0], p[1], 0]); return; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(r, la * .49, lb * .49);
    const s = [p[0] + (a[0] - p[0]) / la * k, p[1] + (a[1] - p[1]) / la * k], e = [p[0] + (b[0] - p[0]) / lb * k, p[1] + (b[1] - p[1]) / lb * k];
    for (let j = 0; j <= seg; j++) { const t = j / seg, q = 1 - t; out.push([q * q * s[0] + 2 * q * t * p[0] + t * t * e[0], q * q * s[1] + 2 * q * t * p[1] + t * t * e[1], Math.sin(Math.PI * t)]); }
  });
  return out;
}
function mesh() {
  const v = [], tri = (a, b, c, na, nb, nc, ma, mb, mc) => v.push(...a, ...na, ...ma, ...b, ...nb, ...mb, ...c, ...nc, ...mc);
  const quad = (a, b, c, d, na, nb = na, nc = nb, nd = na, ma = [0,0,0], mb = ma, mc = mb, md = ma) => { tri(a, b, c, na, nb, nc, ma, mb, mc); tri(a, c, d, na, nc, nd, ma, mc, md); };
  const box = (x0, x1, y0, y1, z0, z1, wear = 0, mat = 0) => { const m = [mat, 0, 0], t = [mat, wear, 0];
    quad([x0,y1,z1], [x1,y1,z1], [x1,y1,z0], [x0,y1,z0], [0,1,0], undefined, undefined, undefined, t); quad([x0,y0,z1], [x1,y0,z1], [x1,y1,z1], [x0,y1,z1], [0,0,1], undefined, undefined, undefined, m); quad([x0,y0,z0], [x1,y0,z0], [x1,y1,z0], [x0,y1,z0], [0,0,-1], undefined, undefined, undefined, m);
    quad([x1,y0,z1], [x1,y0,z0], [x1,y1,z0], [x1,y1,z1], [1,0,0], undefined, undefined, undefined, m); quad([x0,y0,z1], [x0,y0,z0], [x0,y1,z0], [x0,y1,z1], [-1,0,0], undefined, undefined, undefined, m); };
  /* a sheet of metal bent along a path of [z, y], running from x0 to x1 */
  const bent = (path, th, x0, x1, r) => { const p = rounded(path, r), n = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const at = (i, s, x) => [x, p[i][1] + n[i][1] * s * th / 2, p[i][0] + n[i][0] * s * th / 2], nn = (i, s) => [0, n[i][1] * s, n[i][0] * s], m = (i) => [0, p[i][2], 0];
    for (let i = 0; i + 1 < p.length; i++) { for (const s of [1, -1]) quad(at(i, s, x0), at(i, s, x1), at(i + 1, s, x1), at(i + 1, s, x0), nn(i, s), nn(i, s), nn(i + 1, s), nn(i + 1, s), m(i), m(i), m(i + 1), m(i + 1));
      for (const [x, k] of [[x0, -1], [x1, 1]]) quad(at(i, 1, x), at(i, -1, x), at(i + 1, -1, x), at(i + 1, 1, x), [k, 0, 0], undefined, undefined, undefined, [0, .8, 0]); }
    const e = p.length - 1; quad(at(e, 1, x0), at(e, 1, x1), at(e, -1, x1), at(e, -1, x0), unit([0, p[e][1] - p[e-1][1], p[e][0] - p[e-1][0]]), undefined, undefined, undefined, [0, .8, 0]); };
  /* a flat plate cut to a convex outline, lying in the plane of eu and ev */
  const plate = (pts, o, eu, ev, th, wear = .9, mat = 0) => { const en = unit(cross(eu, ev)), to = (p, s) => add(add(add(o, eu, p[0]), ev, p[1]), en, s * th / 2), c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; for (const s of [1, -1]) tri(to(c, s), to(p, s), to(q, s), en.map(k => k * s), en.map(k => k * s), en.map(k => k * s), [mat,0,0], [mat,0,0], [mat,0,0]);
      const d = unit(add(eu.map(k => k * (q[1] - p[1])), ev, -(q[0] - p[0]))); if (th) quad(to(p, 1), to(q, 1), to(q, -1), to(p, -1), d, undefined, undefined, undefined, [mat, wear, 0]); }); };
  const tube = (pts, r) => { const ring = pts.map((p, i) => { const t = unit(add(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)], -1)), a = unit(cross(t, Math.abs(t[1]) > .9 ? [0, 0, 1] : [0, 1, 0])), b = cross(t, a); return Array.from({length: 13}, (_, j) => { const q = j / 12 * 2 * Math.PI, n = add(a.map(v => v * Math.cos(q)), b, Math.sin(q)); return [add(p, n, r), n]; }); });
    for (let i = 0; i + 1 < ring.length; i++) for (let j = 0; j < 12; j++) { const a = ring[i][j], b = ring[i][j+1], c = ring[i+1][j+1], d = ring[i+1][j]; quad(a[0], b[0], c[0], d[0], a[1], b[1], c[1], d[1], [0, .45, 0]); } };
  const disc = (o, eu, ev, a, b, mat) => plate(Array.from({length: 24}, (_, i) => [a * Math.cos(i / 24 * 2 * Math.PI), b * Math.sin(i / 24 * 2 * Math.PI)]), o, eu, ev, 0, 0, mat);
  return {v, tri, quad, box, bent, plate, tube, disc};
}
const CARD = 7.375, LEAN = 20 * Math.PI / 180, cL = Math.cos(LEAN), sL = Math.sin(LEAN), PACK = 3.12, FIRST = -1.12, HALF = 3.98;
/* the steel card tray, after photographs of a real one. gap: distance from one title card to the next, n: how many */
function tray(gap, n) {
  const g = mesh(), {quad, box, bent, plate, tube, disc} = g, zf = FIRST - gap * n - .04, L = -zf + 3.8, X = [1, 0, 0], Yv = [0, 1, 0], Zv = [0, 0, 1];
  box(-HALF, HALF, 0, .05, -L, -.05);
  for (const s of [-1, 1]) {                               // low sides with a hem along the top; the ends wrap round them
    box(Math.min(s * HALF, s * (HALF + .05)), Math.max(s * HALF, s * (HALF + .05)), 0, 2.42, -L + .02, -.1); box(Math.min(s * (HALF - .025), s * (HALF + .075)), Math.max(s * (HALF - .025), s * (HALF + .075)), 2.09, 2.44, -L + .1, -.3, .75);
    plate(rounded([[-.64, .02], [.04, .02], [.04, 3.5], [-.64, 3.5]], .1, 5, true), [s * (HALF + .1), 0, 0], Zv, Yv, .055);
    plate(rounded([[-L - .56, .02], [-L + .06, .02], [-L + .06, 3.5], [-L - .56, 3.5]], .1, 5, true), [s * (HALF + .1), 0, 0], Zv, Yv, .055);
  }
  bent([[0, .02], [0, 3.5], [-.58, 3.5], [-.58, 3.3], [-.92, 3.3], [-.92, .05]], .055, -HALF - .1, HALF + .1, .075);     // front: one sheet folded over, with a lower ledge behind
  /* back: a panel with a long hand slot, its top folded outward */
  const hw = 2.45, hh = .4, sy = 2.6, slot = (x) => { const a = Math.abs(x) - (hw - hh); return Math.abs(x) >= hw ? 0 : a > 0 ? Math.sqrt(Math.max(0, hh * hh - a * a)) : hh; }, xs = [];
  for (let i = 0; i <= 14; i++) xs.push(hw - hh + hh * Math.sin(i / 14 * Math.PI / 2)); const cols = [-HALF - .1, ...xs.map(x => -x).reverse(), ...xs, HALF + .1];
  for (let i = 0; i + 1 < cols.length; i++) { const a = cols[i], b = cols[i+1]; for (const s of [1, -1]) { const z = -L + s * .028, N = [0, 0, s];
      quad([a, .02, z], [b, .02, z], [b, sy - slot(b), z], [a, sy - slot(a), z], N); quad([a, sy + slot(a), z], [b, sy + slot(b), z], [b, 3.45, z], [a, 3.45, z], N); }
    if (Math.abs(a) < hw + .001 && Math.abs(b) < hw + .001) for (const s of [1, -1]) quad([a, sy + s * slot(a), -L + .028], [b, sy + s * slot(b), -L + .028], [b, sy + s * slot(b), -L - .028], [a, sy + s * slot(a), -L - .028], [0, -s, 0], undefined, undefined, undefined, [0, .7, 0]); }
  bent([[-L, 3.2], [-L, 3.5], [-L - .52, 3.5], [-L - .52, 3.0]], .056, -HALF - .1, HALF + .1, .085);
  for (const x of [-3.05, 3.05]) disc([x, 3.532, -L - .27], X, Zv, .17, .15, 2);
  disc([0, 1.35, -L + .031], X, Yv, .3, .15, 3);
  /* the rail the plate slides on, with its teeth */
  box(-.72, .72, .05, .16, -L + .1, FIRST); for (let z = -L + .3; z < zf + .4; z += .13) box(-.5, .5, .16, .215, z, z + .06, .9);
  /* the plate that holds the cards up, and the paddle you squeeze to move it */
  bent([[zf, .16], [zf - 3.6 * sL, .16 + 3.6 * cL], [zf - 3.6 * sL - .36, .2 + 3.6 * cL], [zf - 3.6 * sL - .4, .02 + 3.6 * cL]], .06, -3.8, 3.8, .07);
  const pl = 38 * Math.PI / 180, po = [0, .2, zf - 1.75], pv = [0, Math.cos(pl), -Math.sin(pl)];
  plate([[-.62, 0], [.62, 0], [.5, 1.55], [-.5, 1.55]], po, X, pv, .06); plate(rounded([[-.5, 1.5], [.5, 1.5], [.98, 1.82], [.98, 2.5], [.62, 2.92], [-.62, 2.92], [-.98, 2.5], [-.98, 1.82]], .1, 3, true), po, X, pv, .065);
  box(-.62, .62, .16, .42, zf - 1.95, zf - 1.6);
  /* the wire handle, lying forward over the edge */
  const hy = 3.53, W3 = 1.5, bend3 = [[-W3, hy - .1, -.3], [-W3, hy + .2, -.26], [-W3, hy + .24, .0], [-W3, hy + .1, .19], [W3, hy + .1, .19], [W3, hy + .24, .0], [W3, hy + .2, -.26], [W3, hy - .1, -.3]], path = [];
  bend3.forEach((p, i) => { if (!i || i === bend3.length - 1) return path.push(p); const a = bend3[i-1], b = bend3[i+1], la = Math.hypot(...add(p, a, -1)), lb = Math.hypot(...add(p, b, -1)), k = Math.min(.16, la * .48, lb * .48), s = add(p, unit(add(a, p, -1)), k), e = add(p, unit(add(b, p, -1)), k);
    for (let j = 0; j <= 6; j++) { const t = j / 6, q = 1 - t; path.push([0, 1, 2].map(c => q * q * s[c] + 2 * q * t * p[c] + t * t * e[c])); } });
  tube(path, .082); for (const x of [-W3, W3]) disc([x, 3.531, -.3], X, Zv, .17, .13, 2);
  /* the cards: thin packs, each a little off from the next, all leaning back */
  let q = 4711; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, at = (x, s, z) => [x, .08 + s * cL, z - s * sL];
  for (let i = 0; i < n; i++) { let z = FIRST - i * gap - .1; const stop = FIRST - (i + 1) * gap + .02;
    while (z > stop) { const t = Math.min(.035 + rnd() * .1, z - stop + .001), h = PACK + (rnd() - .5) * .035, dx = (rnd() - .5) * .035, a = -CARD / 2 + dx, b = CARD / 2 + dx, z1 = z - t, f = [0, sL, cL];
      quad(at(a, h, z), at(b, h, z), at(b, h, z1), at(a, h, z1), [0, 1, 0], undefined, undefined, undefined, [1, z, a], [1, z, b], [1, z1, b], [1, z1, a]);
      for (const [x, s] of [[a, -1], [b, 1]]) quad(at(x, 0, z), at(x, 0, z1), at(x, h, z1), at(x, h, z), [s, 0, 0], undefined, undefined, undefined, [1, z, 0], [1, z1, 0], [1, z1, h], [1, z, h]);
      quad(at(a, 0, z), at(b, 0, z), at(b, h, z), at(a, h, z), f, undefined, undefined, undefined, [1, z, a], [1, z, b], [1, z, b], [1, z, a]); z = z1; } }
  return {data: new Float32Array(g.v), L};
}

function setup(all) {
  /* the tray holds an index card and one project from each category, drawn at random; the index lists every project and can call any of them up */
  const kinds = [...new Set(all.map(p => p.dataset.tab))], from = document.referrer.split(/[?#]/)[0], came = all.find(p => new URL(p.dataset.href, location.href).pathname === (from && new URL(from).pathname) && !p.dataset.href.includes('#'));
  const toc = Object.assign(document.createElement('p'), {textContent: 'Pick one to pull out its card'}); Object.assign(toc.dataset, {name: 'All projects', tab: 'Index', side: 'Index', label: '', back: '', more: '', href: '#projects'});
  const draw = (k) => { const set = all.filter(p => p.dataset.tab === k); return set.includes(came) ? came : set[Math.floor(Math.random() * set.length)]; }, ps = [toc, ...kinds.map(draw)];
  const wordsOf = (p) => [...p.childNodes].flatMap(nd => nd.textContent.split(/(\s+)/).filter(Boolean).map(t => ({t, red: nd.nodeName === 'EM'}))), nameOf = (p) => p.dataset.name ? p.dataset.name.split(/(\s+)/).map(t => ({t})) : null;
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', {alpha:true, antialias:true, premultipliedAlpha:true});
  if (!gl) return;
  const program = (vs, fs) => { const pr = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(pr, s); }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr)); const u = {}; return {pr, u: (k) => u[k] ??= gl.getUniformLocation(pr, k)}; };
  const steel = program(VS1, FS1), flat = program(VS2, FS2), deep = program(VSd, FSd), deepC = program(VS2, FSc), under = program(VS2, FSs);
  const SH = 2048, shadeT = gl.createTexture(), shadeF = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, shadeT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SH, SH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadeF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadeT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const vaoT = gl.createVertexArray(), bufT = gl.createBuffer(), vaoG = gl.createVertexArray(), vaoC = gl.createVertexArray(); let count = 0, cardVerts = 0;
  const attr9 = () => [0, 1, 2].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); });
  gl.bindVertexArray(vaoT); gl.bindBuffer(gl.ARRAY_BUFFER, bufT); attr9();
  gl.bindVertexArray(vaoG); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); { const r = 40, f = [[-r,r],[r,r],[r,-r],[-r,r],[r,-r],[-r,-r]].flatMap(([x, z]) => [x, 0, z, 0, 1, 0, 0, 0, 0]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(f), gl.STATIC_DRAW); attr9(); }
  gl.bindVertexArray(vaoC); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); { const f = [], n = 56; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; f.push(a,0, b,0, b,1, a,0, b,1, a,1); } cardVerts = f.length / 2; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(f), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }

  /* page parts */
  const make = (tag, cls, props = {}) => Object.assign(document.createElement(tag), {className: cls, ...props});
  const box = make('div', 'drawer-stage'), away = make('div', 'drawer-away');
  const bar = make('p', 'drawer-bar'), tip = make('span', ''), putBack = make('button', 'drawer-back', {type:'button', textContent:'Put it back'});
  const verb = matchMedia('(hover: hover)').matches ? 'Click' : 'Tap';
  bar.append(tip, putBack);
  canvas.setAttribute('aria-hidden', 'true'); canvas.className = 'drawer-gl';
  all.at(-1).after(box, bar); box.append(canvas, away);
  const cards = ps.map((p, i) => {
    const btn = make('button', 'drawer-card', {type:'button'});
    const link = make('a', 'drawer-link', {href: p.dataset.href, textContent: p.dataset.more});
    const more = make('p', 'punch-sr', {textContent: p.dataset.label + '. ' + p.dataset.back});
    box.append(btn, link); if (i) box.append(more);
    return {p, i, toc: !i, words: wordsOf(p), name: nameOf(p), btn, link, more, sentence: p.textContent.trim(), peek: 0, over: false};
  });

  all.forEach(p => p.classList.add('punch-sr'));
  const list = make('div', 'drawer-toc'), rows_ = kinds.flatMap(k => all.filter(p => p.dataset.tab === k)); list.setAttribute('role', 'group'); list.setAttribute('aria-label', 'All projects'); box.append(list);
  rows_.forEach(p => { const b = make('button', '', {type:'button'}); b.setAttribute('aria-label', `${p.dataset.name}, ${p.dataset.tab}`); b.onclick = () => choose(p); list.append(b); });
  /* a whole category: its cards rise from their place in the tray together, overlapping, and one is picked from there */
  const groups = kinds.map((k, g) => { const set = rows_.filter(p => p.dataset.tab === k), b = make('button', 'is-kind', {type:'button'}); b.setAttribute('aria-label', set.length > 1 ? `Pull out all ${set.length} cards: ${k}` : `${k}: ${set[0].dataset.name}`); b.onclick = () => set.length > 1 ? spread(g, set) : choose(set[0]); list.append(b); return {b, at: rows_.indexOf(set[0]), n: set.length}; });
  const hand = make('div', 'drawer-fan'); hand.setAttribute('role', 'group'); box.append(hand); let fan = null;
  const snap = (p, i) => { let out_; drawCard({p, i, words: wordsOf(p), name: nameOf(p), sentence: p.textContent.trim(), link: {style: {}}, sink: (f, m) => { const g = f.getContext('2d'), mg = m.getContext('2d'), a = g.getImageData(0, 0, f.width, f.height), k = mg.getImageData(0, 0, f.width, f.height).data; for (let j = 0; j < k.length; j += 4) a.data[j+3] = k[j]; g.putImageData(a, 0, 0); out_ = f; }}); return out_; };
  function spread(g, set) {
    const n = set.length, k = SW < 600 ? .9 : .8, w = W * k, h = H * k, slot = project(onCard(g + 1, 0, top0() + tabIn)), low = `translate(${(slot[0] - w / 2).toFixed(1)}px,${(slot[1] - 6).toFixed(1)}px) scale(.62)`, dx = Math.max(0, SW - w - 12) / (n + 1), room = S - h - 14, dy = Math.min(room / (n - 1), h * .36), y0 = Math.max(4, (room - dy * (n - 1)) / 2);
    hand.setAttribute('aria-label', kinds[g]); want = -1; fan = {g, set, low};
    fan.bs = set.map((p, i) => { const b = make('button', '', {type:'button'}); b.setAttribute('aria-label', `Read ${p.dataset.name}: ${p.textContent.trim()}`); b.append(snap(p, g + 1 + i * 5)); Object.assign(b.style, {width: w + 'px', height: h + 'px', transform: low, transitionDelay: still.matches ? '0s' : .75 + i * .11 + 's'}); b.dataset.to = `translate(${(6 + dx * (i + 1)).toFixed(1)}px,${(y0 + dy * i).toFixed(1)}px) rotate(${[-1.3, .9, -.6, 1.2][i % 4]}deg)`; b.onclick = () => take(p, b); hand.append(b); return b; });
    void hand.offsetWidth; fan.bs.forEach(b => { b.style.transform = b.dataset.to; b.classList.add('is-up'); }); place(); wake(); fan.bs[0].focus({preventScroll:true}); setTimeout(() => fan && fan.bs.forEach(b => b.style.transitionDelay = '0s'), 1300);
  }
  function fold(keep) { if (!fan) return; const f = fan; fan = null; f.bs.forEach(b => { b.disabled = true; if (b === keep) return; b.style.transitionDelay = '0s'; b.style.transform = f.low; b.classList.remove('is-up'); setTimeout(() => b.remove(), still.matches ? 0 : 620); }); shadeKey = ''; }
  function take(p, b) { fold(b); b.style.zIndex = 9; b.style.transform = `translate(${heldLeft()}px,${heldTop()}px) scale(${W / parseFloat(b.style.width)})`; swap(p); const o = cards[1 + kinds.indexOf(p.dataset.tab)]; want = o.i; place(); setTimeout(() => { if (want === o.i) { out = o.i; t = 1; yaw = vel = goal = bend = 0; o.btn.focus({preventScroll:true}); } place(); wake(); setTimeout(() => b.remove(), 90); }, still.matches ? 0 : 560); }
  function choose(p) { const o = swap(p); pull(o.i); o.btn.focus({preventScroll:true}); }
  function swap(p) {                                    // file the index and bring this card out, swapping it into its category first if it is not in the tray
    const o = cards[1 + kinds.indexOf(p.dataset.tab)];
    if (o.p !== p) { Object.assign(o, {p, words: wordsOf(p), name: nameOf(p), sentence: p.textContent.trim()}); o.link.href = p.dataset.href; o.link.textContent = p.dataset.more; o.more.textContent = p.dataset.label + '. ' + p.dataset.back; drawCard(o); shadeKey = ''; }
    return o;
  }
  /* the hint that a card has a back: a see-through copy of it swinging on its upright axis, and an arrow going round */
  let W, H, S, TH, dpr, L;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  
  function texture(cv, old) {
    const t = old || gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  }
  function face(w, h, k = ps.length > 4 ? 1.15 : 1.4) {
    const cv = document.createElement('canvas'), s = Math.min(dpr * k, 4096 / Math.max(w, h));
    cv.width = Math.round(w * s); cv.height = Math.round(h * s);
    const c = cv.getContext('2d'); c.scale(cv.width / w, cv.height / h); return [cv, c];
  }
  function stock(c, seed, base, W, H) {                   // card stock: grey-white front, rougher tan back, fibres and flecks
    let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    for (let i = 0, n = W * H / 28; i < n; i++) {
      const x = rnd() * W, y = rnd() * H, a = rnd() * 6.3, l = 1.5 + rnd() * 5;
      c.strokeStyle = rnd() < .5 ? 'rgba(96,82,60,.085)' : 'rgba(255,254,250,.28)';
      c.lineWidth = .5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
    }
    c.fillStyle = 'rgba(70,52,34,.32)';
    for (let i = 0; i < W * H / 9000; i++) c.fillRect(rnd() * W, rnd() * H, .6 + rnd(), .6 + rnd() * .8);
  }
  function lines(list, max, cw) {
    const out = [[]]; let w = 0;
    for (const o of list) {
      const m = o.t.length * cw;
      if (w + m > max && o.t.trim()) { out.push([]); w = 0; }
      if (!o.t.trim() && !out.at(-1).length) continue;
      out.at(-1).push({...o, x:w}); w += m;
    }
    return out;
  }
  function setText(c, list, size, x, y, max, ink, red) {             // one letter at a time, never quite even. No c: only measure
    const cw = size * EM, n = lines(list, max, cw).length; let m = max, k = 11;
    while (m > 60 && lines(list, m - 6, cw).length === n) m -= 6;     // balance the lines
    const out = lines(list, m, cw), lh = size * 1.3, rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
    if (c) out.forEach((ln, i) => ln.forEach(o => [...o.t].forEach((ch, j) => {
      c.globalAlpha = .9 + rnd() * .1;
      strike(c, ch, x + o.x + (j + .5) * cw + (rnd() - .5) * size * .02, y + size * .72 + i * lh + (rnd() - .5) * size * .02, size * 1.12, o.red ? red : ink, rnd());
    })));
    if (c) c.globalAlpha = 1;
    return y + out.length * lh;
  }
  const type = (c, t, size, x, y, color) => [...t].forEach((ch, j) => strike(c, ch, x + (j + .5) * size * EM, y, size, color, (j * .37) % 1));
  /* two gaps in the grid, where the column numbers are printed: above the 0s and above the 9s */
  const rowY = (d) => (ROW[d] + .5 + (L.count ? (ROW[d] > 1) * .55 + (ROW[d] > 10) * .55 : 0)) * L.rp;
  const cell = (i) => ({x: L.pad + (i + .5) * L.cp, y: L.top});


  const INK = '#1d1b1a', things = {};
  let RED = '#c2452d';
  const keep = (key, w, h, front, back, mask) => { const o = things[key] || {};
    things[key] = {w, h, front: texture(front, o.front), back: back ? texture(back, o.back) : null, mask: texture(mask, o.mask)}; };

  const outline = (g, w, h, k) => { const r = h * .045; g.beginPath(); g.moveTo(k * .58, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.lineTo(0, k); g.closePath(); };      // cut corner, the other three rounded
  function turn(g) {                                        // a very small FLIP up the edge, with its arrow in the corner
    const z = L.side, col = '#6b6761'; g.save(); g.translate(W - L.pad * .42, H - z * 1.5); g.rotate(-Math.PI / 2); type(g, 'FLIP', z, z * 1.5, z * .28, col);
    g.strokeStyle = col; g.lineWidth = Math.max(.9, z * .09); g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(z * .4, 0, z * .46, Math.PI * .75, Math.PI * 2.1); const x = z * .84, y = z * .14; g.moveTo(x - z * .32, y - z * .08); g.lineTo(x, y); g.lineTo(x + z * .2, y - z * .28); g.stroke(); g.restore();
  }
  function drawCard(o) {
    const {p, words, link, sentence} = o, total = 80, grey = '#6b6761';
    if (o.toc) return drawIndex(o);
    const text = sentence.length > total ? sentence.slice(0, sentence.lastIndexOf(' ', total)) : sentence;
    const [fc, f] = face(W, H), [bc, b] = face(W, H), [mc, m] = face(W, H);
    stock(f, 7 + o.i, '#efebe1', W, H); stock(b, 91 + o.i, '#eee3cd', W, H);
    if (o.name) setText(f, o.name, L.size, L.pad, L.y0, W - 2 * L.pad + 2, INK, RED);       // the name shows in the tray, the full title once the card is out
    setText(f, words, L.size * (o.name ? .86 : 1), L.pad, o.name ? L.peek + L.size * .5 : L.y0, W - 2 * L.pad + 2, INK, RED);
    for (const [t, x] of [[p.dataset.side, L.pad * .42], ['Sara Milkes Espinosa', W - L.pad * .42]]) {     // the maker's line, up the edge
      f.save(); f.translate(x, x < W / 2 ? H * .6 : Math.min(H * .6, H - L.side * (9.5 + t.length * EM / 2))); f.rotate(-Math.PI / 2); type(f, t, L.side, -t.length * L.side * EM / 2, L.side * .28, '#4b4743'); f.restore();
    }
    for (const g of [f, b]) turn(g);
    for (let i = 0; i < total; i++) {
      const {x, y} = cell(i), done = punches(text[i] || ' ');
      for (let d = 0; d < 10; d++) if (!done.includes(d)) strike(f, '' + d, x, y + rowY(d) + L.digit * EM / 2, L.digit, grey);
      if (L.count && (i === 0 || i % 2)) for (const d of [0, 9]) { const t = '' + (i + 1), z = L.digit * .66; type(f, t, z, x - t.length * z * EM / 2, y + rowY(d) - L.rp * .62, grey); }
    }
    const ls = L.linkSize;
    type(b, p.dataset.label, ls * .9, L.pad, L.y0 + ls * .7, INK);
    const y1 = setText(b, p.dataset.back.split(/(\s+)/).map(t => ({t})), L.backSize, L.pad, L.y0 + ls * 1.45, W - 2 * L.pad, INK, RED);
    const lw = p.dataset.more.length * ls * EM, ly = y1 + ls * .4;
    type(b, p.dataset.more, ls, L.pad, ly + ls * .74, INK);
    b.fillStyle = RED; b.fillRect(L.pad, ly + ls * 1.08, lw, 2);
    Object.assign(link.style, {left: heldLeft() + L.pad - 6 + 'px', top: heldTop() + ly + ls / 2 - 22 + 'px', width: lw + 12 + 'px', height:'44px'});
    m.fillStyle = '#000'; m.fillRect(0, 0, W, H); m.fillStyle = '#fff';
    const k = L.corner; outline(m, W, H, k); m.fill();
    m.fillStyle = '#000';
    for (let i = 0; i < text.length; i++) for (const d of punches(text[i])) { const {x, y} = cell(i); m.fillRect(x - L.hw / 2, y + rowY(d) - L.hh / 2, L.hw, L.hh); }
    if (o.sink) return o.sink(fc, mc);
    keep('card' + o.i, W, H, fc, bc, mc);
  }
  /* the index card: every project under its category, one per line */
  function drawIndex(o) {
    const [fc, f] = face(W, H), [bc, b] = face(W, H), [mc, m] = face(W, H), small = SW < 600, s = Math.min(L.size * .9, L.rowH * .62, (W - L.pad - L.nameX) / Math.max(...rows_.map(p => p.dataset.name.length)) / EM), cs = small ? 17 : 28; stock(f, 7, '#efebe1', W, H); stock(b, 91, '#eee3cd', W, H);
    setText(f, o.name, L.size, L.pad, L.y0, W - 2 * L.pad + 2, INK, RED);
    rows_.forEach((p, i) => { const y = L.rowTop + i * L.rowH, first = !i || rows_[i-1].dataset.tab !== p.dataset.tab, base = y + L.rowH * .5 + s * .32;
      f.fillStyle = first ? INK : 'rgba(74,66,58,.32)'; f.fillRect(first ? L.pad : L.nameX, y, W - L.pad - (first ? L.pad : L.nameX), first ? 1.4 : 1);
      if (first) p.dataset.tab.split(' ').forEach((w, n) => { telegraph(f, w, cs, L.pad, base + n * cs * 1.15, RED); f.fillStyle = RED; f.fillRect(L.pad, base + n * cs * 1.15 + cs * .16, w.length * cs * TEL, 1.5); }); type(f, p.dataset.name, s, L.nameX, base, INK); });
    m.fillStyle = '#000'; m.fillRect(0, 0, W, H); m.fillStyle = '#fff'; const k = L.corner; outline(m, W, H, k); m.fill();
    Object.assign(list.style, {left: heldLeft() + 'px', top: heldTop() + L.rowTop + 'px', width: W + 'px'}); [...list.children].forEach(b => b.style.height = L.rowH + 'px'); groups.forEach(o => Object.assign(o.b.style, {top: o.at * L.rowH + 'px', height: o.n * L.rowH + 'px', width: L.nameX - 10 + 'px'})); list.style.setProperty('--x', L.nameX - 10 + 'px'); keep('card' + o.i, W, H, fc, bc, mc);
  }
  /* the guide behind each card, with its typed tab */
  function drawGuide(o) {
    const h = TH + 60, name = o.p.dataset.tab, ts = L.tab, tw = Math.max(...ps.map(p => p.dataset.tab.length)) * ts * TEL + ts * 1.3;
    const x = W * .07 + o.i * (W * .86 - tw) / (ps.length - 1), [fc, f] = face(W, h), [mc, m] = face(W, h);
    stock(f, 200 + o.i, '#a3bbae', W, h);
    f.fillStyle = 'rgba(255,250,235,.55)'; f.fillRect(x, 0, tw, 1.2);
    telegraph(f, name, ts, x + (tw - name.length * ts * TEL) / 2, TH * .5 + ts * .33, INK);
    m.fillStyle = '#000'; m.fillRect(0, 0, W, h); m.fillStyle = '#fff'; m.fillRect(0, TH, W, h);
    const e = 7; m.beginPath(); m.moveTo(x - e, TH + 1); m.lineTo(x, 3); m.quadraticCurveTo(x + .6, 0, x + 4, 0); m.lineTo(x + tw - 4, 0); m.quadraticCurveTo(x + tw - .6, 0, x + tw, 3); m.lineTo(x + tw + e, TH + 1); m.fill();
    keep('guide' + o.i, W, h, fc, null, mc);
  }
  function solid() { const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 8); return c; }
  function solid() { const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 8); return c; }
  function drawLabel() {                                  // the paper label glued to the front
    const w = 330, h = 92, [c, g] = face(w, h, 2.4), t = 'Pull out a card', ts = 38; stock(g, 501, '#e6e0d0', w, h); let q = 77; const rn = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(150,112,66,${rn() * .1})`; g.beginPath(); const s = rn() < .5; g.arc(s ? rn() * w : rn() < .5 ? 0 : w, s ? (rn() < .5 ? 0 : h) : rn() * h, 3 + rn() * 12, 0, 7); g.fill(); }
    telegraph(g, t, ts, (w - t.length * ts * TEL) / 2, h / 2 + ts * .32, INK);
    const [m, k] = face(w, h, 2.4); k.fillStyle = '#000'; k.fillRect(0, 0, w, h); k.fillStyle = '#fff'; k.beginPath(); k.roundRect(1, 1, w - 2, h - 2, 7); k.fill(); keep('label', w, h, c, null, m);
  }

  /* camera: from the front, above and a little to the right, as in the photographs */
  let SW, f, C, R, Up, B, ox, oy, VP, LVP, len, gap, rise, tabIn, rest, mid;
  const view = {az:0, el:0, toAz:0, toEl:0}, DEG = Math.PI / 180;        // turned from its resting angle by this much
  const SX = 230, ST = 330, SB = 70, sun = unit([-.42, .95, .42]);
  function aim(az, el) { B = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]; R = unit(cross([0, 1, 0], B)); Up = cross(B, R); C = add(mid, B, 40); }
  function look() {
    aim(rest.az + view.az, rest.el + view.el);
    const vw = SW + 2 * SX, vh = S + ST + SB, nx = 2 * (SX + ox) / vw - 1, ny = 1 - 2 * (ST + oy) / vh, near = 8, end = 90, row = (v, c) => [...v, c], bc = dot(B, C);
    VP = rows(row(add(R.map(v => v * 2 * f / vw), B, -nx), -dot(R, C) * 2 * f / vw + nx * bc), row(add(Up.map(v => v * 2 * f / vh), B, -ny), -dot(Up, C) * 2 * f / vh + ny * bc),
      row(B.map(v => -v * (end + near) / (end - near)), bc * (end + near) / (end - near) - 2 * end * near / (end - near)), row(B.map(v => -v), bc));
  }
  const rows = (a, b, c, d) => new Float32Array([0, 1, 2, 3].flatMap(i => [a[i], b[i], c[i], d[i]]));
  const project = (p) => { const v = add(p, C, -1), z = -dot(v, B); return [ox + f * dot(v, R) / z, oy - f * dot(v, Up) / z]; };
  const heldTop = () => Math.max(-10, (S - H) / 2 - 6), heldLeft = () => (SW - W) / 2;
  const onCard = (i, x, s, out = 0) => [x, .08 + s * cL + out * sL, FIRST - i * gap - s * sL + out * cL];     // a point at height s up the leaning card
  const top0 = () => PACK + rise;

  function layout() {
    const w = Math.min(box.clientWidth, 780); if (!w) return;
    const d = Math.min(devicePixelRatio || 1, 2);
    if (w === SW && d === dpr) return;
    SW = w; dpr = d; const small = SW < 600; W = Math.min(760, SW);
    const pad = small ? 22 : W * .06, inner = W - 2 * pad;
    L = {pad, y0: small ? 11 : W * .02, linkSize: small ? 15 : 17, side: small ? 7 : W * .0155, corner: W * .055, count: !small, tab: small ? 20 : 30, cp: inner / 80, rp: small ? W * .0215 : W * .0186};
    L.hw = L.cp * .6; L.hh = L.rp * .8; L.digit = L.rp * .565 / EM;
    L.size = inner / (small ? 28 : 34) / EM; L.backSize = small ? inner / 34 / EM : W * .0285;
    const named = all.every(p => p.dataset.name); L.peek = named ? Math.max(...[toc, ...all].map(p => setText(null, nameOf(p), L.size, 0, L.y0, inner + 2))) : 0;
    L.textEnd = Math.max(...all.map(p => setText(null, wordsOf(p), L.size * (named ? .86 : 1), 0, named ? L.peek + L.size * .5 : L.y0, inner + 2))); if (!named) L.peek = L.textEnd;
    L.top = Math.ceil(Math.max(L.textEnd + 12, ...all.map(q => setText(null, q.dataset.back.split(/(\s+)/).map(t => ({t})), L.backSize, 0, L.y0 + L.linkSize * 1.45, inner) + L.linkSize * 1.5 + 12)));
    H = Math.round(L.top + rowY(9) + L.rp * .5 + (small ? 10 : W * .02)); TH = small ? 28 : 38;
    const k = CARD / W, az = (small ? 11 : 23) * Math.PI / 180, el = (small ? 46 : 42) * Math.PI / 180;
    rise = (L.peek - L.size * .12) * k; tabIn = TH * k; gap = Math.max(.9, (rise + tabIn) * (sL + cL / Math.tan(el - .07)) * (named && !small ? .89 : 1) + .02);
    const t = tray(gap, ps.length); len = t.L; count = t.data.length / 9; gl.bindBuffer(gl.ARRAY_BUFFER, bufT); gl.bufferData(gl.ARRAY_BUFFER, t.data, gl.STATIC_DRAW);
    mid = [0, 1.6, -len / 2]; rest = {az, el, left: (small ? -34 : -62) * DEG, right: (small ? 26 : 34) * DEG, down: -13 * DEG, up: 26 * DEG}; f = 1; aim(az, el);
    ox = oy = 0; const q = []; for (const x of [-4.15, 4.15]) for (const y of [0, 3.55]) for (const z of [.25, -len - .58]) q.push(project([x, y, z]));
    const x0 = Math.min(...q.map(p => p[0])), x1 = Math.max(...q.map(p => p[0])), y0 = Math.min(...q.map(p => p[1])), y1 = Math.max(...q.map(p => p[1]));
    f = (small ? SW - 2 : SW * .78) / (x1 - x0); ox = (SW - (x0 + x1) * f) / 2; oy = 4 - y0 * f; S = Math.round((y1 - y0) * f + 30);
    look();
    const row = (v, c) => [...v, c], lr = unit(cross([0, 1, 0], sun)), lu = cross(sun, lr), ext = len / 2 + 5.5; LVP = rows(row(lr.map(v => v / ext), -dot(lr, mid) / ext), row(lu.map(v => v / ext), -dot(lu, mid) / ext), row(sun.map(v => -v / 22), dot(sun, mid) / 22), [0, 0, 0, 1]);
    L.rowTop = L.peek + (small ? 6 : 12); L.rowH = (H - L.rowTop - (small ? 8 : 14)) / all.length; L.nameX = W * (small ? .37 : .35);
    RED = getComputedStyle(all[0]).getPropertyValue('--sec-ink').trim() || RED;
    const vw = SW + 2 * SX, vh = S + ST + SB; box.style.height = S + 'px'; const q2 = Math.min(dpr, SW < 600 ? 2 : 1.6); canvas.width = Math.round(vw * q2); canvas.height = Math.round(vh * q2); Object.assign(canvas.style, {width: vw + 'px', height: vh + 'px', left: -SX + 'px', top: -ST + 'px'});
    cards.forEach(o => { drawCard(o); drawGuide(o); }); drawLabel(); place(); wake();
  }

  /* what is out: `out` is the card on the move or in hand, `want` the one asked for, `t` how far out it is (0 filed, 1 in hand) */
  let out = -1, want = -1, t = 0;
  let pullY = 0, yaw = 0, vel = 0, goal = 0, bend = 0, tx = 0, ty = 0, gx = 0, gy = 0, drag = null, raf = 0, last = 0;
  const TURN = Math.PI, shown = () => Math.round(goal / TURN) % 2 !== 0, ease = (x) => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
  const mix = (a, b, k) => a + (b - a) * k;
  function place() {                                 // the real buttons, cut to the shape of what is drawn
    const n = ps.length;
    cards.forEach(o => {
      const held = want === o.i;
      if (held) Object.assign(o.btn.style, {left: heldLeft() + 'px', width: W + 'px', top: heldTop() + 'px', height: H + 'px', zIndex: 4, clipPath: 'none'});
      else { const e = CARD / 2, a = top0() + tabIn, q = [[-e, a], [e, a], [e, PACK - .1], [-e, PACK - .1]].map(([x, s]) => project(onCard(o.i, x, s)));
        Object.assign(o.btn.style, {left: 0, top: 0, width: SW + 'px', height: S + 'px', zIndex: 1 + n - o.i > 2 ? 2 : 1, clipPath: `polygon(${q.map(p => p.map(v => v.toFixed(1) + 'px').join(' ')).join(',')})`}); }
      o.btn.setAttribute('aria-label', (!held ? 'Pull out the card: ' : shown() ? 'Turn back to the front: ' : 'Turn over: ') + (o.p.dataset.name ? o.p.dataset.name + '. ' : '') + o.sentence);
      o.btn.classList.toggle('is-held', held); o.link.classList.toggle('is-on', held && shown());
    });
    list.classList.toggle('is-on', want === 0); cards[0].btn.setAttribute('aria-label', want === 0 ? 'Index card' : 'Pull out the index card with all projects');
    const open = want >= 0 || !!fan; box.classList.toggle('is-out', open); bar.classList.toggle('is-out', open); putBack.textContent = fan ? 'Put them back' : 'Put it back';
    const say = verb + (fan ? ' the card you want to read' : want === 0 ? ' a project to pull out its card, or a category to see all of its cards' : want > 0 ? ' the card to turn it over, drag it down to put it back' : ' a card to pull it out, drag the box to turn it'); if (tip.textContent !== say) tip.textContent = say;
  }
  function pull(i) { fold(); want = i; if (out < 0 || t === 0) { out = i; yaw = vel = goal = bend = 0; } place(); wake(); }
  function putAway(focus) { if (fan) { const k = fan.g + 1; fold(); place(); wake(); if (focus) cards[k].btn.focus({preventScroll:true}); return; } if (want < 0) return; const o = cards[want]; want = -1; place(); wake(); if (focus) o.btn.focus({preventScroll:true}); }

  /* anything flat: O is the middle of its top edge, X and Y run right and down */
  function sheet3(pr, key, O, X, Y, {w = CARD, bend = 0, curl = 0, flat: fl = 0, aoV = 2, thick = 0} = {}) {
    const o = things[key], u = pr.u; [o.front, o.back || o.front, o.mask].forEach((tx, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx); });
    gl.uniform3f(u('O'), ...O); gl.uniform3f(u('X'), ...X); gl.uniform3f(u('Y'), ...Y); gl.uniform2f(u('size'), w, w * o.h / o.w); gl.uniform1f(u('bend'), bend); gl.uniform1f(u('curl'), curl);
    gl.uniform1f(u('flat_'), fl); gl.uniform1f(u('aoV'), aoV); gl.uniform1f(u('two'), o.back ? 1 : 0);
    for (const s of thick ? [1, -1] : [0]) { gl.uniform1f(u('off'), s * thick); gl.uniform1f(u('side'), s); gl.drawArrays(gl.TRIANGLES, 0, cardVerts); }
  }
  const right = [1, 0, 0], fall = [0, -cL, sL];
  function pose(i) {                                      // where the moving card is
    const up = ease(t / .5), fw = Math.max(0, (t - .5) / .5), near = ease(fw), dist = f * CARD / W, k = CARD / W;
    const lifted = onCard(i, 0, top0() + cards[i].peek * .16 + up * (H * k - rise + rise + tabIn + .35), .03), px = SW / 2, py = heldTop() + pullY * near;
    const held = add(add(add(C, B, -dist), R, (px - ox) * dist / f), Up, (oy - py) * dist / f);
    let X = unit(mixv(right, R, near)), Y = mixv(fall, Up.map(v => -v), near); Y = unit(add(Y, X, -dot(X, Y))); let Z = cross(X, Y.map(v => -v));
    const mid = add(mixv(lifted, held, near), Y, H * k / 2), a = yaw + tx * near, b = ty * near;
    X = unit(add(X.map(v => v * Math.cos(a)), Z, -Math.sin(a))); Z = cross(X, Y.map(v => -v)); Y = unit(add(Y.map(v => v * Math.cos(b)), Z, -Math.sin(b)));
    return {O: add(add(mid, Y, -H * k / 2), B, Math.abs(Math.sin(a)) * 1.2 * near), X, Y, near, up, opt: {bend: bend * k, curl: .035 * near, flat: near, aoV: near ? 2 : PACKV(), thick: .006}};
  }
  const PACKV = () => rise / (H * CARD / W);
  function flats(pr, moving) {
    for (let i = ps.length - 1; i >= 0; i--) { sheet3(pr, 'guide' + i, onCard(i, 0, top0() + tabIn + .03, -.045), right, fall, {aoV: (TH + rise * W / CARD) / (TH + 60)});
      if (i !== out) sheet3(pr, 'card' + i, onCard(i, 0, top0() + cards[i].peek * .16, .0), right, fall, {aoV: PACKV(), thick: .006}); }
    sheet3(pr, 'label', [0, 2.3, .036], [.9999, -.012, 0], [-.012, -.9999, 0], {w: 3.3}); if (moving) sheet3(pr, 'card' + out, moving.O, moving.X, moving.Y, moving.opt);
  }
  let shadeKey = '';
  function render() {
    const m = out >= 0 ? pose(out) : null, inHand = m && t > .5;
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);
    const key = [out, inHand, m && !inHand ? t : 0, ...cards.map(o => o.peek.toFixed(3)), len, dpr].join();      // shadows only change when a card moves in the tray
    if (key !== shadeKey) { shadeKey = key;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadeF); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    gl.useProgram(deep.pr); gl.uniformMatrix4fv(deep.u('VP'), false, LVP); gl.bindVertexArray(vaoT); gl.drawArrays(gl.TRIANGLES, 0, count);
    gl.useProgram(deepC.pr); gl.uniformMatrix4fv(deepC.u('VP'), false, LVP); gl.uniform1i(deepC.u('mask'), 2); gl.bindVertexArray(vaoC); flats(deepC, m && !inHand ? m : null);
    gl.disable(gl.POLYGON_OFFSET_FILL); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, shadeT);
    for (const p of [steel, flat]) { gl.useProgram(p.pr); gl.uniformMatrix4fv(p.u('VP'), false, VP); gl.uniformMatrix4fv(p.u('LVP'), false, LVP); gl.uniform3f(p.u('Ld'), ...sun); gl.uniform3f(p.u('eye'), ...C); gl.uniform1i(p.u('shade'), 3); }
    gl.useProgram(steel.pr); gl.uniform1f(steel.u('len'), len); gl.uniform1f(steel.u('ground'), 1); gl.bindVertexArray(vaoG); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.depthMask(true);
    gl.uniform1f(steel.u('ground'), 0); gl.bindVertexArray(vaoT); gl.drawArrays(gl.TRIANGLES, 0, count);
    gl.useProgram(flat.pr); gl.uniform1i(flat.u('front'), 0); gl.uniform1i(flat.u('back'), 1); gl.uniform1i(flat.u('mask'), 2); gl.uniform3f(flat.u('face'), ...B); gl.bindVertexArray(vaoC); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    flats(flat, m && !inHand ? m : null); if (inHand) { gl.clear(gl.DEPTH_BUFFER_BIT);
      const w = CARD, h = H * CARD / W, e = 1.1, u = under.u, k = Math.abs(dot(m.X, R)) * m.near; gl.useProgram(under.pr); gl.uniformMatrix4fv(u('VP'), false, VP); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
      gl.uniform3f(u('O'), ...add(add(m.O, m.Y, -e + .16), R, .06)); gl.uniform3f(u('X'), ...m.X); gl.uniform3f(u('Y'), ...m.Y); gl.uniform2f(u('size'), w + 2 * e, h + 2 * e); gl.uniform1f(u('pad'), e); gl.uniform1f(u('k'), k); gl.uniform1f(u('bend'), 0); gl.uniform1f(u('curl'), 0); gl.uniform1f(u('off'), 0); gl.drawArrays(gl.TRIANGLES, 0, cardVerts);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.useProgram(flat.pr); sheet3(flat, 'card' + out, m.O, m.X, m.Y, m.opt); }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  }
  function tick(now) {
    const dt = Math.min((now - last) / 1000 || .016, .06); last = now;
    const going = out >= 0 && want === out;
    if (out >= 0 && !going) { goal = Math.round(yaw / (2 * TURN)) * 2 * TURN; gx = gy = 0; drag = null; }     // face front before going back in
    if (still.matches) { yaw = goal; vel = bend = tx = ty = gx = gy = pullY = 0; t = going ? 1 : 0; cards.forEach(o => o.peek = 0); }
    else {
      for (let i = 0; i < 4; i++) {
        const h = dt / 4, k = drag ? 260 : going ? 34 : 80, c = drag ? 30 : going ? 9.4 : 16;
        vel += ((goal - yaw) * k - vel * c) * h; yaw += vel * h;
        bend += (Math.max(-70, Math.min(70, vel * 15)) - bend) * Math.min(1, h * 11);
        tx += (gx - tx) * h * 8; if (!drag) pullY -= pullY * h * 9; ty += (gy - ty) * h * 8;
      }
      if (out >= 0) { t = Math.max(0, Math.min(1, t + (going ? dt / 1.05 : -dt / .85))); if (!going && Math.abs(yaw - goal) > .1) t = Math.max(t, .62); }
      cards.forEach(o => { o.peek += ((o.over && want < 0 ? 1 : 0) - o.peek) * Math.min(1, dt * 12); });
    }
    if (out >= 0 && !going && t === 0) { out = want; yaw = vel = goal = bend = 0; }
    const da = view.toAz - view.az, de = view.toEl - view.el, turning = Math.abs(da) + Math.abs(de) > .0006;
    if (turning) { const q = still.matches ? 1 : 1 - Math.exp(-dt * 13); view.az += da * q; view.el += de * q; look(); place(); }
    render();
    const moving = turning || drag || out !== want || (out >= 0 && t < 1) || Math.abs(goal - yaw) + Math.abs(vel) + Math.abs(bend) * .05 + Math.abs(gx - tx) + Math.abs(gy - ty) + Math.abs(pullY) * .01 > .0015
      || cards.some(o => Math.abs((o.over && want < 0 ? 1 : 0) - o.peek) > .01);
    raf = moving && (!still.matches || out !== want || turning) ? requestAnimationFrame(tick) : 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(now => { last = now - 16; tick(now); }); }

  let swallow = false;
  cards.forEach(o => {
    const b = o.btn, mine = () => want === o.i;
    const over = (v) => { o.over = v && !box.classList.contains('is-turning'); wake(); };
    b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && over(true));
    b.addEventListener('pointerleave', () => { over(false); if (mine() && !drag) { gx = gy = 0; wake(); } });
    b.addEventListener('focus', () => b.matches(':focus-visible') && over(true)); b.addEventListener('blur', () => over(false));
    b.addEventListener('pointerdown', e => { if (e.button || !mine() || t < 1) return; drag = {x:e.clientX, y:e.clientY, from:goal, moved:false, down:false}; b.setPointerCapture(e.pointerId); });
    b.addEventListener('pointermove', e => {
      if (!mine() || still.matches && !drag) return;
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; drag.down = Math.abs(dy) > Math.abs(dx); }
        if (drag.moved && drag.down) { pullY = Math.max(-16, dy); gx = gy = 0; wake(); if (dy > 120) { drag = null; swallow = true; putAway(false); } return; }
        if (drag.moved && !o.toc) { goal = drag.from + dx / W * TURN * 1.15; gx = gy = 0; wake(); } }
      else if (e.pointerType === 'mouse') { const r = b.getBoundingClientRect(); gx = ((e.clientX - r.left) / r.width - .5) * .16; gy = ((e.clientY - r.top) / r.height - .5) * .12; wake(); }
    });
    const drop = (cancel) => { if (!drag) return; const d = drag; drag = null; if (!d.moved) return; swallow = !cancel;
      if (d.down) { if (pullY > 45 && !cancel) putAway(false); wake(); return; } const dir = goal - d.from;
      goal = Math.abs(dir) > .6 && !cancel ? d.from + Math.sign(dir) * Math.max(1, Math.round(Math.abs(dir) / TURN)) * TURN : d.from; place(); wake(); };
    b.addEventListener('pointerup', () => { drop(false); setTimeout(() => swallow = false); });
    b.addEventListener('pointercancel', () => drop(true));
    b.addEventListener('click', () => { if (swallow) { swallow = false; return; } if (!mine()) return pull(o.i); if (out !== o.i || o.toc) return; goal += shown() ? -TURN : TURN; place(); wake(); });
  });
  /* drag the box itself to turn it. A finger only turns it sideways, so the page still scrolls */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)); let spin = null, spun = false;
  const turnBy = (a, e) => { view.toAz = clamp(a, rest.left, rest.right); view.toEl = clamp(e, rest.down, rest.up); wake(); };
  box.addEventListener('pointerdown', e => { if (e.button || e.target.closest('.is-held, .drawer-link, .drawer-fan button')) return; spun = false; spin = {x:e.clientX, y:e.clientY, az:view.toAz, el:view.toEl, on:false}; });
  box.addEventListener('pointermove', e => { if (!spin) return; const dx = e.clientX - spin.x, dy = e.clientY - spin.y;
    if (!spin.on) { if (Math.hypot(dx, dy) < 6) return; spin.on = spun = true; box.setPointerCapture(e.pointerId); box.classList.add('is-turning'); cards.forEach(o => o.over = false); }
    turnBy(spin.az - dx * .0052, e.pointerType === 'touch' ? spin.el : spin.el + dy * .004); });
  const rest_ = () => { if (!spin) return; spin = null; box.classList.remove('is-turning'); setTimeout(() => spun = false); };
  box.addEventListener('pointerup', rest_); box.addEventListener('pointercancel', rest_);
  box.addEventListener('click', e => { if (spun) { e.stopPropagation(); e.preventDefault(); spun = false; } }, true);
  box.addEventListener('dragstart', e => e.preventDefault());
  box.addEventListener('keydown', e => { const k = {ArrowLeft:[.14, 0], ArrowRight:[-.14, 0], ArrowUp:[0, -.09], ArrowDown:[0, .09]}[e.key]; if (!k || want >= 0) return; e.preventDefault(); turnBy(view.toAz + k[0], view.toEl + k[1]); });
  away.addEventListener('click', () => putAway(false));
  putBack.addEventListener('click', () => putAway(true));
  addEventListener('keydown', e => { if (e.key === 'Escape' && (want >= 0 || fan)) putAway(box.contains(document.activeElement) || bar.contains(document.activeElement)); });
  canvas.addEventListener('webglcontextlost', () => { box.remove(); bar.remove(); all.forEach(p => p.classList.remove('punch-sr')); });

  new ResizeObserver(layout).observe(box); layout();
}

const src = document.currentScript.src;
const waiting = []; window.TYPE = {knows: (ch) => TYPED.includes(ch), has: (ch) => '"()+,-.?\u00b7\u2192'.includes(ch) || TYPED.includes(String.fromCharCode(0xE000 + ch.toUpperCase().charCodeAt(0))), strike, telegraph, EM, TEL, ready: (f) => sheet.complete && sheet.naturalWidth ? f() : waiting.push(f)};      // the letters, for paper/typed.js
sheet.onload = () => { waiting.forEach(f => f()); const cards = [...document.querySelectorAll('.punch')]; if (cards.length) try { setup(cards); } catch (e) { console.error(e); } };
sheet.src = new URL('archive-type.png?2', src).href;
})();
