/* After Hours: THE SILK. The player is under Gold's black satin; it is pulled off and the film is there.
   window.ahSilk(host, opts) -> { ready: Promise<boolean>, lifted: Promise, done: Promise, destroy() }
   opts: { media, calm, sound:{on(),ctx()}, backdrop, three?, clock?, onLift?, focus? }
     clock()  -> current time (s) of the film that plays under the cloth once it is on screen, or null before.
                 The cloth keeps her eyes covered until that film's own blindfold leaves (it slides off her eyes from about 1.35 to 1.5 s).
     onLift() -> called once, the moment the cloth starts to leave: start the film then.
     focus    -> {x,y,w,h} in host pixels to keep covered; by default the blindfold band of the film frame
                 found from opts.backdrop's box.
   ready resolves false (and the caller keeps its own version) if calm is set, WebGL is missing or start takes over 2.5 s.
   One WebGL context, lost on destroy. Nothing here makes a request except the local three bundle if it is not on the page. */
(() => {
const SRC = document.currentScript && document.currentScript.src;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
let CSS_IN = false;
function css() {
  if (CSS_IN) return; CSS_IN = true;
  const s = document.createElement('style'); s.id = 'ah-silk-css';
  s.textContent = `
.ahs{position:absolute;inset:0;overflow:hidden;touch-action:none;cursor:grab;z-index:7;-webkit-user-select:none;user-select:none}
.ahs.held{cursor:grabbing}.ahs.off{pointer-events:none;cursor:auto}
.ahs canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.ahs-ui{position:absolute;left:0;right:0;bottom:max(22px,calc(9% + env(safe-area-inset-bottom)));display:flex;flex-direction:column;align-items:center;gap:18px;padding:0 24px;text-align:center;pointer-events:none;transition:opacity .35s ease,transform .5s cubic-bezier(.2,.8,.2,1)}
.ahs-ui h2{margin:0;font:italic 500 clamp(26px,8.4cqw,36px)/1.08 'Cormorant Garamond',Georgia,serif;color:#f7f4ef;letter-spacing:.005em;text-shadow:0 2px 18px #000,0 0 2px #000}
.ahs-ui h2::after{content:"";display:block;width:44px;height:1px;margin:14px auto 0;background:linear-gradient(90deg,transparent,#e0c17f,transparent)}
.ahs-btn{position:relative;pointer-events:auto;width:min(76%,330px);min-height:56px;padding:0 18px;border-radius:9px;border:0;background:radial-gradient(120% 140% at 50% 0%,#24262b,#0f1013 62%,#0a0b0d);
 box-shadow:0 0 0 1px rgba(202,170,103,.55),0 14px 30px rgba(0,0,0,.6);color:#f7f4ef;font:500 clamp(19px,6cqw,23px)/1.08 "Cormorant Garamond",Georgia,serif;letter-spacing:.01em;cursor:pointer;touch-action:manipulation;
 display:flex;align-items:center;justify-content:center;gap:12px;white-space:nowrap;transition:transform .14s}
.ahs-btn::before{content:"";position:absolute;inset:6px;border:1px solid rgba(224,193,127,.78);border-radius:5px;box-shadow:0 0 0 3.5px rgba(224,193,127,.32);pointer-events:none}
.ahs-btn i{width:22px;height:7px;flex:none;background:linear-gradient(90deg,rgba(224,193,127,0),#e0c17f 45%,#e0c17f 55%,rgba(224,193,127,0)) 50% 50%/100% 1px no-repeat,linear-gradient(45deg,transparent 40%,#e0c17f 41% 59%,transparent 60%) 50% 50%/7px 7px no-repeat}
.ahs-btn:active{transform:translateY(1px) scale(.985)}
.ahs-btn:focus-visible{outline:2px solid #f5dfac;outline-offset:3px}
@media (max-width:371px){.ahs-btn{width:min(84%,330px);min-height:52px}}
.ahs.off .ahs-ui{opacity:0;transform:translateY(14px)}
.ahs.off .ahs-btn{pointer-events:none;visibility:hidden;transition:visibility 0s .35s}
.ahs:focus{outline:none}`;
  document.head.appendChild(s);
}
function loadThree(url) {
  if (window.AHTHREE) return Promise.resolve(window.AHTHREE);
  return new Promise((res, rej) => {
    let s = document.querySelector('script[data-ahthree]');
    if (!s) { s = document.createElement('script'); s.src = url; s.dataset.ahthree = '1'; document.head.appendChild(s); }
    s.addEventListener('load', () => window.AHTHREE ? res(window.AHTHREE) : rej(new Error('no AHTHREE')));
    s.addEventListener('error', rej);
  });
}

/* ------------------------------------------------------------ sound: satin, made here */
function makeSound(sound) {
  let buf = null, bus = null;
  const out = () => {
    try { if (!sound || (sound.on && !sound.on())) return null; const ac = sound.ctx && sound.ctx(); if (!ac) return null;
      if (!bus || bus.context !== ac) {
        bus = ac.createGain(); bus.gain.value = .9; bus.connect(ac.destination);
        buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = buf.getChannelData(0);
        let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .55 + w * .45; d[i] = b * 1.6; } // a touch darker than white noise: cloth, not hiss
      }
      return ac; } catch (e) { return null; }
  };
  const swish = (ac, at, dur, f0, f1, g, q = .6, atk = .06) => {
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = ac.createGain();
    s.buffer = buf; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(g, t + atk); e.gain.setValueAtTime(g, t + atk + dur * .25); e.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f).connect(e).connect(bus); s.start(t, Math.random()); s.stop(t + dur + .05);
  };
  return {
    // fingers on satin: a short soft brush, louder the faster it moves
    rustle(v) { const ac = out(); if (!ac) return; v = clamp(v, 0, 1); swish(ac, 0, .1 + .1 * v, 1600 + 2600 * v, 1100 + 1400 * v, .015 + .06 * v, .8, .025); },
    grab() { const ac = out(); if (!ac) return; swish(ac, 0, .16, 2400, 1300, .05, .9, .015); },
    // the long slide off: a bright whisper that drops, the weight of the cloth under it
    slip(v = 1) { const ac = out(); if (!ac) return; swish(ac, 0, .75, 3800, 900, .09 * v, .55, .05); swish(ac, .04, .6, 6200, 2600, .035 * v, 1.1, .08);
      swish(ac, .12, .55, 420, 160, .08 * v, .7, .1); },
    settle() { const ac = out(); if (!ac) return; swish(ac, 0, .3, 1300, 600, .03, .7, .04); },
  };
}

