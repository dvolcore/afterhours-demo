/* After Hours: the envelope and the invitation, held in your hand.
   window.ahEnvelope(host, {media, calm, sound:{on(),ctx()}, backdrop, ask}) -> {ready, done, destroy}
   ready: true once the object is drawn, false if it cannot be (no WebGL, calm, slow): then use the flat version.
   done:  'ok' when the last choice is taken, 'lost' if the picture was lost on the way: then use the flat version.
   Needs window.AHTHREE (deal/three.ah.js): already on the page, or fetched from opts.three. Everything else it loads sits in opts.media.
   window.ahEnvelope.preload({media, three}) fetches all of it ahead of time. */
(() => {
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a);
const ease = t => t * t * (3 - 2 * t), out3 = t => 1 - (1 - t) ** 3, sst = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1));
const FRONT = 'A crowned bell. The Ninth Bell. Once every five years. Destroy if unused.';
const BACK = 'You are wanted at the Blind Court. Nobody will ask what you do. Somebody will ask what you want. Wear the mask you’re given. Keep your name to yourself. Bring one thing you’ve never dared to ask for. This seal admits two. Write the second name before the first waltz. Keep the wax. It opens the last door in the house, and whoever opens it is owed a favor. Be inside before the ninth bell. Belladonna. Second name, left blank.';
const SLIP = 'E. Langford. 10:30 PM. Front entrance, Langford, Shaw and Price.';
const here = (() => { try { return new URL('.', document.currentScript.src).href; } catch (e) { return ''; } })();

/* ---------------------------------------------------------------- what it is made of: one card wide = 1 */
const EW = 1.60, EH = 1.10, FL = .60, R = .172, WY = EH / 2 - FL - .030, YB = .165, KB = .60, XA = .06, YA = -.20, TH = .0095, WH = 1.45, PR = .16, CT = .013, CH = 1.4017, SW = .92, SH = SW * 324 / 840;
const Z = { card: .015, side: .030, body: .041, flap: .053 };

/* ---------------------------------------------------------------- files, fetched once, kept */
const cache = {}; let threeP = null;
// one copy of the bundle per page: if the page (or the silk) has already asked for it, wait for that same tag
const three = url => window.AHTHREE ? Promise.resolve(true) : threeP ??= new Promise((res, rej) => { let s = document.querySelector('script[data-ahthree]'); if (!s) { if (!url) return rej(0); s = document.createElement('script'); s.src = url; s.dataset.ahthree = '1'; document.head.append(s); }
  s.addEventListener('load', () => window.AHTHREE ? res(true) : rej(0)); s.addEventListener('error', () => rej(0)); }).catch(e => { threeP = null; throw e; });
const FILES = ['front', 'back', 'front_p', 'back_p', 'slip', 'slip_p', 'paper', 'wax_a'];
function load(media) {
  return cache[media] ??= (async () => {
    const img = async n => { const i = new Image(); i.src = media + n; await i.decode(); return i; };
    const [geo, wax, ...im] = await Promise.all([fetch(media + 'geo.bin').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }), img('wax_n.jpg'), ...FILES.map(n => img(n + '.webp'))]);
    const t = { wax_n: wax }; FILES.forEach((n, i) => t[n] = im[i]);
    const len = new DataView(geo).getUint32(0, true), man = JSON.parse(new TextDecoder().decode(new Uint8Array(geo, 4, len))), g = { ring: man.ring };
    for (const k in man) if (Array.isArray(man[k])) g[k] = new (man[k][2] === '<i2' ? Int16Array : Uint16Array)(geo, 4 + len + man[k][0], man[k][1]);
    return { t, g };
  })().catch(e => { delete cache[media]; throw e; });
}

/* ---------------------------------------------------------------- sounds, made on the moment */
function voice(sound) {
  let bus = null, nb = null, slide = null;
  const ac = () => { const c = sound?.on?.() ? sound.ctx?.() : null; if (!c) return null;
    if (!bus || bus.context !== c) { const k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 4; k.attack.value = .002; bus = c.createGain(); bus.gain.value = .9; bus.connect(k).connect(c.destination);
      nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return c; };
  const hiss = (at, dur, f, q, g, { f2, type = 'bandpass', atk = .004 } = {}) => { const c = ac(); if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain();
    s.buffer = nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + atk); e.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(e).connect(bus); s.start(t, Math.random() * 1.5); s.stop(t + dur + .03); };
  const ping = (at, dur, f, f2, g, type = 'sine') => { const c = ac(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .002); e.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(e).connect(bus); o.start(t); o.stop(t + dur + .02); };
  // paper is many small cracks under a breath of air
  const crisp = (at, dur, n, g) => { for (let i = 0; i < n; i++) hiss(at + dur * Math.pow(Math.random(), 1.3), rnd(.004, .014), rnd(2200, 6800), 1.6, g * rnd(.3, 1), { atk: .0008 }); };
  return {
    arrive() { hiss(0, .5, 900, .6, .07, { f2: 2100, atk: .16 }); hiss(.62, .16, 1500, .7, .12); crisp(.6, .22, 7, .10); ping(.63, .12, 150, 80, .10); },
    strain() { crisp(0, .12, 2, .09); },
    snap() { hiss(0, .03, 3600, .6, .55, { type: 'highpass', atk: .0006 }); hiss(.004, .07, 1500, 3, .5, { atk: .0008 }); hiss(.03, .05, 2500, 4, .25); ping(0, .07, 240, 92, .34, 'triangle'); crisp(.02, .12, 9, .22); },
    crumb(g) { hiss(0, .016, rnd(3200, 6400), 7, .13 * g, { atk: .0006 }); },
    flap() { hiss(0, .34, 1100, .7, .16, { f2: 2600, atk: .05 }); crisp(.02, .36, 16, .10); hiss(.36, .07, 800, .8, .13); },
    slide(v) { // follows the hand: louder and brighter as the card runs
      const c = ac(); if (!c) { slide = null; return; }
      if (!slide || slide.c !== c) { const s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(); s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.Q.value = .8; e.gain.value = 0; s.connect(b).connect(e).connect(bus); s.start(); slide = { c, s, b, e }; }
      const t = c.currentTime, k = clamp(v / 3, 0, 1); slide.e.gain.setTargetAtTime(k * .17, t, .03); slide.b.frequency.setTargetAtTime(1500 + k * 2300, t, .04); if (k > .12 && Math.random() < .3) crisp(0, .03, 1, .07); },
    free() { hiss(0, .22, 2600, .8, .16, { f2: 1200 }); ping(.02, .09, 190, 110, .07); },
    drop() { hiss(0, .42, 1300, .6, .07, { f2: 420, atk: .05 }); },
    turn(g = 1) { hiss(0, .26, 1300, .55, .16 * g, { f2: 2700, atk: .07 }); hiss(.2, .05, 3400, 1.1, .10 * g); crisp(.05, .2, 5, .06 * g); },
    slip() { hiss(0, .30, 2900, .8, .16, { f2: 1900, atk: .05 }); crisp(.04, .24, 8, .09); },
    off() { if (slide) { try { slide.s.stop(); } catch (e) {} slide = null; } try { bus?.disconnect(); } catch (e) {} },
  };
}

const CSS = `.ahe{position:absolute;inset:0;overflow:hidden;overflow:clip;background:transparent;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none}
.ahe canvas{position:absolute;pointer-events:none}.ahe .gl{inset:0;width:100%;height:100%;opacity:0}.ahe .bg{opacity:0;transition:opacity .42s linear;-webkit-mask-image:linear-gradient(#000 72%,transparent 99%);mask-image:linear-gradient(#000 72%,transparent 99%)}
.ahe .dk{position:absolute;inset:0;background:radial-gradient(120% 78% at 62% 34%,rgba(8,9,11,.50),rgba(8,9,11,.80) 55%,rgba(8,9,11,.95));opacity:0;transition:opacity .8s linear;pointer-events:none}
.ahe .on{opacity:1!important}.ahe .grab{position:absolute;inset:0;cursor:grab;touch-action:none;outline:none}.ahe .grab:active{cursor:grabbing}.ahe.keys .grab:focus-visible{outline:2px solid #f5dfac;outline-offset:-6px}
.ahe .row{position:absolute;left:0;right:0;bottom:calc(14px + env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:8px;padding:0 12px;pointer-events:none}
.ahe .row button{position:relative;pointer-events:auto;width:min(76%,330px);min-height:56px;padding:0 18px;border-radius:9px;border:0;background:radial-gradient(120% 140% at 50% 0%,#24262b,#0f1013 62%,#0a0b0d);
 box-shadow:0 0 0 1px rgba(202,170,103,.55),0 14px 30px rgba(0,0,0,.6);color:#f7f4ef;font:500 clamp(19px,6cqw,23px)/1.08 "Cormorant Garamond",Georgia,serif;letter-spacing:.01em;cursor:pointer;touch-action:manipulation;
 display:flex;align-items:center;justify-content:center;gap:12px;white-space:nowrap;animation:ahein .45s cubic-bezier(.2,.7,.2,1) both;transition:transform .14s}
.ahe .row button::before{content:"";position:absolute;inset:6px;border:1px solid rgba(224,193,127,.78);border-radius:5px;box-shadow:0 0 0 3px rgba(8,9,11,0),0 0 0 3.5px rgba(224,193,127,.32);pointer-events:none}
.ahe .row button i{width:22px;height:7px;flex:none;background:linear-gradient(90deg,rgba(224,193,127,0),#e0c17f 45%,#e0c17f 55%,rgba(224,193,127,0)) 50% 50%/100% 1px no-repeat,linear-gradient(45deg,transparent 40%,#e0c17f 41% 59%,transparent 60%) 50% 50%/7px 7px no-repeat}
.ahe .row button:active{transform:translateY(1px) scale(.985)}.ahe .row button:focus-visible{outline:2px solid #f5dfac;outline-offset:3px}@keyframes ahein{from{opacity:0;transform:translateY(10px)}}
.ahe.narrow .row{gap:6px;padding:0 8px}.ahe.narrow .row button{width:min(84%,330px);min-height:52px}
.ahe .gl{-webkit-mask-image:linear-gradient(transparent 56px,#000 64px);mask-image:linear-gradient(transparent 56px,#000 64px)}
.ahe{container-type:size}
.ahe .sr{left:0;top:0;position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ahe .last{position:absolute;left:20px;right:20px;bottom:calc(16px + env(safe-area-inset-bottom));display:grid;gap:14px}.ahe .last h2{margin:0;font:500 27px/1.12 "Cormorant Garamond",Georgia,serif;color:#f7f4ef;text-shadow:0 2px 18px rgba(0,0,0,.8)}`;

