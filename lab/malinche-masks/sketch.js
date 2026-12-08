/* Malinche Masks, reworked (2026) from the p5 editor sketch X3HB9pB-H
 * ("malinchefingers", 2023, moved to ml5.js 1.x in February 2026).
 *
 * 2023: in the installation the masks were projected onto Sara's face, so the
 *       sketch drew only the mask, full screen, with the camera hidden. Hand
 *       tracking chose the color family: index finger up = blue, to the side
 *       = pink, otherwise green; masks cycled every 200 ms; touching thumb and
 *       index held the current one.
 * 2026: the same rules, on MediaPipe HandLandmarker in the browser. A face
 *       detector places the mask on the visitor's own face in a mirrored camera
 *       view, standing in for the projector; "Mask only" keeps the 2023 view.
 *       The 281 masks are keyed off their white paper background (so eye holes
 *       open) and served as small webp files that load in the background.
 *       The pinch threshold now scales with the size of the hand instead of a
 *       fixed 20 pixels.
 */

const COUNTS = { blue: 68, pink: 74, green: 139 };
const STEP_MS = 200;                    // as in 2023

let cam = null, hands = null, faces = null, handClock = LAB.clock(), faceClock = LAB.clock();
let masks = { blue: [], pink: [], green: [] }, idx = { blue: 0, pink: 0, green: 0 };
let color = 'blue', held = false, lastStep = 0, view = 'face', manual = false;
let tips = null, face = null, faceSeen = -1e9, turn = 0;
let hud;

function setup() {
  pixelDensity(Math.min(2, displayDensity()));
  createCanvas(windowWidth, windowHeight).parent(document.querySelector('main'));
  loadMasks();
  LAB.gate({
    title: 'Malinche Masks',
    uses: ['Camera', 'Hand tracking', 'Face tracking'],
    text: 'Hand-drawn masks, turned into 281 variations by a generative image pipeline, worn on your face in a mirror. Your hand picks the color: point your index finger up for blue, to your right for pink, anywhere else for green. Pinch thumb and index to hold the mask you’re on.',
    note: 'Video is processed in your browser and never recorded or sent anywhere. The tracking models (MediaPipe) download once, about 11 MB.',
    choices: [
      { label: 'Start with camera', primary: true, run: startCamera },
      { label: 'Try without camera', run: async () => { view = 'mask'; manual = true; makeHud(); } }
    ]
  });
}

// ---- masks: interleave colors so every family has a few early, 6 at a time ----
function loadMasks() {
  const queue = [];
  for (let i = 1; i <= 139; i++) for (const c of ['blue', 'pink', 'green']) if (i <= COUNTS[c]) queue.push([c, i]);
  let active = 0;
  const next = () => {
    while (active < 6 && queue.length) {
      const [c, i] = queue.shift(); active++;
      const im = new Image(); im.decoding = 'async';
      im.onload = () => { masks[c][i - 1] = im; active--; next(); };
      im.onerror = () => { active--; next(); };
      im.src = `assets/${c}${i}.webp`;
    }
  };
  next();
}

function advance() {
  const list = masks[color];
  for (let k = 1; k <= list.length; k++) {
    const j = (idx[color] + k) % Math.max(1, list.length);
    if (list[j]) { idx[color] = j; return; }
  }
}
function current() {
  const list = masks[color];
  return list[idx[color]] || list.find(Boolean);
}

// ---- camera + tracking ------------------------------------------------------
async function startCamera() {
  cam = await LAB.camera({ width: 640, height: 480 });
  makeHud();
  LAB.status('Loading hand and face tracking…');
  try {
    const { mod } = await LAB.vision();
    [hands, faces] = await Promise.all([
      LAB.task(mod.HandLandmarker, 'hand_landmarker.task', { numHands: 1 }),
      LAB.task(mod.FaceDetector, 'blaze_face_short_range.tflite', { minDetectionConfidence: 0.5 })
    ]);
    LAB.status('Show your hand to pick a color');
    setTimeout(() => LAB.status(''), 3500);
  } catch (e) {
    console.warn(e);
    manual = true; makeHud();
    LAB.status('Tracking unavailable; use the color buttons');
    setTimeout(() => LAB.status(''), 4000);
  }
}

// map normalized camera coords to the mirrored, cover-fit canvas
function fit() {
  const vw = cam.videoWidth, vh = cam.videoHeight, s = Math.max(width / vw, height / vh);
  return { vw, vh, s, ox: (width - vw * s) / 2, oy: (height - vh * s) / 2 };
}
function toScreen(p, f) { return { x: width - (f.ox + p.x * f.vw * f.s), y: f.oy + p.y * f.vh * f.s }; }

