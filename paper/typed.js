/* Section headings and case study titles in the punched letters of the notebook page (pin-point), labels in telegraph capitals like the box's tabs.
   The text stays in the page for screen readers and search; the canvas beside it only draws it.
   Pointing at a project punches its title over again in that project's color, like the second color on a typewriter ribbon. */
(() => {
const wash = window.WASH, kit = window.TYPE, pin = window.PINPOINT; if (!kit || !pin) return;
const still = matchMedia('(prefers-reduced-motion: reduce)'), INK = '#1d1b1a', LOCK = '\u0001';
function item(card, el, kind, color) {
  const own = [...el.childNodes].filter(n => !n.classList?.contains('pencil')), em = el.querySelector('em');
  const text = own.map(n => (n.classList?.contains('lock') ? LOCK : '') + n.textContent).join('').replace(/\s+/g, ' ').trim();
  const from = em ? text.replace(/ /g, '').length - em.textContent.replace(/\s/g, '').length : Infinity;      // letters from here on are in the section's color
  const real = document.createElement('typed-text'), cv = document.createElement('canvas'); real.append(...own); cv.setAttribute('aria-hidden', 'true'); el.prepend(real, cv); real.className = 'typed-real'; el.classList.add('typed', 'typed-' + kind);
  return {card, el, cv, kind, text, from, color, p: 0, to: 0};
}
const plain = (t) => t.replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ');
function item(el, kind) {
  const own = [...el.childNodes].filter(n => !n.classList?.contains('pencil')), ems = [...el.querySelectorAll('em, .red')], em = ems[0], solid = (t) => t.replace(/ /g, '').length;
  const text = plain(own.map(n => (n.classList?.contains('lock') ? LOCK : '') + n.textContent).join('')).trim();
  const red = ems.map(e => { const r = document.createRange(); r.selectNodeContents(el); r.setEndBefore(e); const from = solid(plain(r.toString())); return [from, from + solid(plain(e.textContent))]; });      // these letters are in the section's color
  const card = el.closest('.card.feature, .next a, .archive-back'), num = card?.querySelector('.eyebrow.num'), sec = em || num?.children[0], home = card || el;
  const color = () => sec && sec !== em ? getComputedStyle(sec).color : getComputedStyle(home).getPropertyValue('--sec-ink').trim() || getComputedStyle(home).color;
  const real = document.createElement('typed-text'), cv = document.createElement('canvas'); real.append(...own); cv.setAttribute('aria-hidden', 'true'); el.prepend(real, cv); real.className = 'typed-real'; el.classList.add('typed', 'typed-' + kind);
  return {card, el, cv, kind, text, red, color, num: !!el.closest('.num'), year: el.matches('.yr:not(h3)'), p: 0, to: 0};
}
/* headings and titles in punched letters, small labels in telegraph capitals. Paper titles, running text and the big opening lines keep their own type */
const pick = [['.h2, h2.statement, .answer .big', 'heading'], ['.card.feature .title, .next .title, .archive-back .title', 'title'], ['.card.feature .num > span:nth-child(2), .eyebrow:not(.num), .versus cite, .works h3, .answer .label, .kind h3, p.k, .tile .k', 'label'], ['.sheet h3, .sheet .org, .sheet .yr', 'hermes']];
const plan = document.documentElement.dataset.type || '', drawn = {a: ['hermes'], b: ['label', 'hermes'], c: ['heading', 'title', 'hermes'], ac: ['heading', 'title', 'hermes']}[plan], door = '.archive .h2, .next .title, .archive-back .title', TEL = plan === 'b' ? kit.EM : kit.TEL;      // the combinations in combos.js
const find = (root) => pick.filter(([, kind]) => !drawn || drawn.includes(kind)).flatMap(([q, kind]) => [...root.querySelectorAll(q)].filter(el => el.textContent.trim() && !el.querySelector('a, .glitch, canvas') && (plan !== 'ac' || kind === 'hermes' || el.matches(door))).map(el => item(el, kind)));
let items = find(document);
function wrap(words, max) { const out = ['']; for (const w of words) { const l = out.at(-1); if (l && l.length + 1 + w.length > max) out.push(w); else out[out.length - 1] = l ? l + ' ' + w : w; } return out; }
function measure(o) {                                     // the room this text has, whatever box it sits in
  const s = o.cv.style, w = s.width; s.width = '3000px'; o.cv.className = 'room'; const room = o.cv.offsetWidth; o.cv.className = ''; s.width = w; return room - (o.kind === 'label' && !o.num ? 28 : 6);
}
function set(o) {                                         // break the lines
  const small = innerWidth < 640, box = measure(o), key = box + '|' + small; if (box < 40 || key === o.key) return; o.key = key;
  const d = Math.min(devicePixelRatio || 1, 2), words = o.text.split(' '), long = Math.max(...words.map(w => w.length)), fit = box / (long * 5.7); let step, lh, size;
  if (o.kind === 'label') { size = Math.min(small ? 17 : plan === 'b' ? 18 : 20, box / long / TEL); step = size * TEL; lh = size * 1.4; }
  else if (o.kind === 'hermes') { size = parseFloat(getComputedStyle(o.el).getPropertyValue('--type')) || 20; size = Math.min(size, box / long / kit.EM); step = size * kit.EM; lh = size * 1.3; }
  else if (o.kind === 'heading') { size = Math.min(fit, small ? Math.min(3.7, box / (15 * 5.7)) : Math.max(3.4, Math.min(5.3, box / (27 * 5.7)))); step = size * 5.7; lh = size * 10.4; }
  else { size = Math.min(fit, small ? Math.min(2.8, box / (21 * 5.7)) : Math.max(2.9, Math.min(3.95, box / (26 * 5.7)))); step = size * 5.7; lh = size * (small ? 10.6 : 10.8); }
  const max = Math.max(4, Math.floor(box / step + .01)); let m = max; const n = wrap(words, max).length;
  while (m > 10 && wrap(words, m - 1).length === n && Math.max(...wrap(words, m - 1).map(l => l.length)) <= m - 1) m--;     // even lines
  const lines = wrap(words, m); Object.assign(o, {lines, step, lh, size, d, count: lines.join('').length});
  const h = lines.length * lh, w = Math.max(...lines.map(l => l.length)) * step + 10; o.cv.width = Math.ceil(w * d); o.cv.height = Math.ceil(h * d); o.cv.style.width = w + 'px'; o.cv.style.height = h + 'px'; if (o.kind === 'label') o.cv.style.verticalAlign = `${-7 - (lines.length - 1) * lh}px`; draw(o);
}
function line(c, ch, x, base, size, color, heavy = .075) {             // a sign the typewriter sample does not have, drawn as a thin line
  const k = size * .098, X = (v) => x + size * kit.TEL * .5 + (v - 2) * k, Y = (v) => base + (v - 6) * k; c.strokeStyle = color; c.lineWidth = size * heavy; c.lineCap = c.lineJoin = 'round'; c.beginPath();
  for (const s of pin.G[ch] || []) if (s.c) { const [cx, cy, rx, ry, a, b] = s.c; for (let i = 0; i <= 24; i++) { const t = (a + (b - a) * i / 24) * 2 * Math.PI; c[i ? 'lineTo' : 'moveTo'](X(cx + rx * Math.cos(t)), Y(cy + ry * Math.sin(t))); } } else for (let i = 0; i < s.length; i += 2) c[i ? 'lineTo' : 'moveTo'](X(s[i]) + (i ? .01 : 0), Y(s[i+1]));
  c.stroke();
}
function draw(o) {
  if (!o.lines) return; const c = o.cv.getContext('2d'), ink = getComputedStyle(o.el).color, accent = o.color(), done = o.p * o.count; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, o.cv.width, o.cv.height); c.setTransform(o.d, 0, 0, o.d, 5 * o.d, 0);
  let i = 0, seen = 0; const {size, step, lh} = o;
  const wet = wash && o.w, pal = wet && wash.palette(accent), rect = wet && o.cv.getBoundingClientRect(), dry = wet && wash.rgb(ink), X = wet && rect.left + scrollX, Y = wet && rect.top + scrollY, run = wet && wet.run * 1.7;
  o.lines.forEach((ln, y) => [...ln].forEach((ch, j) => {
    const hit = i++ < done && o.kind === 'title'; if (ch === ' ' || ch === LOCK) return; const n = seen++, own = wash && (o.kind === 'heading' || o.kind === 'title'), color = own ? (hit ? ink : accent) : hit || o.red.some(([a, b]) => n >= a && n < b) ? accent : ink;      // inner pages: titles in the page's color
    if (o.kind === 'label') { const by = y * lh + size * .98; if (plan === 'b') { const q = (n * 7919 % 97) / 97; if (kit.knows(ch)) kit.strike(c, ch, (j + .5) * step, by + (q - .5) * size * .03, size * 1.12, color, q); else line(c, ch, (j + .5) * step - size * kit.TEL * .5, by, size, color); } else if (kit.has(ch)) for (const e of wet ? [0, .4, .8] : [0, .45]) kit.telegraph(c, ch, size, j * step + e, by, color); else line(c, ch.toUpperCase(), j * step, by, size, color); }
    else if (o.kind === 'hermes') { const q = (n * 7919 % 97) / 97; c.globalAlpha = .88 + q * .12; if ('&:/\''.includes(ch) || o.year) line(c, ch, j * step + size * .05, y * lh + size * .98, size, color, o.year ? .1 : .075); else kit.strike(c, ch, (j + .5) * step, y * lh + size * .98 + (q - .5) * size * .03, size * 1.1, color, q); c.globalAlpha = 1; }
    else { c.fillStyle = color; c.beginPath(); for (const [dx, dy] of pin.dots(ch.toUpperCase())) { const px = j * step + dx * size + size * .5, py = y * lh + size * 1.6 + dy * size, r = size * .41; c.moveTo(px + r, py); c.arc(px, py, r, 0, 7); } c.fill(); }
  }));
  if (wet && o.kind === 'label') {                       // small letters are thin: the color is laid over the whole line at once
    c.globalCompositeOperation = 'source-atop'; const w = o.cv.width / o.d;
    o.lines.forEach((_, y) => { const g = c.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 10; i++) { const x = i / 10, k = Math.max(0, Math.min(1, (run - x) * 2.2)); g.addColorStop(x, wash.mix(dry, wash.at(pal, X + x * w * 2.2, Y + y * lh * 2), k)); } c.fillStyle = g; c.fillRect(-5, y * lh, w + 5, lh + 1); });
    c.globalCompositeOperation = 'source-over';
  }
  if (o.kind === 'label') o.lines.forEach((ln, y) => { const j = ln.indexOf(LOCK); if (j < 0) return; const x = (j + .22) * step, by = y * lh + size * .98, u = size * .055; c.strokeStyle = ink; c.lineWidth = 1.3; c.strokeRect(x, by - u * 7, u * 9, u * 7); c.beginPath(); c.arc(x + u * 4.5, by - u * 8.5, u * 2.8, Math.PI, 0); c.lineTo(x + u * 7.3, by - u * 7); c.moveTo(x + u * 1.7, by - u * 8.5); c.lineTo(x + u * 1.7, by - u * 7); c.stroke(); });
}
const soak = (o) => { if (wash && (o.kind === 'label' && !o.el.closest('.hero, .case-hero, .works'))) o.w = wash.join(o.cv, () => draw(o)); };
let raf = 0, last = 0;
function tick(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; let on = false;
  for (const o of items) if (o.p !== o.to) { const s = dt * (o.to ? 1.7 : 3.4); o.p = still.matches ? o.to : o.to > o.p ? Math.min(o.to, o.p + s) : Math.max(o.to, o.p - s); draw(o); on = true; }
  raf = on ? requestAnimationFrame(tick) : 0; }
