/* The opening: a keypunch, live in 3D. Modelled and lit in Blender (paper/model/keypunch.py), drawn here with three.js.
   It comes together, types a name onto a card, and then it is the menu: the guide cards in the hopper open the work,
   the finished card opens About, the keys type, and dragging turns it. The still image is what shows without WebGL. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const slot = document.querySelector('.machine'), hero = slot?.closest('.hero');
if (slot) start().catch(e => { console.error(e); slot.classList.add('is-still'); });

async function start() {
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, dir = slot.dataset.model, small = matchMedia('(max-width:620px)');
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'}), cv = renderer.domElement;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.setClearColor(0, 0);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(17, 1, 5, 120);

/* ---- light: a tall window on the left, a strip on the right, and the soft light already baked into the model */
{ const s = new THREE.Scene(), glow = (c, k) => new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide});
  const room = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), ['#c9c7c2', '#d3d1cc', '#ffffff', '#dedcd7', '#b9b7b2', '#8d8b88'].map((c, i) => glow(c, [.50, .34, .95, .26, .46, .20][i]))); room.material.forEach(m => m.side = THREE.BackSide); s.add(room);
  const pane = (w, h, x, y, z, k, c = '#fff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(c, k)); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  pane(5, 6, -8, 3, 4, 7); pane(1.2, 8, 8.5, 1, 3, 5); pane(7, 3, 0, 5.6, 1, 4); pane(3, 7, 3.4, -1, 9.4, .05, '#111'); pane(2.4, 7, -3.6, -1, 9.6, .05, '#111');
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .02).texture; scene.environmentIntensity = .74; }
const sun = new THREE.DirectionalLight('#fff6ea', 2.15); sun.position.set(-9, 13.5, 8.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(small.matches ? 2048 : 4096); sun.shadow.radius = small.matches ? 3 : 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 8, bottom: -8, near: 4, far: 34}); scene.add(sun, sun.target);

/* ---- the model */
const tl = new THREE.TextureLoader(), [gltf, light, under, wear, detail, grain, stuck] = await Promise.all([new GLTFLoader().loadAsync(dir + 'keypunch.glb?6'), tl.loadAsync(dir + 'light.webp?6'), tl.loadAsync(dir + 'floor.webp?4'), tl.loadAsync(dir + 'wear.webp?4'), tl.loadAsync(dir + 'detail.webp?1'), tl.loadAsync(dir + 'grain.webp?1'), tl.loadAsync(dir + 'stickers.webp?3'), new Promise(r => window.TYPE ? TYPE.ready(r) : r()), document.fonts.load('80px "League Gothic"')]);
light.flipY = false; light.channel = 1; light.anisotropy = 4;
wear.flipY = false; for (const t of [detail, grain]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } grain.repeat.set(1.25, 1.25);
/* What years of use leave on each surface. x: smudges and dirt, y: scratches, z: paint rubbed off the edges, w: brushed lines */
const USE = {shell: [.08, .03, 0, 0], alu: [.12, .06, 0, .10], paint: [.10, .04, 0, 0], dark: [.12, .06, 0, 0], black: [.12, .08, 0, 0], steel: [.15, .08, 0, .10], chrome: [.10, .05, 0, 0], key: [.08, .03, 0, 0], keyblue: [.08, .03, 0, 0], rubber: [.15, 0, 0, 0], card: [.4, 0, 0, 0], divider: [.4, 0, 0, 0]};      // a well kept machine: clean enamel, plain satin metal
function used(m, amount, atlas) {
  m.onBeforeCompile = (h) => { Object.assign(h.uniforms, {tDetail: {value: detail}, tWear: {value: wear}, uUse: {value: new THREE.Vector4(...amount)}});
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvW=uv;');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vW; uniform sampler2D tDetail, tWear; uniform vec4 uUse;`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      { vec3 a=texture2D(tDetail,vW*.17).rgb, b=texture2D(tDetail,vW.yx*.41+.37).rgb, c=texture2D(tDetail,vW*1.3+.61).rgb;
        float cloud=(a.r*.6+b.r*.4)-.5, fine=c.r-.5, line=max(a.g,b.g*.75), dust=max(b.b,c.b*.6), sky=${atlas ? 'texture2D(aoMap,vAoMapUv).r' : '1.'};
        diffuseColor.rgb*=1.+uUse.x*(cloud*.20+fine*.07);
        float dirt=uUse.x*smoothstep(.72,.12,sky)*smoothstep(-.28,.30,cloud+fine*.5); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.60,.54,.46),dirt*.75);
        roughnessFactor=clamp(roughnessFactor+uUse.x*(cloud*.42+fine*.16)+dirt*.2,.07,1.);
        float br=(texture2D(tDetail,vec2(vW.x*.10,vW.y*5.3)).r+texture2D(tDetail,vec2(vW.x*.23,vW.y*13.1)).r)-1.; diffuseColor.rgb*=1.+uUse.w*br*.55; roughnessFactor=clamp(roughnessFactor+uUse.w*br*.45,.07,1.);
        if(uUse.w>0.){ vec3 vn=normalize(vNormal), ve=normalize(vViewPosition); float q=vW.x*1.25+vW.y*.55+dot(vn,ve)*5.+vn.x*4.+ve.x*9.; float sheen=pow(.5+.5*sin(q),3.)+.35*pow(.5+.5*sin(q*2.3+1.4),6.); diffuseColor.rgb*=.94+sheen*.62; }      // brushed sheet catches the window in soft bands, and they slide as the machine turns
        float lum=dot(diffuseColor.rgb,vec3(.33)); diffuseColor.rgb=mix(diffuseColor.rgb,lum>.12?diffuseColor.rgb*.62:diffuseColor.rgb*2.+.035,line*uUse.y*.55); roughnessFactor=mix(roughnessFactor,.62,line*uUse.y*.6);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.40,.37),dust*uUse.x*.35);
        ${atlas ? `if(uUse.z>0.){ float e=texture2D(tWear,vAoMapUv).r*smoothstep(.45,.75,sky); float edge=smoothstep(.12,.45,e); float gone=edge*smoothstep(.60,.67,e*.62+cloud*.8+fine*.8+.10)*uUse.z;
          float rim=edge*smoothstep(.52,.62,e*.62+cloud*.8+fine*.8+.10)*uUse.z-gone; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.66,max(rim,0.)*.8);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.49,.47)*(1.+fine*.5),gone); metalnessFactor=mix(metalnessFactor,.9,gone); roughnessFactor=mix(roughnessFactor,.38+fine*.3,gone); }` : ''} }`); };
  m.customProgramCacheKey = () => 'used2' + atlas;
}
const skin = (m, k) => { m.normalMap = grain; m.normalScale.set(k, k); };
const look = {paint: m => { skin(m, .16); m.roughness = .46; }, shell: m => { skin(m, .12); m.roughness = .42; }, alu: m => { m.metalness = 1; m.roughness = .32; m.color.set('#c9c9c6'); m.envMapIntensity = 1.05; }, dark: m => { skin(m, .20); m.roughness = .42; }, black: m => { skin(m, .14); m.color.set('#1b1b1d'); m.roughness = .52; }, steel: m => { m.metalness = 1; m.roughness = .26; m.color.set('#bfc1c3'); m.envMapIntensity = 1.05; }, chrome: m => { m.metalness = 1; m.roughness = .10; m.color.set('#dcdee0'); m.envMapIntensity = 1.1; }, lamp: m => { m.emissive.set('#ff3a10'); m.emissiveIntensity = .15; }, key: m => { skin(m, .07); m.roughness = .34; }, keyblue: m => { skin(m, .07); m.roughness = .34; }};
const part = {}, mats = {};
gltf.scene.updateMatrixWorld(true); for (const o of [...gltf.scene.children]) { if (o.name === 'cord') continue; part[o.name] = o; scene.add(o); }
{ const lay = (r, ...p) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(...q))), 90, r, 10), new THREE.MeshStandardMaterial({color: '#141416', roughness: .6})); m.name = 'cord'; return m; };
  part.cord = new THREE.Group(); part.cord.add(lay(.05, [3.9, .3, -2.2], [4.7, .06, -2.3], [5.6, .05, -1.9], [7.2, .05, -1.95], [9.5, .05, -1.2], [13, .05, -1.5], [20, .05, -.6]), lay(.045, [3.0, .22, .0], [3.1, .05, .45], [2.8, .05, .8], [2.7, .22, 1.3])); scene.add(part.cord); }
scene.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; if (m.name === 'cord') return;
  const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); uv[i*2] = (a > b && a > c ? p.getZ(i) : p.getX(i)); uv[i*2+1] = (b >= a && b >= c ? p.getZ(i) : p.getY(i)); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (!mats[m.material.name]) { m.material.aoMap = light; look[m.material.name]?.(m.material); if (USE[m.material.name]) used(m.material, USE[m.material.name], true); mats[m.material.name] = m.material; } });

/* ---- what is inside, after the IBM 29 parts catalog (paper/model/works.py). It comes in its own file; phones fetch it only when asked */
const inner = {}, coats = {}, home = new Map(); let opened = null;
const works = () => opened ||= (async () => {
  const [buf, shade] = await Promise.all([fetch(dir + 'works.bin?2').then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), tl.loadAsync(dir + 'works.webp?2')]); shade.flipY = false; shade.channel = 1; shade.anisotropy = 4;
  const b = new Uint8Array(buf), n = new DataView(buf).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let at = 4 + n;
  const get = (n, c, w) => { const o = new Int32Array(n * c); for (let q = 0; q < c; q++) { let v = 0; for (let i = 0; i < n; i++) { let z = 0; for (let k = 0; k < w; k++) z |= b[at + k * n + i] << 8 * k; v += z & 1 ? -(z + 1 >> 1) : z >> 1; o[i * c + q] = v; } at += w * n; } return o; };
  const LOOK = {cast: ['#8d8f8c', .55, 0], copper: ['#b8683a', .36, .9], brass: ['#c9a254', .34, .9], phenolic: ['#4b2a1b', .5, 0], nylon: ['#cbbf9d', .5, 0], red: ['#b3261c', .55, 0], yellow: ['#cf9a2a', .6, 0], blue: ['#27509a', .6, 0], ribbon: ['#17171b', .75, 0]};
  const coat = m => coats[m] ||= (() => { const o = mats[m] ? new THREE.MeshStandardMaterial().copy(mats[m]) : new THREE.MeshStandardMaterial({color: LOOK[m][0], roughness: LOOK[m][1], metalness: LOOK[m][2]}); o.name = 'in_' + m; o.aoMap = shade; o.aoMapIntensity = 1; if (m === 'cast') skin(o, .22); used(o, {cast: [.15, .05, 0, 0], steel: [.15, .08, 0, .10], brass: [.15, .05, 0, .08]}[m] || [.12, .04, 0, 0], true); return o; })();
  for (const d of list) { const g = new THREE.Group(); g.name = d.name; g.position.fromArray(d.t); g.quaternion.fromArray(d.r); g.scale.fromArray(d.s);
    for (const p of d.p) { const P = get(p.n, 3, 3), N = get(p.n, 3, 2), L = get(p.n, 2, 3), X = get(p.i, 1, 3), pos = new Float32Array(p.n * 3), nor = new Int8Array(p.n * 4), li = new Uint16Array(p.n * 2), uv = new Float32Array(p.n * 2);
      for (let i = 0; i < p.n; i++) { for (let k = 0; k < 3; k++) { pos[i*3+k] = P[i*3+k] / 65535 * p.e + p.lo[k]; nor[i*4+k] = N[i*3+k]; } li[i*2] = L[i*2]; li[i*2+1] = L[i*2+1]; const a = Math.abs(nor[i*4]), c = Math.abs(nor[i*4+1]), e = Math.abs(nor[i*4+2]); uv[i*2] = a > c && a > e ? pos[i*3+2] : pos[i*3]; uv[i*2+1] = c >= a && c >= e ? pos[i*3+2] : pos[i*3+1]; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('uv1', new THREE.BufferAttribute(li, 2, true)); geo.setIndex(new THREE.BufferAttribute(p.n > 65535 ? new Uint32Array(X) : new Uint16Array(X), 1));
      const m = new THREE.Mesh(geo, coat(p.m)); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.visible = false; scene.add(g); inner[d.name] = g; home.set(g, g.position.clone()); }
})();

/* ---- the small parts come fused together in the file: take them apart so each can move */
function carve(from, sort) {                                // sort(centre, material) names the piece a loose bit belongs to, or nothing to leave it
  const out = {}; from.updateMatrixWorld(true); const meshes = []; from.traverse(m => m.isMesh && meshes.push(m));
  for (const m of meshes) { const g = m.geometry, p = g.attributes.position, ix = g.index.array, up_ = new Int32Array(p.count).map((_, i) => i), seen_ = new Map(), root = i => { while (up_[i] !== i) i = up_[i] = up_[up_[i]]; return i; };
    for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 4e3)},${Math.round(p.getY(i) * 4e3)},${Math.round(p.getZ(i) * 4e3)}`; seen_.has(k) ? up_[root(i)] = root(seen_.get(k)) : seen_.set(k, i); }
    for (let t = 0; t < ix.length; t += 3) { up_[root(ix[t + 1])] = root(ix[t]); up_[root(ix[t + 2])] = root(ix[t]); }
    const boxes = new Map(), v = V(); for (let i = 0; i < p.count; i++) { const k = root(i); if (!boxes.has(k)) boxes.set(k, new THREE.Box3()); boxes.get(k).expandByPoint(v.fromBufferAttribute(p, i)); }
    const name = new Map(); for (const [k, b] of boxes) name.set(k, sort(b.getCenter(V()), m.material.name)); const lists = {}; for (let t = 0; t < ix.length; t += 3) (lists[name.get(root(ix[t])) || ''] ||= []).push(ix[t], ix[t + 1], ix[t + 2]);
    if (Object.keys(lists).every(n => !n)) continue;
    for (const n in lists) { const q = new THREE.BufferGeometry(); for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.setIndex(lists[n]); if (!n) { m.geometry = q; continue; } const o = new THREE.Mesh(q, m.material); o.castShadow = o.receiveShadow = true; (out[n] ||= []).push(o); } if (!lists['']) m.visible = false, m.removeFromParent(); }
  return out;
}
const pivot = (ms, at) => { const g = new THREE.Group(); g.position.copy(at); ms.forEach(m => { m.position.copy(at).negate(); g.add(m); }); return g; };
{ const kt = .115, KO = V(3.65, .295, 1.80), spots = [], pt = .234; for (let i = 0; i < 12; i++) spots.push([i > 0 && i < 11 ? '1234567890'[i - 1] : 'blue' + i, -1.32 + i * pt, -.50]);
  for (let q = 0; q < 3; q++) { const z = -.26 + q * .236; spots.push(['left' + q, -1.10 - pt * 1.13 + q * .065, z]); for (const c of [10, 11]) spots.push([`right${q}${c}`, -1.10 + c * pt + q * .065, z]); }
  const got = carve(part.keys_rest, c => { const d = c.clone().sub(KO), x = d.x, zz = d.z * Math.cos(kt) - d.y * Math.sin(kt) ; return spots.reduce((a, b) => Math.hypot(b[1] - x, b[2] - zz) < Math.hypot(a[1] - x, a[2] - zz) ? b : a)[0]; });
  const KR = part.keys_rest; scene.remove(KR); delete part.keys_rest; for (const n in got) { const o = pivot(got[n], V()); o.position.copy(KR.position); o.scale.copy(KR.scale); o.name = 'key_' + n; part[o.name] = o; scene.add(o); } }
