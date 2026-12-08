/* Flock Sound, reworked (2026) from the 2020 p5 editor sketch kdw__1k2d,
 * the first prototype of What The Flock?.
 *
 * 2020: four bird sprites and five stems of one song; sliders set each bird's
 *       height and its stem's volume. Notes in the code asked for "discrete
 *       categories of an amount of movement measured on your pixels" and
 *       "you can move and others around you can too".
 * 2026: the camera does what the sliders did. The frame is split into four
 *       lanes; movement in a lane (frame differencing on a 64x48 copy of the
 *       video, never stored) is sorted into four levels of pace that set that
 *       bird's height, wingbeat and stem volume. The fifth stem follows the
 *       whole flock. Without a camera, tap or drag a lane instead.
 *
 * Bird sprites: "[LPC] Birds" by bluecarrot16, commissioned by castelonia.
 */

const LANES = 4;
const CELL = 32;                       // sprite sheet cell size
const FLY_ROW = 3, PERCH_ROW = 7;      // rows of the sheet: flying right, perched right
const PANS = [-0.7, -0.25, 0.25, 0.7];
const GW = 64, GH = 48;                // motion grid
const LOOP_END = 116.0;                // seconds; all five stems share one bar grid

let sheets = [], birds = [], clouds = [];
let stemsP, stems = null, gains = [], master;
let cam = null, small, sctx, prev = null, motion = new Uint8Array(GW * GH);
let lastTap = new Array(LANES).fill(-1e9);
let sky;

function preload() {
  for (let i = 0; i < LANES; i++) sheets[i] = loadImage(`assets/bird${i}.png`);
}

function setup() {
  pixelDensity(Math.min(2, displayDensity()));
  createCanvas(windowWidth, windowHeight).parent(document.querySelector('main'));
  noSmooth();
  for (let i = 0; i < LANES; i++) {
    birds.push({
      level: 0, shown: 0, energy: 0, floor: 0.004, heldUntil: 0,
      fly: [0, 1, 2].map(c => sheets[i].get(c * CELL, FLY_ROW * CELL, CELL, CELL)),
      perch: [0, 1, 2].map(c => sheets[i].get(c * CELL, PERCH_ROW * CELL, CELL, CELL)),
      frame: random(3), bob: random(TAU)
    });
  }
  for (let i = 0; i < 6; i++) clouds.push({ x: random(width), y: random(height * 0.08, height * 0.55), s: random(0.8, 1.6), v: random(0.25, 0.7) });
  small = document.createElement('canvas'); small.width = GW; small.height = GH;
  sctx = small.getContext('2d', { willReadFrequently: true });
  stemsP = LAB.loadAudio([0, 1, 2, 3, 4].map(i => `assets/stem${i}.mp3`));
  stemsP.catch(() => {});
  makeSky();

  LAB.gate({
    title: 'Flock Sound',
    uses: ['Camera', 'Sound'],
    text: 'Four birds, four layers of one song. Move in front of your camera: movement in each quarter of the frame lifts that bird and brings in its layer. Anyone else in view can fly one too.',
    note: 'The video is read in your browser to measure movement; it is never shown, recorded or sent anywhere. Bird sprites: “[LPC] Birds” by bluecarrot16.',
    choices: [
      { label: 'Start with camera', primary: true, run: async () => { cam = await LAB.camera({ width: 320, height: 240 }); await startSound(); } },
      { label: 'Play by tapping', run: async () => { await startSound(); LAB.status('Tap or drag in a lane to lift its bird'); setTimeout(() => LAB.status(''), 4000); } }
    ]
  });
  LAB.onstop.push(() => master && master.gain.setTargetAtTime(0, LAB.audio().currentTime, 0.05));
}

async function startSound() {
  const ctx = LAB.audio();
  LAB.status('Loading the song…');
  const bufs = await stemsP;
  LAB.status('');
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  const t0 = ctx.currentTime + 0.12;
  stems = bufs.map((b, i) => {
    const src = ctx.createBufferSource();
    src.buffer = b; src.loop = true; src.loopStart = 0; src.loopEnd = Math.min(LOOP_END, b.duration);
    const g = ctx.createGain(); g.gain.value = 0;
    let node = g;
    if (i < LANES && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = PANS[i]; g.connect(p); node = p; }
    node.connect(master);
    src.connect(g); src.start(t0);
    gains[i] = g;
    return src;
  });
}

function makeSky() {
  sky = createGraphics(8, 256);
  const g = sky.drawingContext.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#9fcbe8'); g.addColorStop(0.6, '#d9ebf3'); g.addColorStop(1, '#f5f2ef');
  sky.drawingContext.fillStyle = g; sky.drawingContext.fillRect(0, 0, 8, 256);
}

function readMotion() {
  if (!cam || cam.readyState < 2) return null;
  sctx.setTransform(-1, 0, 0, 1, GW, 0);            // mirror, so your left is screen left
  sctx.drawImage(cam, 0, 0, GW, GH);
  const d = sctx.getImageData(0, 0, GW, GH).data;
  const gray = new Uint8Array(GW * GH);
  const counts = new Array(LANES).fill(0);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8;
    const m = prev && Math.abs(gray[i] - prev[i]) > 26 ? 1 : 0;
    motion[i] = m;
    if (m) counts[Math.floor((i % GW) / (GW / LANES))]++;
  }
  prev = gray;
  return counts.map(c => c / (GW * GH / LANES));
}