const go = (card, to) => { items.forEach(o => { if (o.card === card && o.kind === 'title') o.to = to; }); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
for (const card of new Set(items.map(o => o.card).filter(Boolean))) { card.addEventListener('pointerenter', e => e.pointerType === 'mouse' && go(card, 1)); card.addEventListener('pointerleave', () => go(card, 0)); card.addEventListener('focus', () => card.matches(':focus-visible') && go(card, 1)); card.addEventListener('blur', () => go(card, 0)); }
kit.ready(() => {
  document.documentElement.classList.add('punched-titles'); const all = () => items.forEach(set); all(); items.forEach(soak);
  if (location.hash.length > 1) { const goal = document.getElementById(location.hash.slice(1)); let mine = true; for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, () => mine = false, {once: true, passive: true});      // the letters change the page's height: land on the right section after they are set
    const land = () => { if (mine && goal && goal.offsetParent) goal.scrollIntoView({behavior: 'instant', block: 'start'}); }; land(); setTimeout(land, 250); addEventListener('load', () => setTimeout(land, 60)); setTimeout(land, 900); } addEventListener('resize', all);
  const of = new Map(); for (const o of items) { const p = o.el.parentElement; of.has(p) ? of.get(p).push(o) : of.set(p, [o]); }
  const ro = new ResizeObserver(es => es.forEach(e => of.get(e.target).forEach(set))); of.forEach((_, p) => ro.observe(p));      // also when a hidden part opens
  const say = document.querySelector('#say'); if (say) new MutationObserver(() => { const more = find(say); if (!more.length) return; items = items.filter(o => o.el.isConnected).concat(more); more.forEach(set); more.forEach(soak); }).observe(say, {childList: true});      // the Meta answer is rewritten as you play
  let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { all(); items.forEach(draw); }, 560); }).observe(document.documentElement, {attributes: true, attributeFilter: ['class']});      // day and night
});
})();