const pa = Math.atan2(.60, .66), PO = V(0, .71, .82), pOut = V(0, Math.sin(pa), Math.cos(pa)), pUp = V(0, Math.cos(pa), -Math.sin(pa)), toys = [];
{ const X = {skip: 2.98, prog: 3.32, feed: 3.66, print: 4.00, zero: 4.32, clear: 4.86}, on = {skip: 1, prog: 1, feed: 0, print: 1, zero: 1, clear: 0};
  const got = carve(part.keyboard, (c, m) => { if (m === 'lamp') return 'power'; if (m !== 'black') return ''; const d = c.clone().sub(PO), h = d.dot(pOut); if (h < .05 || h > .2) return ''; return Object.keys(X).find(k => Math.abs(X[k] - c.x) < .05) || ''; });
  for (const n in got) { const at = n === 'power' ? V(2.36, 0, 0).add(PO) : V(X[n], 0, 0).add(PO).addScaledVector(pOut, .03), o = pivot(got[n], at); part.keyboard.add(o); const pad = new THREE.Mesh(new THREE.BoxGeometry(.26, .42, .16)); pad.visible = false; pad.rotation.x = -pa; pad.position.copy(at).addScaledVector(pUp, .08).addScaledVector(pOut, .04); part.keyboard.add(pad); toys.push(pad.userData.toy = o.userData.toy = {name: n, o, at, on: n === 'power' ? 1 : on[n], was: on[n], v: 0, to: 0}); }
  for (const [n, from, x] of [['release', 'lane', -2.12], ['load', 'head', .87]]) { const g = carve(part[from], (c, m) => m === 'dark' && Math.abs(c.x - x) < .12 && c.y < 1.35 && c.z > -.6 ? n : '')[n]; if (!g) continue; const o = pivot(g, V()); part[from].add(o); toys.push(o.userData.toy = {name: n, o, at: V(), on: 0, v: 0, to: 0}); } }
