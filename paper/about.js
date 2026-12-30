/* About: the front page's watercolor, with a tiny brush over the portrait, and one long printout */
(() => {
const still = matchMedia('(prefers-reduced-motion: reduce)');

/* ---- over the drawing the brush shrinks to a fine tip, so the face can be tinted without being covered ---- */
const water = document.querySelector('canvas.wet'), box = document.querySelector('.portrait');
if (water?.__wc && box) {
  const FIGURE = [[365,14],[300,18],[240,38],[200,60],[158,108],[130,160],[116,230],[128,300],[110,350],[74,398],[74,430],[44,466],[18,500],[36,542],[80,556],[150,580],[132,664],[112,696],[200,748],[300,788],[400,800],[500,788],[590,754],[672,696],[656,650],[682,610],[680,582],[644,572],[628,484],[666,440],[640,400],[600,364],[586,330],[602,286],[560,246],[536,180],[520,130],[482,70],[430,30]], full = water.__wc.get(), tip = {brushSize: .0085, brushPigment: 8, brushWater: .3};
  const inside = (x, y) => { let hit = false; for (let i = 0, j = FIGURE.length - 1; i < FIGURE.length; j = i++) { const [a, b] = FIGURE[i], [p, q] = FIGURE[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) hit = !hit; } return hit; };
  let fine = null;
  water.parentElement.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(), on = inside((e.clientX - r.left) / r.width * 800, (e.clientY - r.top) / r.height * 800); if (on === fine) return; fine = on; const o = {}; for (const k in tip) o[k] = on ? tip[k] : full[k]; water.__wc.set(o); }, {capture: true});      // before the brush itself hears about the move
}

/* ---- the printout feeds out as you go down. It never goes back in ---- */
const paper = document.querySelector('.sheet');
if (paper && !still.matches) { let out = 0; const step = () => { const r = paper.getBoundingClientRect(), v = Math.min(r.height, Math.max(120, innerHeight * .9 - r.top)); if (v > out) out = v; if (out >= r.height - 2) { paper.style.clipPath = ''; removeEventListener('scroll', step); return; } paper.style.clipPath = `inset(-10px -40px ${(r.height - out).toFixed(0)}px -10px)`; }; addEventListener('scroll', step, {passive: true}); addEventListener('resize', step); addEventListener('beforeprint', () => { paper.style.clipPath = ''; }); paper.addEventListener('focusin', () => { out = 1e6; step(); }); step(); }
})();
