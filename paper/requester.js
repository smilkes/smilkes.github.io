{
const $ = s => document.querySelector(s), root = $('#spread'), svg = $('#ink'), stage = $('#stage'), say = $('#say')
const still = matchMedia('(prefers-reduced-motion:reduce)').matches
const narrow = matchMedia('(max-width:940px)')

// The four requester roles from the segmentation: engineers on the left, non-technical roles on the right.
// Each uses the drawing whose archetype behaves most like that role. [name, drawing, x, top edge], on a 640 x 480 stage
const PEOPLE = {
  research: ['ML research<br>engineer', 1, 92, 24], policy: ['Policy<br>enforcer', 5, 276, 24],
  train: ['ML training<br>engineer', 3, 92, 254], pm: ['Project<br>manager', 2, 276, 254]
}
const PILE = [[586, 234, 17], [617, 217, 12], [621, 246, 9.5], [598, 205, 7.5]]
const ALL = Object.keys(PEOPLE), WHO = { ux: ['pm', 'policy'], eng: ['train', 'research'], shared: ALL }
const mid = id => [PEOPLE[id][2], PEOPLE[id][3] + 60]

const spline = p => {
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c
    d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(n => n.toFixed(1)).join(' ')}`
  }
  return d
}
// a loose, slightly open loop, as if drawn with one stroke
const loop = (cx, cy, rx, ry) => Array.from({ length: 30 }, (_, i) => {
  const t = -0.5 + i / 29 * 6.45, k = 1 - i / 29 * 0.035, f = v => Math.sign(v) * Math.abs(v) ** 0.62
  return [cx + rx * k * f(Math.cos(t)), cy + ry * k * f(Math.sin(t))]
})
// three strokes: a closed circle round the people, an arrow into the system, an arrow on to the labeling
// Nothing may cross a sketch or a name: the circles keep to the margins, the arrow to the gap between the rows.
const LINE = {
  ux: [[346, 40], [361, 130], [364, 250], [363, 370], [350, 446], [274, 470], [204, 448], [192, 360], [191, 230], [193, 100], [212, 22], [274, 3], [338, 20], [364, 100]],
  eng: [[164, 36], [180, 130], [183, 250], [184, 370], [172, 446], [90, 470], [6, 448], [-9, 350], [-8, 220], [-6, 96], [20, 20], [90, 3], [156, 16], [183, 96]],
  shared: [[344, 34], [361, 130], [364, 250], [363, 370], [348, 450], [186, 471], [8, 452], [-10, 360], [-8, 220], [-5, 90], [22, 16], [110, 3], [240, 1], [334, 12], [364, 92]]
}
const INTO = { ux: [374, 232], shared: [374, 232], eng: [195, 231] }
const ONWARD = [[533, 231], [546, 231.5], [561, 232]]
const straight = ([x, y]) => [[x, y], [(x + 399) / 2, (y + 231) / 2 - 1.5], [399, 231]]
function thread(pts, arrives) { // the line ends in a small triangle when it reaches the labeling
  const [x, y] = pts.at(-1), [u, v] = pts.at(-2), t = Math.atan2(y - v, x - u) * 57.3
  const d = spline(pts) // a firm stroke, and a lighter second pass that never quite lands on it
  return `<path class="thread" pathLength="1" d="${d}"/><path class="thread light" pathLength="1" transform="translate(1.6 -1.3)" d="${d}"/>` + (arrives ? `<path class="tip" transform="translate(${x} ${y}) rotate(${t})" d="M-13 -9L3 0L-12 9"/>` : '')
}

// "the system", three times round a circle. In pieces while the tools are separate, closed once they are one.
const PART = 2 * Math.PI * 42 / 3
// color pencil: the first noise makes the edge waver, the second lets the paper show through
const PENCIL = `<filter id="pencil" filterUnits="userSpaceOnUse" x="-30" y="-30" width="700" height="540">
  <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" result="hand"/>
  <feDisplacementMap in="SourceGraphic" in2="hand" scale="5" xChannelSelector="R" yChannelSelector="G" result="line"/>
  <feTurbulence type="fractalNoise" baseFrequency=".62 .5" numOctaves="3" seed="9" result="paper"/>
  <feColorMatrix in="paper" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 4.35" result="grain"/>
  <feComposite in="line" in2="grain" operator="in" result="waxy"/>
  <feComponentTransfer in="line" result="faint"><feFuncA type="linear" slope=".38"/></feComponentTransfer>
  <feMerge><feMergeNode in="faint"/><feMergeNode in="waxy"/></feMerge></filter>`
svg.innerHTML = `<defs>${PENCIL}` + '<path id="round" d="M-42 0A42 42 0 0 1 42 0A42 42 0 0 1 -42 0"/></defs><g transform="translate(466 232)"><g id="turn">' +
  [0, 1, 2].map(i => { const a = i * 120 * Math.PI / 180 - 2 * Math.PI / 3
    return `<text class="piece" style="--dx:${(Math.cos(a) * 7).toFixed(1)}px;--dy:${(Math.sin(a) * 7).toFixed(1)}px;--tilt:${[14, -16, 12][i]}deg"><textPath href="#round" startOffset="${(i * PART).toFixed(1)}" textLength="${(PART - 9).toFixed(1)}">the system</textPath></text>` }).join('') +
  '</g></g><g id="rib"></g>' +
  PILE.map(([x, y, r], i) => `<circle class="ball${i == 1 ? ' home' : ''}" cx="${x}" cy="${y}" r="${r}" style="--dx:${186 - x}px;--dy:${232 - y}px"/>`).join('')
$('#people').innerHTML = Object.entries(PEOPLE).map(([id, [n, img, x, y]]) =>
  `<button class="who" data-id="${id}" tabindex="-1" style="left:${x / 6.4}%;top:${y / 4.8}%"><img src="assets/meta/drawing_${img}.png" alt="" draggable="false"><span>${n}</span></button>`).join('') +
  `<div class="cap many" style="left:72.8%;top:22%">separate<br>tools</div><div class="cap" style="left:93.5%;top:56.5%">human<br>labeling</div>`

// it turns while the drawing plays, then finishes its last turn and rests
const wheel = $('#turn')
wheel.classList.add('go')
wheel.addEventListener('animationiteration', () => { if (root.dataset.mode != 'walk') wheel.classList.remove('go') })

const line = (label, big, more = '', c = '') => `<p class="label ${c}">${label}</p><p class="big ${c}">${big}</p>${more && `<p class="more">${more}</p>`}`
const DEF = l => line(l, 'Requesters are teams achieving a collective goal.', 'Requests are often filed by project managers, with technical inputs from upstream. With shared definitions, engineering consolidated its fragmented tooling into one system.')
const STEPS = [
  { view: 'start', text: line('1 of 4', 'Four roles send requests.', 'Each needs people to label content, for a different reason. Their requests go through separate tools.') },
  { view: 'ux', text: line('2 of 4. The UX team', 'Requesters are non-technical.', 'That covers project managers and policy enforcers. It leaves out the engineers.') },
  { view: 'eng', text: line('3 of 4. Engineering', 'Requesters are engineers.', 'That leaves out policy enforcers, and the project managers who often file the request.', 'red') },
  { view: 'shared', text: DEF('4 of 4. Together') }
]
const SAY = {
  ask: line('Your turn', 'Draw a line around whoever you think is asking.', 'One person, or several. You can also tap them.'),
  none: line('Your line', 'Nobody is inside it yet.', 'Draw it around one person, or several.'),
  ux: line('Your line', 'That’s the UX team’s view.', 'It leaves out the engineers. Try another line.'),
  eng: line('Your line', 'That’s engineering’s view.', 'It leaves out the non-technical roles. Try another line.', 'red'),
  shared: DEF('The shared definition')
}
let printed = ''
function tell(html) { if (html == printed) return; printed = html; say.innerHTML = html; say.classList.remove('in'); void say.offsetWidth; say.classList.add('in') }

const layer = (go, html) => {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  g.setAttribute('class', 'rib' + (go && !still ? ' go' : '')); g.innerHTML = html; $('#rib').append(g); return g
}
const stroke = (n, pts, arrow) => `<g class="s${n}">${thread(pts, arrow)}</g>`
const arrows = from => (from[0] < 385 ? stroke(2, straight(from), true) : '') + stroke(3, ONWARD, true)
function ribbon(pts, go = true, from) {
  document.querySelectorAll('#rib .rib').forEach(r => { r.classList.add('off'); setTimeout(() => r.remove(), 800) })
  return pts && layer(go, (Array.isArray(pts[0][0]) ? pts : [pts]).map(p => stroke(1, p)).join('') + (from ? arrows(from) : ''))
}

function set(view, inside) {
  root.dataset.view = view
  document.querySelectorAll('.who').forEach(b => { const on = inside?.includes(b.dataset.id); b.classList.toggle('out', !!inside?.length && !on); b.setAttribute('aria-pressed', !!on) })
}

/* it plays slowly, only when asked, and can be paused */
const HOLD = [6000, 10000, 10000, 10000]
let step = 0, timer = 0
function mode(m) {
  clearTimeout(timer); root.classList.remove('paused'); $('#pause').textContent = 'Pause'
  root.dataset.mode = m; root.classList.toggle('trying', m == 'try')
  document.querySelectorAll('.who').forEach(b => (b.tabIndex = m == 'try' ? 0 : -1))
  document.querySelectorAll('.play-nav button').forEach(b => (b.hidden = !b.dataset.in.split(' ').includes(m)))
}
const wait = () => { clearTimeout(timer); timer = setTimeout(() => (step < 3 ? show(step + 1) : done()), HOLD[step]) }
function show(i) {
  step = i; const s = STEPS[i]
  set(s.view, WHO[s.view]); ribbon(LINE[s.view], true, INTO[s.view]); tell(s.text); wait()
}
function done() {
  const drawn = root.dataset.view == 'shared' && root.dataset.mode == 'walk', held = $('.play-nav').contains(document.activeElement)
  mode('done'); set('shared', ALL); if (!drawn) ribbon(LINE.shared, false, INTO.shared); tell(SAY.shared)
  if (held) $('#walk').focus({ preventScroll: true })
}
function play() { mode('walk'); wheel.classList.add('go'); show(0); $('#pause').focus({ preventScroll: true }) }
function pause() {
  const p = root.classList.toggle('paused'); $('#pause').textContent = p ? 'Carry on' : 'Pause'
  if (p) clearTimeout(timer); else wait()
}

/* or the reader draws */
let mine = null, pen = null, chosen = []
function trying() { mode('try'); set('start'); ribbon(); chosen = []; tell(SAY.ask) }
const name = id => ({ train: 'the ML training engineer', research: 'the ML research engineer', pm: 'the project manager', policy: 'the policy enforcer' })[id]
function judge(ids, pts) {
  chosen = ids
  const same = v => ids.length == WHO[v].length && WHO[v].every(i => ids.includes(i))
  const v = !ids.length ? 'none' : ['ux', 'eng', 'shared'].find(same) || 'part'
  set(v, ids)
  // a recognised answer is redrawn cleanly, so the pencil never stays on top of a sketch
  if (pts && !LINE[v]) mine.innerHTML = thread(pts)
  else ribbon(LINE[v] || (ids.length ? rings(ids) : null), true, INTO[v])
  const left = ALL.filter(i => !ids.includes(i)).map(name)
  tell(v == 'part' ? line('Your line', 'That’s part of it.', `Still outside: ${left.length > 1 ? left.slice(0, -1).join(', ') + ' and ' + left.at(-1) : left[0]}.`) : SAY[v])
}
const ring = ids => {
  const p = ids.map(mid), xs = p.map(q => q[0]), ys = p.map(q => q[1])
  const a = Math.min(...xs) - 92, b = Math.max(...xs) + 92, c = Math.min(...ys) - 81, d = Math.max(...ys) + 128
  return loop((a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2)
}
// for taps and keys: one ring round a row, otherwise a ring each, so nobody unselected is inside
const rings = ids => ids.length == 2 && mid(ids[0])[1] == mid(ids[1])[1] ? [ring(ids)] : ids.map(i => ring([i]))
const toggle = id => judge(chosen.includes(id) ? chosen.filter(i => i != id) : [...chosen, id])
const pos = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 640, (e.clientY - r.top) / r.height * 480] }
const within = (p, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [x, y] = q[i], [u, v] = q[j]; if (y > p[1] != v > p[1] && p[0] < (u - x) * (p[1] - y) / (v - y) + x) c = !c } return c }
stage.addEventListener('pointerdown', e => {
  if (root.dataset.mode != 'try' || e.button || pen) return
  try { stage.setPointerCapture(e.pointerId) } catch {}
  pen = { id: e.pointerId, pts: [pos(e)], len: 0 }; mine = ribbon([pen.pts[0], pen.pts[0]], false)
})
stage.addEventListener('pointermove', e => {
  if (!pen || e.pointerId != pen.id) return
  const p = pos(e), q = pen.pts.at(-1), d = Math.hypot(p[0] - q[0], p[1] - q[1])
  if (d < 9) return
  pen.pts.push(p); pen.len += d; mine.innerHTML = thread(pen.pts)
})
const lift = e => {
  if (!pen || e.pointerId != pen.id) return
  const { pts, len } = pen; pen = null
  if (len < 30) {
    mine.remove(); mine = null
    const id = ALL.find(i => Math.hypot(mid(i)[0] - pts[0][0], mid(i)[1] - pts[0][1]) < 80)
    return id ? toggle(id) : judge(chosen)
  }
  judge(ALL.filter(i => within(mid(i), pts)), [...pts, pts[0]])
}
stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift)
document.querySelectorAll('.who').forEach(b => b.addEventListener('click', e => { if (!e.detail && root.dataset.mode == 'try') toggle(b.dataset.id) }))

const look = () => { if (narrow.matches) say.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }) }
$('#walk').onclick = () => { play(); look() }
$('#pause').onclick = pause
$('#try').onclick = () => { trying(); look() }
$('#clear').onclick = trying
$('#skip').onclick = done
done()

}