// four levels of pace, like the four slider steps in 2020
function levelFor(e) { return e < 0.012 ? 0 : e < 0.045 ? 1 : e < 0.11 ? 2 : 3; }

function draw() {
  const now = millis();
  image(sky, 0, 0, width, height);
  const laneW = width / LANES;

  // clouds (the 2020 arc clouds)
  noStroke(); fill(255, 225);
  for (const c of clouds) {
    if (!LAB.reducedMotion) { c.x -= c.v; if (c.x < -80) { c.x = width + 40; c.y = random(height * 0.08, height * 0.55); } }
    cloud(c.x, c.y, c.s * Math.max(1, width / 700));
  }

  // movement, drawn as a pale ghost of whoever is moving
  const frac = readMotion();
  if (frac) {
    const cw = width / GW, ch = height / GH;
    fill(255, 150);
    for (let i = 0; i < motion.length; i++) if (motion[i]) rect((i % GW) * cw, Math.floor(i / GW) * ch, cw * 0.7, ch * 0.7);
  }

  // lane guides
  stroke(73, 76, 170, 40); strokeWeight(1);
  for (let i = 1; i < LANES; i++) line(i * laneW, height * 0.06, i * laneW, height * 0.9);
  const wireY = height * 0.86;
  stroke(42, 38, 38, 150); strokeWeight(Math.max(1.5, height / 260));
  line(0, wireY, width, wireY);
  noStroke();

  const s = Math.max(2, Math.floor(Math.min(laneW * 0.5, height * 0.17) / CELL)) * CELL;
  let flying = 0;
  birds.forEach((b, i) => {
    if (frac) {
      b.floor = Math.min(b.floor * 1.0005 + 0.00001, Math.max(0.002, frac[i]));  // slow noise floor per lane
      b.energy = lerp(b.energy, Math.max(0, frac[i] - b.floor), 0.25);
      const want = levelFor(b.energy);
      if (want > b.level) { b.level = want; b.heldUntil = now + 900; }
      else if (want < b.level && now > b.heldUntil && now - lastTap[i] > 3500) { b.level--; b.heldUntil = now + 700; }
    } else if (now > b.heldUntil && now - lastTap[i] > 6000 && b.level > 0) { b.level--; b.heldUntil = now + 1500; }
    b.shown = lerp(b.shown, b.level, LAB.reducedMotion ? 0.3 : 0.06);
    if (b.level > 0) flying += b.level;

    const top = height * 0.12, perchY = wireY - s * 0.82;
    let y = map(b.shown, 0, 3, perchY, top);
    const airborne = b.shown > 0.15;
    if (airborne && !LAB.reducedMotion) { b.bob += 0.05 + b.shown * 0.03; y += Math.sin(b.bob) * s * 0.08; }
    b.frame += airborne ? 0.06 + b.shown * 0.09 : 0.02;   // pace = wingbeat
    const sprite = (airborne ? b.fly : b.perch)[Math.floor(b.frame) % 3];
    image(sprite, i * laneW + laneW / 2 - s / 2, y, s, s);

    // level pips under the wire
    for (let k = 0; k < 3; k++) {
      fill(k < b.level ? color('#d63a17') : color(42, 38, 38, 45));
      circle(i * laneW + laneW / 2 + (k - 1) * 12, wireY + Math.max(14, height * 0.05), 7);
    }

    if (gains[i]) gains[i].gain.setTargetAtTime([0, 0.45, 0.75, 1][b.level], LAB.audio().currentTime, 0.25);
  });
  if (gains[4]) gains[4].gain.setTargetAtTime(Math.min(1, flying / 6) * 0.8, LAB.audio().currentTime, 0.6);
}

function cloud(x, y, k) {   // the 2020 cloud, four arcs
  arc(x, y, 25 * k, 20 * k, PI, TAU);
  arc(x + 10 * k, y, 25 * k, 45 * k, PI, TAU);
  arc(x + 25 * k, y, 25 * k, 35 * k, PI, TAU);
  arc(x + 40 * k, y, 30 * k, 20 * k, PI, TAU);
}

function setFromPointer(px, py) {
  if (!LAB.running) return;
  const i = constrain(Math.floor(px / (width / LANES)), 0, LANES - 1);
  const lvl = constrain(Math.round(map(py, height * 0.86, height * 0.15, 0, 3)), 0, 3);
  birds[i].level = lvl; birds[i].heldUntil = millis() + 900; lastTap[i] = millis();
}
function mousePressed(e) { if (onCanvas(e)) setFromPointer(mouseX, mouseY); }
function mouseDragged(e) { if (onCanvas(e)) setFromPointer(mouseX, mouseY); }
const onCanvas = e => e && e.target && e.target.tagName === 'CANVAS';
function touchStarted(e) { if (!onCanvas(e) || !LAB.running) return true; if (touches.length) setFromPointer(touches[0].x, touches[0].y); return false; }
function touchMoved(e) { if (!onCanvas(e)) return true; if (touches.length) setFromPointer(touches[0].x, touches[0].y); return false; }
function keyPressed() {   // 1-4 lift a bird one level (wraps), for keyboards
  const i = '1234'.indexOf(key);
  if (i > -1 && LAB.running) { birds[i].level = (birds[i].level + 1) % 4; birds[i].heldUntil = millis() + 900; lastTap[i] = millis(); }
}
function windowResized() { resizeCanvas(windowWidth, windowHeight); }