/* ---------------------------------------------------------------- the shaders' shared part: paper */
const VERT_HEAD = `varying vec3 vO; varying vec3 vW; varying vec3 vTx; varying float vEdge; attribute float aEdge; uniform float uTx;\n`;
const VERT_BODY = `\nvO = position; vEdge = aEdge; vTx = normalize( normalMatrix * vec3( uTx, 0., 0. ) ); vW = ( modelMatrix * vec4( transformed, 1. ) ).xyz;\n`;
const FRAG_HEAD = `varying vec3 vO; varying vec3 vW; varying vec3 vTx; varying float vEdge;
uniform sampler2D uTile, uPrint; uniform float uHasPrint, uTileS, uRough, uTrans, uClosed, uKind, uGrain, uTime; uniform vec3 uKey, uBand; uniform vec2 uRule, uPx; uniform vec4 uRed; float ahGilt;
float ahBand( vec3 p ){ float c = dot( p.xy, vec2( .82, .57 ) ) - uBand.x; float a = smoothstep( -uBand.y, -uBand.y * .35, c ) * ( 1. - smoothstep( uBand.y * .35, uBand.y, c ) ); return mix( uBand.z, 1., a ); }
`;
// heights are read three times and turned into a slope: fibres, laid lines, and the bite of the printing plate
const FRAG_NORMAL = `
vec2 tuv = vO.xy * uTileS; float t0 = texture2D( uTile, tuv ).g, hs = 1. / 512.;
vec2 gr = vec2( texture2D( uTile, tuv + vec2( hs, 0. ) ).g - t0, texture2D( uTile, tuv + vec2( 0., hs ) ).g - t0 ) * uGrain; gr.x *= uTx2;
vec3 T = normalize( vTx - normal * dot( normal, vTx ) ), B = cross( normal, T );
ahGilt = 0.; float flat_ = 1. - step( .5, vEdge ); float ink = 0., gilt = 0., press = 0.;
if ( uHasPrint > .5 ) {
  ink = texture2D( uPrint, vMapUv ).g * flat_;
  float p0 = texture2D( uPrint, vMapUv, 1.2 ).g, px = texture2D( uPrint, vMapUv + vec2( uPx.x, 0. ), 1.2 ).g, py = texture2D( uPrint, vMapUv + vec2( 0., uPx.y ), 1.2 ).g;
  // the gilt rule is one smooth metal band: read soft, so the art's speckle becomes a clean line that the light can run along
  vec2 e = min( vMapUv, 1. - vMapUv ); float gs = smoothstep( .16, .5, texture2D( uPrint, vMapUv, 2.4 ).g );
  gilt = gs * step( min( e.x / uRule.x, e.y / uRule.y ), 1. ) * step( .001, uRule.x ) * flat_;
  gr -= vec2( px - p0, py - p0 ) * 1.15 * flat_ * ( 1. - gilt * .6 ); press = p0 * flat_;
}
normal = normalize( normal - ( T * gr.x + B * gr.y ) * mix( 1., .35, step( .5, vEdge ) ) );
diffuseColor.rgb *= 1. + ( t0 - .5 ) * .16; 
if ( uHasPrint > .5 ) {
  vec3 ic = vec3( .0165, .0125, .0115 ); if ( ( vMapUv.y > uRed.x && vMapUv.y < uRed.y ) || ( vMapUv.y > uRed.z && vMapUv.y < uRed.w ) ) ic = vec3( .155, .008, .018 );
  diffuseColor.rgb = mix( diffuseColor.rgb, ic, clamp( ink * 1.1 - gilt, 0., 1. ) * uInk );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .83, .56, .22 ), gilt ); metalnessFactor = mix( metalnessFactor, .88, gilt ); ahGilt = gilt; roughnessFactor = mix( mix( roughnessFactor, .52, ink ), .27, gilt );
}
diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.18 + .05, step( .5, vEdge ) );
`;
const FRAG_LIGHT = `
float bnd = ahBand( vW ); reflectedLight.directDiffuse *= bnd; reflectedLight.directSpecular *= bnd;
// paper lets some of the lamp through: a lifted flap glows from behind
reflectedLight.directDiffuse += BRDF_Lambert( diffuseColor.rgb ) * vec3( 1., .70, .36 ) * uTrans * max( 0., -dot( normal, uKey ) ) * bnd * 3.1416;
float occ = 1. - press * .10;
{ vec3 rr = reflect( -normalize( vViewPosition ), normal ); float g1 = pow( max( 0., dot( rr, normalize( vec3( sin( uTime * .5 ) * .55 + uLean.x, .35 + uLean.y, 1. ) ) ) ), 40. ), g2 = pow( max( 0., dot( rr, uKey ) ), 10. );
  // light rakes across from the lamp's side, and a soft sheen runs over the sheet as it tips: its place follows the paper's own slope
  float rk = mix( .80, 1.12, smoothstep( -1.3, 1.1, dot( vW.xy, vec2( .62, .78 ) ) ) ); reflectedLight.directDiffuse *= rk;
  float sw = dot( vW.xy, vec2( .74, .67 ) ) - ( normal.x * 2.6 + normal.y * 1.9 ) - sin( uTime * .23 ) * .30, sh = exp( -sw * sw * 2.0 ), sg = exp( -sw * sw * 16. );
  totalEmissiveRadiance += diffuseColor.rgb * vec3( 1., .92, .78 ) * sh * .075 * ( 1. - ahGilt );
  totalEmissiveRadiance += ahGilt * vec3( 1., .76, .38 ) * ( g1 * 1.3 + g2 * .7 + sg * 1.5 + .10 ); }
if ( uKind > .5 && uKind < 1.5 ) { // the pocket: shut in by the flap, weighed on by the wax
  float y0 = ${(EH / 2 - FL).toFixed(4)}; float dv = ( y0 - vO.y + abs( vO.x ) * ${(FL / (EW / 2)).toFixed(4)} ) * .73; occ *= 1. - .42 * uClosed * exp( -max( dv, 0. ) / .022 ) - .16 * uClosed * exp( -max( dv, 0. ) / .09 );
  float dw = length( vO.xy - vec2( 0., ${WY.toFixed(4)} ) ) - ${(R * .97).toFixed(4)}; occ *= 1. - .5 * exp( -max( dw, 0. ) / .012 ) * step( vO.y, ${(WY + R * .5).toFixed(4)} );
} else if ( uKind > 1.5 && uKind < 2.5 ) { // what lies inside sits in shade, deeper toward the pocket
  vec3 q = vO + vec3( 0., uPull, 0. ); float lipY = ${YB.toFixed(3)} - abs( q.x ) * ${KB.toFixed(3)}; occ *= mix( 1., mix( .46, 1., smoothstep( lipY - .02, lipY + .15, q.y ) ), uClosed );
} else if ( uKind > 3.5 ) {
  float ax = abs( vO.x ), lip = ${YB.toFixed(4)} - ( sqrt( ax * ax + .0056 ) - .075 ) * ${KB.toFixed(3)}, dl = ( vO.y - lip ) * ${(1 / Math.hypot(1, KB)).toFixed(4)}; occ *= 1. - .48 * exp( -max( dl, 0. ) / .010 ) - .14 * exp( -max( dl, 0. ) / .05 );
  float dv = ( ${(EH / 2 - FL).toFixed(4)} - vO.y + ax * ${(FL / (EW / 2)).toFixed(4)} ) * .73; occ *= 1. - .4 * uClosed * exp( -max( dv, 0. ) / .022 );
} else if ( uKind > 2.5 ) { float dw = length( vO.xy - vec2( 0., ${WY.toFixed(4)} ) ) - ${(R * .97).toFixed(4)}; occ *= 1. - .42 * uWhole * uClosed * exp( -max( dw, 0. ) / .014 ) * step( 0., vFront ); }
reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= occ; reflectedLight.directDiffuse *= mix( occ, 1., .55 );
`;

