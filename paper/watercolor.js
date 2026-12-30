// Watercolor on paper, simulated. This copy (About) fills the window behind the whole page: the paint scrolls with the page,
// and nothing is painted while the pointer is over something marked data-dry.
// State texture: RGB = pigment (absorbance per channel), A = water.
// The cursor is a loaded brush: each stroke lays water and pigment along its path,
// tapering as the brush runs dry. Wet pigment wicks into neighboring wet paper along
// the fibers, blooms outward where fresh water is laid, and settles. The sheet stays wet throughout.
(function () {
  // every canvas marked data-shader="watercolor" gets its own sheet of wet paper
  document.querySelectorAll('canvas[data-shader="watercolor"]').forEach(function (canvas) {
  if (!canvas) return;
  // Every tunable lives here. Override on a page with window.WATERCOLOR = { ... } before this script,
  // or live with canvas.__wc.set({ ... }) (that is what the tuning page does).
  var DEFAULTS = {
    paperWet: 0.56,       // how wet the whole sheet is (0 = dry paper: color only travels where the brush laid water)
    evaporation: 0.0004,// how fast extra water soaks in / dries back toward the sheet's wetness
    burst: 3.5,           // how hard fresh water pushes outward, carrying pigment (the wet-on-wet bloom)
    waterSpread: .16,   // how fast water itself spreads through wet paper
    dryWick: .02,       // how fast water creeps into dry paper (only matters when paperWet is low)
    diffuse: 0.036,       // slow, even pigment blur everywhere wet
    diffuseFresh: 0.15,   // extra blur where fresh water was just laid
    fingers: 1,         // 0 = round, even spread; 1 = branching fingers
    fingerSize: 0.185,   // scale of the channels that make fingers (bigger number = smaller fingers)
    fibers: 0.65,          // how much paper fibers steer the flow
    grain: 1,          // granulation: pigment settling in the paper's valleys
    grainSize: 1.6,       // paper tooth size (1 = fine, pixel scale)
    wetStain: 0.1,      // grey stain on freshly wet paper
    brushSize: 0.065,     // brush width, as a fraction of hero height
    brushPigment: 3.7,  // pigment the brush releases
    brushWater: 1.1,      // water the brush carries
    speedThin: 0.95,     // how much thinner a fast stroke gets
    reach: 0.8,         // how far the globs run out from the brush into the wet sheet (water halo + how long the push lasts)
    edgePigment: 0.65,     // 0 = pigment evenly across the brush; 1 = mostly around the edge of the bristles
    washes: 0,          // pale washes on load (0 = start blank: the sheet is wet but clean)
    textFade: 1         // fades paint on the left 30% so the headline stays readable (0 = no fade)
  };
  var cfg = Object.assign({}, DEFAULTS, window.WATERCOLOR || {});
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return;

  var VS = '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var NOISE = [
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+vec2(3.1,7.7);a*=.5;}return v;}',
    // paper fibers: thin, long, randomly oriented strands
    'float fibers(vec2 p){float v=0.;for(int i=0;i<4;i++){float a=h(vec2(float(i),3.))*6.283;',
    ' vec2 d=vec2(cos(a),sin(a));vec2 q=vec2(dot(p,d),dot(p,vec2(-d.y,d.x)));',
    ' v=max(v,smoothstep(.55,.95,n(vec2(q.x*.08,q.y*1.6)+float(i)*17.)));}return v;}'
  ].join('\n');

  // simulation step
  var SIM = '#version 300 es\nprecision highp float;in vec2 uv;out vec4 o;uniform sampler2D s;uniform vec2 px;' +
    'uniform vec2 a;uniform vec2 b;uniform float rad;uniform vec3 pig;uniform float load;uniform float wet;uniform float tip;uniform float dry;uniform float floorW;uniform float evap;uniform float burst;uniform float wspread;uniform float dwick;uniform float dbase;uniform float dfresh;uniform float fingers;uniform float fscale;uniform float fibw;uniform float rimw;uniform float reach;uniform vec2 dabs[8];uniform int nd;uniform vec2 bdir;uniform float blen;uniform vec2 res;\n' + NOISE + '\n' +
    'float cap(vec2 p,vec2 a,vec2 b,out float t){vec2 ab=b-a;t=clamp(dot(p-a,ab)/max(dot(ab,ab),1e-6),0.,1.);return length(p-a-ab*t);}' +
    'void main(){' +
    ' vec4 c=texture(s,uv);vec2 P=uv*res;float fc=mix(1.,.25+.75*fibers(P),fibw);' +
    // permeability: channels in the wet paper where water runs faster. Uneven flow is what splits a spreading
    // drop into branching fingers (as in wet-on-wet), instead of a round blur
    ' float pc=mix(1.,.45+1.1*fbm(P*fscale*.45+.6*vec2(fbm(P*fscale*.2),fbm(P*fscale*.2+9.))),fingers);' +
    ' vec4 acc=vec4(0.);' +
    ' for(int i=0;i<4;i++){vec2 d=i==0?vec2(px.x,0.):i==1?vec2(-px.x,0.):i==2?vec2(0.,px.y):vec2(0.,-px.y);' +
    '  vec4 nb=texture(s,uv+d);float fn=mix(1.,.25+.75*fibers(P+d*res),fibw);float k=min(fc,fn);vec2 Q=P+d*res;float pn=mix(1.,.45+1.1*fbm(Q*fscale*.45+.6*vec2(fbm(Q*fscale*.2),fbm(Q*fscale*.2+9.))),fingers);float kp=k*min(pc,pn);' +
    '  float both=min(c.a,nb.a);float wetf=smoothstep(.01,.12,both);' +
    // pigment wicks through the fibers; it moves fast where fresh water was just laid, slowly once it has settled
    '  float mob=min(.12,dbase+dfresh*max(max(c.a,nb.a)-floorW,0.))*wetf;' +
    '  acc.rgb+=mob*k*(nb.rgb-c.rgb);' +
    // capillary flow carries pigment toward drier edges
    // outward flow (upwind, conserves pigment): fresh water dropped on the wet sheet pushes outward and carries pigment
    // with it; where the flow stalls at the front, pigment piles up, so the tips and edges come out darker
    '  float push=smoothstep(.05/reach,.16/reach,max(c.a,nb.a)-floorW);' +
    // only fresh water pushes pigment outward. As a stroke dries back toward the sheet's dampness the flow stops,
    // so no hard rim builds up at the back of the stroke; the pigment stays where it is and softens
    '  float fin=min(.07,burst*kp*push*max(nb.a-c.a,0.)),fout=min(.07,burst*kp*push*max(c.a-nb.a,0.));' +
    '  acc.rgb+=fin*nb.rgb-fout*c.rgb;' +
    // water spreads along fibers, slowly into dry paper
    '  acc.a+=mix(dwick,wspread,wetf)*kp*(nb.a-c.a);}' +
    // the sheet stays wet: extra water from the brush relaxes back to the wet floor, never below
    ' c+=acc;c.a=max(floorW,c.a-evap);' +
    // the brush
    ' if(load>0.){float t;float d=cap(P,a,b,t);float r=rad*(.75+.35*fbm(P*.08));' +
    '  vec2 dir=tip==0.?normalize(b-a+1e-4):bdir;vec2 nrm=vec2(-dir.y,dir.x);' +
    '  float body;float k=0.;float rho=9.;float side=dot(P-a,nrm)/max(r,1.);' +
    '  if(tip==0.){body=1.-smoothstep(r*.45,r,d);rho=d/r;}else{' +
    // brush footprint: a soft, slightly flattened tuft (rounder when slow, longer when fast) with an irregular outline.
    // Dabs are stamped close together along the path so the mark is continuous.
    '   for(int i=0;i<8;i++){if(i>=nd)break;vec2 q=P-dabs[i];float x=dot(q,dir)/blen;float y=dot(q,nrm)/max(r,1.);' +
    '    float rr=length(vec2(x,y));if(rr<rho){rho=rr;k=smoothstep(.25,-1.,x);side=y;}}' +
    // the outline of the tuft is irregular, never a clean circle
    '   rho*=1.+.35*(fbm(P*.05+3.1)-.5);body=1.-smoothstep(.78,1.,rho);}' +
    '  float rhoH=rho*(1.+.7*(fbm(P*.035+11.)-.5));float wbody=tip==0.?body:(1.-smoothstep(.6,.9+.85*reach,rhoH))*(.55+.45*(1.-smoothstep(.0,.9,rho)));' +
    // bristles release pigment around the edge of the tuft and in clumps, not along a centre line
    '  float fresh=smoothstep(floorW+.03,floorW+.16,c.a);' +
    // where the brush crosses water it already laid, there is no edge to form: pigment is released evenly and bleeds into that water.
    // The bristle-edge rim forms only on paper that holds just the base dampness.
    '  float rim=tip==0.?1.:mix(1.,.55+.6*smoothstep(.1,1.,rho),rimw*(1.-fresh));' +
    '  float bristle=.35+1.3*smoothstep(.3,.75,fbm(P*.22+7.));float gap=smoothstep(dry*.75,dry*.75+.25,fbm(P*.3+3.));' +
    '  float m=body*mix(1.,gap,dry);' +
    '  float tipw=tip==0.?1.:rim*(.7+.6*k);' +
    '  c.a=max(c.a,max(floorW,.15)+max(m,.75*wbody)*wet*(.3)*(tip==0.?1.:1.-.35*k));c.rgb+=pig*m*load*bristle*tipw*.04;}' +
    ' o=c;}';

  // display
  var DRAW = '#version 300 es\nprecision highp float;in vec2 uv;out vec4 o;uniform sampler2D s;uniform vec2 res;uniform float grain;uniform float gsize;uniform float stain;uniform float floorW;uniform float tfade;\n' + NOISE + '\n' +
    'void main(){vec4 c=texture(s,uv);vec2 P=uv*res;' +
    ' vec2 F=gl_FragCoord.xy/gsize;float tooth=n(F*.6)*.5+n(F*1.4)*.3+n(F*.25)*.2;float fib=fibers(F*.8);' +
    ' vec3 paper=vec3(1.,.997,.992)*(.988+.012*tooth)-.007*fib;' +
    // granulation: pigment settles into the paper tooth as it dries
    // granulation: pigment settles into the valleys of the paper, so ridges stay paler and the wash speckles
    ' float gran=1.-grain*.5+grain*(1.-tooth);' +
    ' float mk=mix(1.,.2+.8*smoothstep(.4,.66,uv.x),tfade);' +
    ' vec3 col=paper*exp(-c.rgb*gran*mk);' +
    // a faint sheen while the paint is still wet
    // freshly wet areas read as a faint grey stain on the paper
    ' col*=1.-stain*clamp((c.a-max(floorW,.02))*4.,0.,1.);' +
    ' o=vec4(col,1.);}';

  function sh(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); } return s; }
  function prog(fs) { var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null; }
  var simP = prog(SIM), drawP = prog(DRAW);
  if (!simP || !drawP) return;
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  function U(p, n) { return gl.getUniformLocation(p, n); }

  var W = 0, H = 0, tex = [], fbo = [], cur = 0, born = performance.now();
  function makeTargets() {
    tex.forEach(function (t) { gl.deleteTexture(t); }); fbo.forEach(function (f) { gl.deleteFramebuffer(f); });
    tex = []; fbo = [];
    for (var i = 0; i < 2; i++) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.clearColor(0, 0, 0, cfg.paperWet); gl.clear(gl.COLOR_BUFFER_BIT);
      tex.push(t); fbo.push(f);
    }
  }

  // pigments as absorbance: -ln(color seen on white paper)
  function ab(c) { return c.map(function (v) { return -Math.log(v); }); }
  // the original portfolio palette: vermilion, coral, violet, blue, green, pink, and their soft tints
  var WASH = [ab([0.98, 0.89, 0.86]), ab([0.91, 0.89, 0.99]), ab([0.89, 0.94, 0.88]), ab([0.96, 0.78, 0.72]), ab([0.84, 0.90, 0.94]), ab([0.73, 0.85, 0.68]), ab([0.94, 0.89, 0.86])];
  var BRUSH = [ab([0.84, 0.23, 0.09]), ab([1.00, 0.55, 0.43]), ab([0.29, 0.18, 0.88]), ab([0.06, 0.38, 0.54]), ab([0.25, 0.48, 0.20]), ab([1.00, 0.42, 0.28]), ab([0.83, 0.39, 0.61])];

  // brush state, in simulation pixels
  var brush = { a: [0, 0], b: [0, 0], load: 0, rad: 14, pig: BRUSH[0], wet: 1, tip: 1, dry: 0, dirty: false, dabs: new Float32Array(16), nd: 0, dir: [1, 0], len: 14 };
  var strokeN = 0, inkLeft = 0;

  function step() {
    gl.useProgram(simP);
    gl.uniform2f(U(simP, 'px'), 1 / W, 1 / H); gl.uniform2f(U(simP, 'res'), W, H);
    gl.uniform2fv(U(simP, 'a'), brush.a); gl.uniform2fv(U(simP, 'b'), brush.b);
    gl.uniform1f(U(simP, 'rad'), brush.rad); gl.uniform3fv(U(simP, 'pig'), brush.pig);
    gl.uniform1f(U(simP, 'load'), brush.dirty ? brush.load : 0); gl.uniform1f(U(simP, 'wet'), brush.wet); gl.uniform1f(U(simP, 'tip'), brush.tip); gl.uniform1f(U(simP, 'dry'), brush.dry); gl.uniform1f(U(simP, 'rimw'), cfg.edgePigment * (brush.rest ? 0 : 1)); gl.uniform1f(U(simP, 'reach'), Math.max(.2, cfg.reach)); gl.uniform1f(U(simP, 'floorW'), cfg.paperWet);
    gl.uniform1f(U(simP, 'evap'), cfg.evaporation); gl.uniform1f(U(simP, 'burst'), cfg.burst); gl.uniform1f(U(simP, 'wspread'), cfg.waterSpread); gl.uniform1f(U(simP, 'dwick'), cfg.dryWick);
    gl.uniform1f(U(simP, 'dbase'), cfg.diffuse); gl.uniform1f(U(simP, 'dfresh'), cfg.diffuseFresh); gl.uniform1f(U(simP, 'fingers'), cfg.fingers); gl.uniform1f(U(simP, 'fscale'), cfg.fingerSize); gl.uniform1f(U(simP, 'fibw'), cfg.fibers);
    gl.uniform2fv(U(simP, 'dabs'), brush.dabs); gl.uniform1i(U(simP, 'nd'), brush.nd); gl.uniform2fv(U(simP, 'bdir'), brush.dir); gl.uniform1f(U(simP, 'blen'), brush.len);
    gl.uniform1i(U(simP, 's'), 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[cur]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[1 - cur]); gl.viewport(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    cur = 1 - cur; brush.dirty = false;
  }
  function draw() {
    gl.useProgram(drawP);
    gl.uniform2f(U(drawP, 'res'), W, H); gl.uniform1i(U(drawP, 's'), 0);
    gl.uniform1f(U(drawP, 'grain'), cfg.grain); gl.uniform1f(U(drawP, 'gsize'), cfg.grainSize); gl.uniform1f(U(drawP, 'stain'), cfg.wetStain); gl.uniform1f(U(drawP, 'floorW'), cfg.paperWet); gl.uniform1f(U(drawP, 'tfade'), cfg.textFade);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[cur]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // lay a segment of paint from p0 to p1 (sim pixels)
  // stamp teardrop dabs from p0 to p1, oriented along the motion
  function brushTo(p0, p1, dir, pig, wid, len, load, wet, dry) {
    var d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    var n = Math.max(1, Math.min(8, Math.ceil(d / Math.max(1, len * .35))));
    for (var i = 0; i < n; i++) { var t = (i + 1) / n; brush.dabs[2 * i] = p0[0] + (p1[0] - p0[0]) * t; brush.dabs[2 * i + 1] = p0[1] + (p1[1] - p0[1]) * t; }
    brush.nd = n; brush.dir = dir; brush.len = Math.max(len, d / n * 1.4);
    paint(p0, p1, pig, wid, load, wet, 1, dry);
  }
  function paint(p0, p1, pig, rad, load, wet, tip, dry) {
    brush.tip = tip == null ? 1 : tip; brush.dry = dry || 0; brush.a = p0; brush.b = p1; brush.pig = pig; brush.rad = rad; brush.load = load; brush.wet = wet; brush.dirty = true;
    step();
  }

  // opening state: the sheet is already wet, holding a few broad, pale washes that keep spreading
  var auto = [], born = 0;
  function plan() {
    var R = function (x, y) { return [x * W, y * H]; };
    // x, y, size (fraction of height), pigment, strength, delay (s)
    auto = [
      { c: R(.70, .72), r: .34, pig: WASH[0], k: .55, t: 0 },
      { c: R(.92, .82), r: .30, pig: WASH[1], k: .5, t: .3 },
      { c: R(.86, .34), r: .36, pig: WASH[4], k: .5, t: .6 },
      { c: R(.62, .22), r: .26, pig: WASH[2], k: .45, t: .9 },
      { c: R(1.0, .10), r: .28, pig: WASH[3], k: .45, t: 1.2 },
      { c: R(.54, .55), r: .22, pig: WASH[6], k: .35, t: 1.5 }
    ];
    auto.forEach(function (w) { w.done = false; w.a = Math.random() * 6.283; });
    born = 0;
  }
  function runAuto(dt) {
    born += dt; var any = false;
    auto.forEach(function (w) {
      if (w.done) return; any = true;
      if (born < w.t) return;
      // a pool of water with a little pigment, laid as a few overlapping soft passes
      var r = w.r * H;
      for (var i = 0; i < 3; i++) {
        var ang = w.a + i * 2.1, l = r * .45;
        var p0 = [w.c[0] - Math.cos(ang) * l, w.c[1] - Math.sin(ang) * l], p1 = [w.c[0] + Math.cos(ang) * l, w.c[1] + Math.sin(ang) * l];
        if (cfg.washes > 0) paint(p0, p1, w.pig, r * (.75 - .15 * i), w.k * 6 * cfg.washes, 1, 0, 0);
      }
      w.done = true;
    });
    return any;
  }

  // the visitor's brush: a large, soft sumi brush. Moving the cursor lays water, and the brush
  // releases pigment in waves, its color rotating through the palette. Slow = full and wet; fast = thinner, drier, streaked.
  var host = canvas.parentElement, prev = null, travel = 0, vel = [0, 0], lift = 0, liftP = null, lastT = 0, hue = 0, wave = 0;
  function simPt(e) { var r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (1 - (e.clientY - r.top) / r.height) * H]; }
  function mixPig(u) { var n = BRUSH.length, f = ((u % 1) + 1) % 1 * n, i = Math.floor(f), k = f - i, A = BRUSH[i], B = BRUSH[(i + 1) % n];
    return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k]; }
  // Brush physics: speed is measured in time, not per event. A slow brush lays more water and pigment and
  // spreads wide; a fast one is thin, drier and streaky. Resting the brush lets it keep bleeding into a pool;
  // flicking it away leaves a tapering tail. The brush carries a reservoir that runs down and refills when idle.
  var spd = 0, vn = 0, reservoir = 1, restDir = [1, 0];
  host.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    if (e.target.closest && e.target.closest('[data-dry]')) { prev = null; lift = 0; return; }
    var p = simPt(e), now = performance.now();
    if (!prev || now - lastT > 600) { prev = p; travel = 0; lastT = now; spd = 0; reservoir = 1; return; }
    var dtE = Math.max(4, Math.min(60, now - lastT));
    var d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    if (d < 1) return;
    lastT = now;
    vel = [p[0] - prev[0], p[1] - prev[1]]; restDir = [vel[0] / d, vel[1] / d];
    spd = spd * .6 + (d / dtE) * .4;
    vn = Math.min(1, spd / (H * .005));
    travel += d; hue += d / (W * 1.6); wave += d / (H * .5);
    var pressIn = Math.min(1, travel / (H * .1));
    var rad = H * cfg.brushSize * (.45 + .55 * pressIn) * (1 + .4 * cfg.speedThin * (1 - vn)) * (1 - .85 * cfg.speedThin * vn);
    var blen = rad * (1.0 + .5 * vn); // slow: a round, flattened belly; fast: a long, thin tuft
    // pigment comes in waves; between them the brush gives mostly water, which opens up the color beneath
    var release = .15 + .85 * Math.max(0, Math.sin(wave));
    var dwell = Math.min(2.2, dtE / 16);
    var load = cfg.brushPigment * release * reservoir * (.5 + .5 * (1 - vn)) * Math.max(.6, Math.sqrt(dwell));
    brushTo(prev, p, restDir, mixPig(hue), rad, blen, load, cfg.brushWater * (.6 + .4 * (1 - vn)), .6 * vn);
    reservoir = Math.max(.55, reservoir - d / (W * 6));
    prev = p; liftP = p; lift = vn > .45 ? 8 : 0;
  });
  host.addEventListener('pointerleave', function () { prev = null; });
  function runLift(dt) {
    reservoir = Math.min(1, reservoir + dt * .5);
    var idle = performance.now() - lastT;
    if (!liftP || idle < 90) return;
    if (lift > 0) { // a fast flick: the stroke tapers off in the direction of travel
      var k = lift / 8, p = [liftP[0] + vel[0] * .7, liftP[1] + vel[1] * .7];
      brushTo(liftP, p, restDir, mixPig(hue), H * cfg.brushSize * .4 * k, H * cfg.brushSize * k, cfg.brushPigment * .42 * k * reservoir, cfg.brushWater * .5 * k, .8); vel = [vel[0] * .75, vel[1] * .75];
      liftP = p; lift--; return;
    }
    if (prev && idle < 1600) { // resting: the brush keeps bleeding into a pool around its tip
      var q = [liftP[0] + restDir[0] * .6, liftP[1] + restDir[1] * .6];
      brush.rest = true;
      brushTo(liftP, q, restDir, mixPig(hue), H * cfg.brushSize * .6, H * cfg.brushSize * .7, cfg.brushPigment * .13 * reservoir, cfg.brushWater * .35, 0);
      brush.rest = false;
      reservoir = Math.max(.55, reservoir - dt * .1);
    }
  }

  var seen = window.scrollY, owed = 0;
  function follow() {                                        // shift the wet sheet by however far the page has scrolled
    var y = window.scrollY; owed += (y - seen) * H / canvas.clientHeight; seen = y; var n = Math.round(owed); if (!n) return; owed -= n;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[1 - cur]); gl.clearColor(0, 0, 0, cfg.paperWet); gl.clear(gl.COLOR_BUFFER_BIT);
    if (Math.abs(n) < H) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo[cur]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo[1 - cur]);
      var a = Math.max(0, -n), b = Math.min(H, H - n); gl.blitFramebuffer(0, a, W, b, 0, a + n, W, b + n, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    cur = 1 - cur; prev = null; if (liftP) liftP = [liftP[0], liftP[1] + n];
  }
  var raf = 0, visible = true, last = performance.now();
  function frame(now) {
    var dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now;
    follow(); runAuto(dt); runLift(dt);
    step(); step();
    draw();
    if (visible) raf = requestAnimationFrame(frame);
  }
  function resize() {
    var scale = Math.min(window.devicePixelRatio || 1, 1.5) * .5;
    var w = Math.max(2, Math.round(canvas.clientWidth * scale)), h = Math.max(2, Math.round(canvas.clientHeight * scale));
    canvas.width = canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 1.5); canvas.height = canvas.clientHeight * Math.min(window.devicePixelRatio || 1, 1.5);
    if (w === W && h === H) { draw(); return; }
    W = w; H = h; makeTargets(); plan();
    if (RM) { while (runAuto(1 / 30)) { step(); } for (var i = 0; i < 400; i++) step(); draw(); }
  }
  resize();
  canvas.__wc = {
    defaults: DEFAULTS, get: function () { return Object.assign({}, cfg); },
    set: function (o) { Object.assign(cfg, o); },
    reset: function () { makeTargets(); plan(); }
  };
  canvas.classList.add('on');
  if (RM) return;
  if ('ResizeObserver' in window) new ResizeObserver(function () { resize(); }).observe(canvas);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting; cancelAnimationFrame(raf); if (visible) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }).observe(canvas);
  document.addEventListener('visibilitychange', function () {
    visible = !document.hidden; cancelAnimationFrame(raf); if (visible) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  raf = requestAnimationFrame(frame);
});
})();