/* three more controls, not on the real one: a switch that takes it apart, a button on the side that blows it up, and a big switch, close to you, that puts it back */
const red = new THREE.MeshStandardMaterial({color: '#c02a12', roughness: .34}), tar = new THREE.MeshStandardMaterial({color: '#17171a', roughness: .45}), tin = new THREE.MeshStandardMaterial({color: '#b4b4b2', roughness: .4, metalness: 1, envMapIntensity: .8}); used(tin, [.10, .04, 0, .08], false);
const words = (lines, w, h, px, ink = '#1b1b1d') => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${px}px Arial, Helvetica, sans-serif`; lines.forEach((l, i) => g.fillText(l, 256, c.height / 2 + (i - (lines.length - 1) / 2) * px * 1.08)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({map: t, transparent: true, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2})); };
const solid = (...ms) => ms.forEach(m => { m.castShadow = m.receiveShadow = true; });
{ const g = new THREE.Group(), X = 2.575; g.position.set(X, 0, 0).add(PO); g.rotation.x = -pa; part.keyboard.add(g);
  const well = new THREE.Mesh(new THREE.BoxGeometry(.084, .17, .022), tar), text = words(['TAKE', 'APART'], .235, .157, 128); well.position.z = .011; text.position.set(-.005, .205, .0145);
  const o = new THREE.Group(), stem = new THREE.Mesh(new THREE.CylinderGeometry(.034, .026, .15, 16), red), tip = new THREE.Mesh(new THREE.SphereGeometry(.034, 16, 10), red); stem.position.y = .075; tip.position.y = .15; const lean_ = new THREE.Group(); lean_.rotation.x = Math.PI / 2 + .37; lean_.add(stem, tip); o.add(lean_); o.position.z = .03;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(.19, .52, .18)); pad.visible = false; pad.position.set(0, .08, .05); solid(well, stem, tip); text.receiveShadow = true; g.add(well, text, o, pad); toys.push(pad.userData.toy = o.userData.toy = {name: 'apart', o, on: 0, was: 0, v: 0, to: 0}); }
/* after the big red switch on the side of old IBM machines: a black housing, a wide red paddle, On and Off in white. There are two: a small one on the side blows the machine up, a big one near you puts it back */
const draw = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; f(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, toneMapped: false}); };
const rocker = () => {
  const box = (P, x, y, w, h, k) => { P.moveTo(x + k, y); P.lineTo(x + w - k, y); P.quadraticCurveTo(x + w, y, x + w, y + k); P.lineTo(x + w, y + h - k); P.quadraticCurveTo(x + w, y + h, x + w - k, y + h); P.lineTo(x + k, y + h); P.quadraticCurveTo(x, y + h, x, y + h - k); P.lineTo(x, y + k); P.quadraticCurveTo(x, y, x + k, y); return P; };
  const black = new THREE.MeshStandardMaterial({color: '#1a1a1c', roughness: .5}); skin(black, .10); const O = [-.44, -.33, .60, .66], shape = box(new THREE.Shape(), -.52, -.42, 1.04, .84, .035); shape.holes.push(box(new THREE.Path(), ...O, .012));
  const house = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {depth: .15, bevelSize: .010, bevelThickness: .010, bevelSegments: 3, curveSegments: 8}), black); house.position.z = -.16;
  const e = [[O[0] - .006, O[1] - .006], [O[0] + O[2] + .006, O[1] - .006], [O[0] + O[2] + .006, O[1] + O[3] + .006], [O[0] - .006, O[1] + O[3] + .006]], n = [[-.315, -.215], [.035, -.215], [.035, .215], [-.315, .215]], pos = [], col = [], rim = new THREE.Color('#1d1d1f'), deep = new THREE.Color('#0c0b0b'), glow = new THREE.Color('#2e0b07');      // the sloping sides pick up a little red, like the real one
  const put = (q, z, c) => { pos.push(q[0], q[1], z); col.push(c.r, c.g, c.b); }; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, c = i === 0 ? deep : glow; put(e[i], -.004, rim); put(e[j], -.004, rim); put(n[j], -.13, c); put(e[i], -.004, rim); put(n[j], -.13, c); put(n[i], -.13, c); } put(n[0], -.13, deep); put(n[1], -.13, deep); put(n[2], -.13, deep); put(n[0], -.13, deep); put(n[2], -.13, deep); put(n[3], -.13, deep);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); fg.computeVertexNormals(); const well = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .55, side: THREE.DoubleSide}));
  const side = new THREE.Shape(); side.moveTo(-.10, -.085); side.lineTo(.35, -.10); side.quadraticCurveTo(.395, -.10, .40, -.055); side.lineTo(.40, .035); side.quadraticCurveTo(.395, .085, .34, .09); side.lineTo(-.10, .085); side.closePath();      // the paddle from the side: x comes towards you
  const pg = new THREE.ExtrudeGeometry(side, {depth: .27, bevelSize: .014, bevelThickness: .014, bevelSegments: 4, curveSegments: 10}); pg.translate(0, 0, -.135); pg.rotateY(-Math.PI / 2); const lean_ = new THREE.Group(), paddle = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({color: '#d3160d', roughness: .36})); lean_.rotation.x = .54; lean_.add(paddle); const o = new THREE.Group(); o.add(lean_); o.position.set(-.14, .02, -.13);
  const marks = new THREE.Mesh(new THREE.PlaneGeometry(.30, .72), draw(240, 576, g => { g.fillStyle = g.strokeStyle = '#ecebe7'; g.font = '84px Helvetica, Arial, sans-serif'; g.fillText('On', 120, 66); g.fillText('Off', 120, 514); g.lineWidth = 15; g.beginPath(); g.moveTo(120, 128); g.lineTo(120, 234); g.stroke(); g.beginPath(); g.arc(120, 392, 47, 0, 7); g.stroke(); })); marks.position.set(.345, 0, .004);
  const body = new THREE.Group(); body.add(house, well, o, marks);
  return [body, o]; };
{ const g = new THREE.Group(); g.applyMatrix4(new THREE.Matrix4().makeTranslation(-5.82, 0, 0).multiply(new THREE.Matrix4().makeRotationZ(-Math.atan(.075))).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(-.60, .56, .002)));
  const [body, o] = rocker(), text = words(['EXPLODE'], .54, .122, 104, '#1b1b1d'); body.scale.setScalar(.45); body.position.set(.03, -.02, .074); text.position.set(.03, -.31, .004); body.traverse(m => { if (m.isMesh && !m.material.transparent) m.castShadow = true; }); g.add(body, text); part.base.add(g); toys.push(body.userData.toy = {name: 'explode', o, on: 0, was: 0, v: 0, to: 0}); }
const big = new THREE.Group(); { const [body, o] = rocker(); body.position.y = -.24; const text = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .45), draw(768, 288, g => { g.fillStyle = '#1b1b1d'; g.font = '132px "League Gothic"'; g.letterSpacing = '4px'; ['PUT BACK', 'TOGETHER'].forEach((l, i) => g.fillText(l, 384, 78 + i * 134)); })); big.add(body, text); big.userData.text = text;
  const t = {name: 'back', o, on: 0, was: 0, v: 0, to: 0}; toys.push(t); big.userData.toy = t; big.visible = false; scene.add(big); }
const toy = n => toys.find(t => t.name === n) || {on: 1};

/* ---- stickers, on the paint like on a laptop lid. All of them are Sara's own images. Cells of stickers.webp, 4 x 4: dog, cat, vulture, Secondhand Futures / 4 kept for Central Integrity, big-hair and bald Walkheads, portrait / the cloak, listen, computadora / ceramic hand, doll hand */
stuck.colorSpace = THREE.SRGBColorSpace; stuck.anisotropy = 8;
{ const vinyl = new THREE.MeshStandardMaterial({map: stuck, transparent: true, depthWrite: false, roughness: .4, envMapIntensity: .7, normalMap: grain, normalScale: new THREE.Vector2(.06, .06), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}); used(vinyl, [.35, .5, 0, 0], false);
  const under_ = new THREE.MeshBasicMaterial({map: stuck, color: 0, transparent: true, opacity: .38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1});
  const front = new THREE.Matrix4(), CB = 2.25 / Math.hypot(1.5, 2.25), SB = 1.5 / Math.hypot(1.5, 2.25), slope = new THREE.Matrix4().set(1, 0, 0, 0, 0, CB, SB, 1.875, 0, -SB, CB, -.75, 0, 0, 0, 1); let nth = 0;
  const stick = (on, cell, size, x, y, z, turn, plane, face = vinyl) => { const g = new THREE.PlaneGeometry(size, size), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (cell % 4 + u.getX(i)) / 4, (3 - (cell / 4 | 0) + u.getY(i)) / 4);
    const o = new THREE.Group(), a = new THREE.Mesh(g, under_), b = new THREE.Mesh(g, face); a.position.set(.006, -.014, 0); b.position.z = .003; b.receiveShadow = true; a.renderOrder = ++nth; b.renderOrder = ++nth; o.add(a, b); o.applyMatrix4(plane.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationZ(turn))); scene.add(o); on.attach(o); };
  /* foil: the white of one sticker shifts through the rainbow as the machine turns */
  const foil = vinyl.clone(); foil.roughness = .22; foil.envMapIntensity = 1; foil.onBeforeCompile = h => { h.fragmentShader = h.fragmentShader.replace('#include <lights_fragment_begin>', `{ vec3 e = normalize(vViewPosition); vec2 q = vMapUv * 4.; float s = dot(normal, e) * 2.6 + dot(e.xy, vec2(1.7, .9)) + q.x * .75 + q.y * .55 + .08 * sin(q.x * 9. + q.y * 7.);
    vec3 bow = .5 + .5 * cos(6.2832 * (s + vec3(0., .33, .67))); float white = smoothstep(.55, .9, dot(material.diffuseColor, vec3(.333))); material.diffuseColor = mix(material.diffuseColor, mix(vec3(.86), bow, .36), white); }
    #include <lights_fragment_begin>`); }; foil.customProgramCacheKey = () => 'foil';
  const M4 = () => new THREE.Matrix4(), lean = Math.atan(.075), left = M4().makeTranslation(-5.82, 0, 0).multiply(M4().makeRotationZ(-lean)).multiply(M4().makeRotationY(-Math.PI / 2)), right = M4().makeTranslation(4.27, 0, 0).multiply(M4().makeRotationZ(lean)).multiply(M4().makeRotationY(Math.PI / 2));      // on the left side x runs toward the front (z), on the right side toward the back
  const lid = slope.clone().multiply(M4().makeTranslation(0, .05, .22)).multiply(M4().makeRotationX(Math.atan2(.098, 1.485))), top = M4().makeTranslation(0, 3.22, 0).multiply(M4().makeRotationX(-Math.PI / 2)), e = .004;
  stick(part.hopper, 2, .92, 1.60, 2.66, -.766, .08, front); stick(part.hopper, 0, .86, 2.36, 2.36, -.766, -.09, front); stick(part.hopper, 1, .86, 3.18, 2.38, -.766, .07, front);
  stick(part.hood, 8, 1.0, -1.51, .76, e, -.05, lid); stick(part.hood, 12, 1.2, -1.36, 2.50, e, -1.50, top); stick(part.hood, 13, 1.12, -.68, 1.93, e, 1.66, top);
  stick(part.base, 5, 1.30, -2.10, 2.20, e, .07, left); stick(part.base, 3, 1.05, -2.22, .92, e, -.08, left); stick(part.base, 9, 1.16, -1.22, 1.18, e, .06, left, foil);
  stick(part.base, 7, 1.22, 2.16, 2.24, e, -.06, right); stick(part.base, 6, 1.15, 2.14, .98, e, .05, right); stick(part.base, 10, 1.10, 1.08, .92, e, .08, right);
  /* the name plate: the keypunch this one is modeled on */
  const pc = document.createElement('canvas'); pc.width = 1024; pc.height = 236; const g = pc.getContext('2d'); g.fillStyle = '#17171a'; g.beginPath(); g.roundRect(0, 0, 1024, 236, 16); g.fill(); g.strokeStyle = '#8d8d8a'; g.lineWidth = 5; g.beginPath(); g.roundRect(13, 13, 998, 210, 9); g.stroke();
  g.fillStyle = '#ecebe5'; g.textBaseline = 'middle'; g.font = '700 124px Helvetica, Arial, sans-serif'; g.fillText('IBM 029', 48, 124); g.font = '600 58px Helvetica, Arial, sans-serif'; g.fillText('CARD', 640, 86); g.fillText('PUNCH', 640, 154);
  const pt_ = new THREE.CanvasTexture(pc); pt_.colorSpace = THREE.SRGBColorSpace; pt_.anisotropy = 8; const plate = new THREE.Mesh(new THREE.BoxGeometry(1.30, .30, .03), [0, 0, 0, 0, 1, 0].map(f => new THREE.MeshStandardMaterial(f ? {map: pt_, transparent: true, roughness: .45} : {color: '#17171a', roughness: .5}))); plate.position.set(2.86, 3.10, -.748); plate.castShadow = plate.receiveShadow = true; scene.add(plate); part.hopper.attach(plate); }

