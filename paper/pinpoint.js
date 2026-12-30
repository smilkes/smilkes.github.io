/* The questions, on continuous printer paper.
   Pin-point type: letters made of punched holes, redrawn from a typewriter sample ("pin-point perforating type").
   <div class="pinpoint"><p>…</p>…</div>. The <p>s stay for screen readers and are what shows without scripts. */
(() => {
const box = document.querySelector('.pinpoint');
/* a letter is 4 wide and 6 tall. Lines are point lists; {c:[cx, cy, rx, ry, from, to]} is part of an oval, in turns */
const G = {
  A:[[0,6,2,0,4,6],[.75,4,3.25,4]], B:[[0,0,0,6],[0,0,2.4,0],[0,3,2.6,3],[0,6,2.4,6],{c:[2.4,1.5,1.4,1.5,-.25,.25]},{c:[2.5,4.5,1.5,1.5,-.25,.25]}],
  C:[{c:[2.1,3,2.1,3,.12,.88]}], D:[[0,0,0,6],[0,0,1.6,0],[0,6,1.6,6],{c:[1.6,3,2.4,3,-.25,.25]}], E:[[4,0,0,0,0,6,4,6],[0,3,3,3]], F:[[4,0,0,0,0,6],[0,3,3,3]],
  G:[{c:[2.1,3,2.1,3,.04,.88]},[2.3,3.4,4,3.4]], H:[[0,0,0,6],[4,0,4,6],[0,3,4,3]], I:[[2,0,2,6]], J:[[3.4,0,3.4,4.2],{c:[1.9,4.2,1.5,1.8,0,.5]}],
  K:[[0,0,0,6],[3.8,0,0,3.7],[1.4,2.6,4,6]], L:[[0,0,0,6,3.8,6]], M:[[0,6,0,0,2,3.4,4,0,4,6]], N:[[0,6,0,0,4,6,4,0]], O:[{c:[2,3,2.1,3,0,1]}],
  P:[[0,0,0,6],[0,0,2.3,0],[0,3.2,2.3,3.2],{c:[2.3,1.6,1.6,1.6,-.25,.25]}], Q:[{c:[2,3,2.1,3,0,1]},[2.5,4.3,4.2,6.4]],
  R:[[0,0,0,6],[0,0,2.3,0],[0,3.1,2.3,3.1],{c:[2.3,1.55,1.6,1.55,-.25,.25]},[2,3.1,4,6]], S:[{c:[2,1.5,1.8,1.5,.3,.93]},[.9,2.65,3,3.35],{c:[2,4.5,1.9,1.5,-.13,.45]}],
  T:[[0,0,4,0],[2,0,2,6]], U:[[0,0,0,4],[4,0,4,4],{c:[2,4,2,2,0,.5]}], V:[[0,0,2,6,4,0]], W:[[0,0,.9,6,2,2.4,3.1,6,4,0]], X:[[0,0,4,6],[4,0,0,6]], Y:[[0,0,2,2.9,4,0],[2,2.9,2,6]], Z:[[0,0,4,0,0,6,4,6]],
  '.':[[1.6,6,2.3,6]], ',':[[2.1,5.7,1.5,7.2]], '-':[[.8,3.2,3.2,3.2]], ':':[[2,2,2,2],[2,5.4,2,5.4]], '/':[[.4,6,3.6,0]], '(':[{c:[3.4,3,1.9,3.8,.32,.68]}], ')':[{c:[.6,3,1.9,3.8,-.18,.18]}], '\u00b7':[[2,3.2,2,3.2]], '\u2190':[[4.2,3,0,3],[1.7,1.3,0,3,1.7,4.7]], '\u2192':[[-.2,3,4,3],[2.3,1.3,4,3,2.3,4.7]],
  0:[{c:[2,3,1.9,3,0,1]}], 1:[[.8,1.2,2.1,0,2.1,6]], 2:[{c:[2,1.7,1.9,1.7,.5,1.08]},[3.7,2.5,0,6,4,6]], 3:[{c:[1.9,1.5,1.7,1.5,-.42,.25]},{c:[1.9,4.5,2,1.5,-.25,.42]}], 4:[[3,6,3,0,0,4.2,4,4.2]], 5:[[3.7,0,.5,0,.3,2.7],{c:[1.9,4.1,2,1.9,-.33,.4]}], 6:[{c:[2,4.2,1.9,1.8,0,1]},[.2,3.6,2.6,0]], 7:[[0,0,4,0,1.4,6]], 8:[{c:[2,1.5,1.6,1.5,0,1]},{c:[2,4.5,1.9,1.5,0,1]}], 9:[{c:[2,1.8,1.9,1.8,0,1]},[3.8,2.4,1.4,6]],
  '!':[[2,0,2,4],[2,6,2,6]], "'":[[2,0,2,1.2]], '&':[[4,6,.9,1.9],{c:[1.95,1.25,1.15,1.25,.42,1.12]},[2.9,1.9,.6,3.7],{c:[1.75,4.5,1.6,1.5,.04,.6]}], '"':[[1.2,0,1.2,1.2],[2.8,0,2.8,1.2]], '?':[{c:[2,1.7,1.8,1.7,.5,1.1]},[3.4,2.8,2,3.7,2,4.4],[2,6,2,6]]
};
const GAP = .96, dotsOf = {};
function dots(ch) {
  if (dotsOf[ch]) return dotsOf[ch];
  const out = [], add = (x, y) => { if (!out.some(q => Math.hypot(q[0] - x, q[1] - y) < .62)) out.push([x, y]); };
  const run = (pts) => {                              // even steps along a path, both ends kept
    let len = 0; const at = [0]; for (let i = 1; i < pts.length; i++) at.push(len += Math.hypot(pts[i][0] - pts[i-1][0], pts[i][1] - pts[i-1][1]));
    const n = Math.max(1, Math.round(len / GAP));
    for (let k = 0; k <= n; k++) { const d = len * k / n; let i = 1; while (i < pts.length - 1 && at[i] < d) i++;
      const f = (d - at[i-1]) / (at[i] - at[i-1] || 1); add(pts[i-1][0] + (pts[i][0] - pts[i-1][0]) * f, pts[i-1][1] + (pts[i][1] - pts[i-1][1]) * f); }
  };
  for (const s of G[ch] || []) {
    if (s.c) { const [cx, cy, rx, ry, a, b] = s.c, p = []; for (let i = 0; i <= 48; i++) { const t = (a + (b - a) * i / 48) * 2 * Math.PI; p.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); } run(p); }
    else for (let i = 0; i + 3 < s.length; i += 2) run([[s[i], s[i+1]], [s[i+2], s[i+3]]]);
  }
  return dotsOf[ch] = out;
}

window.PINPOINT = {dots, G};                          // the letters, for paper/typed.js
if (!box) return;
const ps = [...box.querySelectorAll('p')], title = box.querySelector('h2'), cv = document.createElement('canvas'), c = cv.getContext('2d');
cv.setAttribute('aria-hidden', 'true'); box.append(cv); box.classList.add('on');
let W, H, d, page, all, left = 0;
/* Continuous paper from a dot-matrix printer, which is how these letters would have been made: feed holes down both sides, a line of perforation beside them */
function feed(w, h, small) {
  const pad = 30, mk = () => { const s = document.createElement('canvas'); s.width = (w + pad * 2) * d; s.height = (h + pad * 2) * d; const g = s.getContext('2d'); g.scale(d, d); g.translate(pad, pad); return [s, g]; }, [cut, g] = mk(), m = small ? 19 : 40, tooth = small ? 3 : 4;
  g.beginPath(); g.moveTo(0, 0); for (let x = 0; x < w; x += tooth) { g.lineTo(x + tooth / 2, 1.5); g.lineTo(Math.min(w, x + tooth), 0); } g.lineTo(w, h); for (let x = w; x > 0; x -= tooth) { g.lineTo(x - tooth / 2, h - 1.5); g.lineTo(Math.max(0, x - tooth), h); } g.closePath(); g.save(); g.clip();      // torn along the perforation, top and bottom
  g.fillStyle = '#fefdfb'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(90,80,80,.4)'; g.lineWidth = 1; g.setLineDash([3, 4]); for (const x of [m - .5, w - m + .5]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.setLineDash([]); g.restore();
  const step = small ? 19 : 30, r = small ? 4 : 7, n = Math.round(h / step), holes = []; for (let k = 0; k < n; k++) for (const x of [m / 2, w - m / 2]) holes.push([x, (k + .5) * h / n]);
  g.globalCompositeOperation = 'destination-out'; for (const [x, y] of holes) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(80,70,76,.4)'; g.lineWidth = .8; for (const [x, y] of holes) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
  const [img, c2] = mk(); c2.setTransform(1, 0, 0, 1, 0, 0); c2.shadowColor = 'rgba(48,38,56,.22)'; c2.shadowBlur = 14 * d; c2.shadowOffsetY = 5 * d; c2.drawImage(cut, 0, 0); c2.shadowColor = 'rgba(48,38,56,.3)'; c2.shadowBlur = 2 * d; c2.shadowOffsetY = 1 * d; c2.drawImage(cut, 0, 0);
  return {img, pad, w: w + pad * 2, h: h + pad * 2};
}
function layout() {
  const w = box.clientWidth, vw = document.documentElement.clientWidth, dp = Math.min(devicePixelRatio || 1, 2); if (!w || vw === W && dp === d) return;
  W = vw; d = dp; all = []; left = box.getBoundingClientRect().left;
  const small = w < 640, out = Math.max(0, Math.min(small ? 16 : 58, left - (small ? 4 : 8))), inset = Math.max(0, (small ? 28 : 66) - out), u = small ? (w - inset * 2) / (21.4 * 5.7) : Math.min(4.6, (w - inset * 2) / (45 * 5.7)), step = u * 5.7, lh = Math.round(u * (small ? 10.8 : 10.4)), r = u * (small ? .4 : .355);
  const red = getComputedStyle(box).getPropertyValue('--sec-ink').trim() || '#c2452d', ink = '#262321', x0 = left - out, sw = w + out * 2;
  const T = small ? 38 : 52, top = small ? 26 : 34, first = top + T + 30 + u * 6 + r + 3; let row = 0, last = 0;            // the title, then the questions with a thin punched line between them
  if (title) Object.assign(title.style, {left: inset + 'px', top: 22 + top + 'px', fontSize: T + 'px'});
  ps.forEach((p, k) => {
    if (k) { row += Math.max(small ? .9 : .7, 30 / lh); const y = (last + first + 22 + row * lh - u * 6 - r - 3) / 2, n = Math.floor((w - inset * 2 - r * 2) / (u * 1.5)); for (let i = 0; i <= n; i++) all.push({x: left + inset + r + i * u * 1.5, y, k: 1, col: '#8f8985', s: .72}); }
    const words = [...p.childNodes].flatMap(n => n.textContent.toUpperCase().split(/(\s+)/).filter(Boolean).map(t => ({t, red: n.nodeName === 'EM'})));
    const wrap = (max) => { const out = [[]]; let x = 0; for (const o of words) { const n = o.t.length; if (x + n > max && o.t.trim() && !/^[.,?]/.test(o.t)) { out.push([]); x = 0; } if (!o.t.trim() && !x) continue; out.at(-1).push({...o, x}); x += n; } return out; };
    const span = (ls) => Math.max(...ls.map(l => { const o = l.filter(q => q.t.trim()).at(-1); return o.x + o.t.length; }));
    const max = Math.floor((w - inset * 2) / step + .01); let m = max; const n = wrap(max).length; while (m > 8 && wrap(m - 1).length === n && span(wrap(m - 1)) <= m - 1) m--;
    wrap(m).forEach((ln) => { const base = 22 + first + row++ * lh, y = base - u * 6 - r - 3; last = base - r - 3; for (const o of ln) [...o.t].forEach((ch, j) => dots(ch).forEach(([dx, dy]) => all.push({x: left + inset + r + (o.x + j) * step + dx * u, y: y + dy * u, k: .75 + Math.random() * .5, col: o.red ? red : ink}))); });
  });
  const h = last - 22 + (small ? 34 : 44);
  const cx = W / 2, cy = 22 + h / 2, a = 0, c0 = Math.cos(a), s0 = Math.sin(a); all.r = r;
  for (const o of all) { const X = o.x - cx, Y = o.y - cy; o.x = cx + X * c0 - Y * s0; o.y = cy + X * s0 + Y * c0; }
  H = Math.ceil(h + 56); cv.width = W * d; cv.height = H * d; Object.assign(cv.style, {height: H + 'px', width: W + 'px', marginLeft: -left + 'px'});
  const sheet = feed(sw, h, small);
  page = document.createElement('canvas'); page.width = cv.width; page.height = cv.height; const b = page.getContext('2d');       // sheet and dry letters, drawn once
  b.setTransform(d * c0, d * s0, -d * s0, d * c0, d * cx, d * cy); b.drawImage(sheet.img, x0 - sheet.pad - cx, 22 - sheet.pad - cy, sheet.w, sheet.h); b.setTransform(d, 0, 0, d, 0, 0);
  for (const o of all) { b.fillStyle = '#fff'; b.beginPath(); b.arc(o.x + .4, o.y + .8, r * (o.s || 1), 0, 7); b.fill(); b.fillStyle = o.col; b.beginPath(); b.arc(o.x, o.y, r * (o.s || 1), 0, 7); b.fill(); }
  draw();
}
function draw() { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(page, 0, 0); }
new ResizeObserver(layout).observe(box); layout();
})();
