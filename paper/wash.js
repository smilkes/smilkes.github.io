/* Watercolor in the small side labels of the inner pages. One slow field of color lies under the whole page; the labels
   are windows onto it. It runs in from the left when a title comes into view, a cursor stirs it, then it rests.
   Each page keeps its own color and gets two neighbors of it. */
(() => {
if (document.body.classList.contains('pg-index')) return;                 // the front page has its own, on the notebook sheet
const still = matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement, night = () => root.classList.contains('night');
const px = document.createElement('canvas').getContext('2d', {willReadFrequently: true}); px.canvas.width = px.canvas.height = 1;
const rgb = (css) => { px.clearRect(0, 0, 1, 1); px.fillStyle = '#000'; px.fillStyle = css; px.fillRect(0, 0, 1, 1); return [...px.getImageData(0, 0, 1, 1).data].slice(0, 3); };
const hsl = (h, s, l) => { const f = (n) => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
function hue([r, g, b]) { const M = Math.max(r, g, b), d = M - Math.min(r, g, b); if (d < 24) return -1; return ((M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360; }
const seen = {};
function palette(css) {
  const key = css + night(); if (seen[key]) return seen[key]; const own = rgb(css), h = hue(own);
  if (night()) return seen[key] = [own, hsl(18, .85, .78), hsl(255, .8, .84)];
  const near = h < 0 ? [[252, .7, .5], [188, .7, .28], [330, .6, .42]] : h < 70 ? [[332, .62, .42], [262, .6, .48]] : h < 160 ? [[186, .75, .27], [42, .95, .31]] : h < 225 ? [[258, .62, .52], [160, .7, .26]] : [[202, .85, .34], [322, .62, .45]];
  return seen[key] = h < 0 ? near.map(a => hsl(...a)) : [own, ...near.map(a => hsl(...a))];
}
let T = Math.random() * 60, drops = [];
/* the color at a point of the page: a warped wave, walked through the palette */
function at(pal, x, y) {
  const u = x / 165, v = y / 120, q = Math.sin(u * 1.1 + T * .32 + 1.7 * Math.sin(v * .9 - T * .21)), w = Math.sin(v * 1.3 - T * .27 + 1.9 * Math.sin(u * .7 + T * .17));
  let p = (q + w) * .68 + 3.3; for (const o of drops) { const d = (x - o.x) ** 2 + (y - o.y) ** 2; if (d < 26000) p += o.k * Math.exp(-d / 5200); }
  const n = pal.length; p = ((p % n) + n) % n; const i = p | 0, f = p - i, s = f * f * (3 - 2 * f), A = pal[i], B = pal[(i + 1) % n]; return [A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s, A[2] + (B[2] - A[2]) * s];
}
const mix = (a, b, k) => `rgb(${a[0] + (b[0] - a[0]) * k | 0},${a[1] + (b[1] - a[1]) * k | 0},${a[2] + (b[2] - a[2]) * k | 0})`;
/* whoever draws letters joins with an element and a draw function; run goes 0 to 1 the first time it is on screen */
const members = new Map(); let raf = 0, last = 0, until = 0;
const io = new IntersectionObserver(es => { for (const e of es) { const m = members.get(e.target); m.on = e.isIntersecting; if (m.on) wake(4500); } }, {rootMargin: '-4% 0px'});
function join(el, draw) { const m = {el, draw, run: still.matches ? 1 : 0, on: false}; members.set(el, m); io.observe(el); return m; }
function wake(ms) { if (still.matches) { members.forEach(m => m.on && m.draw()); return; } until = Math.max(until, performance.now() + ms); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
function tick(now) {
  raf = requestAnimationFrame(tick); if (now - last < 30) return; const real = Math.min(.6, (now - last) / 1000), dt = Math.min(.08, real); last = now;
  const rest = Math.min(1, Math.max(0, (until - now) / 1500)); T += dt * rest * 1.6; for (const o of drops) o.k *= Math.exp(-dt / 5); drops = drops.filter(o => Math.abs(o.k) > .03);
  members.forEach(m => { if (!m.el.isConnected) { members.delete(m.el); return; } if (!m.on) return; m.run = Math.min(1, m.run + real / 1.8); m.draw(); });
  if (now > until && !drops.length && ![...members.values()].some(m => m.on && m.run < 1)) { cancelAnimationFrame(raf); raf = 0; }
}
let prev = null;
addEventListener('pointermove', e => { if (still.matches || ![...members.values()].some(m => { if (!m.on) return false; const r = m.el.getBoundingClientRect(); return e.clientX > r.left - 50 && e.clientX < r.right + 50 && e.clientY > r.top - 50 && e.clientY < r.bottom + 50; })) return;
  const x = e.pageX, y = e.pageY; if (prev && Math.hypot(x - prev[0], y - prev[1]) < 34) return; prev = [x, y]; drops.push({x, y, k: .75}); if (drops.length > 16) drops.shift(); wake(1200); }, {passive: true});
window.WASH = {palette, at, mix, rgb, join, wake, night, members};

})();