const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.ShadowMaterial({color: '#2b2320', opacity: .26})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
const dim = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {t: {value: under}, k: {value: 0}}, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t;uniform float k;varying vec2 u;void main(){vec2 e=min(u,1.-u);float a=clamp((.97-texture2D(t,u).r)*.62,0.,.6)*smoothstep(0.,.16,min(e.x,e.y))*k;gl_FragColor=vec4(.10,.085,.08,a);}'})); dim.rotation.x = -Math.PI / 2; dim.position.y = .004; dim.renderOrder = -1; floor.renderOrder = -2; scene.add(floor, dim);

const early = !calm && !small.matches; let ready = false, staged = false; cv.style.visibility = 'hidden';   // drawn out of sight, to warm up, until the parts are where the opening starts

/* ---- where things are, as in the model */
const bt = Math.atan(1.5 / 2.25), LY = -.6, HX = .62, CW = 2.62, CH = CW * .48, up = V(0, Math.cos(bt), -Math.sin(bt)), outw = V(0, Math.sin(bt), Math.cos(bt));
const bed = new THREE.Group(); bed.position.set(0, 1.875, -.75).addScaledVector(outw, -.42); bed.rotation.x = -bt; scene.add(bed);
const kdown = V(0, -Math.cos(.115), -Math.sin(.115)).multiplyScalar(.055);

/* ---- cards: printed by the machine, with holes that are really holes */
const TW = 1400, TH = 672, K = TW / 2000, LINES = [[140, 162, 84], [96, 298, 57.6], [96, 405, 57.6], [96, 512, 57.6]];
const holes = (ch) => { ch = ch.toUpperCase(); const at = s => s.indexOf(ch); if (ch === ' ') return []; if (at('ABCDEFGHI') >= 0) return [0, at('ABCDEFGHI') + 3]; if (at('JKLMNOPQR') >= 0) return [1, at('JKLMNOPQR') + 3]; if (at('STUVWXYZ') >= 0) return [2, at('STUVWXYZ') + 4]; if (at('0123456789') >= 0) return [at('0123456789') + 2]; return {'.': [0, 5, 10], ',': [2, 5, 10], '-': [1], '&': [0]}[ch] || []; };
const outline = (w, h, r, cut) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + cut * .57, y); s.lineTo(x - r, y); s.quadraticCurveTo(x, y, x, y - r); s.lineTo(x, -y + r); s.quadraticCurveTo(x, -y, x - r, -y); s.lineTo(-x + r, -y); s.quadraticCurveTo(-x, -y, -x, -y + r); s.lineTo(-x, y - cut); return s; };
const cardShape = (() => { const g = new THREE.ShapeGeometry(outline(CW, CH, .05, .17), 5), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / CW + .5, p.getY(i) / CH + .5); return g; })();
const stock = (() => { const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d'); g.fillStyle = '#f3ebd9'; g.fillRect(0, 0, TW, TH);
  let r = 3; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,95,60,${.03 + rnd() * .06})`; g.fillRect(rnd() * TW, rnd() * TH, 4 + rnd() * 14, 1); }
  g.fillStyle = '#a59b87'; g.font = `${17 * K}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 80; i++) for (let d = 0; d < 10; d++) g.fillText(d, (121 + i * 22.25) * K, (647 + d * 28.7) * K); return c; })();
const paper = (o) => { const m = new THREE.MeshStandardMaterial({roughness: .8, normalMap: grain, normalScale: new THREE.Vector2(.045, .045), envMapIntensity: .8, ...o}); return m; };
function newCard() {
  const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d'); g.drawImage(stock, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const m = new THREE.Mesh(cardShape, paper({map: t, alphaTest: .5, side: THREE.DoubleSide})); m.castShadow = m.receiveShadow = true;
  return {m, g, t, row: 0, n: 0, col: 0};
}
const headAt = (c, extra = 0) => HX - (110 + (c.n + extra) * LINES[c.row][2]) / 2000 * CW + CW / 2;       // where the card stands for its next letter
function print(c, ch, ink = true) {
  const [size, base, step] = LINES[c.row]; if (ink) window.TYPE?.strike(c.g, ch, (110 + (c.n + .5) * step) * K, base * K, size * K, '#22201f', Math.random());
  for (const r of holes(ch)) c.g.clearRect((121 + c.col * 22.25 - 7.5) * K, (589 + r * 28.8 - 12.5) * K, 15 * K, 25 * K);
  c.n++; c.col++; c.t.needsUpdate = true;
}

/* ---- the guide cards standing in the hopper: this is the menu */
const guides = [...slot.querySelectorAll('.machine-nav a[data-color]')].reverse().map((a, i) => {      // the first one stands at the back, highest: the stack reads from the top down
  const w = 2.5, y = 3.84 + i * .42, h = y - 2.05, c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d'); g.fillStyle = a.dataset.color; g.fillRect(0, 0, c.width, c.height);
  let r = 11 + i; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 700; k++) { g.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; g.fillRect(rnd() * 1024, rnd() * c.height, 5 + rnd() * 16, 1.4); }
  g.globalAlpha = .5; for (let k = 0; k < 260; k++) { const e = rnd(), x = e < .6 ? rnd() * 1024 : e < .8 ? rnd() * 7 : 1024 - rnd() * 7, q = e < .6 ? rnd() * rnd() * 9 : rnd() * c.height; g.fillStyle = 'rgba(255,248,232,.55)'; g.fillRect(x, q, 2 + rnd() * (e < .6 ? 26 : 4), 1 + rnd() * (e < .6 ? 2.5 : 22)); }       // rubbed edges
  g.globalAlpha = .10; for (let k = 0; k < 26; k++) { g.strokeStyle = rnd() > .5 ? '#fff' : '#000'; g.lineWidth = 1 + rnd() * 1.5; const x = rnd() * 1024, q = rnd() * c.height, a = rnd() * 6.3, l = 40 + rnd() * 190; g.beginPath(); g.moveTo(x, q); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + 8, q + Math.sin(a) * l * .5, x + Math.cos(a) * l, q + Math.sin(a) * l); g.stroke(); } g.globalAlpha = 1;
  g.fillStyle = '#fffdf6'; g.font = '146px "League Gothic", Impact, sans-serif'; g.textBaseline = 'alphabetic'; g.letterSpacing = '3px'; const s = a.textContent.toUpperCase(), fit = Math.min(1, 930 / g.measureText(s).width); g.save(); g.translate(48, 146); g.scale(fit, 1); g.fillText(s, 0, 0); g.restore();
  if (a.dataset.note) { g.font = '78px "League Gothic", Impact, sans-serif'; g.letterSpacing = '2px'; g.textAlign = 'right'; g.globalAlpha = .92; g.fillText(a.dataset.note.toUpperCase(), 980, 146); g.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const geo = new THREE.ExtrudeGeometry(outline(w, h, .07, .001), {depth: .022, bevelEnabled: false, curveSegments: 5}), p = geo.attributes.position, u = geo.attributes.uv; for (let k = 0; k < p.count; k++) u.setXY(k, p.getX(k) / w + .5, p.getY(k) / h + .5);
  const m = new THREE.Mesh(geo, paper({map: t, roughness: .66})); m.receiveShadow = true; m.position.set(2.13 + (i % 2 ? .012 : -.012), y - h / 2, -1.2 - i * .30); m.rotation.x = -.035; scene.add(m);
  return {a, m, y: m.position.y, lift: 0, want: 0};
});

/* ---- time */
let now = 0, speed = 1, awake = 0, busy = false, hot = null, gone = false; const tweens = new Set();
const ease = k => k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2, land = k => 1 - (1 - k) ** 4;
const tween = (ms, f, e = ease, wait = 0) => new Promise(done => { tweens.add({t: -wait, ms, f, e, done}); wake(); }), rest = ms => tween(ms, () => {});
const wake = () => { if (!awake) { last = 0; awake = requestAnimationFrame(frame); } }; let last = 0, still = 0;

