/* TITLE, reworked (YEAR) from the p5 editor sketch P5_ID.
 *
 * Then: what the original did, in one or two lines (read lab-src/<slug>/original/).
 * Now:  what changed and why: new input, fixes, what stays the same.
 * Credits: anything the original credited, plus assets that aren't Sara's.
 *
 * Checklist (planning-notes/sketchbook_lab.md has the long version):
 *  - canvas fills the frame; windowResized() resizes it
 *  - nothing asks for camera/mic until a LAB.gate choice is clicked
 *  - a choice that works without camera/mic, where the idea allows
 *  - Web Audio via LAB.audio()/LAB.mic()/LAB.loadAudio() instead of p5.sound
 *  - ML from MediaPipe tasks-vision, loaded only after consent
 *  - touch works (touchStarted/touchMoved only preventDefault on the canvas)
 *  - LAB.reducedMotion calms the motion
 *  - assets compressed (ffmpeg for audio, small PNG/JPG), kept in ./assets
 */

function setup() {
  pixelDensity(Math.min(2, displayDensity()));
  createCanvas(windowWidth, windowHeight).parent(document.querySelector('main'));

  LAB.gate({
    title: 'TITLE',
    uses: ['Camera'],
    text: 'One or two sentences: what it does and what to try.',
    note: 'Camera video is processed in your browser and never recorded or sent anywhere.',
    choices: [
      { label: 'Start with camera', primary: true, run: async () => { window.cam = await LAB.camera(); } },
      { label: 'Try without camera', run: async () => {} }
    ]
  });
}

function draw() {
  background(245, 242, 239);
  // idle state shows behind the start card until LAB.running is true
}

function windowResized() { resizeCanvas(windowWidth, windowHeight); }
