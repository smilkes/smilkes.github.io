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
const tl = new THREE.TextureLoader(), [gltf, light, under, wear, detail, grain, stuck] = await Promise.all([new GLTFLoader().loadAsync(dir + 'keypunch.glb?5'), tl.loadAsync(dir + 'light.webp?5'), tl.loadAsync(dir + 'floor.webp?4'), tl.loadAsync(dir + 'wear.webp?3'), tl.loadAsync(dir + 'detail.webp?1'), tl.loadAsync(dir + 'grain.webp?1'), tl.loadAsync(dir + 'stickers.webp?3'), new Promise(r => window.TYPE ? TYPE.ready(r) : r()), document.fonts.load('80px "League Gothic"')]);
light.flipY = false; light.channel = 1; light.anisotropy = 4;
wear.flipY = false; for (const t of [detail, grain]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } grain.repeat.set(1.25, 1.25);
/* What years of use leave on each surface. x: smudges and dirt, y: scratches, z: paint rubbed off the edges, w: brushed lines */
const USE = {shell: [.7, .8, .35, 0], alu: [.8, .7, 0, .3], paint: [1, .7, .55, 0], dark: [1, .9, .8, 0], black: [.9, 1, 0, 0], steel: [1, .8, .25, .3], chrome: [.6, .5, 0, 0], key: [.7, .5, 0, 0], keyblue: [.7, .5, 0, 0], rubber: [.8, .4, 0, 0], card: [.5, 0, 0, 0], divider: [.5, 0, 0, 0]};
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
        float lum=dot(diffuseColor.rgb,vec3(.33)); diffuseColor.rgb=mix(diffuseColor.rgb,lum>.12?diffuseColor.rgb*.62:diffuseColor.rgb*2.+.035,line*uUse.y*.55); roughnessFactor=mix(roughnessFactor,.62,line*uUse.y*.6);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.40,.37),dust*uUse.x*.35);
        ${atlas ? `if(uUse.z>0.){ float e=texture2D(tWear,vAoMapUv).r*smoothstep(.45,.75,sky); float edge=smoothstep(.12,.45,e); float gone=edge*smoothstep(.60,.67,e*.62+cloud*.8+fine*.8+.10)*uUse.z;
          float rim=edge*smoothstep(.52,.62,e*.62+cloud*.8+fine*.8+.10)*uUse.z-gone; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.66,max(rim,0.)*.8);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.49,.47)*(1.+fine*.5),gone); metalnessFactor=mix(metalnessFactor,.9,gone); roughnessFactor=mix(roughnessFactor,.38+fine*.3,gone); }` : ''} }`); };
  m.customProgramCacheKey = () => 'used' + atlas;
}
const skin = (m, k) => { m.normalMap = grain; m.normalScale.set(k, k); };
const look = {paint: m => { skin(m, .34); m.roughness = .50; }, shell: m => { skin(m, .12); m.roughness = .42; }, alu: m => { m.roughness = .40; m.color.set('#b4b4b2'); m.envMapIntensity = .8; }, dark: m => { skin(m, .20); m.roughness = .42; }, black: m => { skin(m, .14); m.color.set('#1b1b1d'); m.roughness = .52; }, steel: m => { m.roughness = .34; m.color.set('#a9aaab'); m.envMapIntensity = .8; }, chrome: m => { m.roughness = .13; m.color.set('#c9cacc'); m.envMapIntensity = .85; }, lamp: m => { m.emissive.set('#ff3a10'); m.emissiveIntensity = .15; }, key: m => { skin(m, .07); m.roughness = .34; }, keyblue: m => { skin(m, .07); m.roughness = .34; }};
const part = {}, mats = {};
gltf.scene.updateMatrixWorld(true); for (const o of [...gltf.scene.children]) { if (o.name === 'cord') continue; part[o.name] = o; scene.add(o); }
{ const lay = (r, ...p) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(...q))), 90, r, 10), new THREE.MeshStandardMaterial({color: '#141416', roughness: .6})); m.name = 'cord'; return m; };
  part.cord = new THREE.Group(); part.cord.add(lay(.05, [3.9, .3, -2.2], [4.7, .06, -2.3], [5.6, .05, -1.9], [7.2, .05, -1.95], [9.5, .05, -1.2], [13, .05, -1.5], [20, .05, -.6]), lay(.045, [3.0, .22, .0], [3.1, .05, .45], [2.8, .05, .8], [2.7, .22, 1.3])); scene.add(part.cord); }
scene.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; if (m.name === 'cord') return;
  const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); uv[i*2] = (a > b && a > c ? p.getZ(i) : p.getX(i)); uv[i*2+1] = (b >= a && b >= c ? p.getZ(i) : p.getY(i)); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (!mats[m.material.name]) { m.material.aoMap = light; look[m.material.name]?.(m.material); if (USE[m.material.name]) used(m.material, USE[m.material.name], true); mats[m.material.name] = m.material; } });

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
  scene.attach(c.m); const p = c.m.position.clone(), q = c.m.quaternion.clone(); named = c;
  await tween(fast ? 0 : 720, k => { c.m.position.lerpVectors(p, leanTo.p, k); c.m.position.addScaledVector(outw, Math.sin(k * Math.PI) * 1.5); c.m.quaternion.slerpQuaternions(q, leanTo.q, k); c.m.scale.setScalar(lerp(1, leanS, k)); });
}

/* ---- the opening */
const NAME = ['Sara Milkes Espinosa', 'Lead UX Researcher', 'CU Boulder OIT', 'PhD, Georgia Tech'];
const fly = [['base', V(-9, 1.5, 3), 0, .5], ['lane', V(-2, 5, 5), 380], ['hood', V(-2.5, 6, 1), 300, -.5], ['drum', V(-1.5, 7, 4), 520], ['stacker', V(-7, 5, 2), 430], ['hopper', V(6, 6, -1), 360, .6], ['head', V(2, 5, 5), 560], ['keyboard', V(8, 1.6, 4), 480, -.6], ['cord', V(9, 0, 1), 700]];
const keys = Object.keys(part).filter(k => k.startsWith('key') && k !== 'keyboard').map(k => part[k]), home = new Map(Object.values(part).map(o => [o, o.position.clone()]));
async function open() {
  busy = true;
  if (calm) { dim.material.uniforms.k.value = 1; const c = newCard(); NAME.forEach((l, i) => { c.row = i; c.n = 0; if (i) c.col++; for (const ch of l) print(c, ch); }); bed.add(c.m); await present(c, true); busy = false; return; }
  const put = (o, off, turn = 0) => (k) => { o.position.copy(home.get(o)).addScaledVector(off, 1 - k); if (o !== part.drum) o.rotation.y = turn * (1 - k); o.visible = k > 0; };
  const go = fly.map(([n, off, wait, turn]) => { const f = put(part[n], off, turn); f(0); return tween(900, f, land, wait); });
  keys.forEach((o, i) => { const f = put(o, V(5 + (i * 37 % 11) * .3, 3 + (i * 53 % 17) * .22, 3)); f(0); go.push(tween(620, f, land, 760 + i * 9)); });
  guides.forEach((g, i) => { const f = k => { g.m.position.y = g.y + (1 - k) * 6; g.m.visible = k > 0; }; f(0); go.push(tween(560, f, land, 1250 - i * 70 + 280)); });
  go.push(tween(700, k => { dim.material.uniforms.k.value = k; }, ease, 600)); await Promise.all(go);
  const c = await feed(); for (let i = 0; i < 4; i++) { if (i) { c.row = i; c.n = 0; c.col++; target = headAt(c); await rest(90); } await write(c, NAME[i], i ? 0 : 20); }
  await rest(90); await eject(c); await present(c); speed = 1; busy = false;
}

/* ---- what the cards open */
async function follow(g) {
  if (gone) return; gone = true; hot = null; guides.forEach(o => o.want = o === g ? 1 : 0); speed = busy ? 7 : 1; while (busy) await rest(60); speed = 1; busy = true;
  if (!toy('power').on) toy('power').on = 1; if (!calm) { if (card) await file(card); const c = await feed(); await write(c, g.a.textContent, 6); file(c); await rest(330); }
  const url = new URL(g.a.href), kind = g.a.dataset.kind;
  if (url.pathname !== location.pathname) { location.href = g.a.href; setTimeout(() => { gone = busy = false; }, 800); return; }
  const to = document.querySelector(url.hash); to.scrollIntoView({behavior: calm ? 'auto' : 'smooth'}); history.replaceState(null, '', url.hash);
  if (kind) setTimeout(() => [...document.querySelectorAll('.drawer-toc .is-kind')][+kind]?.click(), calm ? 0 : 900);
  setTimeout(() => { g.want = 0; gone = busy = false; wake(); }, 700);
}
let line = Promise.resolve(), queued = 0;
function tap(ch) {                                          // someone types: a fresh card, one letter at a time
  if (busy || gone || queued > 24 || !toy('power').on) return; queued++;
  line = line.then(async () => { const c = card || await feed(); if (!ch) { queued--; return; } if (ch === '\n') { await file(c); if (toy('feed').on) await feed(); } else if (window.TYPE?.has(ch) !== false || ch === ' ' || /[a-z0-9]/i.test(ch)) { await type(c, ch, !!toy('print').on); await rest(40); if (c.n > 20) { await file(c); if (toy('feed').on) await feed(); } } queued--; }).catch(() => { queued = 0; });
}

/* ---- the controls, each doing what it did on the real one, more or less */
function flip(t, v = t.on ? 0 : 1) { t.on = v; t.to = v === t.was ? 0 : (t.was ? .75 : -.75); wake(); }
function play(t) {
  if (t.name === 'power') { t.on = t.on ? 0 : 1; t.v = 1; wake(); return; }                                          // off: the light goes out and the keys go dead
  if (t.name === 'release' || t.name === 'load') { t.v = 1; wake(); if (card ? t.name === 'release' : t.name === 'load') card ? tap('\n') : tap(''); return; }
  if (t.name === 'clear') { flip(t, 1); setTimeout(() => flip(t, 0), 180); if (card) tap('\n'); return; }              // springs back, and sends the card out
  flip(t); if (t.name === 'prog' || t.name === 'skip') spinTo += t.on ? 6.283 : -6.283; if (t.name === 'feed' && t.on && !card) tap('');      // print: holes only, or letters too
}
function strikeKey(o) { const n = o.name.slice(4); down.set(o, 1); wake(); if (/^left/.test(n)) return tap(' '); if (/^(right|blue)/.test(n)) return tap(card ? '\n' : ''); const ch = Object.keys(KEY).find(k => KEY[k] === n) || n.toLowerCase(); tap(ch); }

/* ---- the view */
let W = 0, H = 0, shift = 0, dist = 40, sx = 0, sy = 0, yaw = -.36, pitch = .31, yawTo = yaw, pitchTo = pitch, px = 0, py = 0, pxTo = 0, pyTo = 0; const aim = V(0, 1.6, 0);
const corners = [[-5.82, 0, -2.9], [-5.82, 0, .17], [-5.6, 3, -2.9], [-4.8, 0, 1.2], [3.9, 0, 4.2], [-.3, 0, 4.2], [4.27, 0, .17], [.6, 5.55, -2.5], [3.5, 5.55, -2.5]].map(p => V(...p));
function place(y, p, d) { cam.position.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).multiplyScalar(d).add(aim); cam.lookAt(aim); cam.updateMatrixWorld(); }
function size() {
  const h = hero.getBoundingClientRect(), s = slot.getBoundingClientRect(); W = Math.round(h.width); H = Math.round(h.height); if (!W || !H) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.6e6 / (W * H)))); renderer.setSize(W, H, false); cam.aspect = W / H; cam.clearViewOffset(); cam.updateProjectionMatrix();
  let lo = 15, hi = 110, b; for (let i = 0; i < 22; i++) { dist = (lo + hi) / 2; place(-.36, .31, dist); b = [1e9, 1e9, -1e9, -1e9]; for (const c of corners) { const q = c.clone().project(cam), x = q.x * W / 2, y = -q.y * H / 2; b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; } b[2] - b[0] > s.width ? lo = dist : hi = dist; }
  sx = s.left - h.left - W / 2 - b[0]; sy = s.top - h.top - H / 2 - b[1]; shift = 0; cam.setViewOffset(W, H, -sx, -sy, W, H); wake();
}

/* ---- each frame, only while something moves */
function frame(t) {
  awake = 0; const dt = last ? Math.min(50, t - last) : 16; last = t; const d = dt * speed, near = (a, b, r) => a + (b - a) * (1 - Math.exp(-r * dt / 1000)); let moving = tweens.size > 0;
  for (const w of [...tweens]) { w.t += d; if (w.t < 0) continue; const k = w.ms ? Math.min(1, w.t / w.ms) : 1; w.f(w.e(k)); if (k === 1) { tweens.delete(w); w.done(); } }
  const go = (a, b, r) => { const v = near(a, b, r); if (Math.abs(v - b) > 5e-4) { moving = true; return v; } return b; };
  if (card && target != null) card.m.position.x = go(card.m.position.x, target, 46 * speed);
  hit = go(hit, 0, 26); part.head.position.copy(outw).multiplyScalar(-.05 * hit); if (!busy || card || named) for (const [o, v] of down) { const n = go(v, 0, 13); o.position.copy(home.get(o)).addScaledVector(kdown, Math.min(1, n * 1.5)); n ? down.set(o, n) : down.delete(o); }
  const was = spin; spin = go(spin, spinTo, 10); if (spin !== was) part.drum.rotateY(spin - was);
  mats.lamp.emissiveIntensity = !toy('power').on ? 0 : card ? 1.9 : .75; mats.lamp.color.set(toy('power').on ? '#c8361c' : '#4a1c14');
  for (const t of toys) { if (t.name === 'power') { t.v = go(t.v, 0, 11); t.o.position.copy(t.at).addScaledVector(pOut, -.028 * Math.min(1, t.v * 1.5) - (t.on ? .012 : 0)); } else if (t.name === 'release' || t.name === 'load') { t.v = go(t.v, 0, 9); t.o.position.copy(outw).multiplyScalar(-.09 * Math.min(1, t.v * 1.4)); } else { t.v = go(t.v, t.to, 24); t.o.rotation.x = t.v; } }
  for (const g of guides) { g.want = gone ? g.want : hot === g ? 1 : 0; const l = g.lift; g.lift = go(g.lift, g.want, 14); if (l !== g.lift) g.m.position.y = g.y + g.lift * .34; }
  if (named && named.m.parent === scene) { const w = hot === named ? 1 : 0, v = named.up || 0; named.up = go(v, w, 14); if (!tweens.size && v !== named.up) named.m.position.copy(leanTo.p).addScaledVector(V(0, .16, .10), named.up); }
  yaw = go(yaw, yawTo, 9); pitch = go(pitch, pitchTo, 9); { const r = clamp((yaw + .36) / 1.46, 0, 1), l = clamp((-.36 - yaw) / .99, 0, 1), aside = W > 620 ? W * (.10 * l - .22 * r) : W * (.04 * l - .16 * r); if (aside !== shift) { shift = aside; cam.setViewOffset(W, H, -sx - shift, -sy, W, H); } } px = go(px, pxTo, 5); py = go(py, pyTo, 5); place(yaw + px, pitch + py, dist);
  renderer.render(scene, cam); slot.classList.add('is-live'); hero.classList.add('has-machine');
  still = moving ? 0 : still + 1; if (still < 3 && seen) awake = requestAnimationFrame(frame); else last = 0;
}
let seen = true; new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(hero);

/* ---- hands */
const ray = new THREE.Raycaster(), at = new THREE.Vector2();
function pick(e) {
  const r = cv.getBoundingClientRect(); at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(at, cam);
  const o = ray.intersectObjects([...guides.map(g => g.m), ...(named ? [named.m] : []), ...keys, part.keyboard, part.hopper, part.base, part.hood, part.stacker, part.lane, part.head, part.drum], true)[0]?.object; if (!o) return null;
  const g = guides.find(g => g.m === o); if (g) return g; if (named && o === named.m) return named; let k = o; while (k && !keys.includes(k) && !k.userData.toy && k !== part.drum) k = k.parent; return !k ? {body: true} : k === part.drum ? {drum: true} : k.userData.toy ? {toy: k.userData.toy} : {key: k};
}
let drag = null, inside = false, back = 0; cv.setAttribute('aria-hidden', 'true'); cv.tabIndex = -1;
const near_ = (e) => { const r = slot.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; };
const cursor = (h) => { cv.style.cursor = drag?.moved ? 'grabbing' : h && !h.body ? 'pointer' : h ? 'grab' : ''; }, settle = () => { clearTimeout(back); back = setTimeout(() => { if (!drag && !inside) { yawTo = -.36; pitchTo = .31; wake(); } }, 1400); };
cv.addEventListener('pointerdown', e => { if (e.button) return; const h = pick(e); if (!h && e.pointerType !== 'mouse') return; drag = {x: e.clientX, y: e.clientY, yaw: yawTo, pitch: pitchTo, h, moved: false, free: !!h || near_(e)}; if (drag.free) { cv.setPointerCapture(e.pointerId); cv.focus({preventScroll: true}); } if (h?.key) { down.set(h.key, 1); wake(); } });
cv.addEventListener('pointermove', e => {
  if (drag?.free) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; hot = null; } if (drag.moved) { yawTo = clamp(drag.yaw - dx * .0055, -1.35, 1.1); pitchTo = clamp(drag.pitch + (e.pointerType === 'mouse' ? dy * .004 : 0), .06, .95); cursor(drag.h); wake(); } return; }
  if (e.pointerType !== 'mouse') return; inside = near_(e); const h = pick(e); hot = h && (h.a || h === named) && !gone ? h : null; cursor(h); if (!calm) { pxTo = -at.x * .05; pyTo = -at.y * .03; } wake();
});
const let_go = (e) => { const d = drag; drag = null; cursor(d?.h); if (e.pointerType !== 'mouse') settle(); if (!d || d.moved || e.type === 'pointercancel') return; const h = d.h; if (!h || h.body) return; if (h.a) follow(h); else if (h === named) location.href = slot.querySelector('.machine-nav a[data-card]').href; else if (h.key) strikeKey(h.key); else if (h.toy) play(h.toy); else if (h.drum) { spinTo += 6.283; wake(); } };
cv.addEventListener('pointerup', let_go); cv.addEventListener('pointercancel', let_go);
cv.addEventListener('pointerleave', () => { inside = false; if (!drag) hot = null; pxTo = pyTo = 0; settle(); wake(); });
addEventListener('keydown', e => { if (!inside && document.activeElement !== cv || e.metaKey || e.ctrlKey || e.altKey || document.activeElement?.closest?.('input,textarea,select,[contenteditable],a,button')) return; if (e.key === 'Enter') { if (card) tap('\n'); } else if (e.key.length === 1 && (e.key !== ' ' || card)) { e.preventDefault(); tap(e.key); } });
guides.forEach(g => { g.a.addEventListener('focus', () => { hot = g; wake(); }); g.a.addEventListener('blur', () => { if (hot === g) hot = null; wake(); }); g.a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); follow(g); }); });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cv.remove(); slot.classList.remove('is-live'); slot.classList.add('is-still'); });

hero.prepend(cv); cv.className = 'machine-view'; size(); new ResizeObserver(size).observe(hero); addEventListener('load', size);
await renderer.compileAsync(scene, cam); open();
if (/[?&]pose/.test(location.search)) window.MACHINE = {toys, tap, state: () => ({busy, gone, card: card?.n, queued, awake, seen, tweens: tweens.size}), at: o => { const b3 = new THREE.Box3(), v = V(); o.updateWorldMatrix(true, true); o.traverse(m => { if (m.isMesh) for (const i of m.geometry.index.array) b3.expandByPoint(v.fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld)); }); const b = b3.getCenter(V()).project(cam), r = cv.getBoundingClientRect(); return [(b.x + 1) / 2 * r.width + r.left, (1 - b.y) / 2 * r.height + r.top]; }, scene, cam, renderer, part, set: (y, p) => { yawTo = y; pitchTo = p; wake(); }, frame: () => { renderer.render(scene, cam); return cv; }, speed: v => { speed = v; }};
}