/* ---- typing */
let card = null, target = 0, hit = 0, spin = 0, spinTo = 0, stacked = null, named = null; const down = new Map(), KEY = {'-': 'dash', ',': 'comma', '.': 'dot', '&': 'and', ' ': 'space'};
async function feed() { const c = card = newCard(); target = headAt(c); c.m.position.set(target, LY + 1.35, .055); bed.add(c.m); await tween(250, k => { c.m.position.y = LY + (1 - k) * 1.35; }); return c; }
async function type(c, ch, ink) {
  const o = part['key_' + (KEY[ch] || ch.toUpperCase())]; if (o) down.set(o, 1); await rest(8); print(c, ch, ink); if (ch !== ' ') hit = 1; spinTo += .12; target = headAt(c); wake();
}
async function write(c, s, ms) { for (const ch of s) { await type(c, ch); if (ms) await rest(ms * (.7 + Math.random() * .6)); } }
async function eject(c) { const x = c.m.position.x; target = null; card = null; await tween(290, k => { c.m.position.x = lerp(x, -3.42, k); }); }
async function file(c) { await eject(c); await tween(300, k => { c.m.position.y = lerp(LY, .575, k); c.m.position.z = .055 + .30 * Math.min(1, k * 4); }); if (stacked) { bed.remove(stacked.m); stacked.t.dispose(); stacked.m.material.dispose(); } stacked = c; c.m.position.z = .345; }
const a0 = .55, leanS = 1.5, leanTo = {p: V(-2.75, Math.cos(a0) * CH / 2 * leanS + .01, .72 * Math.tan(a0) + .10 - Math.sin(a0) * CH / 2 * leanS), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-a0, 0, .012))};
async function present(c, fast) {                           // the finished card comes off the machine and leans on its front
  backOf(c); scene.attach(c.m); const p = c.m.position.clone(), q = c.m.quaternion.clone(); named = c;
  await tween(fast ? 0 : 720, k => { c.m.position.lerpVectors(p, leanTo.p, k); c.m.position.addScaledVector(outw, Math.sin(k * Math.PI) * 1.5); c.m.quaternion.slerpQuaternions(q, leanTo.q, k); c.m.scale.setScalar(lerp(1, leanS, k)); });
}