/* ------------------------------------------------------------ the satin shader */
const VERT = `
attribute float ao; attribute vec3 tng;
varying vec3 vN; varying vec3 vP; varying vec2 vUv; varying float vAo; varying vec2 vS; varying vec3 vT;
void main(){ vT = normalize(normalMatrix * tng);
  vec4 mv = modelViewMatrix * vec4(position,1.0);
  vP = mv.xyz; vN = normalize(normalMatrix * normal); vUv = uv; vAo = ao;
  gl_Position = projectionMatrix * mv; vS = gl_Position.xy / gl_Position.w * .5 + .5;
}`;
const FRAG = `
precision highp float;
uniform float uT; uniform float uKey; uniform vec3 uStreet; uniform float uStreetK; uniform float uLeak; uniform float uFade; uniform vec2 uWeave; uniform vec2 uRes;
varying vec3 vN; varying vec3 vP; varying vec2 vUv; varying float vAo; varying vec2 vS; varying vec3 vT;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Ward anisotropic: a satin highlight is drawn out along the floats, and it lives on the fold that faces the light
float ward(vec3 N, vec3 T, vec3 B, vec3 L, vec3 V, float ax, float ay){
  float nl = dot(N, L), nv = dot(N, V); if (nl <= 0.0 || nv <= 0.0) return 0.0;
  vec3 H = normalize(L + V); float hn = max(dot(H, N), 1e-3), ht = dot(H, T) / ax, hb = dot(H, B) / ay;
  return nl * exp(-(ht * ht + hb * hb) / (hn * hn)) / (12.566 * ax * ay * sqrt(nl * nv));
}
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vP);
  vec3 T = normalize(vT - N * dot(N, vT) + 1e-6); vec3 B = normalize(cross(N, T));
  // the weave: drawn only where one yarn is wider than about six pixels (a close fold); smaller than that it is
  // filtered to its average and what is left is the grain: fine streaks along the warp, a few pixels apart
  vec2 g = vUv * uWeave; vec2 fwg = fwidth(g); float fw = 1.0 - smoothstep(.08, .16, max(fwg.x, fwg.y));
  vec2 cell = floor(g); vec2 f = fract(g);
  float across = sin((f.y - .5) * 3.14159) * fw;
  float tie = step(mod(cell.x + 2.0 * cell.y, 5.0), .5) * smoothstep(.5, .15, abs(f.x - .5)) * fw;
  vec2 gs = vec2(vUv.x * 7.0, vUv.y * 150.0); float fs = 1.0 - smoothstep(.25, .5, length(fwidth(gs)));
  float grain = (vn(gs) - .5) * fs + (vn(gs * vec2(1.7, 2.3) + 9.0) - .5) * .5 * (1.0 - smoothstep(.25, .5, length(fwidth(gs * 2.3))));
  vec3 Nw = normalize(N + B * across * .06 - T * tie * .03);
  vec3 Tw = normalize(T + B * grain * .022);
  vec3 Bw = normalize(cross(Nw, Tw));
  float yarn = 1.0 - .08 * across * across - .06 * tie + .3 * grain;
  // inside a bright highlight the grain all but goes: satin floats read as one soft sheen there, not brushed metal
  float yarnH = 1.0 - .08 * across * across - .06 * tie + .07 * grain;
  float ao = clamp(vAo, 0.0, 1.2);
  vec3 base = vec3(.0022, .0024, .0030);
  vec3 col = base * ao;
  // where the fold turns, its highlight turns colour: cool silver on the faces toward the street, a warm
  // pewter where the satin rolls toward the cabin (a satin float reflects the room, not one lamp)
  float turn = smoothstep(-.55, .55, Nw.x * .8 + Nw.y * .45 + grain * .4);
  vec3 cool = vec3(.66, .70, .82), warm = vec3(1.0, .80, .58);
  // the passing street light: two lobes, a broad sheen along the floats and a narrow hard line in it
  { vec3 L = uStreet - vP; float d = length(L); L /= d; float att = uStreetK / (1.0 + .05 * d * d);
    float sb = ward(Nw, Tw, Bw, L, V, .22, .07) * .42, sn = ward(Nw, Tw, Bw, L, V, .13, .045) * .075;
    // the brighter it is, the less of the grain shows in it
    float yh = mix(yarn, yarnH, smoothstep(.05, .6, (sb + sn) * att));
    col += (mix(cool, warm * .9, turn * .55) * sb + mix(vec3(.92, .84, .72), warm, turn * .6) * sn) * att * yh * ao + mix(cool, warm * .9, turn * .55) * att * base.x * 4.0 * max(dot(Nw, L), 0.0) * ao; }
  // the warm leak at the edges: light grazing in from outside the frame, only near the rim
  { vec2 c = vS - .5; float edge = max(abs(c.x) * 2.0, abs(c.y) * 2.0);
    float leak = smoothstep(.72, 1.0, edge) * uLeak;
    vec3 L = normalize(vec3(c * vec2(uRes.x / uRes.y, 1.0) * 3.0, .35));
    float sp = ward(Nw, Tw, Bw, L, V, .3, .1) * .26 + ward(Nw, Tw, Bw, L, V, .1, .035) * .06;
    col += vec3(1.0, .66, .36) * leak * (sp * yarn + .003) * (.4 + .6 * ao); }
  // the cabin's own light, up and to the left: it is what draws the folds when the street is dark.
  // A narrow line on each ridge, its colour sliding from silver to warm along the fold
  { vec3 L = normalize(vec3(-.45, .62, .62));
    float sp = ward(Nw, Tw, Bw, L, V, .2, .07) * .11 + ward(Nw, Tw, Bw, L, V, .11, .042) * .022 + ward(Nw, Tw, Bw, L, V, .6, .3) * .012;
    col += mix(vec3(.38, .40, .46), vec3(.54, .45, .36), turn) * sp * (.4 + uKey) * ao * mix(yarn, yarnH, smoothstep(.02, .25, sp * (.4 + uKey))); }
  // a second, low warm light from the right: the back of each fold glows faintly, so the cloth has a front and a back
  { vec3 L = normalize(vec3(.7, -.35, .45));
    col += vec3(.45, .30, .18) * ward(Nw, Tw, Bw, L, V, .3, .1) * .025 * (.5 + uKey) * ao * yarn; }
  // the room in the satin: a soft gradation over the broad faces, lighter where they tip up toward the roof light
  col += mix(vec3(.015, .016, .020), vec3(.022, .019, .017), clamp(uKey - .3, 0., 1.)) * smoothstep(-.3, .9, Nw.y * .7 - Nw.x * .35) * (.6 + .4 * uKey + .5 * max(uKey - .8, 0.)) * ao;
  float fr = pow(1.0 - max(dot(Nw, V), 0.0), 5.0);
  col += vec3(.16, .17, .20) * fr * .06 * ao;
  col = col / (1.0 + col * .9);
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));
  col += (h21(gl_FragCoord.xy + fract(uT) * 91.0) - .5) * .006;
  // no drawn hem: the edge is the cloth's own, drawn by its shading (a sheer edge was tried: where the gathered
  // edge lies over the body it punched a see-through hole, so the cloth stays opaque and only fades at the very end)
  float a = uFade;
  gl_FragColor = vec4(col * a, a);
}`;
const LEAK_FRAG = `
precision highp float; uniform float uLeak; uniform vec2 uRes; uniform float uT; varying vec2 vUv;
void main(){
  vec2 e = vec2(abs(vUv.x - .5), abs(vUv.y - .5)) * 2.0;
  float edge = max(e.x, e.y * .98);
  float breath = .8 + .2 * sin(uT * 1.3) * sin(uT * .71 + 1.0);
  float a = pow(smoothstep(.84, 1.02, edge), 2.0) * uLeak * breath;
  a *= .5 + .5 * smoothstep(.95, .0, vUv.y);
  gl_FragColor = vec4(vec3(1.0, .62, .30) * a * .16, 0.0);
}`;

