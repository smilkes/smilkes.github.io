/* Chip Beat, reworked (2026) from the 2020 p5 editor sketch GR4UcCZ9D.
 *
 * 2020: sketch.js split the microphone's spectrum into octave slices and gave
 *       each slice a bird that steers outward as that slice gets louder, with a
 *       'T' key to swap the mic for a sound file. The editor page ran a
 *       different file (sketch2.js, plain spectrum bars), and the sound file
 *       was missing, so the flock never showed.
 * 2026: the flock runs, on Web Audio instead of p5.sound. Input is the room
 *       (microphone) or one of the site's own tracks, the sound file the 'T'
 *       key was waiting for. Birds point where they fly and scatter from your
 *       pointer or finger.
 *
 * Inspired by Daniel Shiffman (The Nature of Code, autonomous agents) and
 * Zhenzhen Qi, as credited in 2020.
 */

const TRACKS = [
  ['Microsaccading', '../../assets/audio/microsaccading.mp3'],
  ['Ocreme', '../../assets/audio/ocreme.mp3'],
  ['START Slow', '../../assets/audio/start-slow.mp3']
];
const SLICES = 12;                     // slices per octave, as in 2020

let analyser, bins, birds = [], hud, audioEl = null, mediaSrc = null, micSrc = null, current = null;
let R;

function setup() {
  pixelDensity(Math.min(2, displayDensity()));
  createCanvas(windowWidth, windowHeight).parent(document.querySelector('main'));
  colorMode(HSB, 360, 100, 100, 1);
  R = Math.min(width, height) * 0.46;
  background(232, 55, 14);

  const ctx = LAB.audio();
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;             // 1024 bins, as in 2020
  analyser.smoothingTimeConstant = 0.35;
  bins = new Uint8Array(analyser.frequencyBinCount);
  const n = splitOctaves(bins, SLICES).length;
  for (let i = 0; i < n; i++) birds.push(new Bird(i, n));

  LAB.gate({
    dark: true,
    title: 'Chip Beat',
    uses: ['Microphone or music'],
    text: 'A flock of birds, each listening to one slice of the sound, from the lowest notes to the highest. The louder its slice, the farther a bird flies out. Let it hear the room, or play a track.',
    note: 'Microphone sound is analyzed in your browser and never recorded or sent anywhere. Inspired by Daniel Shiffman and Zhenzhen Qi.',
    choices: [
      { label: 'Listen with microphone', primary: true, run: () => useMic() },
      { label: 'Play “' + TRACKS[0][0] + '”', run: () => useTrack(0) }
    ]
  });
  LAB.onstop.push(() => { if (audioEl) audioEl.pause(); });
  makeHud();
}

// ---- inputs ---------------------------------------------------------------
function disconnectAll() {
  if (micSrc) { try { micSrc.disconnect(); } catch (e) {} }
  if (mediaSrc) { try { mediaSrc.disconnect(); } catch (e) {} }
  if (audioEl) audioEl.pause();
}

async function useMic() {
  if (!micSrc) micSrc = await LAB.mic();
  disconnectAll();
  micSrc.connect(analyser);            // analysed only, never played back
  current = 'mic'; syncHud();
}

async function useTrack(i) {
  const ctx = LAB.audio();
  if (!audioEl) {
    audioEl = new Audio();
    audioEl.crossOrigin = 'anonymous'; audioEl.loop = true; audioEl.preload = 'auto';
    mediaSrc = ctx.createMediaElementSource(audioEl);
  }
  disconnectAll();
  mediaSrc.connect(analyser);
  mediaSrc.connect(ctx.destination);
  if (!audioEl.src.endsWith(TRACKS[i][1].slice(5))) audioEl.src = TRACKS[i][1];
  await audioEl.play();
  current = i; syncHud();
}