const troll = await new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = dir + 'troll.webp?1'; });
/* ---- the name card can be picked up: it comes to you and turns over. Drag it or click it to turn it again, pull it down or click anywhere else to put it back */
const BACK = [['She-Her-They-Them', 170], ['Logician. INTP-T', 272], ['Vintage toy collector', 374], ['About me', 508, '#b8351a']], LINK = [70, 420, 860, 580]; let pull = 0, pullTo = 0, held = 0, heldTo = 0, turn = 0, turnTo = 0; const PI = Math.PI, qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), Y = V(0, 1, 0);
function backOf(c) {
  const k = document.createElement('canvas'); k.width = TW; k.height = TH; const g = k.getContext('2d'); g.fillStyle = '#f3ebd9'; g.fillRect(0, 0, TW, TH); let r = 8; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,95,60,${.03 + rnd() * .06})`; g.fillRect(rnd() * TW, rnd() * TH, 4 + rnd() * 14, 1); }
  for (const [l, base, ink = '#22201f'] of BACK) [...l].forEach((ch, n) => { if (ch !== ' ') window.TYPE?.strike(g, ch, (110 + (n + .5) * 62) * K, base * K, 103 * K, ink, Math.random()); });
  g.strokeStyle = '#b8351a'; g.lineWidth = 5 * K; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(112 * K, 533 * K); g.lineTo(606 * K, 533 * K); g.moveTo(646 * K, 482 * K); g.lineTo(752 * K, 482 * K); g.moveTo(722 * K, 456 * K); g.lineTo(752 * K, 482 * K); g.lineTo(722 * K, 508 * K); g.stroke();      // the way to the About page
  g.imageSmoothingQuality = 'high'; if (troll) for (let i = 0; i < 2; i++) g.drawImage(troll, 1575 * K, 54 * K, 510 * troll.width / troll.height * K, 510 * K);      // Sara's own drawing, from the pictorial
  g.globalCompositeOperation = 'destination-in'; g.setTransform(-1, 0, 0, 1, TW, 0); g.drawImage(c.t.image, 0, 0);      // the same holes, seen from behind
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); const m = new THREE.Mesh(cardShape, paper({map: t, alphaTest: .5, side: THREE.BackSide})); t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; m.receiveShadow = true; c.m.material.side = THREE.FrontSide; c.m.material.shadowSide = THREE.DoubleSide; c.m.material.needsUpdate = true; c.m.add(m);
}
function pickUp() { if (busy || gone || turning) return; heldTo = 1; pull = pullTo = 0; cv.style.touchAction = 'none'; hero.classList.add('is-held'); turnTo += PI; hot = null; wake(); }
function putDown() { heldTo = 0; pullTo = 0; cv.style.touchAction = ''; hero.classList.remove('is-held'); turnTo = Math.round(turnTo / PI / 2 + .01) * PI * 2; wake(); }
function carry() {
  const m = named.m, w = Math.min(W * (W > 620 ? .62 : .9), 640), D = 7, x = W > 620 ? W * .60 : W / 2, y = W > 620 ? seenH * .63 : midY, s = w * 2 * D * Math.tan(cam.fov * PI / 360) / H / CW, k = held;
  const p = V(x / W * 2 - 1, 1 - (y + pull) / H * 2, .5).unproject(cam).applyMatrix4(cam.matrixWorldInverse); p.multiplyScalar(-D / p.z).applyMatrix4(cam.matrixWorld);
  m.position.copy(leanTo.p).add(off(m)).lerp(p, k); m.scale.setScalar(1 / lerp(1 / leanS, 1 / s, k)); qa.copy(leanTo.q).slerp(cam.quaternion, k); m.quaternion.copy(qa).multiply(qb.setFromAxisAngle(Y, turn)); m.castShadow = k < .04;
}

/* ---- the opening */
const NAME = ['Sara Milkes Espinosa', 'Lead UX Researcher', 'People, automation and AI', 'PhD, Georgia Tech'];
const fly = [['foot', V(-9, 0, 1), 0], ['base', early ? V(13, 3.4, 0) : V(-9, 1.5, 3), 0, early ? 0 : .5], ['deck', V(-3, 5, 5), 0], ['lane', V(-2, 5, 5), 380], ['hood', V(-2.5, 6, 1), 300, -.5], ['drum', V(-1.5, 7, 4), 520], ['stacker', V(-7, 5, 2), 430], ['hopper', V(6, 6, -1), 360, .6], ['head', V(2, 5, 5), 560], ['keyboard', V(8, 1.6, 4), 480, -.6], ['cord', V(9, 0, 1), 700]];
const keys = Object.keys(part).filter(k => k.startsWith('key') && k !== 'keyboard').map(k => part[k]), _ = Object.values(part).forEach(o => home.set(o, o.position.clone()));
async function open() {
  busy = true;
  if (calm) { staged = true; dim.material.uniforms.k.value = 1; const c = newCard(); NAME.forEach((l, i) => { c.row = i; c.n = 0; if (i) c.col++; for (const ch of l) print(c, ch); }); bed.add(c.m); await present(c, true); ready = true; busy = false; return; }
  const go0 = [], put = (o, off, turn = 0) => (k) => { o.position.copy(home.get(o)).addScaledVector(off, 1 - k); if (o !== part.drum) o.rotation.y = turn * (1 - k); o.visible = k > 0; };
  const inside_ = early && await Promise.race([works().then(() => true, () => false), new Promise(r => setTimeout(r, 6000, false))]), lag = inside_ ? 1500 : 0; staged = true;
  if (inside_) { ['frame', 'gear0', 'gear1', 'gear2', 'gear3', 'gear4', 'gear5', 'gear6', 'gear7', 'bridge', 'stackdrive', 'interposer', 'punchdrive', 'motor', 'program', 'ribbon', 'feed', 'wiring'].forEach((n, i) => { const o = inner[n], g = n.startsWith('gear'), f = k => { o.position.copy(home.get(o)); if (n === 'frame') o.position.x -= (1 - k) * 12; else { o.position.x += (1 - k) * 13; o.position.y += Math.min(1, (1 - k) * 5) * (g ? .5 : 1.1); } o.visible = k > 0; if (g) o.rotation.y = (1 - k) * 5; }; f(0); go0.push(tween(g ? 480 : 620, f, land, i * 78 + (i > 8 ? 60 : 0))); });
    ['contacts', 'stems'].forEach((n, i) => { const o = inner[n], f = k => { o.position.copy(home.get(o)); o.position.x += (1 - k) * 9; o.visible = k > 0; }; f(0); go0.push(tween(700, f, land, 900 + i * 180)); }); }
  const o_ = k => { part.base.position.y = home.get(part.base).y + 3.1 * Math.min(1, (1 - k) * 6); };
  const go = fly.map(([n, off, wait, turn]) => { const f = put(part[n], off, turn); f(0); if (n === 'base' && inside_) { const f0 = f; return tween(1000, k => { f0(k); o_(k); }, land, wait + lag); } return tween(900, f, land, n === 'foot' ? 0 : wait + lag); });
  if (inside_) guides.forEach(g => g.m.visible = false);
  keys.forEach((o, i) => { const f = put(o, V(5 + (i * 37 % 11) * .3, 3 + (i * 53 % 17) * .22, 3)); f(0); go.push(tween(620, f, land, 760 + lag + i * 9)); });
  guides.forEach((g, i) => { const f = k => { g.m.position.y = g.y + (1 - k) * 6; g.m.visible = k > 0; }; f(0); go.push(tween(560, f, land, 1530 + lag - i * 70)); });
  go.push(tween(700, k => { dim.material.uniforms.k.value = k; }, ease, 600)); await Promise.all([...go, ...go0]); for (const n in inner) inner[n].visible = false; ready = true;
  const c = await feed(); for (let i = 0; i < NAME.length; i++) { if (i) { c.row = i; c.n = 0; c.col++; target = headAt(c); await rest(90); } await write(c, NAME[i], i ? 0 : 20); }
  await rest(90); await eject(c); await present(c); speed = 1; busy = false;
}

/* ---- what the cards open */
async function follow(g) {
  if (gone) return; if (heldTo) putDown(); gone = true; hot = null; const flat = boomTo > 0 || boom > 0; guides.forEach(o => o.want = o === g ? 1 : 0); speed = busy ? 7 : 1; while (busy) await rest(60); speed = 1; busy = true;
  if (!toy('power').on) toy('power').on = 1; if (!calm && !flat) { if (card) await file(card); const c = await feed(); await write(c, g.a.textContent, 6); file(c); await rest(330); }
  const url = new URL(g.a.href), kind = g.a.dataset.kind;
  if (url.pathname !== location.pathname) { location.href = g.a.href; setTimeout(() => { gone = busy = false; }, 800); return; }
  const to = document.querySelector(url.hash); to.scrollIntoView({behavior: calm ? 'auto' : 'smooth'}); history.replaceState(null, '', url.hash);
  if (kind) setTimeout(() => [...document.querySelectorAll('.drawer-toc .is-kind')][+kind]?.click(), calm ? 0 : 900);
  setTimeout(() => { g.want = 0; gone = busy = false; wake(); }, 700);
}
let line = Promise.resolve(), queued = 0;
function tap(ch) {                                          // someone types: a fresh card, one letter at a time
  if (busy || gone || boomTo || boom || queued > 24 || !toy('power').on) return; queued++;
  line = line.then(async () => { const c = card || await feed(); if (!ch) { queued--; return; } if (ch === '\n') { await file(c); if (toy('feed').on) await feed(); } else if (window.TYPE?.has(ch) !== false || ch === ' ' || /[a-z0-9]/i.test(ch)) { await type(c, ch, !!toy('print').on); await rest(40); if (c.n > 20) { await file(c); if (toy('feed').on) await feed(); } } queued--; }).catch(() => { queued = 0; });
}

/* ---- the controls, each doing what it did on the real one, more or less */
function flip(t, v = t.on ? 0 : 1) { t.on = v; t.to = v === t.was ? 0 : (t.was ? .75 : -.75); wake(); }
function play(t) {
  if (t.name === 'explode') { boomTo ? apart(0) : apart(1, true); return; }
  if (t.name === 'apart') { apart(); return; }
  if (t.name === 'back') { apart(0); return; }
  if (t.name === 'power') { t.on = t.on ? 0 : 1; t.v = 1; wake(); return; }                                          // off: the light goes out and the keys go dead
  if (t.name === 'release' || t.name === 'load') { t.v = 1; wake(); if (card ? t.name === 'release' : t.name === 'load') card ? tap('\n') : tap(''); return; }
  if (t.name === 'clear') { flip(t, 1); setTimeout(() => flip(t, 0), 180); if (card) tap('\n'); return; }              // springs back, and sends the card out
  flip(t); if (t.name === 'prog' || t.name === 'skip') spinTo += t.on ? 6.283 : -6.283; if (t.name === 'feed' && t.on && !card) tap('');      // print: holes only, or letters too
}
function strikeKey(o) { const n = o.name.slice(4); down.set(o, 1); wake(); if (/^left/.test(n)) return tap(' '); if (/^(right|blue)/.test(n)) return tap(card ? '\n' : ''); const ch = Object.keys(KEY).find(k => KEY[k] === n) || n.toLowerCase(); tap(ch); }

/* ---- the view */
let seenH = 700, midY = 400, W = 0, H = 0, view = [], wide = {vh: 700, d: 60, sx: 0, sy: 0}, dist = 40, sx = 0, sy = 0, yaw = -.36, pitch = .31, yawTo = yaw, pitchTo = pitch, px = 0, py = 0, pxTo = 0, pyTo = 0; const aim = V(0, 1.6, 0);
const corners = [[-5.82, 0, -2.9], [-5.82, 0, .17], [-5.6, 3, -2.9], [-4.8, 0, 1.2], [3.9, 0, 4.2], [-.3, 0, 4.2], [4.27, 0, .17], [.6, 5.55, -2.5], [3.5, 5.55, -2.5]].map(p => V(...p));
function place(y, p, d) { cam.position.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).multiplyScalar(d).add(aim); cam.lookAt(aim); cam.updateMatrixWorld(); }
function size() {
  const h = hero.getBoundingClientRect(), s = slot.getBoundingClientRect(); W = Math.round(h.width); H = Math.round(h.height); if (!W || !H) return; seenH = Math.min(H, innerHeight - h.top - scrollY); midY = s.top - h.top + s.height * .5;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.6e6 / (W * H)))); renderer.setSize(W, H, false); cam.aspect = W / H; cam.clearViewOffset(); cam.updateProjectionMatrix();
  let lo = 15, hi = 110, b; for (let i = 0; i < 22; i++) { dist = (lo + hi) / 2; place(-.36, .31, dist); b = [1e9, 1e9, -1e9, -1e9]; for (const c of corners) { const q = c.clone().project(cam), x = q.x * W / 2, y = -q.y * H / 2; b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; } b[2] - b[0] > s.width ? lo = dist : hi = dist; }
  sx = s.left - h.left - W / 2 - b[0]; sy = s.top - h.top - H / 2 - b[1]; for (const t of NAMES) t.w = 0; fit(); view = []; wake();
}

/* ---- taken apart, the way the parts catalog draws it */
const TEETH = [46, 34, 50, 46, 50, 40, 36, 52]; let boom = 0, boomTo = 0, moves = null; const O0 = V(), gap = new Map(), off = o => gap.get(o) || O0;
const APART = {foot: [-3, 0, 0], frame: [-3, 0, 0], bridge: [-3, 1.95, 0], stackdrive: [-4.6, 2.8, 0], interposer: [-3.6, 2.8, 0], ribbon: [4.3, 1.9, .4], program: [-.3, 2.8, 0], punchdrive: [.8, 2.8, 0], feed: [2.2, 2.9, 0], motor: [5.3, 2.8, 0], wiring: [7.6, 4.35, 0], deck: [-3.3, 6.75, 1.0], stacker: [-3.5, 6.9, 1.6], lane: [-3.2, 6.9, 1.6], head: [-2.9, 6.9, 2.0], base: [-3.8, 7.7, -1], hood: [4.0, 6.3, 0], drum: [3.9, 4.45, 0], hopper: [4.9, 5.5, 0], keyboard: [2.4, 1.6, .6], contacts: [2.4, 0, .6], stems: [2.4, .75, .6], keys: [2.4, 2.4, .6], cord: [0, 0, 0], card: [4.3, .1, 1.6]};
const TALL = {foot: [.4, 0, 0], frame: [.4, 0, 0], bridge: [.4, 2.1, 0], stackdrive: [-.3, 6.5, 0], interposer: [.3, 6.5, 0], ribbon: [4.9, 7.1, 0], program: [1.5, 6.5, 0], punchdrive: [2.3, 6.5, 0], feed: [-4.9, 3.3, 0], motor: [.2, 3.1, 0], wiring: [1.0, 4.8, 0], deck: [.5, 9.3, 1], stacker: [.3, 9.45, 1.6], lane: [.6, 9.45, 1.6], head: [.9, 9.45, 2], base: [.4, 10.9, -1], hood: [.3, 12.5, 0], drum: [-3.1, 12.2, 0], hopper: [1.2, 11.9, 0], keyboard: [.5, 1.7, 4], contacts: [.5, 0, 4], stems: [.5, .8, 4], keys: [.5, 2.5, 4], cord: [0, 0, 0], card: [-1.2, 0, 4.4]};      // on a phone the pieces go up, not sideways
TEETH.forEach((_, i) => { APART['gear' + i] = [-3, .9, 0]; TALL['gear' + i] = [.4, 1, 0]; });
const plan = () => { const l = [], T = W < 620 ? TALL : APART; for (const n in T) { const v = V(...T[n]); if (n === 'keys') keys.forEach(o => l.push([o, v, home.get(o)])); else if (n === 'card') named && l.push([named.m, v, leanTo.p]); else { const o = part[n] || inner[n]; if (o) l.push([o, v, home.get(o)]); if (n === 'deck') l.push([bed, v, bedAt]); if (n === 'hopper') guides.forEach(g => l.push([g.m, v, g.at ||= g.m.position.clone().setY(g.y)])); } } return l; };
const bedAt = bed.position.clone(), order = ['keys', 'keyboard', 'hopper', 'hood', 'base'];
const bang = new Map(), spun = new THREE.Quaternion();
function spread(k) { boom = k; part.cord.visible = k < .2; for (const m of part.cord.children) { m.material.transparent = k > 0; m.material.opacity = clamp(1 - k * 5, 0, 1); } for (const [o, v, h] of moves) { const g = gap.get(o) || V(); gap.set(o, g.copy(v).multiplyScalar(k)); o.position.copy(h).add(g); const b = bang.get(o); if (b) { const f = Math.sin(Math.PI * clamp(k, 0, 1)); o.quaternion.copy(b.q).premultiply(spun.setFromAxisAngle(b.a, b.w * f)); o.position.addScaledVector(b.p, f); } } dim.material.uniforms.k.value = Math.max(0, 1 - k); floor.material.opacity = .26 - .15 * k; for (const m of Object.values(mats)) m.aoMapIntensity = 1 - .7 * k; }
let turning = false;
async function apart(to = boomTo ? 0 : 1, blast = false) {
  if (turning || gone || to === boomTo || !ready && !busy) return; turning = true; boomTo = to; knob.textContent = to ? 'Put it back together' : 'Take it apart'; knob.setAttribute('aria-pressed', !!to); for (const n of ['apart', 'explode', 'back']) flip(toy(n), to);      /* all three say the same thing: down is together, up is apart */ knob.disabled = true; to ? hero.classList.add('is-apart') : setTimeout(() => hero.classList.remove('is-apart'), calm ? 0 : 850); hero.classList.remove('is-named');
  try { speed = busy ? 7 : 1; while (busy) await rest(40); speed = 1; if (heldTo) putDown(); while (held) await rest(30); await works(); } catch { hero.classList.remove('is-apart'); boomTo = 0; knob.remove(); return; }
  if (to) { if (card) await file(card); for (const n in inner) inner[n].visible = true; moves = plan(); if (scrollY) scrollTo({top: 0, behavior: calm ? 'auto' : 'smooth'}); fit(); lens(15); if (blast && !calm) moves.forEach(([o], i) => { if (o === bed || o === part.foot || guides.some(g => g.m === o)) return; const n = q => Math.sin(i * 12.9898 + q * 78.233) * 43758.5453 % 1; bang.set(o, {q: o.quaternion.clone(), a: V(n(1), n(2), n(3)).normalize(), w: 1.6 + Math.abs(n(4)) * 2.4, p: V(n(5) * 2.2, Math.abs(n(6)) * 2.4, n(7) * 2)}); }); } yawTo = -.36; pitchTo = .31;
  await tween(calm ? 0 : blast ? 1250 : to ? 1500 : 1200, k => spread(to ? k : 1 - k), blast ? k => 1 - (1 - k) ** 4 : ease); for (const [o, b] of bang) o.quaternion.copy(b.q); bang.clear(); if (!to) { spread(0); for (const n in inner) inner[n].visible = false; lens(9); } else hero.classList.add('is-named'); knob.disabled = false; turning = false; wake();
}
const lens = r => { Object.assign(sun.shadow.camera, {left: -r, right: r, top: r * .9, bottom: -r * .9}); sun.shadow.camera.updateProjectionMatrix(); };
function fit() {                                            // how far back the camera stands to see every piece
  if (!moves) return; const P = [], b = new THREE.Box3(), was = boom; for (const [o, v, h] of moves) { if (o === bed || o === part.cord || o === part.foot) continue; const now_ = o.position.clone(); b.makeEmpty(); o.updateWorldMatrix(true, true); if (o.userData.box) b.copy(o.userData.box); else { b.setFromObject(o, true); o.userData.box = b.clone().translate(now_.negate()); b.copy(o.userData.box); } b.translate(h).translate(v); for (let i = 0; i < 8; i++) P.push(V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); }
  cam.clearViewOffset(); cam.updateProjectionMatrix(); const vh = Math.min(H, innerHeight - hero.getBoundingClientRect().top - scrollY), mx = W * (W > 620 ? .07 : .03), top = W > 620 ? 34 : 20, bot = W > 620 ? 40 : 128; let lo = 15, hi = 200, e; for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; place(-.36, .31, d); e = [1e9, 1e9, -1e9, -1e9]; for (const c of P) { const q = c.clone().project(cam), x = q.x * W / 2, y = -q.y * H / 2; e = [Math.min(e[0], x), Math.min(e[1], y), Math.max(e[2], x), Math.max(e[3], y)]; } e[2] - e[0] > W - 2 * mx || e[3] - e[1] > vh - top - bot ? lo = d : hi = d; }
  wide = {vh, d: hi, sx: -(e[0] + e[2]) / 2, sy: top + (vh - top - bot) / 2 - H / 2 - (e[1] + e[3]) / 2}; view = [];
}
function hold() {                                           // the big switch hangs in front of you, whichever way the machine is turned
  const k = clamp((boom - .55) / .45, 0, 1), e = 1 - (1 - k) ** 3; big.visible = k > 0; if (!k) return; W > 620 ? big.userData.text.position.set(0, .46, .04) : big.userData.text.position.set(-1.0, -.24, .04); const w = clamp(W * .1, 84, 144), D = 8, x = W > 620 ? 30 + w / 2 : W - 20 - w / 2, y = wide.vh - 22 - w * .72 + (1 - e) * w * 1.8;
  const p = V(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam).applyMatrix4(cam.matrixWorldInverse); p.multiplyScalar(-D / p.z).applyMatrix4(cam.matrixWorld); big.position.copy(p); big.quaternion.copy(cam.quaternion).multiply(spun.setFromEuler(new THREE.Euler(-.16, .30, 0))); big.scale.setScalar(w * 2 * D * Math.tan(cam.fov * Math.PI / 360) / H);
}
/* the names, with a thin line to each part */
const knob = document.createElement('button'); knob.type = 'button'; knob.className = 'machine-knob'; knob.textContent = 'Take it apart'; knob.setAttribute('aria-pressed', 'false'); knob.addEventListener('click', () => apart()); if (!window.DecompressionStream) knob.hidden = true;
const NAMES = [['base', 'Cover', 1, [-4.2, 3.0, -2.4], 14, -24], ['hood', 'Hood', 1, [-1.0, 3.2, -2.2], 12, -30], ['drum', 'Program drum', 30, [0, -.36, 0], -16, 13, 1], ['hopper', 'Card hopper', 15, [3.7, 2.6, -1.2], 22, 16], ['wiring', 'Relays, cable', 13, [.95, .1, 0], 22, 4], ['motor', 'Drive motor', 13, [.72, .3, .66], 16, 0], ['punchdrive', 'Punch drive', 33, [-.4, 1.0, -.3], -8, -14], ['interposer', 'Punches', 21, [-.1, 1.1, .2], 12, -28], ['program', 'Column wheel', 30, [0, .5, 0], -14, -4], ['ribbon', 'Ribbon feed', 22, [.42, .1, .1], 14, 4], ['stackdrive', 'Stacker drums', 17, [-.2, .85, .1], 12, -30], ['feed', 'Card feed', 15, [.05, .95, -.5], 12, -20], ['bridge', 'Upper frame', 13, [4.2, 0, .5], 26, 0], ['gear7', 'Gear train', 13, [0, .6, 0], 12, -8], ['frame', 'Base casting', 13, [-1.6, -.10, 1.1], 12, 30], ['deck', 'Card bed', 13, [-4.75, .72, -.3], -14, 16], ['stems', 'Key stems', 5, [1.72, 0, .1], 18, 0], ['contacts', 'Key contacts', 5, [1.5, .2, 1.9], 22, 10]];
const tags = document.createElement('div'); tags.className = 'machine-tags'; tags.setAttribute('aria-hidden', 'true'); const wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); tags.append(wires);
for (const t of NAMES) { const s = document.createElement('span'); s.innerHTML = `${t[1]} <i>Fig. ${t[2]}</i>`; tags.append(s); t.el = s; t.ln = document.createElementNS('http://www.w3.org/2000/svg', 'path'); wires.append(t.ln); }
function label() {
  if (!boom || !hero.classList.contains('is-named')) return; const v = V(), put = [];
  for (const t of NAMES) { const o = part[t[0]] || inner[t[0]]; if (!o) continue; o.updateWorldMatrix(true, false); v.set(...t[3]); if (home.get(o).lengthSq() || inner[t[0]]) o.localToWorld(v); else v.add(o.position); v.project(cam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, r = t[4] < 0; t.w ||= t.el.offsetWidth; const X = x + t[4], Y = y + t[5], L = t[6] ? X - t.w / 2 : r ? X - t.w - 6 : X + 6, show = !(W < 1000 && /^(interposer|bridge|feed)$/.test(t[0])) && L > 6 && L + t.w < W - 6 && Y > 10 && !put.some(b => Math.abs(b[1] - Y) < 17 && L < b[2] + 4 && L + t.w > b[0] - 4); if (show) put.push([L, Y, L + t.w]); t.el.style.opacity = t.ln.style.opacity = show ? 1 : 0;
    t.el.style.transform = `translate(${Math.round(L)}px,${Math.round(t[6] ? Y : Y - 10)}px)`; t.ln.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}L${X.toFixed(1)} ${Y.toFixed(1)}h${t[6] ? 0 : r ? -4 : 4}`); }
}

