/* The way back to the archive: the card tray of the front page as a plan drawing, single lines in a technical hand.
   The study you are reading is the card standing up, in its page's color. Same measures as the 3D tray in archive.js. */
(() => {
const link = document.querySelector('.archive-back'); if (!link || !window.PINPOINT) return;
const G = window.PINPOINT.G, here = document.body.className, NS = 'http://www.w3.org/2000/svg';
const A = -.5, P = .62, ca = Math.cos(A), sa = Math.sin(A), cp = Math.cos(P), sp = Math.sin(P), S = 44;
const pr = ([x, y, z]) => { const d = -x * sa + z * ca; return [(x * ca + z * sa) * S, (-y * cp + d * sp) * S]; };
const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true'); let n = 0, box = [1e9, 1e9, -1e9, -1e9];
const f = (v) => v.toFixed(1);
function path(d, cls, fill) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', cls + (fill ? ' solid' : '')); p.setAttribute('pathLength', 1); p.style.setProperty('--i', n++); svg.append(p); }
const pts = (a) => a.map(p => { const q = pr(p); box = [Math.min(box[0], q[0]), Math.min(box[1], q[1]), Math.max(box[2], q[0]), Math.max(box[3], q[1])]; return q.map(f).join(' '); });
const face = (a, cls = 'edge') => path('M' + pts(a).join('L') + 'Z', cls, true), line = (a, cls = 'edge') => path('M' + pts(a).join('L'), cls);
const over = (a, b, k = .45, cls = 'fine') => { const l = Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]), u = [0,1,2].map(i => (b[i]-a[i]) / l * k); line([a.map((v, i) => v - u[i]), b.map((v, i) => v + u[i])], cls); };      // lines run past the corners, as on a drafting table
/* single-line lettering on a plane: o is the start, u along, v up */
function letter(t, o, u, v, h, cls) { const k = h / 6, at = (x, y) => pr([0,1,2].map(i => o[i] + u[i] * x + v[i] * y)); let d = '';
  [...t.toUpperCase()].forEach((ch, j) => { for (const s of G[ch] || []) { const q = []; if (s.c) { const [cx, cy, rx, ry, a, b] = s.c; for (let i = 0; i <= 14; i++) { const w = (a + (b - a) * i / 14) * 2 * Math.PI; q.push([cx + rx * Math.cos(w), cy + ry * Math.sin(w)]); } } else for (let i = 0; i < s.length; i += 2) q.push([s[i], s[i+1]]); d += 'M' + q.map(([x, y]) => at((x + j * 5.7) * k, (6 - y) * k).map(f).join(' ')).join('L'); } }); path(d, cls); }
