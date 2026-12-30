/* Lettering: League Gothic titles, Libre Caslon text, punched dots only for the archive and the ways to other projects.
   Loaded in the head so it is there before anything is drawn. */
(() => {
const root = document.documentElement;
const plan = 'ac'; if (plan !== 'now') root.dataset.type = plan;
/* running text comes in five sizes only: each odd size goes to the nearest one. Words inside drawings stay as drawn. */
function five() {
  const small = innerWidth <= 940, steps = small ? [16, 17, 18, 25, 33] : [16, 17, 19, 31, 44], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), todo = [];
  while (walk.nextNode()) { const e = walk.currentNode.parentElement; if (!walk.currentNode.textContent.trim() || e.closest('svg, script, style, #fig, .letters-switch, .typed, .wall .text-poster')) continue;
    const s = getComputedStyle(e), px = parseFloat(s.fontSize), odd = !/Libre Caslon|League/.test(s.fontFamily.split(',')[0]); if (/League/.test(s.fontFamily.split(',')[0])) continue;
    if (px > 60) { todo.push([e, null]); continue; }
    const to = steps.reduce((a, b) => Math.abs(b - px) < Math.abs(a - px) ? b : a); if (to !== px || odd) todo.push([e, to, odd]); }
  for (const [e, to, odd] of todo) { if (to === null) { e.classList.add('giant'); continue; } e.style.setProperty('font-size', to + 'px', 'important'); if (odd) e.style.setProperty('font-family', 'var(--caslon)', 'important'); }
}
document.addEventListener('DOMContentLoaded', () => {
  if (plan !== 'now') five();
});
})();