/* ---- each frame, only while something moves */
function frame(t) {
  awake = 0; const dt = last ? Math.min(50, t - last) : 16; last = t; const d = dt * speed, near = (a, b, r) => a + (b - a) * (1 - Math.exp(-r * dt / 1000)); let moving = tweens.size > 0;
  for (const w of [...tweens]) { w.t += d; if (w.t < 0) continue; const k = w.ms ? Math.min(1, w.t / w.ms) : 1; w.f(w.e(k)); if (k === 1) { tweens.delete(w); w.done(); } }
  const go = (a, b, r) => { const v = near(a, b, r); if (Math.abs(v - b) > 5e-4) { moving = true; return v; } return b; };
  if (card && target != null) card.m.position.x = go(card.m.position.x, target, 46 * speed);
  hit = go(hit, 0, 26); part.head.position.copy(off(part.head)).addScaledVector(outw, -.05 * hit); if (!busy || card || named) for (const [o, v] of down) { const n = go(v, 0, 13); o.position.copy(home.get(o)).add(off(o)).addScaledVector(kdown, Math.min(1, n * 1.5)); n ? down.set(o, n) : down.delete(o); }
  const was = spin; spin = go(spin, spinTo, 10); if (spin !== was) part.drum.rotateY(spin - was);
  mats.lamp.emissiveIntensity = !toy('power').on ? 0 : card ? 1.9 : .75; mats.lamp.color.set(toy('power').on ? '#c8361c' : '#4a1c14');
  for (const t of toys) { if (t.name === 'power') { t.v = go(t.v, 0, 11); t.o.position.copy(t.at).addScaledVector(pOut, -.028 * Math.min(1, t.v * 1.5) - (t.on ? .012 : 0)); } else if (t.name === 'release' || t.name === 'load') { t.v = go(t.v, 0, 9); t.o.position.copy(outw).multiplyScalar(-.09 * Math.min(1, t.v * 1.4)); } else { t.v = go(t.v, t.to, 24); t.o.rotation.x = t.v; } }
  for (const g of guides) { g.want = gone ? g.want : hot === g ? 1 : 0; const l = g.lift; g.lift = go(g.lift, g.want, 14); if (l !== g.lift) g.m.position.y = g.y + off(g.m).y + g.lift * .34; }
  if (named && !busy) { const h0 = held, t0 = turn; held = calm ? heldTo : go(held, heldTo, 8); turn = calm ? turnTo : go(turn, turnTo, 8); pull = go(pull, pullTo, 10); carried = held || h0 || turn !== t0; }
  if (named && named.m.parent === scene && !carried) { const w = hot === named ? 1 : 0, v = named.up || 0; named.up = go(v, w, 14); if (!tweens.size && v !== named.up) named.m.position.copy(leanTo.p).add(off(named.m)).addScaledVector(V(0, .16, .10), named.up); }
  if (boom && !calm && toy('power').on && opened) { moving = true; const w = dt * .0009; for (let i = 0; i < 8; i++) inner['gear' + i]?.rotateY((i % 2 ? -1 : 1) * w * 50 / TEETH[i]); part.drum.rotateY(w * .5); }
  yaw = go(yaw, yawTo, 9); pitch = go(pitch, pitchTo, 9); { const r = clamp((yaw + .36) / 1.46, 0, 1), l = clamp((-.36 - yaw) / .99, 0, 1), aside = (W > 620 ? W * (.10 * l - .22 * r) : W * (.04 * l - .16 * r)) * (1 - boom); const vx = -lerp(sx, wide.sx, boom) - aside, vy = -lerp(sy, wide.sy, boom); if (vx !== view[0] || vy !== view[1]) { view = [vx, vy]; cam.setViewOffset(W, H, vx, vy, W, H); } } px = go(px, pxTo, 5); py = go(py, pyTo, 5); place(yaw + px, pitch + py, lerp(dist, wide.d, boom)); hold(); if (carried) carry();
  renderer.shadowMap.autoUpdate = boom < 1 || !!carried || tweens.size > 0 || guides.some(g => g.lift > 0 && g.lift < 1); renderer.render(scene, cam); label(); if (staged && cv.style.visibility) { cv.style.visibility = ''; slot.classList.add('is-live'); hero.classList.add('has-machine'); }
  still = moving ? 0 : still + 1; if (still < 3 && seen) awake = requestAnimationFrame(frame); else last = 0;
}
let carried = false, seen = true; new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(hero);