window.ahEnvelope = function (host, opts = {}) {
  let T = window.AHTHREE; const media = opts.media || here + 'media/', snd = voice(opts.sound);
  let dead = false, doneR, readyR; const done = new Promise(r => doneR = r), ready = new Promise(r => readyR = r);
  const ac = new AbortController(), sig = { signal: ac.signal }, trash = [];
  let root = null, gl = null, raf = 0;
  const destroy = () => {
    if (dead) return; dead = true; readyR(false); ac.abort(); cancelAnimationFrame(raf); snd.off(); trash.forEach(x => { try { x.dispose(); } catch (e) {} });
    if (gl) { try { gl.dispose(); gl.forceContextLoss(); } catch (e) {} gl = null; } root?.remove(); doneR('gone');
  };
  const api = { ready, done, destroy, get stage() { return stageOf(); } }; let stageOf = () => 'envelope';
  if (opts.calm || (!T && !opts.three)) { readyR(false); return api; }
  const t00 = performance.now(), limit = opts.timeout ?? 2500, giveUp = setTimeout(() => { if (!started) destroy(); }, limit); let started = false;
  Promise.all([load(media), three(opts.three)]).then(([files]) => { if (dead) return; T = window.AHTHREE; try { build(files); } catch (e) { console.warn('envelope', e); destroy(); } }, () => destroy()).finally(() => started && clearTimeout(giveUp));

  function build({ t: img, g: geo }) {
    const el = (tag, cls, at = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k in at) e.setAttribute(k, at[k]); return e; };
    root = el('div', 'ahe', { role: 'group', 'aria-label': 'The envelope' }); const st = el('style'); st.textContent = CSS;
    const canvas = el('canvas', 'gl', { 'aria-hidden': 'true' }), dk = el('div', 'dk'), grab = el('div', 'grab', { tabindex: '0', role: 'img' }), row = el('div', 'row'), live = el('p', 'sr', { 'aria-live': 'polite' });
    root.append(st); const bgs = backdrop(); root.append(dk, canvas, grab, row, live);
    // ask for the context ourselves, so a phone without one is a quiet no and not an error in the log
    const want = { antialias: true, alpha: true, depth: true, stencil: false, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !opts.anyGpu };
    let context = null; try { context = canvas.getContext('webgl2', want); } catch (e) {} if (!context) { destroy(); return; }
    gl = new T.WebGLRenderer({ canvas, context, ...want });
    { const c = gl.getContext(), x = c.getExtension('WEBGL_debug_renderer_info'), name = String(x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER));
      if (!opts.anyGpu && /swiftshader|llvmpipe|software|basic render/i.test(name)) { destroy(); return; } }
    host.append(root);
    const on = (e, n, f, o = {}) => e.addEventListener(n, f, { ...o, ...sig });
    on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!dead) { doneR('lost'); destroy(); } });
    const maxPR = Math.min(2, window.devicePixelRatio || 1); let pr = maxPR, W = 1, H = 1, U = 300;
    gl.setClearColor(0, 0); gl.outputColorSpace = T.SRGBColorSpace; gl.toneMapping = 7; gl.toneMappingExposure = 1;
    gl.shadowMap.enabled = true; gl.shadowMap.type = 1;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .5, 12); const D = 4.4; cam.position.z = D;

    /* -------------------------------- light: one low warm lamp from the upper right, as in the film; the room does the rest */
    const key = new T.DirectionalLight(new T.Color(1, .93, .84), 2.0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 2.6; key.shadow.bias = -.0003; key.shadow.normalBias = .0012;
    Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 2.0, bottom: -2.0, near: .5, far: 7 }); scene.add(key, key.target);
    const room = new T.Scene(), card4 = (x, y, z, w, h, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ side: T.DoubleSide })); m.material.color.setRGB(...c); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); trash.push(m.geometry, m.material); };
    card4(0, 0, -9, 60, 60, [.10, .075, .055]); card4(0, 0, 9, 60, 60, [.20, .155, .115]); card4(0, 9, 0, 60, 60, [.30, .24, .175]); card4(0, -9, 0, 60, 60, [.15, .095, .06]); card4(-9, 0, 0, 60, 60, [.115, .10, .095]); card4(9, 0, 0, 60, 60, [.26, .19, .125]);
    card4(4.6, 4.8, 4.6, 4.4, 3.2, [5.8, 4.9, 3.9]); card4(-5.4, 2.6, 4.2, .7, 5, [2.3, 2.5, 2.8]); card4(1.4, 6.6, 3.2, 4.6, .34, [12, 8.6, 4.4]); card4(5.8, -1.6, 4.4, .35, 4, [7, 4.6, 2.3]); card4(-3.2, -5.6, 3.6, 3.6, .3, [3.4, 2.1, 1.1]);
    const pm = new T.PMREMGenerator(gl), env = pm.fromScene(room, .02, .1, 40); scene.environment = env.texture; scene.environmentIntensity = .95; trash.push(env, pm);

    /* -------------------------------- textures */
    const tex = (n, srgb, rep) => { const x = new T.Texture(img[n]); x.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; x.anisotropy = 8; x.minFilter = T.LinearMipmapLinearFilter; if (rep) x.wrapS = x.wrapT = T.RepeatWrapping; x.needsUpdate = true; trash.push(x); return x; };
    const tile = tex('paper', 0, 1), uT = { value: 0 }, uKey = { value: new T.Vector3(0, 0, 1) }, uBand = { value: new T.Vector3(0, 1.3, .42) }, uClosed = { value: 1 }, uPull = { value: 0 }, uLean = { value: new T.Vector2() };
    const paper = (o) => {
      const m = new T.MeshStandardMaterial({ color: o.color ?? 0xffffff, map: o.map || null, roughness: o.rough ?? .86, metalness: 0, side: T.FrontSide }); trash.push(m); m.envMapIntensity = 1;
      const u = { uTile: { value: tile }, uPrint: { value: o.print || tile }, uHasPrint: { value: o.print ? 1 : 0 }, uTileS: { value: o.tile ?? 1.45 }, uRough: { value: 1 }, uTrans: { value: o.trans ?? .25 }, uKind: { value: o.kind || 0 }, uGrain: { value: o.grain ?? .24 }, uTime: uT, uKey, uBand, uClosed: o.closed || uClosed, uPull, uLean, uWhole: { value: opts.whole ? 1 : 0 },
        uRule: { value: new T.Vector2(...(o.rule || [0, 0])) }, uPx: { value: new T.Vector2(1 / (o.pw || 1266), 1 / (o.ph || 1774)) }, uRed: { value: new T.Vector4(...(o.red || [2, 2, 2, 2])) }, uTx: { value: o.tx ?? 1 }, uTx2: { value: o.tx ?? 1 }, uInk: { value: o.ink ?? 1 } };
      m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
        s.vertexShader = VERT_HEAD + 'varying float vFront;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + VERT_BODY + 'vFront = normal.z;\n');
        s.fragmentShader = FRAG_HEAD + 'varying float vFront; uniform float uTx2, uInk, uPull, uWhole; uniform vec2 uLean;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.map ? FRAG_NORMAL : FRAG_NORMAL.replaceAll('vMapUv', 'vec2(0.)'))).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FRAG_LIGHT); };
      m.customProgramCacheKey = () => 'ahp' + (o.map ? 1 : 0); m.u = u; return m;
    };
    const CREAM = new T.Color().setRGB(.736, .713, .594), DEEP = new T.Color().setRGB(.69, .662, .549); // the film's cream: warm, a little yellow, never grey
    const mBody = paper({ color: CREAM, kind: 1, trans: .12, grain: .10 }), mBack = paper({ color: DEEP, kind: 2, trans: .1, grain: .10 }), mSide = paper({ color: CREAM, kind: 4, trans: .12, grain: .10 }), mFlap = paper({ color: CREAM, kind: 3, trans: .42, grain: .10 });

    /* -------------------------------- sheets of paper with two faces and an edge */
    const mesh = (g, m, cast = true, rec = true) => { const x = new T.Mesh(g, m); x.castShadow = cast; x.receiveShadow = rec; trash.push(g); return x; };
    const buf = (p, n, uv, e, i) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); if (n) g.setAttribute('normal', new T.BufferAttribute(n, 3)); if (uv) g.setAttribute('uv', new T.BufferAttribute(uv, 2)); if (e) g.setAttribute('aEdge', new T.BufferAttribute(e, 1)); if (i) g.setIndex(new T.BufferAttribute(i, 1)); return g; };
    // content pressing from inside, and the way hands have bent it
    const swell = (x, y) => .0085 * sst(EW / 2 - .02, EW / 2 - .11, Math.abs(x)) * sst(EH / 2 - .045, EH / 2 - .17, Math.abs(y)) + .0030 * Math.sin(3.1 * x + 2.3 * y + .4) + .0022 * Math.sin(5.3 * y - 3.7 * x + 1.9) - .0007 * Math.exp(-(((x * .8 + y * .6 + .31) / .014) ** 2)) * sst(-EH / 2 + .05, -.2, y) * sst(.1, -.1, x) + .0005 * Math.exp(-(((x * .5 - y * .86 - .30) / .012) ** 2)) * sst(.05, .3, x);
    const wob = (a, b) => .0011 * Math.sin(a * 61 + b * 17) + .0008 * Math.sin(a * 149 + 2) + .0005 * Math.sin(a * 331);
    /** rest(u,v) -> [x,y]; a grid with a front, a back and four edges. */
    function sheet(nu, nv, rest, z, th, disp, us) {
      const P = [], N = [], E = [], I = [], at = (i, j) => { const u = us ? us(i / nu) : i / nu, [x, y] = rest(u, j / nv); return [x, y, z + disp(x, y)]; };
      const grid = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) grid.push(at(i, j));
      for (const s of [1, -1]) { const b = P.length / 3; grid.forEach(([x, y, zz]) => { P.push(x, y, zz + s * th / 2); const e = .004, dx = (disp(x + e, y) - disp(x - e, y)) / (2 * e), dy = (disp(x, y + e) - disp(x, y - e)) / (2 * e), k = 1 / Math.hypot(dx, dy, 1); N.push(-dx * k * s, -dy * k * s, k * s); E.push(0); });
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; s > 0 ? I.push(a, a + 1, c, a + 1, c + 1, c) : I.push(a, c, a + 1, a + 1, c, c + 1); } }
      const loop = []; for (let i = 0; i < nu; i++) loop.push(i); for (let j = 0; j < nv; j++) loop.push(j * (nu + 1) + nu); for (let i = nu; i > 0; i--) loop.push(nv * (nu + 1) + i); for (let j = nv; j > 0; j--) loop.push(j * (nu + 1));
      const b = P.length / 3, n = loop.length; loop.forEach((g, k) => { const [x, y, zz] = grid[g], q = grid[loop[(k + 1) % n]], r = grid[loop[(k + n - 1) % n]], tx = q[0] - r[0], ty = q[1] - r[1], l = Math.hypot(tx, ty) || 1; for (const s of [1, -1]) { P.push(x, y, zz + s * th / 2); N.push(ty / l * .55, -tx / l * .55, .8); E.push(1); } });
      for (let k = 0; k < n; k++) { const a = b + k * 2, c = b + ((k + 1) % n) * 2; I.push(a, a + 1, c, c, a + 1, c + 1); }
      return buf(new Float32Array(P), new Float32Array(N), null, new Float32Array(E), new Uint16Array(I));
    }
    const rig = new T.Group(), envG = new T.Group(); scene.add(rig); rig.add(envG);
    const flatd = (x, y) => .25 * swell(x, y), rc = .035;
    const corner = (x, y) => { // the folded corners are soft
      const hx = EW / 2, hy = EH / 2, dx = Math.abs(x) - (hx - rc), dy = Math.abs(y) - (hy - rc); if (dx > 0 && dy > 0) { const l = Math.hypot(dx, dy); if (l > rc) { x = Math.sign(x) * (hx - rc + dx / l * rc); y = Math.sign(y) * (hy - rc + dy / l * rc); } } return [x, y]; };
    const innerAt = y => XA + (y >= YA ? (y - YA) / (EH / 2 - YA) : (YA - y) / (YA + EH / 2)) * (EW / 2 - .035 - XA); // real construction: straight folds
    const backS = mesh(sheet(34, 48, (u, v) => corner((u - .5) * EW, (v - .5) * EH), 0, TH, flatd), mBack); envG.add(backS);
    // side flaps: triangles folded in from each side, their points meeting under the bottom flap
    for (const s of [-1, 1]) envG.add(mesh(sheet(16, 40, (u, v) => { const yt = EH / 2 - .004, y = mix(-EH / 2 + .02, yt, v); const inn = innerAt(y) + wob(y, s); const out = EW / 2 - (y > yt - rc ? rc - Math.sqrt(Math.max(0, rc * rc - (y - yt + rc) ** 2)) : 0) - .001; const a = mix(inn, out, u); return s > 0 ? [a, y] : [-mix(out, inn, u), y]; }, Z.side, TH, (x, y) => swell(x, y) * .9), mSide));
    const topOf = x => { const a = Math.abs(x), sft = Math.sqrt(a * a + .0056) - .075; return YB - sft * KB + wob(x, 5); }; // the bottom flap: two straight folds meeting in a softened point
    const pocket = mesh(sheet(72, 44, (u, v) => { const x = (u - .5) * (EW - .012); const yt = topOf(x), yb = -EH / 2; const p = corner(x, mix(yb, yt, v)); return v < .02 ? p : [x, Math.max(p[1], mix(yb, yt, v))]; }, Z.body, TH, swell, u => .5 - .5 * Math.cos(Math.PI * mix(.06, .94, u)) / Math.cos(Math.PI * .06)), mBody); envG.add(pocket);

    /* -------------------------------- the flap: stiff paper on a hinge */
    const SP = Z.flap - TH / 2, S0 = -SP / FL, CL = FL + SP, NS = 38, NU = 26, flapHalf = s => { s = Math.max(0, s); const l = (EW / 2 - .006) * (1 - s / 1.035), tip = .16 * Math.sqrt(Math.max(0, 1 - s)) + 1.3 * (1 - s); return Math.max(0, -Math.log(Math.exp(-l * 60) + Math.exp(-tip * 60)) / 60 * (s >= 1 ? 0 : 1)); };
    const fl = (() => {
      const S = [], X = [], O = [], K = [], E = [], I = [], push = (x, s, o, k, e) => { X.push(x); S.push(s); O.push(o); K.push(k); E.push(e); }, vs = j => { if (j < 4) return S0 * (1 - j / 4); const t = (j - 4) / (NS - 4); return t < .8 ? t : .8 + .2 * (1 - (1 - (t - .8) / .2) ** 1.6); };
      for (const f of [1, -1]) { const b = X.length; for (let j = 0; j <= NS; j++) for (let i = 0; i <= NU; i++) { const s = vs(j), hw = flapHalf(s); push((i / NU * 2 - 1) * (hw + (s < .97 ? wob(s, 3) : 0)), s, f, 0, 0); }
        for (let j = 0; j < NS; j++) for (let i = 0; i < NU; i++) { const a = b + j * (NU + 1) + i, c = a + NU + 1; f > 0 ? I.push(a, c, a + 1, a + 1, c, c + 1) : I.push(a, a + 1, c, a + 1, c + 1, c); } }
      for (const sd of [1, -1]) { const b = X.length; for (let j = 0; j <= NS; j++) { const s = vs(j), x = sd * (flapHalf(s) + (s < .97 ? sd * wob(s, 3) : 0)); push(x, s, 1, sd, 1); push(x, s, -1, sd, 1); }
        for (let j = 0; j < NS; j++) { const a = b + j * 2; sd > 0 ? I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const n = X.length, g = buf(new Float32Array(n * 3), new Float32Array(n * 3), null, new Float32Array(E), new Uint16Array(I));
      // the shader reads the flap flat: its own resting place, not where it has been bent to
      return { g, n, S, X, O, K };
    })();
    const flap = mesh(fl.g, mFlap); flap.frustumCulled = false; envG.add(flap);
    const NC = 48, chY = new Float32Array(NC + 1), chZ = new Float32Array(NC + 1), chA = new Float32Array(NC + 1);
    let fState = { th: .085, q: 0, bow: 0 }, fKey = '';
    const phi = c => { const s = Math.max(0, (c * CL - SP) / FL), a = fState.th + fState.q * s * s + fState.bow * 1.05 * Math.cos(Math.PI * Math.min(1, s * 1.02)), w = 1 - sst(SP * .55, SP * 1.5, c * CL); return a + (Math.max(Math.PI / 2, fState.th) - a) * w; };
    function shapeFlap() {
      const k = fState.th.toFixed(4) + fState.q.toFixed(4) + fState.bow.toFixed(4); if (k === fKey) return; fKey = k;
      let y = EH / 2 - .004, z = TH / 2; chY[0] = y; chZ[0] = z; chA[0] = phi(0);
      for (let i = 1; i <= NC; i++) { const s = i / NC, a = phi(s - .5 / NC); y -= Math.cos(a) * CL / NC; z += Math.sin(a) * CL / NC; chY[i] = y; chZ[i] = z; chA[i] = phi(s); }
      const p = fl.g.attributes.position.array, nn = fl.g.attributes.normal.array, lay = clamp(1 - fState.th * 1.5, 0, 1);
      for (let i = 0; i < fl.n; i++) {
        const f = Math.min(NC - 1e-4, (fl.S[i] * FL + SP) / CL * NC), a = f | 0, t = f - a, ang = mix(chA[a], chA[a + 1], t), cy = mix(chY[a], chY[a + 1], t), cz = mix(chZ[a], chZ[a + 1], t), sn = Math.sin(ang), cs = Math.cos(ang), x = fl.X[i], yr = EH / 2 - fl.S[i] * FL;
        const bulge = .0075 * (1 - (x / (EW / 2)) ** 2) * Math.sin(Math.PI * clamp(fl.S[i] * 1.3, 0, 1) * .5) * lay + swell(x, yr) * mix(.35, .9, lay) * sst(0, .08, fl.S[i]), o = fl.O[i] * TH / 2 + bulge;
        p[i * 3] = x; p[i * 3 + 1] = cy + sn * o; p[i * 3 + 2] = cz + cs * o;
        if (fl.K[i]) { nn[i * 3] = fl.K[i] * .72; nn[i * 3 + 1] = -cs * .60 + sn * .3 * fl.O[i]; nn[i * 3 + 2] = sn * .60 + cs * .3 * fl.O[i]; }
        else { const e = .004, dx = (swell(x + e, yr) - swell(x - e, yr)) / (2 * e) * .9, dy = (swell(x, yr + e) - swell(x, yr - e)) / (2 * e) * .9, w = fl.O[i]; nn[i * 3] = -dx * w; nn[i * 3 + 1] = (sn - dy * cs) * w; nn[i * 3 + 2] = (cs + dy * sn) * w; }
      }
      fl.g.attributes.position.needsUpdate = fl.g.attributes.normal.needsUpdate = true;
      const a = chA[NC]; tipG.position.set(0, chY[NC] - (EH / 2 - FL - WY) * Math.cos(a) + Math.sin(a) * (TH / 2 + .004), chZ[NC] + (EH / 2 - FL - WY) * Math.sin(a) + Math.cos(a) * (TH / 2 + .004)); tipG.rotation.x = -a;
    }

    /* -------------------------------- the wax: crown half on the flap, bell half on the pocket */
    const aoT = tex('wax_a'), nT = tex('wax_n'); const mWax = new T.MeshPhysicalMaterial({ color: new T.Color().setRGB(.078, .0100, .0140), roughness: .36, metalness: 0, normalMap: nT, normalMapType: 1, aoMap: aoT, aoMapIntensity: 1, clearcoat: .55, clearcoatRoughness: .3, envMapIntensity: 1.15, specularIntensity: .9 }); trash.push(mWax);
    const waxLight = { uKey, uBand };
    const hook = (m, extra) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, waxLight); s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = ( modelMatrix * vec4( transformed, 1. ) ).xyz;');
      s.fragmentShader = 'varying vec3 vW; uniform vec3 uKey, uBand;\n' + /float ahBand[\s\S]*?\n/.exec(FRAG_HEAD)[0] + s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
float bnd = ahBand( vW ); reflectedLight.directDiffuse *= bnd; reflectedLight.directSpecular *= bnd;
#ifdef USE_AOMAP
float pit = texture2D( aoMap, vAoMapUv ).r; reflectedLight.directDiffuse *= mix( .35, 1., pit ); reflectedLight.directSpecular *= mix( .6, 1., pit );
#endif
float wr = max( 0., ( dot( normal, uKey ) + .55 ) / 1.55 ), rim = pow( 1. - max( 0., dot( normal, normalize( vViewPosition ) ) ), 2. );
reflectedLight.directDiffuse += vec3( .050, .0040, .0050 ) * wr * wr * ( .4 + rim * 1.3 ) * bnd * ${extra};`); }; };
    hook(mWax, '1.0'); mWax.shadowSide = T.DoubleSide; const mBroken = new T.MeshStandardMaterial({ color: new T.Color().setRGB(.17, .014, .020), roughness: .62, side: T.DoubleSide }); hook(mBroken, '1.35'); trash.push(mBroken); const mUnder = new T.MeshStandardMaterial({ color: new T.Color().setRGB(.055, .006, .008), roughness: .85 }); trash.push(mUnder);
    const bell = (v, i) => k0 === 'lo' ? (i % 3 === 0 ? v * 1.12 : i % 3 === 1 ? (v < -14500 ? -14500 + (v + 14500) * .25 : v) : v) : v; let k0 = '';
    const waxHalf = k => { k0 = k; const g = new T.Group(), sc = R / 20000, V = geo[k + 'V'], n = V.length / 3, P = new Float32Array(n * 3), uv = new Float32Array(n * 2), Nn = new Float32Array(n * 3).fill(0);
      for (let i = 0; i < n; i++) { P[i * 3] = bell(V[i * 3], 0) * sc; P[i * 3 + 1] = bell(V[i * 3 + 1], 1) * sc; P[i * 3 + 2] = V[i * 3 + 2] * sc * WH; uv[i * 2] = (V[i * 3] / 20000 / 1.12 + 1) / 2; uv[i * 2 + 1] = (V[i * 3 + 1] / 20000 / 1.12 + 1) / 2; Nn[i * 3 + 2] = 1; }
      const ix = new Uint16Array(geo[k + 'I']); g.add(mesh(buf(P, Nn, uv, null, ix), mWax));
      const P2 = P.slice(), N2 = new Float32Array(n * 3), ib = new Uint16Array(ix.length); for (let i = 0; i < n; i++) { P2[i * 3 + 2] = 0; N2[i * 3 + 2] = -1; } for (let i = 0; i < ix.length; i += 3) { ib[i] = ix[i]; ib[i + 1] = ix[i + 2]; ib[i + 2] = ix[i + 1]; } g.add(mesh(buf(P2, N2, null, null, ib), mUnder, false));
      const w = geo[k + 'WV'], wp = new Float32Array(w.length); for (let i = 0; i < w.length; i++) wp[i] = bell(w[i], i) * sc * (i % 3 === 2 ? WH : 1); const wg = buf(wp, null, null, null, new Uint16Array(geo[k + 'WI'])); wg.computeVertexNormals(); g.add(mesh(wg, mBroken)); return g; };
    const tipG = new T.Group(), waxUp = waxHalf('up'), waxLo = waxHalf('lo'); envG.add(tipG, waxLo); if (waxUp) tipG.add(waxUp); waxLo.position.set(0, WY, Z.body + TH / 2 + swell(0, WY) * 1 - .001);

    /* bits: the last bridge of wax, then crumbs; torn fibres where it let go of the paper */
    const chunk = () => { const P = [], n = 7, a = []; for (let i = 0; i < n; i++) { const t = i / n * 6.283; a.push([Math.cos(t) * rnd(.6, 1.1), Math.sin(t) * rnd(.6, 1.1), rnd(-.2, .2)]); } const tp = [rnd(-.2, .2), rnd(-.2, .2), rnd(.45, .7)], bt = [0, 0, -.5]; for (let i = 0; i < n; i++) { const q = a[(i + 1) % n]; P.push(...a[i], ...q, ...tp, ...q, ...a[i], ...bt); } const g = buf(new Float32Array(P)); g.computeVertexNormals(); return g; };
    const bits = [], kinds = [chunk(), chunk(), chunk(), chunk()], mBit = new T.MeshStandardMaterial({ color: new T.Color().setRGB(.12, .008, .013), roughness: .42 }); hook(mBit, '1.2'); trash.push(mBit);
    for (let i = 0; i < 7; i++) { const m = mesh(kinds[i % 4], mBit, true, false); m.visible = false; envG.add(m); bits.push({ m, v: [0, 0, 0], w: [0, 0, 0], life: 0, s: 0 }); }
    const TIP = EH / 2 - FL, bridge = mesh(kinds[0], mBit, true, true); bridge.scale.set(.020, .013, .010); bridge.rotation.z = .5; bridge.position.set(-.013, TIP + .004, Z.flap + TH / 2 + .006); envG.add(bridge);
    const bridge2 = mesh(kinds[1], mBit, true, true); bridge2.scale.set(.015, .011, .008); bridge2.rotation.z = -.7; bridge2.position.set(.017, TIP + .001, Z.flap + TH / 2 + .005); envG.add(bridge2);
    // what the crown half left on the flap when it came away: a skin of wax and a few crumbs
    if (!opts.whole) for (const [x, y, sx, sy, k] of [[-.020, .030, .013, .008, 2], [.012, .046, .009, .006, 3], [.026, .022, .006, .005, 0], [-.004, .060, .005, .004, 1]]) { const m = mesh(kinds[k], mBit, false, true); m.scale.set(sx, sy, .0022); m.rotation.z = x * 60; m.position.set(x, TIP - WY + y, .001); tipG.add(m); }
    const mFib = new T.MeshStandardMaterial({ color: new T.Color().setRGB(.93, .88, .76), roughness: .95, side: T.DoubleSide }); trash.push(mFib);
    const hair = (paths, w) => { const P = [], I = []; for (const p of paths) for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / l * w, ny = (c[0] - a[0]) / l * w, b = P.length / 3; P.push(p[i][0] + nx, p[i][1] + ny, p[i][2], p[i][0] - nx, p[i][1] - ny, p[i][2]); if (i) I.push(b - 2, b - 1, b, b, b - 1, b + 1); } const g = buf(new Float32Array(P), null, null, null, new Uint16Array(I)); g.computeVertexNormals(); return g; };
    const scar = []; for (const [h0, a, z] of [[.46, -.74, .0012], [.56, -.50, .0022], [.50, .02, .0017], [.64, .16, .001]]) { const p = []; let y = h0; for (let x = a; x < a + rnd(.55, .85) && x < .80; x += rnd(.022, .06)) { y += rnd(-.055, .055) + (h0 - y) * .25; p.push([x * R, WY + y * R, Z.body + TH / 2 + swell(x * R, WY + y * R) + z]); } scar.push(p); }
    const scarM = mesh(hair(scar, .0011), mFib, true, true); envG.add(scarM);
    const fib = []; for (let i = 0; i < 60; i++) { const e = i % 3, t = Math.random(); let x, y, z, ax; if (e === 0) { x = rnd(-.62, .62); y = topOf(x); z = Z.body; ax = 1.57; } else { const s = rnd(-1, 1) > 0 ? 1 : -1; y = rnd(.12, .50); x = s * innerAt(y); z = Z.side; ax = s > 0 ? 2.6 : .5; } const p = [], L = rnd(.005, .014), b = rnd(-1.6, 1.6); let a = ax + rnd(-.8, .8); for (let j = 0; j < 4; j++) { p.push([x, y, z + swell(x, y) + j * .0006]); x += Math.cos(a) * L / 3; y += Math.sin(a) * L / 3; a += b / 3; } fib.push(p); }
    envG.add(mesh(hair(fib, .00042), mFib, false, true));

    /* -------------------------------- the invitation: thick, torn at the edge, printed under pressure */
    const cardG = new T.Group(); rig.add(cardG); const open1 = { value: 1 };
    const rule = [.094, .072], mFront = paper({ map: tex('front', 1), print: tex('front_p'), rule, rough: .8, kind: 2, trans: .04, grain: .26, tile: 1.7, red: [.63, .80, 2, 2], closed: open1, ink: .85, color: new T.Color(1.0, 1.02, 1.05) });
    const mRear = paper({ map: tex('back', 1), print: tex('back_p'), rule, rough: .8, trans: .04, grain: .26, tile: 1.7, red: [.695, .775, .155, .215], tx: -1, color: new T.Color(1.0, 1.02, 1.05) }), mEdge = paper({ color: new T.Color().setRGB(.97, .93, .82), rough: .8, trans: .05, grain: .8, tile: 6 });
    const mGild = new T.MeshStandardMaterial({ color: new T.Color().setRGB(.95, .70, .34), roughness: .42, metalness: .85 }); trash.push(mGild);
    const cv = geo.cardV, cn = cv.length / 2, cp0 = new Float32Array(cn * 2); for (let i = 0; i < cn * 2; i++) cp0[i] = cv[i] / 20000;
    const ring = geo.ring, thin = i => i < ring ? .30 + .22 * Math.sin(i * .37) * Math.sin(i * .11 + 1) : 1; // the torn rim is thinner than the sheet
    const sideOf = s => { const P = new Float32Array(cn * 3), N = new Float32Array(cn * 3), uv = new Float32Array(cn * 2), E = new Float32Array(cn), ix = new Uint16Array(geo.cardI); for (let i = 0; i < cn; i++) { const x = cp0[i * 2], y = cp0[i * 2 + 1]; P[i * 3] = x; P[i * 3 + 1] = y; uv[i * 2] = s > 0 ? x + .5 : .5 - x; uv[i * 2 + 1] = y / CH + .5; N[i * 3 + 2] = s; } if (s < 0) for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } return buf(P, N, uv, E, ix); };
    const cf = mesh(sideOf(1), mFront), cb = mesh(sideOf(-1), mRear), RN = ring, rimP = new Float32Array(RN * 9), rimN = new Float32Array(RN * 9), rimI = [], gildI = [];
    for (let i = 0; i < RN; i++) { const j = (i + 1) % RN, a = i * 3, b = j * 3, gold = Math.sin(i * .071 + 1.3) + Math.sin(i * .19) * .6 > 1.15; for (const r of [0, 1]) (gold ? gildI : rimI).push(a + r, b + r, a + r + 1, b + r, b + r + 1, a + r + 1); }
    const rimG = buf(rimP, rimN, null, new Float32Array(RN * 3).fill(1), new Uint16Array(rimI)), gildG = new T.BufferGeometry(); gildG.setAttribute('position', rimG.attributes.position); gildG.setAttribute('normal', rimG.attributes.normal); gildG.setIndex(new T.BufferAttribute(new Uint16Array(gildI), 1));
    const rim = mesh(rimG, mEdge), gild = mesh(gildG, mGild); cardG.add(cf, cb, rim, gild); [cf, cb, rim, gild].forEach(m => m.frustumCulled = false);
    let bent = 9;
    function bendCard(b) { // a thick card gives a little, along its length
      if (Math.abs(b - bent) < .0008) return; bent = b; const p = cf.geometry.attributes.position.array, q = cb.geometry.attributes.position.array, n = cf.geometry.attributes.normal.array, m = cb.geometry.attributes.normal.array;
      for (let i = 0; i < cn; i++) { const x = cp0[i * 2], y = cp0[i * 2 + 1], z = b * (y * y - .22) + .006 * x * x + .0022 * Math.sin(4 * x + 3 * y), dy = 2 * b * y + .0066 * Math.cos(4 * x + 3 * y), dx = .012 * x + .0088 * Math.cos(4 * x + 3 * y), k = 1 / Math.hypot(dx, dy, 1), h = CT / 2 * thin(i); p[i * 3 + 2] = z + h; q[i * 3 + 2] = z - h; q[i * 3] = x; q[i * 3 + 1] = y; n[i * 3] = -dx * k; n[i * 3 + 1] = -dy * k; n[i * 3 + 2] = k; m[i * 3] = dx * k; m[i * 3 + 1] = dy * k; m[i * 3 + 2] = -k; }
      for (let i = 0; i < RN; i++) { const a = cp0[((i + RN - 1) % RN) * 2], c = cp0[((i + RN - 1) % RN) * 2 + 1], d = cp0[((i + 1) % RN) * 2], e = cp0[((i + 1) % RN) * 2 + 1], l = Math.hypot(d - a, e - c) || 1, nx = -(e - c) / l, ny = (d - a) / l, x = cp0[i * 2], y = cp0[i * 2 + 1], zm = (p[i * 3 + 2] + q[i * 3 + 2]) / 2, o = i * 9; for (let r = 0; r < 3; r++) { rimP[o + r * 3] = x + (r === 1 ? nx * .0022 : 0); rimP[o + r * 3 + 1] = y + (r === 1 ? ny * .0022 : 0); rimP[o + r * 3 + 2] = r === 0 ? p[i * 3 + 2] : r === 1 ? zm : q[i * 3 + 2]; rimN[o + r * 3] = nx * .55; rimN[o + r * 3 + 1] = ny * .55; rimN[o + r * 3 + 2] = [.83, .3, -.83][r]; } }
      for (const g of [cf.geometry, cb.geometry, rimG]) g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    }
    bendCard(0);

    /* -------------------------------- the slip behind it */
    const slipG = new T.Group(); rig.add(slipG); slipG.visible = false;
    { const g = sheet(30, 12, (u, v) => [(u - .5) * SW + wob(v, u > .5 ? 1 : 2) * (u === 0 || u === 1 ? 1 : 0), (v - .5) * SH + wob(u, v) * (v === 0 || v === 1 ? 1 : 0)], 0, .006, (x, y) => .012 * x * x * 2 - .004 * Math.sin(5 * x + 2 * y)); const p = g.attributes.position.array, uv = new Float32Array(p.length / 3 * 2); for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = p[i * 3] / SW + .5; uv[i * 2 + 1] = p[i * 3 + 1] / SH + .5; } g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      slipG.add(mesh(g, paper({ map: tex('slip', 1), print: tex('slip_p'), pw: 1260, ph: 486, rough: .84, trans: .1, grain: .5, tile: 1.9, ink: .7, color: new T.Color(1, .975, .93) }))); }

    /* dust in the lamp */
    const MN = 46, mp = new Float32Array(MN * 3), ms = new Float32Array(MN); for (let i = 0; i < MN; i++) { mp[i * 3] = rnd(-1.6, 1.6); mp[i * 3 + 1] = rnd(-1.6, 1.6); mp[i * 3 + 2] = rnd(-.8, 1.3); ms[i] = Math.random(); }
    const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(mp, 3)); mg.setAttribute('seed', new T.BufferAttribute(ms, 1)); const mm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: uT, px: { value: 2 }, uBand }, vertexShader: `attribute float seed; uniform float t, px; uniform vec3 uBand; varying float a; void main(){ vec3 p = position; p.x += sin( t * .13 + seed * 40. ) * .18; p.y = mod( p.y + t * ( .012 + seed * .02 ) + 1.6, 3.2 ) - 1.6; float c = dot( p.xy, vec2( .82, .57 ) ) - uBand.x; a = ( .08 + .6 * exp( -c * c * 2.2 ) ) * ( .5 + .5 * sin( t * ( .6 + seed ) + seed * 30. ) ) * .42; vec4 q = modelViewMatrix * vec4( p, 1. ); gl_Position = projectionMatrix * q; gl_PointSize = px * ( 1. + seed * 2.1 ) * ( 4.4 / -q.z ) * ( 1. + max( 0., p.z ) * 1.3 ); }`, fragmentShader: `varying float a; void main(){ float d = length( gl_PointCoord - .5 ); gl_FragColor = vec4( vec3( 1., .80, .52 ) * a * smoothstep( .5, .05, d ), 0. ); }` });
    const dust = new T.Points(mg, mm); dust.frustumCulled = false; scene.add(dust); trash.push(mg, mm);

    /* ---------------------------------------------------------------- the stage it is held on */
    let area = { cy: 0, h: 600 }; const hv = new T.Vector3(), hw = new T.Vector3();
    const size = () => { W = host.clientWidth || 390; H = host.clientHeight || 844; U = Math.min(W * .84 / EW, 460); cam.aspect = W / H; cam.fov = 2 * Math.atan(H / U / 2 / D) * 180 / Math.PI; cam.updateProjectionMatrix(); gl.setPixelRatio(pr); gl.setSize(W, H, false); root.classList.toggle('narrow', W < 372); mm.uniforms.px.value = pr * 1.25; areaOf(); };
    // the free space between the top bar and the buttons: it grows and shrinks with the buttons, so nothing sits under them
    const areaOf = () => { const top = 62, rh = row.offsetHeight, bot = Math.max(78, rh ? rh + 30 : 78); area = { cy: (H / 2 - (top + H - bot) / 2) / U, h: (H - top - bot) / U, w: W / U, top, bot }; };
    size(); const ro = new ResizeObserver(() => !dead && size()); ro.observe(host); ac.signal.addEventListener('abort', () => ro.disconnect());
    const fit = (w, h, m = .965) => Math.min(area.w * m / w, area.h * m / h);
    // where the hand wants it: position, lean, size
    const pose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }, vel = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 0 }, aim = { ...pose };
    const set = { closed: () => ({ x: 0, y: area.cy, z: 0, rx: -.10, ry: -.07, rz: -.05, s: fit(1.76, 1.32) }), open: () => { const s = fit(1.74, 1.76, 1); return { x: 0, y: area.cy - .30 * s, z: 0, rx: -.07, ry: -.05, rz: -.045, s }; }, drawn: () => { const s = fit(1.72, 2.72, 1); return { x: 0, y: area.cy - .75 * s, z: 0, rx: -.05, ry: -.03, rz: -.03, s }; }, card: () => ({ x: 0, y: area.cy, z: 0, rx: -.06, ry: .085, rz: -.018, s: fit(1, CH, .90) }), slip: () => { const s = Math.min(area.w * .90 / SW, 1.25); return { x: 0, y: area.cy + .10, z: 0, rx: -.05, ry: .07, rz: -.035, s }; } }; // held things never face you dead flat
    let stiff = 70, damp = 15; const go = p => Object.assign(aim, p);

    /* ---------------------------------------------------------------- what can happen to it */
    const sealed = !!opts.sealed, OPEN = 'The envelope is open, the wax broken. The invitation is inside.'; let grade = 1, stage = 'envelope'; let mode = 'arrive', hurry = 1, clock = 0, last = 0, lean = { x: 0, y: 0, tx: 0, ty: 0 }, still = 0;
    let cardHide = 0, th = .085, thV = 0, thTo = null, q = 0, qV = 0, bow = 0, bowTo = 0, bowV = 0, snapped = false, kick = 0;
    let pull = PR, pullTo = null, pullV = 0, freeT = -1, ang = 0, angV = 0, angTo = null, seenBack = false, slipT = -1, shown = 'front', behind = null, arriveT = 0, lastCrumb = 0;
    const THO = 3.32, tweens = []; const run = (ms, f, e = ease) => new Promise(r => tweens.push({ t: 0, d: ms / 1000, f, e, r }));
    const say = t => { live.textContent = t; grab.setAttribute('aria-label', t); };
    const btn = (label, f) => { const b = el('button', '', { type: 'button' }), t = el('span'); t.textContent = label; b.append(el('i', '', { 'aria-hidden': 'true' }), t, el('i', '', { 'aria-hidden': 'true' })); b.label = x => t.textContent = x; b.onclick = () => { if (!dead) f(b); }; return b; };
    const ours = () => { const a = document.activeElement; return !a || a === document.body || root.contains(a); };
    // whenever the buttons change, focus stays inside the object: on the new first button, or on the object itself while there is none
    const buttons = (...b) => { const had = ours(); row.replaceChildren(...b); relayout(); if (had && !dead) (b[0] || grab).focus({ preventScroll: true }); };
    const relayout = () => { areaOf(); const k = { open: 'open', card: 'card', slip: 'slip', drawing: 'drawn', out: 'drawn' }[mode]; if (k) go(set[k]()); };
    const snapWax = () => { if (snapped) return; snapped = true; snd.snap(); navigator.vibrate?.([9, 18, 5]); kick = 1; thV = 2.3; bowTo = 0; bridge.visible = bridge2.visible = false;
      // a few broken flakes, big enough to read as wax, thrown clear of the paper: they fall past it and never rest on it
      bits.forEach((b, i) => { b.m.visible = true; b.s = rnd(.013, .022) * (i < 2 ? 1.3 : 1); b.m.scale.set(b.s, b.s * rnd(.6, .9), b.s * .5); b.m.position.set(rnd(-.06, .06), TIP + rnd(-.015, .02), Z.flap + .02); b.v = [rnd(-.55, .55), rnd(.2, .8), rnd(1.4, 2.4)]; b.w = [rnd(-9, 9), rnd(-9, 9), rnd(-6, 6)]; b.life = 1; b.hit = 0; }); snd.crumb(1); setTimeout(() => !dead && snd.crumb(.6), 140); };
    const openFlap = () => { if (mode !== 'closed' && mode !== 'lifting') return; mode = 'opening'; buttons(); if (!snapped) { snd.strain(); run(420, v => { bow = v * .95; if (v > .5 && !openFlap.s) { openFlap.s = 1; snd.strain(); } }, t => t * t).then(() => { snapWax(); snd.flap(); thTo = THO; go(set.open()); opened(); }); } else { snd.flap(); thTo = THO; go(set.open()); opened(); } };
    const opened = () => { mode = 'open'; say(OPEN); buttons(takeBtn); };
    const drawOut = () => { if (mode !== 'open' && mode !== 'drawing') return; mode = 'out'; buttons(); go(set.drawn()); stiff = 46; const p0 = pull; run(780 * (1 - p0 / 1.6) + 120, v => { pull = mix(p0, 1.36, v); }, t => t < .5 ? 2 * t * t : 1 - (1 - t) ** 2 * 2).then(freed); };
    const freed = () => { if (freeT >= 0) return; mode = 'freeing'; freeT = 0; snd.slide(0); snd.free(); setTimeout(() => !dead && snd.drop(), 90); go(set.card()); stiff = 58; damp = 13.5; buttons(); stage = 'card'; run(720, () => {}).then(() => { mode = 'card'; face(true); }); };
    const turnBtn = btn('Turn it over', () => turn(1));
    const face = first => { const f = Math.round((angTo ?? ang) / Math.PI) % 2 ? 'back' : 'front', was = shown; shown = f; say(f === 'front' ? FRONT : BACK); turnBtn.label(f === 'front' ? 'Turn it over' : 'Turn it back'); if (first) buttons(turnBtn); if (f === 'back' && !seenBack) { seenBack = true; stage = 'back'; setTimeout(() => { if (dead || mode !== 'card') return; behind = btn('Something’s behind it', showSlip); row.append(behind); relayout(); }, 1300); } };
    const turn = d => { if (mode !== 'card') return; snd.turn(); angTo = (Math.round((angTo ?? ang) / Math.PI) + d) * Math.PI; face(); };
    const showSlip = () => { if (mode !== 'card') return; mode = 'slip'; stage = 'slip'; buttons(); angTo = Math.round(ang / Math.PI) * Math.PI; snd.slip(); slipG.visible = true; slipT = 0; go(set.slip()); stiff = 52; damp = 13; say(SLIP); run(620, v => { slipT = v; }, t => t).then(() => { snd.turn(.4); }); run(900, () => {}).then(lastWords); };
    // where it sits in her hands in the film's last frame (2-seal-last: 62% across, 76% down, a little over a third of the picture wide, nearly edge on)
    const hands = (w0) => { let fx = .62, fy = .768, fs = .33 * Math.min(W, H * 9 / 16) / (w0 * U); const b = opts.backdrop?.getBoundingClientRect?.(), hr = host.getBoundingClientRect();
      if (b?.width) { let bw = b.width, bh = b.height; if (bw / bh > 9 / 16) bw = bh * 9 / 16; else bh = bw * 16 / 9; const bx = b.left + (b.width - bw) / 2 - hr.left, by = b.top + (b.height - bh) / 2 - hr.top; fx = (bx + bw * .62) / W; fy = (by + bh * .768) / H; fs = bw * .33 / (w0 * U); }
      return { x: (fx - .5) * W / U, y: (.5 - fy) * H / U, z: 0, rx: -1.48, ry: Math.PI + .05, rz: .16, s: fs }; };
    const lastWords = async () => {
      const t = 'A car, tonight. In her boss’s name.', o = ['Don’t shred it'];
      const had = ours(), hand = () => { if (had && ours() && !dead) (root.querySelector('.deal button, .ask button, .last button') || [...document.querySelectorAll('.ask button, .deal button')].filter(b => b.offsetParent).pop())?.focus({ preventScroll: true }); }; // the page may draw its choice outside the object
      if (opts.ask) { try { const q = opts.ask(t, o, root); setTimeout(hand, 60); await q; if (!dead) { await away(); doneR('ok'); } return; } catch (e) {} }
      const d = el('div', 'last'), h = el('h2'); h.textContent = t; d.append(h); const r = el('div', 'row'); r.style.position = 'static'; r.append(btn(o[0], async () => { d.remove(); await away(); doneR('ok'); })); d.append(r); root.append(d); hand();
    };
    // the way out: the slip goes back down into her hands as the room comes back into focus, so the next film picks up from the same picture
    const away = () => { if (dead) return Promise.resolve(); mode = 'leaving'; buttons(); const from = { ...pose }, to = hands(SW); stage = 'gone';
      bgs.forEach(c => { c.style.transition = 'opacity .55s linear .1s'; c.classList.remove('on'); }); dk.style.transition = 'opacity .6s linear'; dk.classList.remove('on');
      canvas.style.transition = 'opacity .38s linear .34s'; canvas.classList.remove('on'); snd.slip();
      return run(720, v => { const e = v * v * (3 - 2 * v); for (const k in to) pose[k] = mix(from[k], to[k], e); grade = 1 - e * .35; }, t => t).then(() => new Promise(r => setTimeout(r, 60))); };

    /* ---------------------------------------------------------------- one finger */
    let id = null, sx = 0, sy = 0, px = 0, py = 0, moved = false, trail = [], c0 = 1, p0 = 0, a0 = 0, lifts = false;
    const loc = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const speed = () => { const b = trail[trail.length - 1], a = trail.find(k => b && b[2] - k[2] < 100) || b; if (!a || a === b || performance.now() - b[2] > 60) return [0, 0]; const dt = Math.max(8, b[2] - a[2]) / 1000; return [(b[0] - a[0]) / dt, (b[1] - a[1]) / dt]; };
    on(grab, 'pointerdown', e => { if (id !== null || (e.pointerType === 'mouse' && e.button)) return; id = e.pointerId;[sx, sy] = [px, py] = loc(e); moved = false; trail = [[sx, sy, performance.now()]]; try { grab.setPointerCapture(id); } catch (x) {}
      c0 = Math.cos(th); p0 = pull; a0 = ang; if (['opening', 'out', 'arrive', 'freeing', 'slip', 'leaving'].includes(mode)) hurry = 3.2; if (mode === 'card') angTo = null; });
    on(grab, 'pointermove', e => {
      const [x, y] = loc(e); lean.tx = clamp((x / W - .5) * 2, -1, 1); lean.ty = clamp((y / H - .5) * 2, -1, 1); if (e.pointerId !== id) return;
      px = x; py = y; trail.push([x, y, performance.now()]); if (trail.length > 30) trail.shift(); if (!moved && Math.hypot(x - sx, y - sy) > 6) moved = true; if (!moved) return; const up = (sy - y) / (U * pose.s);
      if (mode === 'closed' || mode === 'lifting') { if (mode === 'closed') { if (up < .015) return; mode = 'lifting'; buttons(); }
        if (!snapped) { bowTo = clamp(up / .27, 0, 1); if (bowTo > lastCrumb + .3) { lastCrumb = bowTo; snd.strain(); } if (bowTo >= 1) { snapWax(); c0 = Math.cos(.35); sy = y; go(set.open()); } }
        else thTo = Math.acos(clamp(c0 - up / FL * .95, -1, 1)); }
      else if (mode === 'open' || mode === 'drawing') { if (mode === 'open') { if (up < .02) return; mode = 'drawing'; buttons(); go(set.drawn()); stiff = 30; } pullTo = clamp(p0 + up * 1.18, PR, 1.4); if (pullTo > 1.24) { pullTo = null; freed(); } }
      else if (mode === 'card') { angV = 0; ang = a0 + clamp((x - sx) / (U * pose.s), -1.15, 1.15) * Math.PI; }
    });
    const lift = e => { if (e.pointerId !== id) return; id = null; const [vx, vy] = speed();
      if (!moved && e.type === 'pointerup') { if (mode === 'closed') openFlap(); else if (mode === 'open') drawOut(); else if (mode === 'card') turn(1); return; }
      if (mode === 'lifting') { if (!snapped) { bowTo = 0; lastCrumb = 0; mode = 'closed'; buttons(openBtn); } else if (th > .8 || vy < -250) { snd.flap(); thTo = THO; go(set.open()); opened(); } else { thTo = .22; mode = 'lifting'; buttons(openBtn); openBtn.onclick = () => { mode = 'lifting'; openFlap(); }; mode = 'closed'; } }
      else if (mode === 'drawing') { if (pull > .5 || vy < -350) { pullTo = null; drawOut(); } else { pullTo = PR; mode = 'open'; go(set.open()); buttons(btn('Take it out', drawOut)); } }
      else if (mode === 'card') { const f0 = Math.round(a0 / Math.PI); const d = ang / Math.PI - f0; let f = f0 + (Math.abs(d) > .3 ? Math.sign(d) : 0); if (Math.abs(vx) > 400) f = f0 + Math.sign(vx); angTo = f * Math.PI; angV = clamp(vx / (U * pose.s) * Math.PI, -14, 14); if (f !== f0) snd.turn(.8); face(); } };
    on(grab, 'pointerup', lift); on(grab, 'pointercancel', lift); on(grab, 'lostpointercapture', lift);
    on(grab, 'keydown', e => { const k = e.key, yes = k === 'Enter' || k === ' '; if (!yes && !k.startsWith('Arrow')) return; e.preventDefault(); e.stopPropagation(); if (mode === 'closed' && (yes || k === 'ArrowUp')) openFlap(); else if (mode === 'open' && (yes || k === 'ArrowUp')) drawOut(); else if (mode === 'card') { if (yes || k === 'ArrowRight') turn(1); else if (k === 'ArrowLeft') turn(-1); } else hurry = 3.2; });
    on(window, 'deviceorientation', e => { if (e.gamma == null || id !== null) return; lean.tx = clamp(e.gamma / 28, -1, 1); lean.ty = clamp((e.beta - 45) / 32, -1, 1); }); // only where it comes without asking

    /* ---------------------------------------------------------------- each frame */
    const spr = (o, v, k, to, K, C, dt) => { v[k] += (-K * (o[k] - to) - C * v[k]) * dt; o[k] += v[k] * dt; };
    const nrm = new T.Vector3(), q4 = new T.Quaternion();
    function step(dt) {
      clock += dt; uT.value = clock; const n = 3, h = dt / n;
      for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t = Math.min(w.d, w.t + dt); w.f(w.e(w.t / w.d)); if (w.t >= w.d) { tweens.splice(i, 1); w.r(); } }
      for (let i = 0; i < n; i++) {
        for (const k in pose) if (mode !== 'arrive' && mode !== 'leaving') spr(pose, vel, k, aim[k], stiff, damp, h);
        if (!snapped) { if (mode !== 'opening') { bowV += (-260 * (bow - bowTo) - 26 * bowV) * h; bow += bowV * h; } } else { bowV += (-900 * bow - 22 * bowV) * h; bow += bowV * h;
          const held = mode === 'lifting' && id !== null, K = held ? 420 : 46, C = held ? 34 : 9.2; const to = thTo ?? .34, acc = -K * (th - to) - C * thV; thV += acc * h; th += thV * h; if (th < .03) { th = .03; thV *= -.2; }
          qV += (-520 * q - 19 * qV - acc * .30) * h; q = clamp(q + qV * h, -.8, .8); }
        if (pullTo !== null) { const v0 = pull; pull += (pullTo - pull) * Math.min(1, h * 26); pullV = (pull - v0) / h; }
        if (angTo !== null) { angV += (-125 * (ang - angTo) - 17.5 * angV) * h; ang += angV * h; }
      }
      if (mode === 'out' || mode === 'drawing' || mode === 'open') { const v = Math.abs(pull - (step.p ?? pull)) / Math.max(dt, .001); step.p = pull; snd.slide(v); }
      if (mode === 'drawing' || mode === 'out') { const lim = (H / 2 - area.top - 20) / U - (.705 + pull) * pose.s; aim.y = Math.min(set.open().y, lim - .02); if (pose.y > lim) { pose.y = lim; vel.y = Math.min(vel.y, 0); } }
      if (freeT >= 0) freeT += dt; kick *= Math.exp(-dt * 11); fState = { th, q, bow }; shapeFlap(); waxUp.visible = !!opts.whole || th < 1.2 || Math.cos(pose.ry) < .2; // the crown half rides on the far side of the lifted flap: it shows while the envelope is turned away, as in the film, and not once it faces you
      lean.x += (lean.tx - lean.x) * Math.min(1, dt * 6); lean.y += (lean.ty - lean.y) * Math.min(1, dt * 6);
      const read = mode === 'card' || mode === 'slip' ? .42 : 1, a = clock;
      const dx = (Math.sin(a * .83) * .020 + Math.sin(a * .37 + 1) * .022) * read, dy = (Math.sin(a * .61 + 2) * .024 + Math.sin(a * 1.07) * .009) * read;
      rig.position.set(pose.x + Math.sin(a * .53) * .010 * read, pose.y + Math.sin(a * .71 + 1) * .011 * read - kick * .012, pose.z); rig.scale.setScalar(pose.s);
      rig.rotation.set(pose.rx + dy + lean.y * .13 - kick * .035, pose.ry + dx + lean.x * .17, pose.rz + Math.sin(a * .47 + .6) * .010 * read + kick * .012);
      // the envelope falls away once the card is clear of it
      const f = Math.max(0, freeT), fz = Math.min(f, 1), fe = fz * fz; envG.position.set(-.05 * fz, -fe * 4.6, -.55 * Math.min(1, fz * 3)); envG.rotation.set(-fz * .9, 0, -fz * .55); envG.visible = f < .95; uClosed.value = clamp(1 - (th - .1) * 1.4, 0, 1); // once it is out of sight it stops falling
      // the card: inside, coming out, in the hand, then gone to show what was behind it
      open1.value = clamp(1 - (pull - .9) * 3, 0, 1); uPull.value = pull; const k = freeT >= 0 ? out3(clamp(f / .55, 0, 1)) : 0, pulled = Math.sin(Math.PI * clamp(pull / 1.3, 0, 1));
      const sl = slipT > 0 ? slipT : 0, away = sl * sl; cardG.position.set(away * .35, mix(pull, 0, k) - away * 3.4 + Math.sin(Math.min(1, sl * 2.2) * Math.PI) * .05, mix(Z.card, .03, k) - Math.abs(Math.sin(ang)) * .34 * k + Math.sin(sl * Math.PI) * .16); cardG.rotation.set(-pulled * .015 * (1 - k) + away * .9, ang, -away * .42); cardG.visible = sl < .995 && !(cardHide > clock) && (th > .9 || freeT >= 0);
      // nothing of it goes up under the top bar: find its highest corner on screen and let the whole thing ride lower by that much
      // only what can be seen counts (a part inside a hidden group is not seen), and only points in front of the lens: one behind it projects upside down and far away
      if (mode !== 'arrive' && mode !== 'still' && mode !== 'leaving') { rig.updateMatrixWorld(true); cam.updateMatrixWorld(); let hi = 1e9; const see = (g, x, y, z) => { for (let o = g; o && o !== scene; o = o.parent) if (!o.visible) return; hv.set(x, y, z); g.localToWorld(hv); hw.copy(hv).applyMatrix4(cam.matrixWorldInverse); if (!(hw.z < -cam.near)) return; hv.project(cam); const yy = (1 - hv.y) / 2 * H; if (Number.isFinite(yy)) hi = Math.min(hi, yy); };
        see(envG, -EW / 2, EH / 2, Z.flap); see(envG, EW / 2, EH / 2, Z.flap); see(tipG, 0, 0, 0); if (sl < .3) for (const x of [-.5, .5]) for (const y of [-CH / 2, CH / 2]) see(cardG, x, y, 0);
        const over = Math.min(area.top + 4 - hi, H * .35); if (over > 0 && hi < 1e8) rig.position.y -= over / U; } // never more than a third of the screen
      bendCard(clamp(pulled * .035 * (1 - k) - angV * .0035 * Math.cos(ang) - sl * .06, -.09, .09));
      if (slipG.visible) { const e = out3(clamp((sl - .22) * 1.5, 0, 1)); slipG.position.set(mix(.02, 0, e), mix(-.16, 0, e), mix(-.07, .10, e)); slipG.rotation.set(Math.sin(e * Math.PI) * -.25, Math.sin(e * Math.PI) * .12, mix(.05, 0, e)); slipG.scale.setScalar(mix(.9, 1, e)); }
      for (const b of bits) if (b.life > 0) { b.v[1] -= 5.2 * dt; b.m.position.x += b.v[0] * dt; b.m.position.y += b.v[1] * dt; b.m.position.z += b.v[2] * dt; b.v[2] -= 4.4 * dt; b.v[2] = Math.max(b.v[2], .25); b.m.rotation.x += b.w[0] * dt; b.m.rotation.y += b.w[1] * dt; if (b.m.position.y < -2.4) { b.life = 0; b.m.visible = false; } }
      // the lamp moves as if someone carried it past; its light crosses the paper in a soft bar
      const az = Math.sin(a * .31 + .4) * .16, hold = opts.hold ? 0 : 1; key.position.set(2.3 + az * 2.2 * hold, 2.0 - az * .9 * hold, 1.85); key.position.multiplyScalar(1); key.target.position.set(0, pose.y * .6, 0); key.target.updateMatrixWorld(); key.updateMatrixWorld(); nrm.copy(key.position).sub(key.target.position).normalize(); uKey.value.copy(nrm); // camera looks straight down z, so view = world
      uBand.value.set(opts.hold ? .25 : Math.sin(a * .42 - .5) * .55 + .12, opts.hold ? 3 : 1.45, mode === 'card' ? .62 : .5);
      uLean.value.set(-lean.x * .5, lean.y * .4); scene.environmentRotation.set(Math.sin(a * .29) * .10 + lean.y * .5, Math.sin(a * .41) * .24 + lean.x * .75, 0);
    }
    /* resolution gives way before the frames do */
    let slow = 0, cnt = 0, warm = 0, drops = 0; const pace = ms => { if (++warm < 24) return; if (ms > 21) slow++; if (++cnt < 48) return; const bad = slow > 16; slow = cnt = 0; // one hitch is not a slow phone: a third of the frames late is
      if (bad && pr > 1) { drops++; pr = Math.max(1, pr * .8); if (key.shadow.mapSize.x > 1024) { key.shadow.mapSize.set(1024, 1024); key.shadow.map?.dispose(); key.shadow.map = null; } size(); } };
    const frame = t => { raf = 0; if (dead) return; const ms = last ? t - last : 16; last = t; if (ms < 200) pace(ms); step(Math.min(.04, ms / 1000) * hurry); gl.toneMappingExposure = mix(.30, 1, grade); if (hurry > 1 && !tweens.length && mode !== 'arrive') hurry = 1; gl.render(scene, cam); if (!document.hidden) raf = requestAnimationFrame(frame); };
    on(document, 'visibilitychange', () => { last = 0; if (!document.hidden && !raf && !dead && !opts.manual) raf = requestAnimationFrame(frame); else if (document.hidden) snd.slide(0); });

    /* ---------------------------------------------------------------- it arrives: the film falls out of focus, and what she held is in your hand */
    function backdrop() {
      const src = opts.backdrop, ok = src && (src.videoWidth || src.naturalWidth); if (!ok) return []; const w = src.videoWidth || src.naturalWidth, h = src.videoHeight || src.naturalHeight, r = src.getBoundingClientRect(), hr = host.getBoundingClientRect(), out = []; let from = src;
      try { for (const s of [5.2, 13, 30]) { const pad = 1.0, c = el('canvas', 'bg'); c.width = Math.round(w / s); c.height = Math.round(h / s); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, c.width, c.height); for (let i = 1; i < 7; i++) { x.globalAlpha = 1 / (i + 1); const a = i * 2.4; x.drawImage(c, Math.cos(a) * .9, Math.sin(a) * .9); } x.globalAlpha = 1; Object.assign(c.style, { left: r.left - hr.left + 'px', top: r.top - hr.top + 'px', width: r.width * pad + 'px', height: r.height * pad + 'px' }); root.append(c); out.push(c); from = c; } } catch (e) {} return out;
    }
    const openBtn = btn('Open it', openFlap), takeBtn = btn('Take it out', () => { if (mode === 'arrive') { hurry = 4; tweens.forEach(w => w.t = w.d); step(.001); Promise.resolve().then(drawOut); } else drawOut(); });
    const arrive = () => {
      // the film goes soft and dark first; then what she held rises out of her hands, in her light, and only then is lit like the thing in your hand
      void root.offsetWidth; bgs.forEach((c, i) => { c.style.transition = 'opacity .34s linear'; setTimeout(() => c.classList.add('on'), 16 + i * 90); }); dk.style.transition = 'opacity .55s linear'; setTimeout(() => dk.classList.add('on'), 16);
      canvas.style.transition = 'opacity .5s cubic-bezier(.3,0,.4,1) .32s'; void root.offsetWidth; requestAnimationFrame(() => { if (!dead) canvas.classList.add('on'); }); snd.arrive();
      const from = hands(EW), to = sealed ? set.closed() : set.open(); Object.assign(pose, from); if (!sealed) cardHide = clock + .52; Object.assign(aim, to); grade = 0; run(1400, v => { grade = v; }, t => t * t * (3 - 2 * t));
      const io = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, late = t => { const c = 1.1, u = clamp(t, 0, 1) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
      // it leaves her hands slowly: first it turns over while still edge on (a thin sheet, always the wide way round), then it tips up to face you and settles
      run(1250, v => { const e = io(Math.min(1, v * 1.08)), tw = late((v - .26) / .74), ty = ease(clamp(v / .30, 0, 1)); pose.x = mix(from.x, to.x, e); pose.y = mix(from.y, to.y, e) + Math.sin(e * Math.PI) * .06; pose.s = mix(from.s, to.s, e); pose.z = Math.sin(e * Math.PI) * .2; pose.rx = mix(from.rx, to.rx, tw); pose.ry = mix(from.ry, to.ry, ty); pose.rz = mix(from.rz, to.rz, tw); }, t => t)
        .then(() => { Object.assign(pose, to); for (const k in vel) vel[k] = 0; if (sealed) mode = 'closed'; else { mode = 'open'; say(OPEN); } });
      setTimeout(() => { if (dead) return; if (sealed && (mode === 'arrive' || mode === 'closed')) { openBtn.onclick = () => { if (mode === 'arrive') { hurry = 4; tweens.forEach(w => w.t = w.d); step(.001); Promise.resolve().then(openFlap); } else openFlap(); }; buttons(openBtn); } else if (!sealed && (mode === 'arrive' || mode === 'open')) buttons(takeBtn); }, 620);
      say(sealed ? 'A cream envelope. Its wax seal is cracked, and one half still holds.' : OPEN);
    };
    if (!sealed) { snapped = true; bridge.visible = bridge2.visible = false; th = thTo = THO; }
    shapeFlap(); gl.compile(scene, cam); Object.assign(pose, set.closed()); Object.assign(aim, pose); step(.001); gl.render(scene, cam); // everything is compiled and uploaded before it is seen
    if (performance.now() - t00 > limit) { destroy(); return; } // drawn too late: the caller has already been told no
    started = true; clearTimeout(giveUp);
    stageOf = () => stage;
    api._ = { bounds: () => { // where everything that can be seen sits on the screen, in css px (a check for the size tests, not used by the page)
      rig.updateMatrixWorld(true); cam.updateMatrixWorld(); const b = [1e9, 1e9, -1e9, -1e9], v = new T.Vector3(), add = (g, x, y, z) => { for (let o = g; o && o !== scene; o = o.parent) if (!o.visible) return; v.set(x, y, z); g.localToWorld(v); v.project(cam); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H; b[0] = Math.min(b[0], X); b[1] = Math.min(b[1], Y); b[2] = Math.max(b[2], X); b[3] = Math.max(b[3], Y); };
      for (const x of [-EW / 2, EW / 2]) for (const y of [-EH / 2, EH / 2]) add(envG, x, y, 0); const pa = fl.g.attributes.position.array; for (let i = 0; i < fl.n; i += 5) add(envG, pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]);
      for (const x of [-.5, .5]) for (const y of [-CH / 2, CH / 2]) add(cardG, x, y, 0); if (slipG.visible) for (const x of [-SW / 2, SW / 2]) for (const y of [-SH / 2, SH / 2]) add(slipG, x, y, 0); return b.map(Math.round); }, hands, scene, rig, cam, key, pose, aim, set, step, gl, mats: { mWax, mBody, mFlap, mFront }, get mode() { return mode; }, get stage() { return stage; }, get pr() { return pr; }, get pull() { return pull; }, get drops() { return drops; }, state: s => { if ('th' in s) { snapped = true; bridge.visible = bridge2.visible = false; thTo = th = s.th; thV = 0; } if ('pull' in s) pull = s.pull; if ('ang' in s) ang = angTo = s.ang; if ('bow' in s) bow = s.bow; if (s.hideCard) cardHide = 1e9; if ('mode' in s) mode = s.mode; if (s.free) { freeT = 1; mode = 'card'; } if (s.still) { mode = 'still'; } }, render: () => gl.render(scene, cam) };
    if (opts.manual) { canvas.classList.add('on'); dk.classList.add('on'); bgs.forEach(c => c.classList.add('on')); mode = 'still'; } else { arrive(); raf = requestAnimationFrame(frame); }
    if (!opts.manual) grab.focus({ preventScroll: true }); on(root, 'keydown', () => root.classList.add('keys'), { capture: true }); on(root, 'pointerdown', () => root.classList.remove('keys'), { capture: true }); readyR(true);
  }
  return api;
};
window.ahEnvelope.preload = (o = {}) => Promise.all([load(o.media || here + 'media/'), three(o.three)]).then(() => true, () => false);
})();
