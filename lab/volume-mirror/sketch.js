/* Volume Mirror, reworked (2026) from the 2020 p5 editor sketch YnzCT3Bxf.
 *
 * 2020: a webcam mirror drawn as dots (dot size = pixel brightness, after
 *       Daniel Shiffman's brightness mirror) whose fill follows the
 *       microphone volume, so the mirror only shows when there is sound.
 * 2026: same idea, plus two things that were hard in a browser in 2020:
 *       a selfie-segmentation model (MediaPipe, on device) separates you from
 *       the room, so the room fades to faint dots; and the pitch of your voice
 *       (autocorrelation on the mic signal) sets the color, from the site's
 *       red at low pitch through pink to blue at high pitch. Also fixes the
 *       2020 mirror flip, which read one pixel into the next row.
 */

const LOW = [214, 58, 23], MID = [217, 51, 143], HIGH = [47, 160, 192];

let cam = null, seg = null, micAnalyser = null, timeBuf;
let cols, rows, cell;
let vidC, vidX, maskC, maskX, maskSrc, maskSrcX, maskImg = null;
let vol = 0, pitch = 0, tint = LOW.slice(), lastSeg = 0, segBusy = false;
const segClock = LAB.clock();

function setup() {
  pixelDensity(1);
  createCanvas(windowWidth, windowHeight).parent(document.querySelector('main'));
  layout();
  LAB.gate({
    dark: true,
    title: 'Volume Mirror',
    uses: ['Camera', 'Microphone', 'Segmentation'],
    text: 'A mirror made of dots, each one sized by the brightness of your camera image. It stays dark until there is sound: the louder the room, the brighter it gets, and the pitch of your voice sets the color. A segmentation model finds you in the frame, so the room behind you fades out.',
    note: 'Camera and microphone are processed in your browser and never recorded or sent anywhere. The segmentation model (MediaPipe) downloads once, about 4 MB. Based on Daniel Shiffman’s brightness mirror.',
    choices: [
      { label: 'Start camera and microphone', primary: true, run: async () => { await startCam(); await startMic(); } },
      { label: 'Camera only', run: async () => { await startCam(); vol = 0.6; } }
    ]
  });
}

function layout() {
  cell = Math.max(8, Math.floor(Math.min(width, height) / 46));
  cols = Math.ceil(width / cell); rows = Math.ceil(height / cell);
  vidC = Object.assign(document.createElement('canvas'), { width: cols, height: rows });
  vidX = vidC.getContext('2d', { willReadFrequently: true });
  maskC = Object.assign(document.createElement('canvas'), { width: cols, height: rows });
  maskX = maskC.getContext('2d', { willReadFrequently: true });
}

async function startCam() {
  cam = await LAB.camera({ width: 640, height: 480 });
  loadSegmenter();                     // in the background; the plain mirror runs meanwhile
}

async function loadSegmenter() {
  try {
    LAB.status('Loading the segmentation model…');
    const { mod } = await LAB.vision();
    seg = await LAB.task(mod.ImageSegmenter, 'selfie_segmenter.tflite', { outputConfidenceMasks: true, outputCategoryMask: false });
    LAB.status('');
  } catch (e) {
    console.warn(e);
    LAB.status('Segmentation unavailable; showing the whole frame');
    setTimeout(() => LAB.status(''), 4000);
  }
}

async function startMic() {
  const src = await LAB.mic();
  micAnalyser = LAB.audio().createAnalyser();
  micAnalyser.fftSize = 2048;
  timeBuf = new Float32Array(micAnalyser.fftSize);
  src.connect(micAnalyser);            // analysed only, never played back
}