/* ---- hands */
let link = false; const ray = new THREE.Raycaster(), at = new THREE.Vector2();
function pick(e) {
  const r = cv.getBoundingClientRect(); at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(at, cam);
  const hit_ = ray.intersectObjects([...(boom > .9 ? [big] : []), ...guides.map(g => g.m), ...(named ? [named.m] : []), ...keys, part.keyboard, part.hopper, part.base, part.hood, part.stacker, part.lane, part.head, part.drum], true)[0], o = hit_?.object; link = false; if (!o) return null;
  const g = guides.find(g => g.m === o); if (g) return g; if (named && (o === named.m || o.parent === named.m)) { if (o !== named.m && held > .8) { const x = (1 - hit_.uv.x) * 2000, y = (1 - hit_.uv.y) * 960; link = x > LINK[0] && x < LINK[2] && y > LINK[1] && y < LINK[3]; } return named; } let k = o; while (k && !keys.includes(k) && !k.userData.toy && k !== part.drum) k = k.parent; return !k ? {body: true} : k === part.drum ? {drum: true} : k.userData.toy ? {toy: k.userData.toy} : {key: k};
}
let drag = null, inside = false, back = 0; cv.setAttribute('aria-hidden', 'true'); cv.tabIndex = -1;
const near_ = (e) => { const r = slot.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; };
const cursor = (h) => { cv.style.cursor = drag?.moved ? 'grabbing' : h && !h.body && !(h === named && heldTo && !link) ? 'pointer' : h ? 'grab' : ''; }, settle = () => { clearTimeout(back); back = setTimeout(() => { if (!drag && !inside) { yawTo = -.36; pitchTo = .31; wake(); } }, 1400); };
cv.addEventListener('pointerdown', e => { if (e.button) return; const h = pick(e); if (!h && e.pointerType !== 'mouse') { if (heldTo) putDown(); return; } drag = {link, turn: turnTo, x: e.clientX, y: e.clientY, yaw: yawTo, pitch: pitchTo, h, moved: false, free: !!h || near_(e)}; if (drag.free) { cv.setPointerCapture(e.pointerId); cv.focus({preventScroll: true}); } if (h?.key) { down.set(h.key, 1); wake(); } });
cv.addEventListener('pointermove', e => {
  if (drag?.free) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; hot = null; } if (drag.moved && drag.h === named && heldTo) { drag.down ??= dy > Math.abs(dx); if (drag.down) pull = pullTo = Math.max(0, dy); else turnTo = drag.turn + dx * .013; cursor(drag.h); wake(); return; } if (drag.moved) { yawTo = clamp(drag.yaw - dx * .0055, -1.35, 1.1); pitchTo = clamp(drag.pitch + (e.pointerType === 'mouse' ? dy * .004 : 0), .06, .95); cursor(drag.h); wake(); } return; }
  if (e.pointerType !== 'mouse') return; inside = near_(e); const h = pick(e); hot = h && (h.a || h === named) && !gone ? h : null; cursor(h); if (!calm) { pxTo = -at.x * .05; pyTo = -at.y * .03; } wake();
});
const let_go = (e) => { const d = drag; drag = null; cursor(d?.h); if (e.pointerType !== 'mouse') settle(); if (d?.down && heldTo) { if (pull > 60 && e.type !== 'pointercancel') putDown(); pullTo = 0; wake(); } else if (d?.moved && d.h === named && heldTo) { const n = (turnTo - d.turn) / PI; turnTo = d.turn + Math.sign(n) * Math.ceil(Math.abs(n) - .22) * PI; wake(); } if (!d || d.moved || e.type === 'pointercancel') return; const h = d.h; if (heldTo && h !== named) putDown(); if (!h || h.body) return; if (h.a) follow(h); else if (h === named) d.link ? location.href = slot.querySelector('.machine-nav a[data-card]').href : pickUp(); else if (h.key) strikeKey(h.key); else if (h.toy) play(h.toy); else if (h.drum) { spinTo += 6.283; wake(); } };
cv.addEventListener('pointerup', let_go); cv.addEventListener('pointercancel', let_go);
cv.addEventListener('pointerleave', () => { inside = false; if (!drag) hot = null; pxTo = pyTo = 0; settle(); wake(); });
addEventListener('keydown', e => { if (e.key === 'Escape') heldTo ? putDown() : boomTo && apart(0); });
addEventListener('keydown', e => { if (!inside && document.activeElement !== cv || e.metaKey || e.ctrlKey || e.altKey || document.activeElement?.closest?.('input,textarea,select,[contenteditable],a,button')) return; if (e.key === 'Enter') { if (card) tap('\n'); } else if (e.key.length === 1 && (e.key !== ' ' || card)) { e.preventDefault(); tap(e.key); } });
guides.forEach(g => { g.a.addEventListener('focus', () => { hot = g; wake(); }); g.a.addEventListener('blur', () => { if (hot === g) hot = null; wake(); }); g.a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); follow(g); }); });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cv.remove(); slot.classList.remove('is-live'); slot.classList.add('is-still'); });

hero.prepend(cv); hero.append(tags, knob); cv.className = 'machine-view'; size(); new ResizeObserver(size).observe(hero); addEventListener('load', size);
await renderer.compileAsync(scene, cam); open();
if (/[?&]pose/.test(location.search)) window.MACHINE = {toys, tap, apart, APART, inner, again: () => { moves = plan(); fit(); spread(boom); hero.classList.add('is-named'); wake(); }, state: () => ({busy, gone, card: card?.n, queued, awake, seen, tweens: tweens.size}), at: o => { const b3 = new THREE.Box3(), v = V(); o.updateWorldMatrix(true, true); o.traverse(m => { if (m.isMesh) for (const i of m.geometry.index.array) b3.expandByPoint(v.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld)); }); const b = b3.getCenter(V()).project(cam), r = cv.getBoundingClientRect(); return [(b.x + 1) / 2 * r.width + r.left, (1 - b.y) / 2 * r.height + r.top]; }, scene, cam, renderer, part, set: (y, p) => { yawTo = y; pitchTo = p; wake(); }, frame: () => { renderer.render(scene, cam); return cv; }, speed: v => { speed = v; }};
}