const H = 4.05, STEP = 1.5, L = 9.1, W = H + .1, X = [1, 0, 0], Y = [0, 1, 0];
over([-W, 0, -L], [W, 0, -L]); over([-W, 0, 0], [-W, 0, -L]);
/* back panel with its hand slot */
face([[-W, 0, -L], [W, 0, -L], [W, 3.5, -L], [-W, 3.5, -L]]); face([[-W, 3.5, -L], [W, 3.5, -L], [W, 3.5, -L - .52], [-W, 3.5, -L - .52]]);
{ const s = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * 2 * Math.PI, c = Math.cos(t); s.push([(c >= 0 ? 1 : -1) * 2.05 + .4 * c, 2.6 + .4 * Math.sin(t), -L]); } face(s); }
for (const x of [-3.05, 3.05]) { const c = []; for (let i = 0; i < 20; i++) c.push([x + .16 * Math.cos(i / 20 * 6.283), 3.5, -L - .26 + .16 * Math.sin(i / 20 * 6.283)]); face(c, 'fine'); }
face([[-H, 0, 0], [-H, 0, -L], [-H, 2.42, -L], [-H, 2.42, 0]]); line([[-H, 2.1, 0], [-H, 2.1, -L]], 'fine');
/* cards, back to front */
const tilt = .3, cl = Math.cos(tilt), sl = Math.sin(tilt), at = (x, s, z) => [x, .08 + s * cl, z - s * sl], V = [0, cl, -sl], CH = 3.7, CW = 3.8;
const card = (z, h, cls) => face([at(-CW, 0, z), at(CW, 0, z), at(CW, h, z), at(-CW, h, z)], cls);
{ const z = -L + 1.8; face([at(-3.7, 0, z), at(3.7, 0, z), at(3.7, 3.9, z), at(-3.7, 3.9, z)]); }
const KINDS = [['Interactive computing', 'pg-xylocode'], ['Data', 'pg-millipore', 'pg-autism'], ['Strategy', 'pg-ska'], ['Index']];
KINDS.forEach(([name, ...pgs], g) => {
  const z = -L + 3.2 + g * STEP, up = pgs.some(p => here.includes(p)) ? .9 : 0, c = up ? 'mine' : 'edge', h = CH + up, tw = 3.5, tx = 3.55 - tw - g * (7.1 - tw) / 3; for (let i = 4; i > 0; i--) card(z - i * STEP / 5, CH - .12 + (i % 3) * .05, 'fine');
  face([at(-CW, 0, z), at(CW, 0, z), at(CW, h, z), at(tx + tw, h, z), at(tx + tw - .22, h + .5, z), at(tx + .22, h + .5, z), at(tx, h, z), at(-CW, h, z)], c); line([at(tx, h, z), at(tx + tw, h, z)], up ? 'mine' : 'fine');
  const size = Math.min(.26, 3 / (name.length * .95)); letter(name, at(tx + (tw - name.length * size * .95) / 2, h + .14, z), X, V, size, up ? 'mine' : 'edge');
  if (up || g === 3) for (let k = 0; k < 3; k++) line([at(-CW + .4, h - .6 - k * .42, z), at(CW - .5 - k * 1.4, h - .6 - k * .42, z)], up ? 'mine thin' : 'fine');
});
/* right side, front, its label and the wire handle */
face([[W, 0, 0], [W, 0, -L], [W, 2.42, -L], [W, 2.42, 0]]); line([[W, 2.1, -.64], [W, 2.1, -L + .6]], 'fine');
face([[W, 0, -.64], [W, 0, 0], [W, 3.5, 0], [W, 3.5, -.64]]); face([[W, 0, -L - .5], [W, 0, -L + .1], [W, 3.5, -L + .1], [W, 3.5, -L - .5]]);
face([[-W, 3.5, -.58], [W, 3.5, -.58], [W, 3.5, 0], [-W, 3.5, 0]]); face([[-W, 0, 0], [W, 0, 0], [W, 3.5, 0], [-W, 3.5, 0]]);
line([[-1.5, 3.5, -.3], [-1.5, 3.75, 0], [-1.5, 3.4, .22], [1.5, 3.4, .22], [1.5, 3.75, 0], [1.5, 3.5, -.3]]); line([[-1.36, 3.5, -.3], [-1.36, 3.68, -.05], [-1.36, 3.5, .2], [1.36, 3.5, .2], [1.36, 3.68, -.05], [1.36, 3.5, -.3]], 'fine');
line([[0, -.7, 0], [0, 4.1, 0]], 'axis'); line([[-W - .8, 1.475, 0], [W + .8, 1.475, 0]], 'axis');
face([[-1.75, 1, 0], [1.75, 1, 0], [1.75, 1.95, 0], [-1.75, 1.95, 0]]); letter('Archive', [-1.32, 1.27, 0], X, Y, .4, 'edge');
over([-W, 0, 0], [W, 0, 0]); over([W, 0, 0], [W, 0, -L - .5]); over([-W, 3.5, 0], [W, 3.5, 0]); over([W, 0, 0], [W, 3.5, 0]); over([-W, 0, 0], [-W, 3.5, 0]);
svg.setAttribute('viewBox', [box[0] - 6, box[1] - 6, box[2] - box[0] + 12, box[3] - box[1] + 12].map(f).join(' ')); svg.style.setProperty('--n', n); link.prepend(svg);
let off = 0;
const again = () => { clearTimeout(off); off = setTimeout(() => svg.classList.remove('draw'), n * 12 + 900); svg.classList.remove('draw'); void svg.getBoundingClientRect(); svg.classList.add('draw'); };
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { svg.classList.add('wait'); new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); svg.classList.remove('wait'); again(); } }, {threshold: .35}).observe(link); link.addEventListener('pointerenter', e => e.pointerType === 'mouse' && again()); }
})();