function makeHud() {
  hud = document.createElement('div');
  hud.className = 'lab-bar lab-hud';
  hud.setAttribute('role', 'group'); hud.setAttribute('aria-label', 'Sound source');
  hud.hidden = true;
  const opts = [['Mic', () => useMic()]].concat(TRACKS.map((t, i) => [t[0], () => useTrack(i)]));
  opts.forEach(([label, fn], k) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.dataset.k = k === 0 ? 'mic' : String(k - 1);
    b.addEventListener('click', () => fn().catch(err => { LAB.status(err.name === 'NotAllowedError' ? 'Microphone was declined' : 'Could not start that'); setTimeout(() => LAB.status(''), 3000); }));
    hud.appendChild(b);
  });
  document.body.appendChild(hud);
}
function syncHud() {
  hud.hidden = false;
  hud.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === String(current))));
}

// ---- drawing ---------------------------------------------------------------
function draw() {
  noStroke();
  fill(232, 55, 14, LAB.reducedMotion ? 1 : 0.28);   // trails, as in 2020
  rect(0, 0, width, height);
  translate(width / 2, height / 2);

  analyser.getByteFrequencyData(bins);
  const amps = splitOctaves(bins, SLICES);
  const hawk = (mouseX || mouseY) ? createVector(mouseX - width / 2, mouseY - height / 2) : null;
  for (let i = 0; i < birds.length; i++) {
    birds[i].seek(amps[i] || 0);
    if (hawk && LAB.running) birds[i].flee(hawk);
    birds[i].update();
    birds[i].display();
  }
}

class Bird {
  constructor(i, n) {
    this.i = i; this.n = n;
    this.pos = createVector(0, 0);
    this.dir = p5.Vector.fromAngle(map(i, 0, n, 0, TAU) - HALF_PI);
    this.vel = p5.Vector.random2D();
    this.acc = createVector(0, 0);
    this.maxforce = random(0.01, 0.2);
    this.maxspeed = random(1, 3);
    this.hue = map(i, 0, n, 0, 330);
  }
  seek(amp) {
    const k = R / 255 * 1.1;
    const target = p5.Vector.mult(this.dir, amp * k);
    const desired = p5.Vector.sub(target, this.pos).setMag(this.maxspeed * Math.max(1, R / 300));
    this.acc.add(p5.Vector.sub(desired, this.vel).limit(this.maxforce * Math.max(1, R / 300)));
  }
  flee(p) {
    const away = p5.Vector.sub(this.pos, p);
    const d = away.mag();
    if (d < R * 0.25 && d > 0.1) this.acc.add(away.setMag(0.9 * (1 - d / (R * 0.25)) * Math.max(1, R / 300)));
  }
  update() {
    this.vel.add(this.acc).limit(this.maxspeed * Math.max(1, R / 300) * 1.6);
    this.pos.add(this.vel);
    this.acc.mult(0);
    this.vel.mult(0.9);
    if (this.pos.mag() > R * 1.4) this.pos.mult(0.5);
  }
  display() {
    const s = Math.max(4, R / 55);
    const a = this.vel.magSq() > 0.02 ? this.vel.heading() : this.dir.heading();
    const out = constrain(this.pos.mag() / R, 0, 1);
    push();
    translate(this.pos.x, this.pos.y); rotate(a);
    fill(this.hue, 60 + out * 35, 70 + out * 30);
    beginShape();                       // a small bird: wings back from the head
    vertex(s * 1.2, 0); vertex(-s, -s * 0.9); vertex(-s * 0.35, 0); vertex(-s, s * 0.9);
    endShape(CLOSE);
    pop();
  }
}

// 2020's splitOctaves: group FFT bins into equal slices of each octave
function splitOctaves(spectrum, slicesPerOctave) {
  const out = [], len = spectrum.length, n = slicesPerOctave || 3, root = Math.pow(2, 1 / n);
  let binIndex = len - 1, i = binIndex;
  while (i > n) {
    const next = Math.round(binIndex / root);
    if (next === 1) break;
    let total = 0, count = 0;
    for (i = binIndex; i > next; i--) { total += spectrum[i]; count++; }
    out.push(total / count);
    binIndex = next;
  }
  out.reverse();
  for (let j = 0; j < i; j++) out.push(spectrum[j]);
  return out;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  R = Math.min(width, height) * 0.46;
  background(232, 55, 14);
}