window.ahSilk = function ahSilk(host, opts = {}) {
  let destroyed = false, doneR, liftR, readyR;
  const done = new Promise(r => doneR = r), lifted = new Promise(r => liftR = r);
  const ready = new Promise(r => readyR = r);
  const snd = makeSound(opts.sound);
  css();
  const root = document.createElement('div'); root.className = 'ahs'; root.tabIndex = -1;
  const ui = document.createElement('div'); ui.className = 'ahs-ui';
  const h2 = document.createElement('h2'); h2.textContent = '“You can look now.”';
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ahs-btn';
  { const orn = () => { const i = document.createElement('i'); i.setAttribute('aria-hidden', 'true'); return i; }, t = document.createElement('span'); t.textContent = 'Take it off'; btn.append(orn(), t, orn()); } // the page's card button, as the envelope has it
  ui.append(h2, btn);
  let THREE = null, renderer = null, scene, camera, mesh, leakMesh, geo, mat, leakMat, raf = 0, ro = null;
  const listeners = [];
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); listeners.push([el, ev, fn, o]); };

  let started = false, timer = 0;
  function fail() { if (!destroyed) readyR(false); }
  if (opts.calm) { readyR(false); return { ready, lifted, done, destroy }; }
  timer = setTimeout(() => { if (!started) { readyR(false); } }, 2500);

  // ---- sim state
  const NX = 30, NY = 50, N = NX * NY;
  const P = new Float32Array(N * 3), Q = new Float32Array(N * 3), W = new Float32Array(N), A = new Float32Array(N * 3), AK = new Float32Array(N), AREL = new Float32Array(N);
  const S2 = new Float32Array(N * 2); // projected to host px
  let C = null, CR = null, CK = null, NC = 0;
  const camZ = 3.2, FOV = 40, tanH = Math.tan(FOV / 2 * Math.PI / 180);
  let hw = 1, hh = 1, Wpx = 1, Hpx = 1, aspect = 1;
  let grab = null; // {ids, off, hand:[x,y,z], target:[x,y,z], z0}
  let mode = 'cover'; // cover | drag | exit | gone
  let t0 = 0, last = 0, liftAt = 0, clockSeenAt = 0, hurry = false, fade = 1, fadeStart = 0, exitDir = [-.44, .9], handV = 0, handS = 0, handStart = null, exitVel = [0, 0];
  let scale = 1, frameAcc = 0, frameN = 0, lastRustle = 0, dragStart = null, trail = [];
  let streetNext = 1.4, streetT = -10, streetSide = 1;
  let simAcc = 0, simTick = 0, QUAL = 1;
  let frames = 0, debugCover = 1, exitClock = 0, worst = 0, holdFar = false, farFrom = 0;
  const FARHOLD = new Uint8Array(N);
  const GAT = new Float32Array(N).fill(-1), GOFF = new Float32Array(N * 3), FAR = new Float32Array(N);
  const focusBox = () => {
    if (opts.focus) return opts.focus;
    const r = host.getBoundingClientRect(); let b = opts.backdrop && opts.backdrop.getBoundingClientRect ? opts.backdrop.getBoundingClientRect() : null;
    if (!b || !b.width) b = { left: r.left, top: r.top, width: r.width, height: Math.min(r.height, r.width * 16 / 9) };
    // object-fit: contain at 9:16 inside that box
    let fw = b.width, fh = b.height; if (fw / fh > 9 / 16) fw = fh * 9 / 16; else fh = fw * 16 / 9;
    const fx = b.left + (b.width - fw) / 2 - r.left, fy = b.top + (b.height - fh) / 2 - r.top;
    // the film's blindfold band, with a margin round it (film-relative .24-.65 x, .27-.36 y)
    return { x: fx + fw * .20, y: fy + fh * .245, w: fw * .50, h: fh * .14 };
  };
  let FOC = null;

  function build() {
    const r = host.getBoundingClientRect(); Wpx = Math.max(1, r.width); Hpx = Math.max(1, r.height); aspect = Wpx / Hpx;
    hh = tanH * camZ; hw = hh * aspect;
    const CW = 2 * hw * 1.52, CH = 2 * hh * 1.2;
    const sx = CW / (NX - 1), sy = CH / (NY - 1);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, x = -CW / 2 + i * sx, y = CH / 2 - j * sy;
      const z = .05 * Math.sin(x * 3.4 + y * 2.2) + .03 * Math.sin(y * 4.1 - x * 1.6);
      P[k * 3] = Q[k * 3] = x; P[k * 3 + 1] = Q[k * 3 + 1] = y; P[k * 3 + 2] = Q[k * 3 + 2] = z; W[k] = 1;
    }
    // constraints: structural, shear, bend (skip one) and a weak long bend (skip three) for heavy satin
    const cs = [], add = (a, b, k) => { cs.push(a, b, k); };
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      if (i < NX - 1) add(k, k + 1, 1); if (j < NY - 1) add(k, k + NX, 1);
      if (i < NX - 1 && j < NY - 1) { add(k, k + NX + 1, .9); add(k + 1, k + NX, .9); }
      if (i < NX - 2) add(k, k + 2, 1); if (j < NY - 2) add(k, k + 2 * NX, 1);
      if (i < NX - 4) add(k, k + 4, .3); if (j < NY - 4) add(k, k + 4 * NX, .3);
    }
    NC = cs.length / 3; C = new Int32Array(NC * 2); CR = new Float32Array(NC); CK = new Float32Array(NC);
    for (let c = 0; c < NC; c++) { const a = cs[c * 3], b = cs[c * 3 + 1]; C[c * 2] = a; C[c * 2 + 1] = b; CK[c] = cs[c * 3 + 2];
      CR[c] = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); }
    // anchors: the cloth is held at its edges as a band is tied: gathered hard at the left, softer low on the right,
    // so the folds fan diagonally across the frame (never straight down like a curtain)
    const gL = [-hw * 1.12, hh * .30], gR = [hw * 1.14, -hh * .18];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, u = i / (NX - 1), v = j / (NY - 1); let ax = 0, ay = 0, az = 0, kk = 0;
      const edge = i === 0 || i === NX - 1 || j === 0 || j === NY - 1;
      if (!edge) continue;
      if (i === 0) { const d = Math.abs(v - .32); const pull = clamp(1 - d / .42, 0, 1); ax = -hw * 1.24; ay = hh * 1.08 - v * hh * 2.16; ay = ay * (1 - pull * .5) + gL[1] * pull * .5; az = -.06 * pull; kk = .5; }
      else if (i === NX - 1) { const d = Math.abs(v - .62); const pull = clamp(1 - d / .45, 0, 1); ax = hw * 1.24; ay = hh * 1.08 - v * hh * 2.16; ay = ay * (1 - pull * .4) + gR[1] * pull * .4; az = .04 * pull; kk = .5; }
      else if (j === 0) { ax = -hw * 1.24 + u * hw * 2.48 + Math.sin(u * 3.1) * hw * .06; ay = hh * 1.08 - Math.sin(u * Math.PI) * hh * .02; kk = .35; }
      else { ax = -hw * 1.24 + u * hw * 2.48 - Math.sin(u * 2.4) * hw * .1; ay = -hh * 1.06 - Math.sin(u * Math.PI) * hh * .03 + (u - .5) * hh * .08; kk = .35; }
      A[k * 3] = ax; A[k * 3 + 1] = ay; A[k * 3 + 2] = az; AK[k] = kk;
    }
    // settle it before anyone sees it
    for (let s = 0; s < 150; s++) step(1 / 60, s * (1 / 60), true, 9);
  }

  // smooth, cheap noise for the cloth's breath
  const nz = (x, y, t) => Math.sin(x * 1.7 + t * .9) * Math.sin(y * 1.3 - t * .63) + .5 * Math.sin(x * 3.1 - y * 2.3 + t * 1.37);

  let lastDt = 0, ANC = null;
  function step(dt, t, pre, its) {
    const exiting = mode === 'exit';
    // the cloth keeps its speed when the step length changes (resting runs at half rate, handling at full)
    if (lastDt && Math.abs(dt - lastDt) > 1e-6) { const r = dt / lastDt; for (let k = 0; k < N * 3; k++) Q[k] = P[k] - (P[k] - Q[k]) * r; }
    lastDt = dt;
    const gy = exiting ? -2.4 : -.3, gz = exiting ? -.7 : -.22;
    const damp = Math.pow(exiting ? .992 : .965, dt * 120), dt2 = dt * dt;
    const breath = pre ? 0 : 1;
    for (let k = 0; k < N; k++) {
      if (!W[k]) continue;
      const i3 = k * 3, x = P[i3], y = P[i3 + 1], z = P[i3 + 2];
      let fz = gz, fx = 0, fy_ = 0;
      if (!exiting) { fz += breath * (.5 * nz(x * .45 + y * .2, y * .35, t * .55) + .25 * Math.sin(t * .9 + y * .9 - x * .6)); fx += breath * .08 * nz(y + 3, x, t * .4); }
      else { const tr = .45 + 1.4 * FAR[k]; fz += tr * (2.0 * nz(x * 1.3 + y * .5, y * 1.2, t * 1.9) + .7 * Math.sin(t * 4.1 + y * 2.3 + x * 1.3)); fx += tr * .9 * nz(y * 1.1, x * 1.3, t * 1.6); fy_ += tr * .6 * nz(x * .9 + 4, y * 1.2, t * 1.3); } // air through the cloth as it goes
      let vx = (x - Q[i3]) * damp, vy = (y - Q[i3 + 1]) * damp, vz = (z - Q[i3 + 2]) * damp;
      if (exiting) { const nn = simN, vn = (vx * nn[i3] + vy * nn[i3 + 1] + vz * nn[i3 + 2]) * .12; vx -= nn[i3] * vn; vy -= nn[i3 + 1] * vn; vz -= nn[i3 + 2] * vn; } // air holds the face of the cloth
      Q[i3] = x; Q[i3 + 1] = y; Q[i3 + 2] = z;
      P[i3] = x + vx + fx * dt2; P[i3 + 1] = y + vy + (gy + fy_) * dt2; P[i3 + 2] = z + vz + fz * dt2;
    }
    const it = its || 9;
    if (!ANC) { const a = []; for (let k = 0; k < N; k++) if (AK[k]) a.push(k); ANC = Int32Array.from(a); }
    for (let n = 0; n < it; n++) {
      // anchors (soft)
      for (let m = 0; m < ANC.length; m++) { const k = ANC[m], kk = AK[k]; if (!W[k]) continue; const i3 = k * 3, s = exiting ? (exitClock < AREL[k] ? kk : FARHOLD[k] && holdFar ? kk * (exitDir[1] < -.3 ? .8 : .3) : kk * Math.max(0, 1 - (exitClock - Math.max(AREL[k], FARHOLD[k] ? farFrom : 0)) * (FARHOLD[k] ? 3.5 : 8))) : kk;
        if (s <= 0) continue; P[i3] += (A[i3] - P[i3]) * s; P[i3 + 1] += (A[i3 + 1] - P[i3 + 1]) * s; P[i3 + 2] += (A[i3 + 2] - P[i3 + 2]) * s; }
      for (let c = 0; c < NC; c++) {
        const a = C[c * 2], b = C[c * 2 + 1], wa = W[a], wb = W[b], ws = wa + wb; if (!ws) continue;
        const a3 = a * 3, b3 = b * 3;
        const dx = P[b3] - P[a3], dy = P[b3 + 1] - P[a3 + 1], dz = P[b3 + 2] - P[a3 + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, r = CR[c];
        let diff = (d - r) / d; const k = CK[c];
        if (k < 1 && d < r) diff *= k; else if (k < 1) diff *= Math.min(1, k * 1.6);
        const sa = diff * wa / ws, sb = diff * wb / ws;
        P[a3] += dx * sa; P[a3 + 1] += dy * sa; P[a3 + 2] += dz * sa;
        P[b3] -= dx * sb; P[b3 + 1] -= dy * sb; P[b3 + 2] -= dz * sb;
      }
      if (exiting && grab) { const h = grab.hand; for (let k = 0; k < N; k++) { const ga = GAT[k]; if (ga < 0 || handS < ga) continue; const s = Math.min(1, (handS - ga) * 3) * .12, i3 = k * 3;
        P[i3] += (h[0] + GOFF[i3] - P[i3]) * s; P[i3 + 1] += (h[1] + GOFF[i3 + 1] - P[i3 + 1]) * s; P[i3 + 2] += (h[2] + GOFF[i3 + 2] - P[i3 + 2]) * s; } }
      if (grab) { const h = grab.hand; for (let m = 0; m < grab.ids.length; m++) { const k = grab.ids[m], i3 = k * 3, o = grab.off[m];
        P[i3] = h[0] + o[0]; P[i3 + 1] = h[1] + o[1]; P[i3 + 2] = h[2] + o[2]; } }
      // the camera: the cloth may come close but never through
      for (let k = 0; k < N; k++) { const i3 = k * 3 + 2; if (P[i3] > 1.2) P[i3] = 1.2; }
    }
  }

  // ---- projection helpers
  const toScreen = () => {
    for (let k = 0; k < N; k++) { const i3 = k * 3, z = camZ - P[i3 + 2];
      S2[k * 2] = (P[i3] / (tanH * aspect * z) * .5 + .5) * Wpx; S2[k * 2 + 1] = (.5 - P[i3 + 1] / (tanH * z) * .5) * Hpx; }
  };
  const toWorld = (px, py, z) => { const d = camZ - z; return [(px / Wpx * 2 - 1) * tanH * aspect * d, (1 - py / Hpx * 2) * tanH * d, z]; };
  const inTri = (px, py, a, b, c) => {
    const ax = S2[a * 2], ay = S2[a * 2 + 1], bx = S2[b * 2], by = S2[b * 2 + 1], cx = S2[c * 2], cy = S2[c * 2 + 1];
    const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by), d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy), d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
    return !(((d1 < 0) || (d2 < 0) || (d3 < 0)) && ((d1 > 0) || (d2 > 0) || (d3 > 0)));
  };
  // how much of the band over her eyes is still under cloth (0..1), from 21 sample points
  const coverOf = (box) => {
    let hit = 0, n = 0;
    for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 7; sx++) {
      const px = box.x + box.w * (sx + .5) / 7, py = box.y + box.h * (sy + .5) / 3; n++;
      let inside = false;
      for (let j = 0; j < NY - 1 && !inside; j++) for (let i = 0; i < NX - 1; i++) {
        const k = j * NX + i, a = k, b = k + 1, c = k + NX, d = k + NX + 1;
        const minx = Math.min(S2[a * 2], S2[b * 2], S2[c * 2], S2[d * 2]); if (px < minx) continue;
        const maxx = Math.max(S2[a * 2], S2[b * 2], S2[c * 2], S2[d * 2]); if (px > maxx) continue;
        const miny = Math.min(S2[a * 2 + 1], S2[b * 2 + 1], S2[c * 2 + 1], S2[d * 2 + 1]); if (py < miny) continue;
        const maxy = Math.max(S2[a * 2 + 1], S2[b * 2 + 1], S2[c * 2 + 1], S2[d * 2 + 1]); if (py > maxy) continue;
        if (inTri(px, py, a, b, d) || inTri(px, py, a, d, c)) { inside = true; break; }
      }
      if (inside) hit++;
    }
    return hit / n;
  };

  // ---- geometry upload: a smooth Catmull-Rom surface through the 30x50 cloth, three times as fine,
  //      its normals from that surface, and the folds' own shadow
  const UP = 3, RX = (NX - 1) * UP + 1, RY = (NY - 1) * UP + 1, RN = RX * RY;
  const R = new Float32Array(RN * 3), HR = new Float32Array(NY * RX * 3), CR_END = [0, 0, 1, 0];
  const CRW = []; for (let s = 0; s < UP; s++) { const t = s / UP, t2 = t * t, t3 = t2 * t; CRW.push([(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2]); }
  let posA, nrmA, aoA, tngA, simN = new Float32Array(N * 3);
  // a light smoothing of the cloth for drawing only: heavy satin does not crinkle at the scale of one cell
  const PS = new Float32Array(N * 3), PT = new Float32Array(N * 3);
  function smoothPass(src, dst, c0) {
    const c1 = (1 - c0) / 4;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, k3 = k * 3;
      if (!i || !j || i === NX - 1 || j === NY - 1) { dst[k3] = src[k3]; dst[k3 + 1] = src[k3 + 1]; dst[k3 + 2] = src[k3 + 2]; continue; }
      for (let c = 0; c < 3; c++) dst[k3 + c] = src[k3 + c] * c0 + (src[(k - 1) * 3 + c] + src[(k + 1) * 3 + c] + src[(k - NX) * 3 + c] + src[(k + NX) * 3 + c]) * c1;
    }
    return dst;
  }
  function smoothed() {
    // more when the cloth is handled: the pinch and the gather would otherwise ripple at the scale of one cell
    if (mode === 'cover') return smoothPass(P, PS, .58);
    smoothPass(P, PT, .3); smoothPass(PT, PS, .3); return smoothPass(PS, PT, .4);
  }
  function upload() {
    const pos = posA.array, nrm = nrmA.array, ao = aoA.array, tg = tngA.array;
    const P = smoothed();
    // separable: along each cloth row first, then down the columns (8 taps a vertex, not 16)
    for (let j = 0; j < NY; j++) for (let ri = 0; ri < RX; ri++) {
      const i = Math.min(NX - 2, (ri / UP) | 0), si = ri - i * UP, wi = si === UP ? CR_END : CRW[si];
      let x = 0, y = 0, z = 0;
      for (let a = 0; a < 4; a++) { const w = wi[a]; if (!w) continue; const k3 = (j * NX + clamp(i - 1 + a, 0, NX - 1)) * 3; x += P[k3] * w; y += P[k3 + 1] * w; z += P[k3 + 2] * w; }
      const h3 = (j * RX + ri) * 3; HR[h3] = x; HR[h3 + 1] = y; HR[h3 + 2] = z;
    }
    for (let rj = 0; rj < RY; rj++) {
      const j = Math.min(NY - 2, (rj / UP) | 0), sj = rj - j * UP, wj = sj === UP ? CR_END : CRW[sj];
      for (let ri = 0; ri < RX; ri++) {
        let x = 0, y = 0, z = 0;
        for (let b = 0; b < 4; b++) { const w = wj[b]; if (!w) continue; const h3 = (clamp(j - 1 + b, 0, NY - 1) * RX + ri) * 3; x += HR[h3] * w; y += HR[h3 + 1] * w; z += HR[h3 + 2] * w; }
        const r3 = (rj * RX + ri) * 3; R[r3] = x; R[r3 + 1] = y; R[r3 + 2] = z;
      }
    }
    pos.set(R);
    for (let j = 0; j < RY; j++) for (let i = 0; i < RX; i++) {
      const k = j * RX + i, l = j * RX + Math.max(0, i - 1), r = j * RX + Math.min(RX - 1, i + 1), u = Math.max(0, j - 1) * RX + i, d = Math.min(RY - 1, j + 1) * RX + i;
      const ex = R[r * 3] - R[l * 3], ey = R[r * 3 + 1] - R[l * 3 + 1], ez = R[r * 3 + 2] - R[l * 3 + 2];
      const fx = R[u * 3] - R[d * 3], fy = R[u * 3 + 1] - R[d * 3 + 1], fz = R[u * 3 + 2] - R[d * 3 + 2];
      let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz2 = ex * fy - ey * fx; const nl = Math.hypot(nx, ny, nz2) || 1; nx /= nl; ny /= nl; nz2 /= nl;
      nrm[k * 3] = nx; nrm[k * 3 + 1] = ny; nrm[k * 3 + 2] = nz2; const tl = Math.hypot(ex, ey, ez) || 1; tg[k * 3] = ex / tl; tg[k * 3 + 1] = ey / tl; tg[k * 3 + 2] = ez / tl;
      // valley or ridge, read over one cloth cell either side
      const L2 = j * RX + Math.max(0, i - UP), R2 = j * RX + Math.min(RX - 1, i + UP), U2 = Math.max(0, j - UP) * RX + i, D2 = Math.min(RY - 1, j + UP) * RX + i;
      const mx = (R[L2 * 3] + R[R2 * 3] + R[U2 * 3] + R[D2 * 3]) / 4 - R[k * 3], my = (R[L2 * 3 + 1] + R[R2 * 3 + 1] + R[U2 * 3 + 1] + R[D2 * 3 + 1]) / 4 - R[k * 3 + 1], mz = (R[L2 * 3 + 2] + R[R2 * 3 + 2] + R[U2 * 3 + 2] + R[D2 * 3 + 2]) / 4 - R[k * 3 + 2];
      const cav = (mx * nx + my * ny + mz * nz2) * 40;
      ao[k] = clamp(1 - Math.max(0, cav) * .85 + Math.max(0, -cav) * .12, .22, 1.1) * (.6 + .4 * clamp(nz2 * 1.25, 0, 1));
    }
    // sim-grid normals for the air on the cloth
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, r3 = ((j * UP) * RX + i * UP) * 3; simN[k * 3] = nrm[r3]; simN[k * 3 + 1] = nrm[r3 + 1]; simN[k * 3 + 2] = nrm[r3 + 2]; }
    posA.needsUpdate = nrmA.needsUpdate = aoA.needsUpdate = tngA.needsUpdate = true;
  }

  // ---- film clock
  const filmT = () => { let f = null; try { f = opts.clock ? opts.clock() : null; } catch (e) { f = null; }
    if (typeof f === 'number' && isFinite(f)) { if (!clockSeenAt) clockSeenAt = performance.now(); return f; }
    // no film clock after 1.2 s: run on our own as if the film began 0.3 s after the lift
    const since = (performance.now() - liftAt) / 1000; return since > 1.2 ? since - .3 : null; };
  const OPEN = 1.12, CLEAR = 1.5;   // g-castle, read frame by frame: her hand is at the knot from 0.9 s, the band is still over her eyes at 1.3 s,
                                   // slides down across them 1.35 to 1.5 s. The cloth's trailing edge crosses her eyes with it

  // ---- start leaving
  function lift(dir, vel) {
    if (mode === 'exit' || mode === 'gone') return;
    mode = 'exit'; root.classList.add('off'); root.classList.remove('held');
    // the button is gone with the words: out of the tab order and out of the way of taps on what comes next
    const hadFocus = document.activeElement === btn;
    btn.tabIndex = -1; btn.setAttribute('aria-hidden', 'true'); btn.disabled = true;
    if (hadFocus) try { root.focus({ preventScroll: true }); } catch (e) {}
    liftAt = performance.now();
    if (dir) { const l = Math.hypot(dir[0], dir[1]); if (l > 1e-3) exitDir = [dir[0] / l, dir[1] / l]; }
    exitVel = vel || [0, 0];
    // the hand: if nobody holds it, it takes the cloth where her hand goes, by the upper left
    if (!grab) { const px = Wpx * (.5 + exitDir[0] * .6), py = Hpx * (.5 - exitDir[1] * .5); grabAt(px, py, true); }
    handStart = grab.hand.slice(); handS = 0;
    // the anchors let go near the hand first, the far side last
    let maxd = 0; const d = new Float32Array(N);
    for (let k = 0; k < N; k++) { if (!AK[k]) continue; d[k] = Math.hypot(A[k * 3] - grab.hand[0], A[k * 3 + 1] - grab.hand[1]); maxd = Math.max(maxd, d[k]); }
    holdFar = true; farFrom = 0;
    for (let k = 0; k < N; k++) FARHOLD[k] = AK[k] && d[k] / (maxd || 1) > (exitDir[1] > .5 ? .88 : .55) ? 1 : 0;  // an upward pull is held by the guard; a sideways or downward one by its far ties
    for (let k = 0; k < N; k++) AREL[k] = AK[k] ? .02 + .55 * (d[k] / (maxd || 1)) ** 1.5 : 0; // seconds after the lift that each tie lets go
    { const hx = grab.hand[0], hy = grab.hand[1]; let mf = 0; for (let k = 0; k < N; k++) { FAR[k] = Math.hypot(P[k * 3] - hx, P[k * 3 + 1] - hy); mf = Math.max(mf, FAR[k]); } for (let k = 0; k < N; k++) FAR[k] /= mf || 1; }
    { const hx = grab.hand[0], hy = grab.hand[1]; let md = 0; const dd = new Float32Array(N);
      for (let k = 0; k < N; k++) { const i = k % NX, j = (k / NX) | 0; if (i && j && i < NX - 1 && j < NY - 1) continue; dd[k] = Math.hypot(P[k * 3] - hx, P[k * 3 + 1] - hy); md = Math.max(md, dd[k]); }
      for (let k = 0; k < N; k++) { const i = k % NX, j = (k / NX) | 0; GAT[k] = -1; if (i && j && i < NX - 1 && j < NY - 1) continue; const r = dd[k] / (md || 1); if (r > .34) continue;
        GAT[k] = .02 + r * 3.2; const a = Math.random() * 6.283, rr = .07 + Math.random() * .1; GOFF[k * 3] = Math.cos(a) * rr; GOFF[k * 3 + 1] = Math.sin(a) * rr - .04; GOFF[k * 3 + 2] = (Math.random() - .5) * .08; } }
    snd.slip(clamp(.7 + Math.hypot(exitVel[0], exitVel[1]) / 4000, .7, 1.2));
    try { opts.onLift && opts.onLift(); } catch (e) {}
    liftR();
  }
  function grabAt(px, py, auto) {
    toScreen(); let best = -1, bd = 1e9;
    for (let k = 0; k < N; k++) { const dx = S2[k * 2] - px, dy = S2[k * 2 + 1] - py, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = k; } }
    if (best < 0) return;
    const bi = best % NX, bj = (best / NX) | 0, ids = [], off = [], R = 2;
    for (let j = bj - R; j <= bj + R; j++) for (let i = bi - R; i <= bi + R; i++) { if (i < 0 || j < 0 || i >= NX || j >= NY) continue; if ((i - bi) ** 2 + (j - bj) ** 2 > R * R + .5) continue; ids.push(j * NX + i); }
    const c = [P[best * 3], P[best * 3 + 1], P[best * 3 + 2]];
    // a pinch draws the cloth together under the finger
    for (const k of ids) off.push([(P[k * 3] - c[0]) * .7, (P[k * 3 + 1] - c[1]) * .7, (P[k * 3 + 2] - c[2]) * .7 + (k === best ? .02 : 0)]);
    grab = { ids, off, hand: c.slice(), target: c.slice(), z0: c[2] + .22, auto: !!auto };
    if (!auto) snd.grab();
  }
  function release() { grab = null; snd.settle(); }

  // ---- pointer
  const ptr = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let downId = null;
  function onDown(e) {
    if (e.target === btn || mode === 'gone') return;
    if (mode === 'exit') { hurry = true; return; }      // a tap always hurries
    e.preventDefault(); downId = e.pointerId; try { root.setPointerCapture(e.pointerId); } catch (_) {}
    const [x, y] = ptr(e); dragStart = [x, y, performance.now()]; trail = [[x, y, performance.now()]];
    grabAt(x, y); mode = 'drag'; root.classList.add('held');
    const w = toWorld(x, y, grab.z0); grab.target = w;
  }
  function onMove(e) {
    if (e.pointerId !== downId || mode !== 'drag' || !grab) return;
    const [x, y] = ptr(e), now = performance.now(); trail.push([x, y, now]); if (trail.length > 6) trail.shift();
    grab.target = toWorld(x, y, grab.z0);
    const a = trail[0], b = trail[trail.length - 1], dt = Math.max(16, b[2] - a[2]) / 1000, sp = Math.hypot(b[0] - a[0], b[1] - a[1]) / dt;
    if (now - lastRustle > 90 && sp > 60) { lastRustle = now; snd.rustle(sp / 1600); }
    const dx = x - dragStart[0], dy = y - dragStart[1], dist = Math.hypot(dx, dy);
    if (dist > Math.min(Wpx, Hpx) * .3 || (dist > 60 && sp > 1400)) { downId = null; lift([dx / dist, -dy / dist], [(b[0] - a[0]) / dt, (b[1] - a[1]) / dt]); }
  }
  function onUp(e) {
    if (e.pointerId !== downId) return; downId = null;
    if (mode !== 'drag') return;
    const [x, y] = ptr(e), moved = Math.hypot(x - dragStart[0], y - dragStart[1]), quick = performance.now() - dragStart[2] < 350;
    if (moved < 10 && quick) { lift(null); return; }   // a tap takes it off
    mode = 'cover'; root.classList.remove('held'); release();
  }

  // ---- frame
  function frame(now) {
    raf = 0; if (destroyed) return; const c0 = performance.now();
    if (document.hidden) { last = 0; return; }
    if (last && now - last > worst) worst = now - last;
    const dtR = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now;
    const t = (now - t0) / 1000;
    // resolution goes before frames do
    frameAcc += dtR; frameN++;
    if (frameN >= 40) { const avg = frameAcc / frameN; frameAcc = 0; frameN = 0;
      if (avg > .021 && (scale > .55 || QUAL > .5)) { if (QUAL > .5) QUAL = Math.max(.5, QUAL - .25); if (scale > .55) { scale = Math.max(.55, scale - .15); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1) * scale); } }
      else if (avg < .0175 && scale < 1) { scale = Math.min(1, scale + .05); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1) * scale); } }
    // the hand, and the leaving
    if (grab && mode === 'drag') { const h = grab.hand, tg = grab.target, k = 1 - Math.exp(-dtR * 22); for (let i = 0; i < 3; i++) h[i] += (tg[i] - h[i]) * k; }
    if (mode === 'exit') {
      const f = filmT(), L = (hw + hh) * 2.6, since = (performance.now() - liftAt) / 1000;
      exitClock = since;
      // the far ties keep the cloth over her eyes until her own hands start to lift the blindfold
      if (holdFar && (hurry || (f !== null && f >= OPEN + .14) || since > 2.2)) { holdFar = false; farFrom = since; }
      FOC = FOC || focusBox();
      // a guard box round her eyes, deeper below them: the cloth stops before it gets there, not after
      const G = { x: FOC.x - FOC.w * .08, y: FOC.y - FOC.h * .1, w: FOC.w * 1.16, h: FOC.h * 1.55 };
      toScreen(); const cov = coverOf(FOC), guard = coverOf(G); debugCover = cov;
      let v;
      if (hurry) v = L * 2.6;
      else if (f === null || f < OPEN) {
        // before her own hand moves: the cloth never parks. The hand keeps drawing it, slower as the trailing
        // edge nears her eyes, and the far ties slide with it, so the tail is dragged across her face, narrowing as it goes
        const k = guard >= 1 ? 1 : cov >= 1 ? .14 : .04;
        v = L * .26 * k;
        if (holdFar && exitDir[1] > -.3 && guard >= 1) { const ds = L * .05 * k * dtR; for (let m = 0; m < ANC.length; m++) { const q = ANC[m]; if (!FARHOLD[q]) continue; A[q * 3] += exitDir[0] * ds; A[q * 3 + 1] += exitDir[1] * ds; } }
      } else if (f < CLEAR) v = L * (.12 + .95 * Math.pow(ease((f - OPEN) / (CLEAR - OPEN)), 1.4));
      else v = L * (.9 + Math.min(1.2, (f - CLEAR) * 2));
      handV += (v - handV) * (1 - Math.exp(-dtR * (v > handV ? 6 : 16)));
      handS = Math.max(0, handS + handV * dtR);
      if (grab) { const h = grab.hand; h[0] = handStart[0] + exitDir[0] * handS; h[1] = handStart[1] + exitDir[1] * handS; h[2] = handStart[2] + Math.min(.12, handS * .2) - Math.max(0, handS - .6) * .3; }
      // the last of it thins away once her eyes are clear and the cloth is mostly gone
      const fe = f === null ? -1 : f;
      if (!fadeStart && ((cov === 0 && fe > CLEAR + .15 && handS > L * .6) || (hurry && handS > L * .45) || since > 5)) fadeStart = now;
      if (fadeStart) fade = clamp(1 - (now - fadeStart) / (hurry ? 220 : 420), 0, 1);
      if (handS > L * 1.3 && grab) grab = null;   // let go well out of the frame
    }
    // physics, two substeps
    // physics: one step a frame while handled or leaving; at rest every other frame, with fewer passes.
    // QUAL drops with the pixel ratio when the frame average runs long.
    const c1 = performance.now(); simAcc += dtR; simTick++;
    const resting = mode === 'cover' && !grab, doSim = !resting || (simTick & 1) === 0 || !lastDt;
    if (doSim) { const dt = Math.min(simAcc, resting ? 1 / 20 : 1 / 30); simAcc = 0;
      const its = Math.max(3, Math.round((resting ? 5 : mode === 'exit' ? 7 : 8) * QUAL));
      step(dt, t, false, its); }
    const c2 = performance.now(); if (doSim) upload(); const c3 = performance.now();
    // the street light passes: a slow cool sweep, then dark, then another
    if (t > streetNext) { streetT = t; streetSide = Math.random() < .7 ? 1 : -1; streetNext = t + 2.6 + Math.random() * 2.2; }
    const sp = (t - streetT) / 1.9, sx = streetSide * (3.4 - sp * 6.8);
    mat.uniforms.uStreet.value.set(sx, 1.4 + .3 * Math.sin(t * .4), 2.3);
    mat.uniforms.uStreetK.value = sp >= 0 && sp <= 1 ? 1.6 * Math.sin(Math.PI * sp) ** 1.5 + .05 : .05;
    mat.uniforms.uT.value = t; leakMat.uniforms.uT.value = t;
    mat.uniforms.uFade.value = fade;
    mat.uniforms.uKey.value += ((mode === 'exit' ? 1.3 : mode === 'drag' ? .8 : .3) - mat.uniforms.uKey.value) * (1 - Math.exp(-dtR * 5));
    const leakK = mode === 'exit' ? clamp(1 - handS / ((hw + hh) * .9), 0, 1) : 1;
    mat.uniforms.uLeak.value = .95 * (.85 + .15 * Math.sin(t * 1.1)) * (mode === 'exit' ? .6 + .4 * leakK : 1);
    leakMat.uniforms.uLeak.value = leakK * fade;
    renderer.render(scene, camera); frames++;
    PF[0] += performance.now() - c0; PF[1] += c2 - c1; PF[2] += c3 - c2; PF[3]++;
    if (mode === 'exit' && fade <= 0) { mode = 'gone'; finish(); return; }
    if (!started) { started = true; clearTimeout(timer); readyR(true); }
    raf = requestAnimationFrame(frame);
  }
  const PF = [0, 0, 0, 0];
  function finish() { root.style.visibility = 'hidden'; doneR(true); }

  function onVis() { if (!document.hidden && !raf && !destroyed && mode !== 'gone') { last = 0; raf = requestAnimationFrame(frame); } }
  function onResize() { if (!renderer) return; const r = host.getBoundingClientRect(); if (!r.width || !r.height) return; Wpx = r.width; Hpx = r.height; aspect = Wpx / Hpx; renderer.setSize(Wpx, Hpx, false); camera.aspect = aspect; camera.updateProjectionMatrix(); leakMat.uniforms.uRes.value.set(Wpx, Hpx); mat.uniforms.uRes.value.set(Wpx, Hpx); FOC = null; }

  function destroy() {
    if (destroyed) return; destroyed = true; clearTimeout(timer);
    if (raf) cancelAnimationFrame(raf); raf = 0;
    for (const [el, ev, fn, o] of listeners) el.removeEventListener(ev, fn, o);
    try { ro && ro.disconnect(); } catch (e) {}
    try { geo && geo.dispose(); mat && mat.dispose(); leakMat && leakMat.dispose(); leakMesh && leakMesh.geometry.dispose(); } catch (e) {}
    try { if (renderer) { renderer.dispose(); renderer.forceContextLoss(); } } catch (e) {}
    renderer = null; root.remove(); readyR(false); doneR(false);
  }

  // ---- start
  (async () => {
    try {
      const url = opts.three || (SRC ? new URL('../../deal/three.ah.js', SRC).href : 'three.ah.js');
      THREE = await loadThree(url); if (destroyed) return;
      const cv = document.createElement('canvas');
      const gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
      if (!gl) return fail();
      renderer = new THREE.WebGLRenderer({ canvas: cv, context: gl, alpha: true, antialias: true, premultipliedAlpha: true });
      renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      cv.setAttribute('aria-hidden', 'true');
      root.append(cv, ui); host.append(root);
      build();
      renderer.setSize(Wpx, Hpx, false);
      scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(FOV, aspect, .05, 20); camera.position.set(0, 0, camZ); camera.lookAt(0, 0, 0);
      geo = new THREE.BufferGeometry();
      posA = new THREE.BufferAttribute(new Float32Array(RN * 3), 3); nrmA = new THREE.BufferAttribute(new Float32Array(RN * 3), 3); aoA = new THREE.BufferAttribute(new Float32Array(RN), 1); tngA = new THREE.BufferAttribute(new Float32Array(RN * 3), 3);
      posA.setUsage && posA.setUsage(35048); nrmA.setUsage && nrmA.setUsage(35048); aoA.setUsage && aoA.setUsage(35048);
      const uv = new Float32Array(RN * 2); for (let j = 0; j < RY; j++) for (let i = 0; i < RX; i++) { const k = j * RX + i; uv[k * 2] = i / (RX - 1); uv[k * 2 + 1] = j / (RY - 1); }
      const idx = []; for (let j = 0; j < RY - 1; j++) for (let i = 0; i < RX - 1; i++) { const k = j * RX + i; idx.push(k, k + RX, k + 1, k + 1, k + RX, k + RX + 1); }
      geo.setAttribute('position', posA); geo.setAttribute('normal', nrmA); geo.setAttribute('ao', aoA); geo.setAttribute('tng', tngA); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
      // yarns: about 150 across the cloth's width so each is a few device pixels at arm's length
      mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, depthWrite: true,
        uniforms: { uT: { value: 0 }, uStreet: { value: new THREE.Vector3(3, 1.4, 2.3) }, uStreetK: { value: 0 }, uKey: { value: .3 }, uLeak: { value: 1 }, uFade: { value: 1 }, uWeave: { value: new THREE.Vector2(400, 700) }, uRes: { value: new THREE.Vector2(Wpx, Hpx) } } });
      mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);
      leakMat = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }', fragmentShader: LEAK_FRAG,
        transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uLeak: { value: 1 }, uRes: { value: new THREE.Vector2(Wpx, Hpx) }, uT: { value: 0 } } });
      leakMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), leakMat); leakMesh.frustumCulled = false; leakMesh.renderOrder = 2; scene.add(leakMesh);
      upload();
      on(root, 'pointerdown', onDown); on(root, 'pointermove', onMove); on(root, 'pointerup', onUp); on(root, 'pointercancel', onUp);
      on(btn, 'click', e => { e.stopPropagation(); if (mode === 'exit') hurry = true; else lift(null); });
      on(root, 'keydown', e => { if (mode === 'exit' && (e.key === 'Enter' || e.key === ' ')) hurry = true; });
      on(document, 'visibilitychange', onVis);
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!destroyed && mode !== 'gone') { if (!started) fail(); else { mode = 'gone'; finish(); } } });
      if (window.ResizeObserver) { ro = new ResizeObserver(onResize); ro.observe(host); }
      t0 = performance.now();
      raf = requestAnimationFrame(frame);
      requestAnimationFrame(() => { if (!destroyed) try { btn.focus({ preventScroll: true }); } catch (e) {} });
    } catch (e) { fail(); }
  })();

  const api = { ready, lifted, done, destroy, lift: () => lift(null), _perf: () => { const n = PF[3] || 1, o = { qual: QUAL, frame: +(PF[0] / n).toFixed(2), sim: +(PF[1] / n).toFixed(2), upload: +(PF[2] / n).toFixed(2), n: PF[3] }; PF.fill(0); return o; }, _worst: () => { const w = worst; worst = 0; return w; }, _debug: () => ({ frames, mode, cover: debugCover, handS, fade, film: liftAt ? filmT() : null, scale }) };
  return api;
};
window.ahSilk.preload = (o = {}) => loadThree(o.three || (SRC ? new URL('../../deal/three.ah.js', SRC).href : 'three.ah.js')).catch(() => null);
})();
