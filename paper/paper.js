// Pencil marks for the paper test: a line under each project's small title, and a drawn arrow
// where a link leads somewhere. Each is drawn once when it comes into view, and again on hover.
(() => {
  const NS = 'http://www.w3.org/2000/svg', still = matchMedia('(prefers-reduced-motion:reduce)').matches
  const defs = document.createElementNS(NS, 'svg')
  defs.setAttribute('width', 0); defs.setAttribute('height', 0); defs.setAttribute('aria-hidden', 'true'); defs.style.position = 'absolute'
  defs.innerHTML = `<filter id="paper-pencil" x="-15%" y="-40%" width="130%" height="180%">
    <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" result="hand"/>
    <feDisplacementMap in="SourceGraphic" in2="hand" scale="5" xChannelSelector="R" yChannelSelector="G" result="line"/>
    <feTurbulence type="fractalNoise" baseFrequency=".62 .5" numOctaves="3" seed="9" result="paper"/>
    <feColorMatrix in="paper" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 4.35" result="grain"/>
    <feComposite in="line" in2="grain" operator="in" result="waxy"/>
    <feComponentTransfer in="line" result="faint"><feFuncA type="linear" slope=".38"/></feComponentTransfer>
    <feMerge><feMergeNode in="faint"/><feMergeNode in="waxy"/></feMerge></filter>`
  document.body.append(defs)

  const spline = p => {
    let d = `M${p[0]}`
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c
      d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(n => n.toFixed(1)).join(' ')}`
    }
    return d
  }
  const ink = d => `<path pathLength="1" d="${d}"/><path pathLength="1" transform="translate(1.5 -1.2)" d="${d}"/>`
  const seen = new IntersectionObserver(all => all.forEach(e => {
    if (e.isIntersecting) { seen.unobserve(e.target); e.target.classList.replace('wait', 'draw') }
  }), { threshold: .4 })
  function sketch(host) {
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'pencil' + (still ? '' : ' wait'))
    host.append(svg); if (!still) seen.observe(svg); return svg
  }
  const again = svg => { if (still || svg.classList.contains('wait')) return; svg.classList.remove('draw'); void svg.getBoundingClientRect(); svg.classList.add('draw') }

  document.querySelectorAll('.card .num > span:last-child').forEach(n => { // underline the small title
    const svg = sketch(n)
    const fit = () => {
      const w = n.offsetWidth
      svg.style.cssText = `left:0;bottom:-3px;width:${w}px;height:8px`
      svg.setAttribute('viewBox', `0 0 ${w} 8`)
      svg.innerHTML = ink(spline([[0, 5], [w * .3, 3.500], [w * .65, 5], [w, 3]]))
    }
    fit(); new ResizeObserver(fit).observe(n)
    n.closest('a').addEventListener('mouseenter', () => again(svg))
  })
  document.querySelectorAll('.more .arrow').forEach(a => {
    if (a.textContent.trim() != '→') return
    a.textContent = ''; a.className = 'pencil-arrow'
    const svg = sketch(a); svg.setAttribute('viewBox', '0 0 46 16'); svg.setAttribute('width', 46); svg.setAttribute('height', 16)
    svg.innerHTML = '<path pathLength="1" d="M2 9C14 7 28 8.500 42 8M33 2L43 8L34 14"/>'
    a.closest('a').addEventListener('mouseenter', () => again(svg))
  })
})()