function track() {
  if (!cam || cam.readyState < 2) return;
  turn ^= 1;                            // hands and face take turns, ~30 Hz each at 60 fps
  try {
    if (turn && hands) {
      const r = hands.detectForVideo(cam, handClock());
      const lm = r.landmarks && r.landmarks[0];
      tips = null;
      if (lm && !manual) {
        const thumb = lm[4], tip = lm[8], base = lm[5], wrist = lm[0], mid = lm[9];
        const size = Math.hypot(mid.x - wrist.x, mid.y - wrist.y);
        const pinch = Math.hypot(thumb.x - tip.x, thumb.y - tip.y) < size * 0.22;
        held = pinch;
        if (!pinch) {
          const dx = tip.x - base.x, dy = tip.y - base.y;     // camera (unmirrored) coords, as in 2023
          color = dy < 0 ? 'blue' : dx < 0 ? 'pink' : 'green';
        }
        const f = fit();
        tips = { thumb: toScreen(thumb, f), index: toScreen(tip, f), pinch };
      }
    } else if (!turn && faces) {
      const r = faces.detectForVideo(cam, faceClock());
      const d = r.detections && r.detections[0];
      if (d && d.keypoints && d.keypoints.length >= 2) {
        const f = fit();
        let a = toScreen(d.keypoints[0], f), b = toScreen(d.keypoints[1], f);
        if (a.x > b.x) [a, b] = [b, a];
        const target = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y), r: Math.atan2(b.y - a.y, b.x - a.x) };
        if (!face || millis() - faceSeen > 600) face = target;
        else for (const k in target) face[k] = lerp(face[k], target[k], 0.45);
        faceSeen = millis();
      }
    }
  } catch (e) { console.warn(e); }
}

// ---- drawing ------------------------------------------------------------------
function draw() {
  const now = millis();
  if (!held && now - lastStep >= STEP_MS) { advance(); lastStep = now; }
  if (LAB.running) track();
  const im = current();
  const ctx = drawingContext;

  if (view === 'face' && cam && cam.readyState >= 2) {
    const f = fit();
    ctx.save(); ctx.translate(width, 0); ctx.scale(-1, 1);
    ctx.drawImage(cam, f.ox, f.oy, f.vw * f.s, f.vh * f.s);
    ctx.restore();
    if (im && face && now - faceSeen < 1200) {
      const S = face.d / 0.27;             // eye distance -> mask size; eyes sit ~42% down the image
      ctx.save(); ctx.translate(face.x, face.y); ctx.rotate(face.r);
      ctx.drawImage(im, -S / 2, -S * 0.42, S, S);
      ctx.restore();
    } else if (im) {
      ctx.globalAlpha = 0.85; containImage(im, 0.55); ctx.globalAlpha = 1;
    }
    if (tips) {
      noStroke(); fill(tips.pinch ? '#ffffff' : '#d63a17');
      circle(tips.thumb.x, tips.thumb.y, 12); circle(tips.index.x, tips.index.y, 12);
    }
  } else {
    background(245, 242, 239);           // the 2023 view: the mask alone
    if (im) containImage(im, 0.92);
    else { fill(107, 100, 96); noStroke(); textAlign(CENTER, CENTER); textSize(14); text('Loading masks…', width / 2, height / 2); }
  }
  syncHud();
}

function containImage(im, k) {
  const S = Math.min(width, height) * k;
  drawingContext.drawImage(im, (width - S) / 2, (height - S) / 2, S, S);
}

// ---- controls -------------------------------------------------------------------
function makeHud() {
  if (hud) hud.remove();
  hud = document.createElement('div');
  hud.className = 'lab-bar lab-hud';
  hud.setAttribute('role', 'group');
  const btn = (label, key, fn) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.k = key;
    b.addEventListener('click', fn); hud.appendChild(b);
  };
  if (cam) {
    hud.setAttribute('aria-label', 'View');
    btn('On my face', 'v:face', () => { view = 'face'; });
    btn('Mask only', 'v:mask', () => { view = 'mask'; });
  }
  if (manual) {
    hud.setAttribute('aria-label', 'Mask color');
    for (const c of ['blue', 'pink', 'green']) btn(c[0].toUpperCase() + c.slice(1), 'c:' + c, () => { color = c; held = false; });
    btn('Hold', 'hold', () => { held = !held; });
  }
  document.body.appendChild(hud);
}
function syncHud() {
  if (!hud) return;
  hud.querySelectorAll('button').forEach(b => {
    const k = b.dataset.k;
    const on = k === 'v:' + view || k === 'c:' + color || (k === 'hold' && held);
    if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
  });
}

function keyPressed() {   // keyboard: b / p / g pick a color, space holds
  if (!LAB.running) return;
  const c = { b: 'blue', p: 'pink', g: 'green' }[key.toLowerCase()];
  if (c) { color = c; held = false; }
  if (key === ' ') { held = !held; return false; }
}
function touchStarted(e) { return true; }
function windowResized() { resizeCanvas(windowWidth, windowHeight); }