// draw a source into a small canvas, cropped to fill it ("cover") and mirrored
function cover(ctx, src, sw, sh) {
  const s = Math.max(cols / sw, rows / sh), w = sw * s, h = sh * s;
  ctx.setTransform(-1, 0, 0, 1, cols, 0);
  ctx.clearRect(0, 0, cols, rows);
  ctx.drawImage(src, (cols - w) / 2, (rows - h) / 2, w, h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function segment() {
  const now = performance.now();
  if (!seg || segBusy || now - lastSeg < 66) return;     // ~15 masks a second is plenty
  lastSeg = now; segBusy = true;
  try {
    const r = seg.segmentForVideo(cam, segClock());
    const m = r.confidenceMasks && r.confidenceMasks[0];
    if (m) {
      const f = m.getAsFloat32Array();
      if (!maskSrc || maskSrc.width !== m.width || maskSrc.height !== m.height) {
        maskSrc = Object.assign(document.createElement('canvas'), { width: m.width, height: m.height });
        maskSrcX = maskSrc.getContext('2d'); maskImg = maskSrcX.createImageData(m.width, m.height);
      }
      for (let i = 0; i < f.length; i++) maskImg.data[i * 4 + 3] = f[i] * 255;
      maskSrcX.putImageData(maskImg, 0, 0);
      cover(maskX, maskSrc, m.width, m.height);
    }
    r.close && r.close();
  } catch (e) { console.warn(e); seg = null; }
  segBusy = false;
}

function listen() {
  if (!micAnalyser) return;
  micAnalyser.getFloatTimeDomainData(timeBuf);
  let rms = 0;
  for (let i = 0; i < timeBuf.length; i++) rms += timeBuf[i] * timeBuf[i];
  rms = Math.sqrt(rms / timeBuf.length);
  vol = lerp(vol, constrain(map(rms, 0.003, 0.08, 0, 1), 0, 1), rms > vol ? 0.5 : 0.08);
  const hz = rms > 0.01 ? detectPitch(timeBuf, LAB.audio().sampleRate) : 0;
  if (hz) pitch = lerp(pitch, constrain(map(Math.log2(hz), Math.log2(90), Math.log2(700), 0, 1), 0, 1), 0.2);
}

// plain autocorrelation, good enough for a speaking or singing voice
function detectPitch(buf, sr) {
  const n = 1024, minLag = Math.floor(sr / 900), maxLag = Math.floor(sr / 70);
  let best = 0, bestLag = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let c = 0;
    for (let i = 0; i < n; i++) c += buf[i] * buf[i + lag];
    if (c > best) { best = c; bestLag = lag; }
  }
  let e = 0; for (let i = 0; i < n; i++) e += buf[i] * buf[i];
  return best / e > 0.45 ? sr / bestLag : 0;
}

function mix(a, b, t) { return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t); }

function draw() {
  background(26, 24, 26);
  if (!cam || cam.readyState < 2) { idle(); return; }
  listen(); segment();
  cover(vidX, cam, cam.videoWidth, cam.videoHeight);
  const px = vidX.getImageData(0, 0, cols, rows).data;
  const mk = seg && maskImg ? maskX.getImageData(0, 0, cols, rows).data : null;

  const target = pitch < 0.5 ? mix(LOW, MID, pitch * 2) : mix(MID, HIGH, (pitch - 0.5) * 2);
  tint = mix(tint, target, 0.15);
  const lit = 0.12 + vol * 0.88;
  const fg = [tint[0] * lit, tint[1] * lit, tint[2] * lit];
  noStroke();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = (y * cols + x) * 4;
    const bright = (px[i] + px[i + 1] + px[i + 2]) / 765;
    const you = mk ? mk[i + 3] / 255 : 1;
    let d = bright * cell * (0.95 + vol * 0.35);
    if (you < 0.5) { d *= 0.45; fill(70, 64, 66); }        // the room: faint, uncolored
    else fill(fg[0], fg[1], fg[2]);
    if (d > 0.6) circle(x * cell + cell / 2, y * cell + cell / 2, d);
  }
}

function idle() {   // before the camera starts: a quiet field of dots
  noStroke(); fill(60, 56, 58);
  const t = LAB.reducedMotion ? 0 : frameCount * 0.01;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const d = noise(x * 0.08, y * 0.08, t) * cell * 0.7;
    circle(x * cell + cell / 2, y * cell + cell / 2, d);
  }
}

function windowResized() { resizeCanvas(windowWidth, windowHeight); layout(); }
