/* After Hours: HEAT. Flames, a sound, a warm light and (outside the castle) a short word, whenever the night gets spicy.
   window.ahHeat
     pop(target, level 1..4, opts)  -> Promise, resolves when the flame is gone. target = Element | {x,y[,w,h]} (client px)
     ignite(target, opts)           -> {douse()}  a flame that stays lit (shader, one small canvas) until doused
     douse(target)                  -> Promise
     riseHook(info)                 the ONE hook for the spice meter rising. Replace it to take the rise over (see HEAT.md).
     log, counts, reset(), clear(), warm()   (tests and the "Play it again" clean-up)
   Level 1 a lick, 2 a lick with embers, 3 a bed of flame, 4 the screen catches.
   Engine: a small shader fire (one shared WebGL context, one small canvas per effect, drawn from it) for beds and the screen; rendered
   sprite flames (media/flame_s.webp?v=4a904592, drawn in code by our own script) for the marks, the meter and the no-WebGL fallback.
   Sound goes through the page's own AudioContext and its sound button; with sound off, nothing is created. Calm: a still warm glow and a flame mark.
   Every effect removes itself (hard timeout); nothing runs while the tab is hidden. Never edits another module. */
(function () {
'use strict';
if (window.ahHeat) return;
var D = document, W = window;
var SRC = (D.currentScript && D.currentScript.src) || '';
var BASE = SRC ? SRC.replace(/[^\/]*$/, '') : 'heat/';
var heat = W.ahHeat = { version: 1, log: [], counts: {}, stats: { cpu: [], dt: [] }, record: false, noGL: false, inv: 0 };
var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
var rnd = function (a, b) { return a + Math.random() * (b - a); };
var DPR = function () { return Math.min(W.devicePixelRatio || 1, 2); };
function calmOn() { try { if (typeof calm !== 'undefined') return !!calm; } catch (e) {} return !!(W.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
heat.isCalm = calmOn;
function stageEl() { return D.getElementById('stage') || D.body; }
var L = null;
function layer() {
  if (L && L.isConnected && L.parentNode === stageEl()) return L;
  if (L && L.parentNode) L.parentNode.removeChild(L);
  L = D.createElement('div'); L.id = 'ah-heat'; L.setAttribute('aria-hidden', 'true'); stageEl().appendChild(L); return L;
}
function relRect(target, host) {
  var H = host.getBoundingClientRect(), r;
  if (target && target.nodeType) { r = target.getBoundingClientRect(); return { x: r.left - H.left, y: r.top - H.top, w: r.width, h: r.height, H: H }; }
  return { x: (target.x || 0) - H.left, y: (target.y || 0) - H.top, w: target.w || 0, h: target.h || 0, H: H };
}
/* the part of an element that is really on screen (clipped by every scrolling box it sits in) */
function visRect(el) {
  var r = el.getBoundingClientRect(), o = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  for (var q = el.parentElement; q && q !== D.body; q = q.parentElement) {
    var ov = getComputedStyle(q).overflowY; if (ov === 'visible') continue;
    var k = q.getBoundingClientRect(); o.left = Math.max(o.left, k.left); o.top = Math.max(o.top, k.top); o.right = Math.min(o.right, k.right); o.bottom = Math.min(o.bottom, k.bottom);
  }
  return { x: o.left, y: o.top, w: Math.max(0, o.right - o.left), h: Math.max(0, o.bottom - o.top) };
}

/* ======================================================================== time (real, or stepped for tests) */
var manual = null, mNow = 0, sched = [], tracked = [];
heat.now = function () { return manual != null ? mNow : performance.now(); };
function at(ms, fn) { if (manual == null) return setTimeout(fn, ms); sched.push([mNow + ms, fn]); }
function anim(el, kf, o) { var a = el.animate(kf, o); if (manual != null) { a.pause(); a.__t0 = mNow; a.currentTime = 0; tracked.push(a); } return a; }

/* ======================================================================== sound: the page's own context, the page's own sound button */
function soundOn() { try { return typeof ac !== 'undefined' && !!ac && typeof muted !== 'undefined' && !muted && ac.state !== 'closed'; } catch (e) { return false; } }
var nbuf = null;
function noiseBuf(ctx) { if (nbuf && nbuf.sampleRate === ctx.sampleRate) return nbuf; var n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), s = 12345; for (var i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; } return (nbuf = b); }
function synth(ctx, dest, t, Lv, kind) {
  var nb = noiseBuf(ctx), src, f, g, i;
  function ns(dur) { var s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; s.start(t, Math.random()); s.stop(t + dur); return s; }
  if (kind === 'hiss') { src = ns(.5); f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 4200; g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .4); src.connect(f); f.connect(g); g.connect(dest); return; }
  var wd = .38 + .17 * Lv, pk = [.12, .2, .3, .42][Lv - 1];
  src = ns(wd + .1); f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .8;
  f.frequency.setValueAtTime(240, t); f.frequency.exponentialRampToValueAtTime(600 + 420 * Lv, t + .12 + .04 * Lv); f.frequency.exponentialRampToValueAtTime(320, t + wd);
  g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(pk, t + .04 + .02 * Lv); g.gain.exponentialRampToValueAtTime(.0001, t + wd);
  src.connect(f); f.connect(g); g.connect(dest);
  var nc = [0, 5, 12, 22][Lv - 1];
  if (nc) { src = ns(.6 + .3 * Lv); f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3800; g = ctx.createGain(); g.gain.setValueAtTime(0, t);
    for (i = 0; i < nc; i++) { var tt = t + .04 + Math.random() * (.4 + .25 * Lv), a = rnd(.04, .1) * (.7 + .1 * Lv); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(a, tt + .003); g.gain.linearRampToValueAtTime(0, tt + rnd(.008, .02)); }
    src.connect(f); f.connect(g); g.connect(dest); }
  if (Lv >= 3) { var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(100, t); o.frequency.exponentialRampToValueAtTime(40, t + .22);
    g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Lv === 4 ? .5 : .34, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .42); o.connect(g); g.connect(dest); o.start(t); o.stop(t + .45); }
  if (Lv === 4) { src = ns(1.1); f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.34, t + .1); g.gain.exponentialRampToValueAtTime(.0001, t + 1.05); src.connect(f); f.connect(g); g.connect(dest); }
}
function playSound(Lv, kind) {
  if (!soundOn()) return;
  try { var m = ac.createGain(); m.gain.value = .8; m.connect(ac.destination); heat.sounds = (heat.sounds || 0) + 1; synth(ac, m, ac.currentTime + .01, Lv, kind); } catch (e) {}
}
heat.sound = playSound;


/* ======================================================================== keep out of the words (opts.avoid)
   A flame with avoid:true is cut away, every frame, wherever a line of text, a button, a field, the sound button or the spice meter is on screen:
   it burns around them and behind them, never over them. Zones are re-read every 70 ms (cards flip, lists open). */
var zc = { t: -1e9, z: [], pad: -1 };
function needZones(pad) {
  var now = performance.now(); if (now - zc.t < 32 && zc.pad === pad) return zc.z;
  var rs = [], iw = W.innerWidth, ih = W.innerHeight, i, j;
  function add(r, p) { if (r.width < 3 || r.height < 3 || r.bottom < 0 || r.top > ih || r.right < 0 || r.left > iw) return; rs.push({ l: r.left - p, t: r.top - p, r: r.right + p, b: r.bottom + p }); }
  var tw = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT, null), n, rg = D.createRange();
  while ((n = tw.nextNode())) {
    if (!/\S/.test(n.nodeValue)) continue; var e = n.parentElement; if (!e || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/.test(e.tagName)) continue;
    if (e.closest('#ah-heat,.sr,.ahd-sr,.ah-hline,svg')) continue; /* (.sk-sr is the screen-reader line: invisible, but a recorder counts it, so it is kept clear too) */
    if (e.closest('[aria-hidden="true"]') && !e.closest('button,[role=button],a[href]')) continue;
    if (!shown(e)) continue;
    rg.selectNodeContents(n); var cl = rg.getClientRects(); for (j = 0; j < cl.length; j++) add(cl[j], pad);
  }
  var cs = D.querySelectorAll('button,[role=button],a[href],input,textarea,select,#snd,#ah-spice,.ahs-b');
  for (i = 0; i < cs.length; i++) { var x = cs[i]; if (x.closest('#ah-heat') || !shown(x)) continue; var r = x.getBoundingClientRect(); if (r.width > iw * .8 && r.height > ih * .5) continue; if (r.width > 100 && r.height > 100) continue; /* a picture card is a picture: its words are zones of their own */ add(r, pad); }
  /* merge boxes that touch: lines of one paragraph become one block */
  var again = true, guard = 0; while (again && guard++ < 6) { again = false;
    for (i = 0; i < rs.length; i++) for (j = rs.length - 1; j > i; j--) { var a = rs[i], b = rs[j];
      if (a.l <= b.r && b.l <= a.r && a.t <= b.b && b.t <= a.b) { a.l = Math.min(a.l, b.l); a.t = Math.min(a.t, b.t); a.r = Math.max(a.r, b.r); a.b = Math.max(a.b, b.b); rs.splice(j, 1); again = true; } } }
  zc = { t: now, z: rs, pad: pad }; return rs;
}
/* cut the zones out of a 2D canvas that shows the host rect P (host px) at pw x ph pixels */
function maskOut(ctx, P, host, pw, ph) {
  var H = host.getBoundingClientRect(), zs = needZones(4), sx = pw / P.w, sy = ph / P.h, i;
  ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';
  for (i = 0; i < zs.length; i++) { var z = zs[i], x = (z.l - H.left - P.l) * sx, y = (z.t - H.top - P.t) * sy, w = (z.r - z.l) * sx, h = (z.b - z.t) * sy;
    if (x > pw || y > ph || x + w < 0 || y + h < 0) continue;
    ctx.globalAlpha = .4; ctx.fillRect(x - 5 * sx, y - 5 * sy, w + 10 * sx, h + 10 * sy); ctx.globalAlpha = 1; ctx.fillRect(x, y, w, h); }
  ctx.restore();
}
/* is a box (host px) free of every zone? (used to place the still flame marks of calm mode) */
function freeBox(host, bx, pad) {
  var H = host.getBoundingClientRect(), zs = needZones(pad == null ? 4 : pad), l = bx.l + H.left, t = bx.t + H.top, r = l + bx.w, b = t + bx.h;
  for (var i = 0; i < zs.length; i++) { var z = zs[i]; if (l < z.r && r > z.l && t < z.b && b > z.t) return false; } return true;
}
heat._zones = function () { return needZones(4).map(function (z) { return [Math.round(z.l), Math.round(z.t), Math.round(z.r), Math.round(z.b)]; }); };

/* ======================================================================== sprite flames (rendered by our own script; drawn here) */
var atlas = { img: null, ready: false, loading: false, meta: { cw: 96, ch: 144, cols: 8, l0: 10, ln: 24 } };
function loadAtlas() {
  if (atlas.loading) return; atlas.loading = true;
  var i = new Image(); i.decoding = 'async'; i.onload = function () { atlas.img = i; atlas.ready = true; if (rests.length) restKick(); }; i.onerror = function () { atlas.loading = false; heat.atlasError = true; };
  i.src = BASE + 'media/flame_s.webp?v=4a904592';
}
/* draw one sprite flame: x centre, y base (css px in the canvas), h height, frame time ms, ph phase */
function flameAt(ctx, d, x, y, h, ms, ph, a, flip) {
  var m = atlas.meta, fi = m.l0 + (((ms / 1000 * 24) | 0) + ph) % m.ln, w = h * m.cw / m.ch;
  ctx.globalAlpha = a == null ? 1 : a;
  if (flip) { ctx.save(); ctx.translate(x * d, 0); ctx.scale(-1, 1); ctx.drawImage(atlas.img, (fi % m.cols) * m.cw, ((fi / m.cols) | 0) * m.ch, m.cw, m.ch, (-w / 2) * d, (y - h * .985) * d, w * d, h * d); ctx.restore(); return; }
  ctx.drawImage(atlas.img, (fi % m.cols) * m.cw, ((fi / m.cols) | 0) * m.ch, m.cw, m.ch, (x - w / 2) * d, (y - h * .985) * d, w * d, h * d);
}
function mkCanvas(host, x, y, w, h, z, before) {
  var c = D.createElement('canvas'), d = DPR(); c.width = Math.max(4, Math.ceil(w * d)); c.height = Math.max(4, Math.ceil(h * d)); c.className = 'ah-hc'; c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:absolute;pointer-events:none;left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;z-index:' + z;
  if (before) host.insertBefore(c, before); else host.appendChild(c); return c;
}

/* the small canvases that carry flames on the marks: one shared 24 fps clock, only for the ones on screen */
var rests = [], restRaf = 0, restLast = 0;
function restKick() { if (!restRaf && !D.hidden && manual == null) restRaf = requestAnimationFrame(restLoop); }
function restLoop(ts) {
  restRaf = 0; if (D.hidden) return; var live = 0;
  if (ts - restLast >= 38 || !restLast) { restLast = ts; var t0 = performance.now();
    for (var i = rests.length - 1; i >= 0; i--) { var r = rests[i]; if (!r.cv.isConnected && !r.free) { rests.splice(i, 1); continue; } if (r.vis !== false) { drawRest(r, ts); live++; } }
    if (heat.record) heat.stats.cpu.push(performance.now() - t0);
  } else live = 1;
  if (rests.some(function (r) { return r.vis !== false; })) restRaf = requestAnimationFrame(restLoop);
}
function drawRest(r, ts) {
  if (!atlas.ready || (r.spec && !r.laid)) return; var ctx = r.ctx, d = r.d, k = 1, a = 1;
  if (r.life) { var t = performance.now() - r.life.t0; if (t < 0) return;
    if (t > r.life.total) { killRest(r); return; }
    k = t < r.life.up ? easeOut(t / r.life.up) : t > r.life.total - r.life.down ? 1 - easeIn((t - (r.life.total - r.life.down)) / r.life.down) : 1; a = k; }
  ctx.clearRect(0, 0, r.cv.width, r.cv.height); ctx.globalCompositeOperation = 'source-over';
  for (var i = 0; i < r.fl.length; i++) { var f = r.fl[i], dl = f.delay || 0; if (r.life && performance.now() - r.life.t0 < dl) continue;
    var kk = r.life ? clamp(k * (1 + .25 * (i % 2)), 0, 1.04) : 1; flameAt(ctx, d, f.x, f.y, f.h * (r.life ? (.25 + .75 * kk) : 1 + .05 * Math.sin(ts / 260 + i)), ts - dl + (f.ts || 0), f.ph, (r.life ? Math.min(1, a * 1.6) : 1) * (f.a == null ? 1 : f.a), f.flip); }
  if (r.em) embersDraw(r, ts);
  if (r.avoid) maskOut(ctx, r.pb, r.host, r.cv.width, r.cv.height);
}
function easeOut(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
function easeIn(x) { x = clamp(x, 0, 1); return x * x; }
function embersDraw(r, ts) {
  var ctx = r.ctx, d = r.d, e = r.em; ctx.globalCompositeOperation = 'lighter';
  if (!r.life) { if (ts - (e.last || 0) > e.every) { e.last = ts + Math.random() * e.every; var f = r.fl[(Math.random() * r.fl.length) | 0]; if (f) e.p.push({ x: f.x + rnd(-3, 3), y: f.y - f.h * .5, t0: ts, vx: rnd(-8, 8), vy: -rnd(26, 44), life: rnd(900, 1400) }); } }
  for (var i = e.p.length - 1; i >= 0; i--) { var p = e.p[i], s = (ts - p.t0) / 1000, k = (ts - p.t0) / p.life; if (k >= 1) { e.p.splice(i, 1); continue; }
    ctx.globalAlpha = (k < .15 ? k / .15 : 1 - k) * .9; ctx.fillStyle = k < .5 ? '#f5dfac' : '#d83b4d'; ctx.beginPath(); ctx.arc((p.x + p.vx * s + Math.sin(s * 5 + i) * 3) * d, (p.y + p.vy * s) * d, Math.max(.6, (1.5 - k) * d), 0, 6.283); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
}
function killRest(r) { var i = rests.indexOf(r); if (i >= 0) rests.splice(i, 1); if (r.cv.parentNode) r.cv.parentNode.removeChild(r.cv); if (r.hard) clearTimeout(r.hard); if (r.io) r.io.disconnect(); }
/* flames at given points inside a host element: pts [{x,y(base),h}], opts {life:{up,hold,down}, embers, z, w, h, left, top} */
function restMake(host, box, pts, o) {
  o = o || {}; loadAtlas();
  var cv = mkCanvas(host, box.x, box.y, box.w, box.h, o.z == null ? 3 : o.z, o.before), r = { cv: cv, ctx: cv.getContext('2d'), d: DPR(), fl: pts.map(function (p, i) { return { x: p.x - box.x, y: p.y - box.y, h: p.h, ph: (i * 7 + 3) % 24, delay: p.delay || 0, a: p.a, flip: p.flip }; }), vis: true };
  if (o.avoid) { r.avoid = true; r.pb = { l: box.x, t: box.y, w: box.w, h: box.h }; r.host = host; }
  if (o.embers) r.em = { p: [], every: o.embers, last: 0 };
  if (o.life) { r.life = { t0: performance.now(), up: o.life.up, total: o.life.up + o.life.hold + o.life.down, down: o.life.down }; r.hard = setTimeout(function () { killRest(r); }, r.life.total + 400 + (o.life.maxDelay || 0)); r.life.total += o.life.maxDelay || 0; }
  rests.push(r);
  if (calmOn()) { /* still: one flame frame, no movement; it fades out by opacity */ if (o.life) { cv.style.transition = 'opacity .4s'; setTimeout(function () { cv.style.opacity = 0; }, Math.max(100, r.life.total - 450)); } if (atlas.ready) { drawStill(r); } else { var chk = setInterval(function () { if (atlas.ready) { clearInterval(chk); drawStill(r); } }, 120); setTimeout(function () { clearInterval(chk); }, 3000); } }
  else restKick();
  return r;
}
function drawStill(r) { if (!r.cv.isConnected) return; r.fl.forEach(function (f, i) { flameAt(r.ctx, r.d, f.x, f.y, f.h, 400, 3 + i, f.a); }); if (r.avoid) maskOut(r.ctx, r.pb, r.host, r.cv.width, r.cv.height); r.vis = false; }

/* ======================================================================== shader fire (beds, the screen) */
var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
var FS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
'uniform vec2 uSize;uniform float uT,uGrow,uAlpha,uSeed,uMode,uHeat,uCell,uCols,uFade,uBot,uEw,uInv;' +
'float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}' +
'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);}' +
'float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,3.7);a*=.5;}return s;}' +
'void main(){' +
' vec2 uv=gl_FragCoord.xy/uSize;float t=uT,g=max(uGrow,.02);' +
' vec2 p=gl_FragCoord.xy/uCell+vec2(uSeed*7.,0.);' +
' float e;' +
' if(uMode<.5){float h=g*.9*(.55+.45*vn(vec2(uv.x*uCols+uSeed,t*.9)))*(.8+.2*vn(vec2(uv.x*uCols*2.7+3.,t*1.7)));e=1.-uv.y/h;}' +
' else if(uMode<1.5){float wx=1.-clamp(abs(uv.x-.5-.07*sin(t*3.1+uSeed*3.))*2.,0.,1.);float h=g*.92*(.1+.9*pow(wx,1.05))*(.85+.15*vn(vec2(t*1.7,uSeed)));e=1.-uv.y/max(h,.02);}' +
' else{float h0=g*.37*uBot*(.55+.55*vn(vec2(uv.x*uCols+uSeed,t*.8)));float e0=1.-uv.y/h0;' +
'  float dx=min(uv.x,1.-uv.x);float sh=vn(vec2(uv.y*3.+uSeed,t*.7));float e1=1.-dx/(g*uEw*(.45+.9*sh))-.95*smoothstep(.3,.95,uv.y);e=uMode>2.5?e1:max(e0,e1);}' +
' vec2 w=vec2(vn(p*.8+vec2(0.,-t*1.1)),vn(p*.8+vec2(9.2,4.-t*1.1)))-.5;' +
' vec2 q=p+w*vec2(1.7,.9)*(.35+uv.y*1.3);' +
' float n=fbm(vec2(q.x,q.y*.62-t*2.3));' +
' float f=e*1.12+(n-.5)*2.7*(.6+.4*(1.-clamp(e,0.,1.)))-.2+(uHeat-.5)*.22;' +
' f*=.8+.2*clamp(g*1.4,0.,1.);' +
' float ct=mix(f,clamp((1.-e)*.92+.1+(n-.5)*.8,0.,1.25),uInv);' +
' vec3 c=mix(vec3(.10,.005,.02),vec3(.42,.045,.10),smoothstep(.1,.3,ct));' +
' c=mix(c,vec3(.82,.15,.21),smoothstep(.26,.5,ct));' +
' c=mix(c,vec3(.93,.72,.36),smoothstep(.5,.66,ct));' +
' c=mix(c,vec3(1.,.96,.85),smoothstep(.7,.94,ct));' +
' c*=.95+.05*sin(t*13.+uSeed*5.);' +
' float a=smoothstep(.19,.3,f);' +
' float edge=smoothstep(0.,.1,uv.x)*smoothstep(1.,.9,uv.x)*smoothstep(1.,.88,uv.y);' +
' if(uMode>.5&&uMode<1.5)a*=edge*smoothstep(0.,.09,uv.y);else if(uFade>.5)a*=smoothstep(0.,.07,uv.x)*smoothstep(1.,.93,uv.x);else a*=smoothstep(1.,uMode>1.5?.66:.9,uv.y);' +
' float gl=smoothstep(-.7,.5,e)*.2*uHeat;' +
' if(uMode>.5&&uMode<1.5)gl*=edge*smoothstep(0.,.09,uv.y);' +
' vec3 col=c*a+vec3(.66,.12,.2)*gl*(1.-a);float al=a+gl*(1.-a)*.85;' +
' col=(col+(hash(gl_FragCoord.xy)-.5)/255.)*uAlpha;al*=uAlpha;' +
' gl_FragColor=vec4(col,al);}';
var gl = null, glc = null, prog = null, U = {}, idleT = 0;
function ensureGL() {
  if (gl && !gl.isContextLost()) return true; gl = null; if (heat.noGL) return false;
  glc = D.createElement('canvas'); glc.width = glc.height = 4;
  try { gl = glc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); } catch (e) {}
  if (!gl) return false;
  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { heat.glError = gl.getShaderInfoLog(o); return null; } return o; }
  var v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS); if (!v || !f) { gl = null; return false; }
  prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
  gl.useProgram(prog); var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  ['uSize', 'uT', 'uGrow', 'uAlpha', 'uSeed', 'uMode', 'uHeat', 'uCell', 'uCols', 'uFade', 'uBot', 'uEw', 'uInv'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  glc.addEventListener('webglcontextlost', function (e) { e.preventDefault(); gl = null; });
  return true;
}
function releaseGL() { if (fx.length || !gl) return; var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); gl = glc = prog = null; heat.glReleased = (heat.glReleased || 0) + 1; }
function sizeGL(w, h) { if (glc.width < w || glc.height < h) { glc.width = Math.max(glc.width, w); glc.height = Math.max(glc.height, h); } }

var fx = [], raf = 0, lastTs = 0;
var LV = [.25, .5, .75, 1], DUR = [900, 1250, 1500, 1700];
var FLAME = '<svg viewBox="0 0 24 28" width="100%" height="100%"><defs><linearGradient id="hfg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#8c1228"/><stop offset=".45" stop-color="#d83b4d"/><stop offset=".8" stop-color="#e0c17f"/><stop offset="1" stop-color="#f7f4ef"/></linearGradient></defs><path fill="url(#hfg)" d="M12 1c.4 5 7 8 7 15 0 5-3.2 9-7 9s-7-4-7-9c0-3.3 2-5.2 3.2-7.6C9.2 11 10.6 12 11.3 10.8 12.2 8.6 12.2 4.8 12 1z"/><path fill="#f7f4ef" fill-opacity=".8" d="M12 13c.2 2.6 3.2 4 3.2 7.4 0 2.4-1.4 4.4-3.2 4.4s-3.2-2-3.2-4.4C8.8 17 11.4 16 12 13z"/></svg>';
function mk(cls, css, host) { var d = D.createElement('div'); d.className = cls; d.style.cssText = 'position:absolute;pointer-events:none;' + css; host.appendChild(d); return d; }

function place(target, mode, level, o, host) {
  var rel = relRect(target, host), H = rel.H, Lv = level - 1, p = { H: H, rel: rel };
  if (mode === 'frame') { p.l = 0; p.t = 0; p.w = H.width; p.h = H.height; p.flameH = H.height * .36; p.res = .62; p.cols = 5; }
  else if (mode === 'edges') { var ex = o.pad == null ? 14 : o.pad; p.l = rel.x - ex; p.t = rel.y; p.w = rel.w + 2 * ex; p.h = rel.h; p.flameH = Math.min(rel.h * .36, 260); p.res = .55; p.cols = 5; }
  else if (mode === 'bed') {
    p.w = o.width || rel.w; p.h = o.height || Math.min(Math.max(rel.h, 120), 220 + 70 * Lv);
    p.l = rel.x + (rel.w - p.w) / 2; var by = rel.y + (o.rootY != null ? o.rootY : 1) * rel.h + 4; p.t = by - p.h; p.flameH = p.h; p.res = .9; p.cols = Math.max(3, p.w / 62);
  } else {
    p.w = o.width || Math.max(rel.w * 2.3, 70) * (1 + .18 * Lv); p.h = o.height || Math.max(rel.h * 2.5, 100) * (1 + .3 * Lv);
    var ry = rel.y + (o.rootY != null ? o.rootY : .55) * rel.h; p.l = rel.x + rel.w / 2 - p.w / 2; p.t = ry + p.h * .06 - p.h; p.flameH = p.h; p.res = 1; p.cols = 4;
  }
  return p;
}
function glowFor(e, host, P, z) {
  var d, a = [.45, .6, .75, .9][e.level - 1] * (e.o.glowA == null ? 1 : e.o.glowA);
  if (e.mode === 'frame') d = mk('ah-hglow', 'inset:0;z-index:' + (z + 1) + ';background:radial-gradient(ellipse at 50% 50%,rgba(140,18,40,0) 46%,rgba(140,18,40,.24) 80%,rgba(216,59,77,.4) 100%),linear-gradient(0deg,rgba(216,59,77,.28),rgba(216,59,77,0) 34%)', host);
  else if (e.mode === 'edges') d = mk('ah-hglow', 'left:' + P.l + 'px;top:' + P.t + 'px;width:' + P.w + 'px;height:' + P.h + 'px;z-index:' + (z + 1) + ';background:linear-gradient(90deg,rgba(216,59,77,.4),rgba(216,59,77,0) ' + (e.o.gw || 20) + '%,rgba(216,59,77,0) ' + (100 - (e.o.gw || 20)) + '%,rgba(216,59,77,.4)),linear-gradient(0deg,rgba(216,59,77,' + (e.o.gb == null ? .18 : e.o.gb) + '),rgba(216,59,77,0) 30%);-webkit-mask-image:linear-gradient(0deg,transparent,#000 16%,#000 62%,transparent),linear-gradient(90deg,transparent,#000 9px,#000 calc(100% - 9px),transparent);-webkit-mask-composite:source-in;mask-image:linear-gradient(0deg,transparent,#000 16%,#000 62%,transparent),linear-gradient(90deg,transparent,#000 9px,#000 calc(100% - 9px),transparent);mask-composite:intersect', host);
  else { var gw = Math.max(P.w * 1.9, 90), gh = P.h * 1.35, cx = P.l + P.w / 2, cy = P.t + P.h - P.h * .28;
    d = mk('ah-hglow', 'left:' + (cx - gw / 2) + 'px;top:' + (cy - gh / 2) + 'px;width:' + gw + 'px;height:' + gh + 'px;z-index:' + (z - 1) + ';background:radial-gradient(closest-side ellipse at 50% 50%,rgba(216,59,77,' + (.42 * a) + '),rgba(190,40,62,' + (.3 * a) + ') 36%,rgba(140,18,40,' + (.16 * a) + ') 64%,rgba(140,18,40,0) 100%)', host); }
  d.style.opacity = 0; e.nodes.push(d); e.glowEl = d; return d;
}
/* a free place for a still mark: the intended spot first, then up and sideways, then the two side edges of the area; never on a word or a button */
function freeSpot(host, bx, by, mw, mh, P) {
  var xs = [0, -14, 14, -34, 34, -60, 60], ys, dx, dy, i;
  for (dy = 0; dy <= 300; dy += 8) { for (i = 0; i < xs.length; i++) { dx = xs[i]; var l = bx + dx, t = by - dy; if (l < P.l - 2 || l + mw > P.l + P.w + 2 || t < P.t - 24) continue; if (freeBox(host, { l: l, t: t, w: mw, h: mh }, 3)) return [l, t]; }
    var cands = [P.l + 3, P.l + P.w - mw - 3]; for (i = 0; i < 2; i++) if (freeBox(host, { l: cands[i], t: by - dy, w: mw, h: mh }, 3) && by - dy >= P.t - 24) return [cands[i], by - dy]; }
  return null;
}
function stillMarks(e, host, P, z) {
  var n = e.mode === 'edges' ? 2 : [1, 1, 3, 5][e.level - 1], sz = [18, 24, 32, 36][e.level - 1];
  if (e.glowEl) e.glowEl.style.opacity = .85;
  for (var i = 0; i < n; i++) { var x = e.mode === 'edges' ? P.l + P.w * (i ? .93 : .07) : e.mode === 'frame' || e.mode === 'bed' ? P.l + P.w * (n === 1 ? .5 : (i + .5) / n) : P.l + P.w / 2;
    var bx = x - sz / 2, by = P.t + P.h - sz * 1.5 - 2, mw = sz, mh = sz * 1.15;
    if (e.o.avoid) { var sp = freeSpot(host, bx, by, mw, mh, P); if (!sp) continue; bx = sp[0]; by = sp[1]; }
    var m = mk('ah-hmark', 'left:' + bx + 'px;top:' + by + 'px;width:' + mw + 'px;height:' + mh + 'px;z-index:' + (z + 1), host); m.innerHTML = FLAME; e.nodes.push(m); }
  e.still = true;
}
/* no WebGL: rows of rendered sprite flames on a 2D canvas */
function spriteRows(e, host, P, z) {
  loadAtlas(); var d = DPR(), cv = mkCanvas(host, P.l, P.t, P.w, P.h, z), ctx = cv.getContext('2d'), mode = e.mode, flames = [], i, n, sz;
  e.cv = cv; e.fallback = true;
  var hh = mode === 'frame' || mode === 'edges' ? P.h * .36 : mode === 'bed' ? Math.min(P.h, 150) : Math.min(P.h * .8, 90);
  n = mode === 'edges' ? 0 : mode === 'frame' ? Math.ceil(P.w / (hh * .32)) : mode === 'bed' ? Math.max(3, Math.ceil(P.w / (hh * .55))) : 2 + e.level;
  for (i = 0; i < n; i++) { var cen = Math.abs(i / Math.max(1, n - 1) - .5) * 2; flames.push({ x: mode === 'lick' ? P.w / 2 + (i - (n - 1) / 2) * hh * .4 : P.w * (i + .5) / n, h: hh * (.7 + .3 * Math.sin(i * 2.3)) * (mode === 'frame' ? 1 - .25 * cen : 1), d: 30 + cen * 220 + (i % 3) * 30, ph: i * 5 }); }
  if (mode === 'frame' || mode === 'edges') for (i = 0; i < 12; i++) { var side = i % 2, y = P.h * (.55 + .4 * (i / 12)); flames.push({ x: side ? P.w - 12 : 12, h: P.h * .22, d: 80 + i * 20, ph: i * 3, y: y }); }
  e.sprites = { ctx: ctx, d: d, flames: flames, P: P };
}
function build(target, level, o) {
  level = clamp(Math.round(level || 1), 1, 4); o = o || {};
  var host = o.host || layer(), mode = o.mode || (level === 4 ? 'frame' : level === 3 ? 'bed' : 'lick');
  var P = place(target, mode, level, o, host), c = o.calm != null ? o.calm : calmOn(), z = o.z != null ? o.z : 5;
  var e = { level: level, mode: mode, loop: false, t0: heat.now(), dur: o.duration || DUR[level - 1], seed: Math.random() * 40, host: host, nodes: [], P: P, grow: 0, alpha: 1, state: 'in', calm: c, o: o };
  glowFor(e, host, P, z);
  if (c) { stillMarks(e, host, P, z); return e; }
  if (!ensureGL()) { spriteRows(e, host, P, z); return e; }
  var s = Math.min(DPR() * P.res, DPR()); e.cv = mk('ah-hcv', 'left:' + P.l + 'px;top:' + P.t + 'px;width:' + P.w + 'px;height:' + P.h + 'px;z-index:' + z, host);
  var cvs = D.createElement('canvas'); cvs.width = e.pw = Math.max(8, Math.ceil(P.w * s)); cvs.height = e.ph = Math.max(8, Math.ceil(P.h * s)); cvs.style.cssText = 'width:100%;height:100%;display:block';
  e.cv.appendChild(cvs); e.c2 = cvs; e.ctx = cvs.getContext('2d'); e.cell = Math.max(10, P.flameH / 5.2) * s; e.cols = P.cols; return e;
}
function embersFor(e) {
  if (e.calm || e.o.embers === false) return;
  var P = e.P, n = [3, 6, 10, 18][e.level - 1] * (e.o.emberK || 1), z = (e.o.z != null ? e.o.z : 5) + 1;
  for (var i = 0; i < n; i++) {
    var x = e.mode === 'lick' ? P.l + P.w / 2 + rnd(-P.w * .15, P.w * .15) : e.mode === 'edges' ? P.l + (i % 2 ? rnd(.02, .12) : rnd(.88, .98)) * P.w : P.l + rnd(.05, .95) * P.w, y = P.t + P.h - rnd(0, P.h * .3), sz = rnd(2, 4.2), d = D.createElement('span');
    d.className = 'ah-he'; d.style.cssText = 'position:absolute;pointer-events:none;border-radius:50%;left:' + x + 'px;top:' + y + 'px;width:' + sz + 'px;height:' + sz + 'px;z-index:' + z + ';background:#f5dfac;box-shadow:0 0 ' + (sz * 2.2) + 'px ' + (sz * .6) + 'px rgba(224,193,127,.75);opacity:0';
    e.host.appendChild(d);
    var rise = rnd(.5, 1.1) * (e.mode === 'lick' ? P.h * 1.1 : 150 + 60 * e.level), dx = rnd(-30, 30), dur = rnd(700, 1500) * (.8 + .1 * e.level), dl = rnd(0, e.dur * .45);
    anim(d, [{ transform: 'translate(0,0) scale(1)', opacity: 0 }, { transform: 'translate(' + dx * .3 + 'px,' + -rise * .25 + 'px) scale(1)', opacity: 1, offset: .12 }, { transform: 'translate(' + (dx + rnd(-14, 14)) + 'px,' + -rise * .7 + 'px) scale(.7)', opacity: .8, offset: .6 }, { transform: 'translate(' + (dx * 1.3) + 'px,' + -rise + 'px) scale(.2)', opacity: 0 }], { duration: dur, delay: dl, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' });
    (function (d) { at(dl + dur + 150, function () { if (d.parentNode) d.parentNode.removeChild(d); }); })(d);
  }
}
function start(e) {
  fx.push(e); embersFor(e);
  if (e.glowEl) { var a = e.glowEl, pk = [.7, .85, 1, 1][e.level - 1];
    if (e.calm) { a.style.opacity = .85; a.style.transition = 'opacity .5s'; }
    else if (e.mode === 'frame' || e.mode === 'edges') anim(a, [{ opacity: 0 }, { opacity: pk, offset: .18 }, { opacity: pk * .75, offset: .55 }, { opacity: 0 }], { duration: e.dur, fill: 'both' });
    else anim(a, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: pk, transform: 'scale(1.04)', offset: .18 }, { opacity: pk * .75, transform: 'scale(1)', offset: .55 }, { opacity: 0, transform: 'scale(.97)' }], { duration: e.dur, fill: 'both' }); }
  if (e.o.sound !== false) playSound(e.level, e.o.snd);
  if (e.calm) { e.dur = 1500 + 250 * e.level; var g = e.glowEl; at(e.dur - 500, function () { e.nodes.forEach(function (n) { n.style.transition = 'opacity .45s'; n.style.opacity = 0; }); }); }
  e.hard = setTimeout(function () { finish(e); }, e.dur + 700);
  at(e.dur + 350, function () { finish(e); }); tick();
}
function finish(e) {
  var i = fx.indexOf(e); if (i < 0) return; fx.splice(i, 1); clearTimeout(e.hard);
  e.nodes.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); }); if (e.cv && e.cv.parentNode) e.cv.parentNode.removeChild(e.cv);
  if (e.target && e.target.__ahHeat === e) { e.target.__ahHeat = null; e.target.classList.remove('ah-lit'); }
  if (e.done) e.done();
  clearTimeout(idleT); if (!fx.length) idleT = setTimeout(releaseGL, 25000);
}
/* the small sprite lick: marks, chips, the meter pill. level 1 one flame, 2 three flames and embers. */
function spriteLick(target, level, o) {
  o = o || {}; var host = o.host || layer(), r = relRect(target, host), n = [1, 3, 5, 7][level - 1], h = (o.h || [46, 62, 84, 100][level - 1]) * (o.k || 1), z = o.z != null ? o.z : 6, pts = [], i;
  var cx = r.x + r.w / 2, base = r.y + (o.rootY != null ? o.rootY : .55) * r.h;
  var mid = (n - 1) / 2, sp = n > 1 ? h * .17 : 0; for (i = 0; i < n; i++) { var dm = Math.abs(i - mid); pts.push({ x: cx + (i - mid) * sp, y: base + 2 - dm * 1.5, h: h * (n > 1 ? 1 - .22 * dm / Math.max(1, mid) : 1) * (.94 + .12 * ((i * 37) % 5) / 4), delay: n === 1 ? 0 : 35 * dm + (i % 2) * 25, flip: i % 2 === 1 }); }
  var box = { x: cx - (n * sp / 2 + h * .75), y: base - h * 1.5, w: n * sp + h * 1.5, h: h * 1.7 };
  var hold = o.hold || [520, 750, 900, 1000][level - 1], e = { level: level, mode: 'lick', nodes: [], o: o, calm: calmOn(), P: { l: box.x, t: box.y, w: box.w, h: box.h }, dur: hold + 420, host: host, t0: heat.now() };
  var gw = h * 1.7 + n * h * .22, gl_ = D.createElement('div'); gl_.className = 'ah-hglow'; gl_.style.cssText = 'position:absolute;pointer-events:none;left:' + (cx - gw / 2) + 'px;top:' + (base - h * .8) + 'px;width:' + gw + 'px;height:' + (h * 1.1) + 'px;z-index:' + (z - 1) + ';background:radial-gradient(ellipse at 50% 70%,rgba(216,59,77,' + (level >= 2 ? .5 : .38) + '),rgba(140,18,40,.2) 46%,rgba(140,18,40,0) 72%);opacity:0';
  host.appendChild(gl_); e.nodes.push(gl_); e.glowEl = gl_;
  if (o.back) { /* over a light picture (the phone) the flame needs a dark ember backing to read as fire */
    var bw = (n * h * .17 + h * 1.3), bk = D.createElement('div'); bk.className = 'ah-hback'; bk.style.cssText = 'position:absolute;pointer-events:none;left:' + (cx - bw / 2) + 'px;top:' + (base - h * 1.12) + 'px;width:' + bw + 'px;height:' + (h * 1.4) + 'px;z-index:' + (z - 2) + ';border-radius:50%;background:radial-gradient(closest-side,rgba(18,4,9,.92),rgba(30,6,12,.6) 55%,rgba(30,6,12,0) 100%);opacity:0';
    host.appendChild(bk); e.nodes.push(bk); anim(bk, [{ opacity: 0 }, { opacity: 1, offset: .22 }, { opacity: .85, offset: .7 }, { opacity: 0 }], { duration: e.dur, fill: 'both' }); }
  fx.push(e); e.hard = setTimeout(function () { finish(e); }, e.dur + 900);
  var rest = restMake(host, box, pts, { life: { up: 190, hold: hold, down: 300, maxDelay: 160 }, z: z, avoid: o.avoid, embers: (o.embers != null ? o.embers : level >= 2) ? 120 : 0 });
  if (o.embers != null ? o.embers : level >= 2) { for (i = 0; i < [4, 6, 11, 18][level - 1]; i++) rest.em.p.push({ x: box.w / 2 + rnd(-n * h * .16, n * h * .16), y: box.h - 20, t0: performance.now() + 150 + i * 90, vx: rnd(-14, 14), vy: -rnd(36, 74), life: rnd(700, 1200) }); }
  if (calmOn()) anim(gl_, [{ opacity: 0 }, { opacity: .85, offset: .2 }, { opacity: .85, offset: .75 }, { opacity: 0 }], { duration: 1500, fill: 'both' });
  else anim(gl_, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(1.04)', offset: .2 }, { opacity: .7, transform: 'scale(1)', offset: .6 }, { opacity: 0 }], { duration: e.dur, fill: 'both' });
  if (o.sound !== false) playSound(level, o.snd);
  at(e.dur + 300, function () { finish(e); });
  return e;
}

/* ======================================================================== public: pop, ignite, douse */
heat.pop = function (target, level, opts) {
  opts = opts || {}; level = clamp(Math.round(level || 1), 1, 4);
  return new Promise(function (res) {
    if (D.hidden) return res();
    var small = target && target.nodeType ? target.getBoundingClientRect().height <= 64 : (target.h || 0) <= 64;
    var e;
    if (opts.engine === 'sprite' || (!opts.engine && level <= 2 && small && !opts.mode)) { e = spriteLick(target, level, opts); }
    else { e = build(target, level, opts); start(e); }
    e.done = res;
  });
};
heat.ignite = function (target, opts) {
  opts = opts || {}; var level = opts.level || 1;
  if (target.__ahHeat) finish(target.__ahHeat);
  var e = build(target, level, opts); e.loop = true; e.target = target; target.__ahHeat = e; target.classList.add('ah-lit'); e.dur = 1e9;
  fx.push(e); embersFor(e); if (e.glowEl) anim(e.glowEl, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 320, fill: 'forwards' });
  if (e.o.sound !== false) playSound(level, e.o.snd);
  e.hard = setTimeout(function () { finish(e); }, opts.maxMs || 60000); tick();
  return { douse: function () { return heat.douse(target); } };
};
heat.douse = function (target) {
  return new Promise(function (res) {
    var e = target.__ahHeat; if (!e) return res(); if (e.state === 'out') return; e.state = 'out'; e.outT0 = heat.now(); e.outG = e.grow; target.classList.remove('ah-lit'); e.done = res;
    if (e.glowEl) anim(e.glowEl, [{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: 'forwards' });
    playSound(1, 'hiss'); at(560, function () { finish(e); }); tick();
  });
};
heat.clear = function () { fx.slice().forEach(finish); rests.slice().forEach(function (r) { if (r.life) killRest(r); }); sched.length = 0; tracked.length = 0; D.querySelectorAll('.ah-he,.ah-hcv,.ah-hglow,.ah-hmark,.ah-hline,.ah-hc[data-life]').forEach(function (n) { n.remove(); }); };

/* ======================================================================== the loop */
function ease(x) { x = clamp(x, 0, 1); var c = .7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
function update(e, now) {
  var age = now - e.t0, rise = ease(age / (e.mode === 'frame' ? 420 : 300)), k;
  if (e.loop) { if (e.state === 'out') { k = clamp((now - e.outT0) / 450, 0, 1); e.grow = e.outG * (1 - k * .85); e.alpha = 1 - k; } else { e.grow = rise * (.94 + .06 * Math.sin(age / 190)); e.alpha = 1; } }
  else { k = clamp((age - e.dur * .5) / (e.dur * .5), 0, 1); e.grow = rise * (1 - .55 * k); e.alpha = 1 - k * k * (3 - 2 * k); }
}
function draw(e, now) {
  update(e, now);
  if (e.sprites) { var S = e.sprites, ctx = S.ctx, t = now - e.t0; ctx.clearRect(0, 0, e.cv.width, e.cv.height); if (!atlas.ready) return;
    var life = e.loop ? 1 : t < 260 ? t / 260 : t > e.dur * .55 ? 1 - clamp((t - e.dur * .55) / (e.dur * .45), 0, 1) : 1;
    S.flames.forEach(function (f, i) { var tt = t - f.d; if (tt < 0) return; var kk = easeOut(tt / 240) * life; if (kk <= 0) return; flameAt(ctx, S.d, f.x, f.y != null ? f.y : S.P.h, f.h * (.3 + .7 * kk), now + i * 40, f.ph, Math.min(1, kk * 1.5)); }); if (e.o.avoid) maskOut(ctx, e.P, e.host, e.cv.width, e.cv.height); return; }
  if (!e.ctx || !gl) return;
  sizeGL(e.pw, e.ph); gl.viewport(0, 0, e.pw, e.ph); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(U.uSize, e.pw, e.ph); gl.uniform1f(U.uT, (now - e.t0) / 1000 + e.seed); gl.uniform1f(U.uGrow, e.grow); gl.uniform1f(U.uAlpha, e.alpha * (e.o.alpha == null ? 1 : e.o.alpha));
  gl.uniform1f(U.uSeed, e.seed); gl.uniform1f(U.uMode, e.mode === 'lick' ? 1 : e.mode === 'bed' ? 0 : e.mode === 'edges' ? 3 : 2); gl.uniform1f(U.uBot, e.o.bot ? e.o.bot(now - e.t0) : 1); gl.uniform1f(U.uEw, typeof e.o.ew === 'function' ? e.o.ew(now - e.t0) : (e.o.ew || .2)); gl.uniform1f(U.uInv, e.o.inv != null ? e.o.inv : heat.inv); gl.uniform1f(U.uHeat, e.mode === 'frame' || e.mode === 'edges' ? .82 : LV[e.level - 1]);
  gl.uniform1f(U.uCell, e.cell); gl.uniform1f(U.uCols, e.cols); gl.uniform1f(U.uFade, e.mode === 'bed' && e.o.width ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  e.ctx.clearRect(0, 0, e.pw, e.ph); e.ctx.drawImage(glc, 0, glc.height - e.ph, e.pw, e.ph, 0, 0, e.pw, e.ph);
  if (e.o.avoid) maskOut(e.ctx, e.P, e.host, e.pw, e.ph);
}
function frame(now, ts) {
  var t0 = performance.now(), live = 0;
  for (var i = fx.length - 1; i >= 0; i--) { var e = fx[i]; if (e.ctx || e.sprites) { draw(e, now); live++; } else if (e.loop) update(e, now); }
  if (heat.record) { heat.stats.cpu.push(performance.now() - t0); if (lastTs) heat.stats.dt.push(ts - lastTs); lastTs = ts; }
  return live;
}
function tick() { if (manual != null || raf || D.hidden) return; raf = requestAnimationFrame(loop); }
function loop(ts) { raf = 0; var live = frame(performance.now(), ts); if (live) raf = requestAnimationFrame(loop); else lastTs = 0; }
D.addEventListener('visibilitychange', function () {
  if (D.hidden) { try { heat.clear(); } catch (_) {} fx.slice().forEach(function (e) { if (!e.loop) finish(e); }); rests.slice().forEach(function (r) { if (r.life) killRest(r); }); D.querySelectorAll('.ah-hline').forEach(function (n) { n.remove(); }); }
  else { tick(); restKick(); }
});
heat._manual = function (on) { manual = on ? 0 : null; mNow = 0; };
heat._step = function (ms) { mNow = ms; var s = sched.filter(function (x) { return x[0] <= ms; }); sched = sched.filter(function (x) { return x[0] > ms; }); s.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (x) { x[1](); }); frame(ms, ms); tracked.forEach(function (a) { try { a.currentTime = Math.max(0, ms - a.__t0); } catch (_) {} }); };
heat.warm = function () {
  loadAtlas();
  if (!calmOn() && ensureGL()) { sizeGL(8, 8); gl.viewport(0, 0, 8, 8); gl.uniform2f(U.uSize, 8, 8); gl.uniform1f(U.uCell, 8); gl.uniform1f(U.uCols, 3); gl.drawArrays(gl.TRIANGLES, 0, 3); if (gl.finish) gl.finish(); clearTimeout(idleT); idleT = setTimeout(releaseGL, 25000); }
};

/* ======================================================================== a short word (outside the castle only) */
/* words are never put on top of words: the spot is chosen among free ones when it shows, and watched while it lives */
function ownText(el) { for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(n.nodeValue)) return true; return false; }
function shown(el) { for (var q = el, k = 0; q && q !== D.body && k < 8; q = q.parentElement, k++) { var cs = getComputedStyle(q); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < .12) return false; } return true; }
/* is there anything to read (words, or a small picture such as a face) under this box? sampled with hit tests: cheap and exact about what is on screen now */
function hits(rc, pad) {
  var x0 = rc.l - pad, y0 = rc.t - pad, x1 = rc.r + pad, y1 = rc.b + pad, nx = Math.ceil((x1 - x0) / 14) + 1, ny = Math.ceil((y1 - y0) / 8) + 1, i, j, k, st, el;
  for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
    var x = Math.min(x1, x0 + i * 14), y = Math.min(y1, y0 + j * 8); if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
    st = D.elementsFromPoint(x, y); heat.hitCalls = (heat.hitCalls || 0) + 1;
    for (k = 0, el = null; k < st.length && k < 4; k++) { el = st[k]; if (el.closest('#ah-heat')) { el = null; continue; }
      if (el.closest('button,[role=button],a[href],input,textarea') && shown(el)) return true;
      if (el.tagName === 'IMG') { var r = el.getBoundingClientRect(); if (r.width >= 24 && r.width <= 260 && !el.closest('[aria-hidden="true"]') && shown(el)) return true; continue; }
      if (ownText(el) && !el.closest('[aria-hidden="true"],.ahs-tip') && shown(el)) return true; }
  }
  return false;
}
function caption(text, x, y, o) {
  o = o || {}; if (D.hidden) return null; var host = layer(), d = D.createElement('div'); d.className = 'ah-hline' + (o.big ? ' ah-hbig' : '') + (o.chip ? ' ah-hchip' : ''); d.textContent = text; d.setAttribute('aria-hidden', 'true');
  d.style.left = x + 'px'; d.style.top = y + 'px'; host.appendChild(d);
  var w = d.offsetWidth, hh = d.offsetHeight, HR = host.getBoundingClientRect(), H = HR.width, HH = HR.height;
  var lx = o.left ? clamp(x, 8, H - w - 8) : clamp(x - w / 2, 8, H - w - 8), best = null, offs = o.fixed ? [0] : o.wide ? [0, 24, -24, 48, -48, 72, -72, 100, -100, 130, -130, 170, -170, 220, -220, 280, -280, 340, -340, 400, -400] : [0, -24, 24, -48, 48, -72, 72, -100, 100, -130, 130, -170, 170, -220, 220];
  var tm0 = performance.now(), calls0 = heat.hitCalls || 0;
  for (var i = 0; i < offs.length; i++) { var ty = y + offs[i]; if (ty < 6 || ty + hh > HH - 6) continue; var rc = { l: HR.left + lx, t: HR.top + ty, r: HR.left + lx + w, b: HR.top + ty + hh };
    if (!hits(rc, 4) && freeBox(host, { l: lx, t: ty, w: w, h: hh }, 2)) { best = ty; break; } }
  heat.stats.cap = heat.stats.cap || []; heat.stats.cap.push([Math.round(performance.now() - tm0), (heat.hitCalls || 0) - calls0]);
  if (best == null) { d.remove(); heat.skipped = (heat.skipped || 0) + 1; return null; }
  d.style.left = lx + 'px'; d.style.top = best + 'px'; d.__rc = { l: HR.left + lx, t: HR.top + best, r: HR.left + lx + w, b: HR.top + best + hh };
  var ms = o.ms || 1700, calm = calmOn();
  if (calm) anim(d, [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: ms, fill: 'both' });
  else anim(d, [{ opacity: 0, transform: 'translateY(8px) scale(.96)' }, { opacity: 1, transform: 'translateY(0) scale(1)', offset: .16 }, { opacity: 1, transform: 'translateY(-3px)', offset: .78 }, { opacity: 0, transform: 'translateY(-6px)' }], { duration: ms, easing: 'ease-out', fill: 'both' });
  var gone = false, drop = function () { if (gone) return; gone = true; if (d.parentNode) d.parentNode.removeChild(d); };
  setTimeout(drop, ms + 120); at(ms + 150, drop);
  /* watch: if words arrive under it (a card flips, a list opens), it goes at once */
  var tk = 0, watch = function () { if (gone || !d.isConnected) return; tk++; if (hits(d.__rc, 2)) { try { d.animate([{ opacity: +getComputedStyle(d).opacity }, { opacity: 0 }], { duration: 110, fill: 'forwards' }); } catch (e) {} heat.cut = (heat.cut || 0) + 1; setTimeout(drop, 130); at(140, drop); return; } if (tk * 60 < ms) { if (manual == null) setTimeout(watch, 60); else at(60, watch); } };
  if (manual == null) setTimeout(watch, 60); else at(60, watch); return d;
}

/* ======================================================================== the moments */
var done = new WeakMap(), stamp = {};
function once(el, key) { var m = done.get(el); if (!m) { m = {}; done.set(el, m); } if (m[key]) return false; m[key] = 1; return true; }
function gate(key, ms) { var t = performance.now(); if (stamp[key] && t - stamp[key] < ms) return false; stamp[key] = t; return true; }
function note(m, lv, extra) { heat.counts[m] = (heat.counts[m] || 0) + 1; var r = { m: m, lv: lv, t: Math.round(performance.timeOrigin + performance.now()) }; if (extra) for (var k in extra) r[k] = extra[k]; heat.log.push(r); }
function marksOf(s) { return (String(s || '').match(/X/g) || []).length; }
function inView(el) { var r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; }

/* ---- the marks at rest: flames that live on the X marks of the Stakes ladder and its index strip (only the ones on screen) ---- */
var IO = ('IntersectionObserver' in W) ? new IntersectionObserver(function (es) { es.forEach(function (en) { var r = en.target.__ahRest; if (!r) return; if (en.isIntersecting && r.spec) layoutRest(r); var was = r.vis; r.vis = en.isIntersecting && !r.still; if (r.vis && !was) restKick(); if (!r.vis && !r.still && r.ctx) r.ctx.clearRect(0, 0, r.cv.width, r.cv.height); }); }, { rootMargin: '40px' }) : null;
function layoutRest(r) {
  /* positions are read when the mark is on screen (the ladder is built while its panel is still hidden) */
  var s = r.spec, el = s.el, base = el.getBoundingClientRect(); if (!base.width || !el.offsetWidth) return false; var pts = [], k, sc = base.width / el.offsetWidth || 1, ow = el.offsetWidth, oh = el.offsetHeight;
  if (s.kind === 'rung') {
    var svgs = el.querySelectorAll('.sk-x'), hgt = [0, 19, 29, 38][s.n - 1], hh = hgt * 2.4 + (s.n === 4 ? 26 : 0);
    svgs.forEach(function (g, i) { if (s.n === 2 && i !== 1) return; var sr = g.getBoundingClientRect(); pts.push({ x: (sr.left - base.left + sr.width / 2) / sc, y: (sr.top - base.top + sr.height * .4) / sc, h: hgt, ts: i * 130 }); });
    r.box = { x: -6, y: -hh + oh * .5, w: ow + 12, h: hh };
  } else {
    var w = ow, hg = 11 + s.n; for (k = 0; k < s.n; k++) pts.push({ x: w / 2 + (k - (s.n - 1) / 2) * 9.5, y: oh * .5 - 1, h: hg, ts: k * 150 });
    r.box = { x: 0, y: 0, w: w, h: oh };
  }
  var c = r.cv, b = r.box, d = r.d; c.style.left = b.x + 'px'; c.style.top = b.y + 'px'; c.style.width = b.w + 'px'; c.style.height = b.h + 'px'; c.width = Math.ceil(b.w * d); c.height = Math.ceil(b.h * d);
  r.fl = pts.map(function (p, i) { return { x: p.x - b.x, y: p.y - b.y, h: p.h, ph: (i * 7 + 3) % 24, ts: p.ts }; }); r.laid = true;
  if (calmOn() && atlas.ready) { r.ctx.clearRect(0, 0, c.width, c.height); r.fl.forEach(function (f, i) { flameAt(r.ctx, d, f.x, f.y, f.h, 400, 3 + i, 1); }); }
  return true;
}
function restMarks(ladder) {
  if (!once(ladder, 'rest')) return; loadAtlas(); var idx = ladder.parentNode && ladder.parentNode.querySelector('.sk-idx');
  var reg = function (host, el, spec, embers) {
    var r = restMake(host, { x: 0, y: 0, w: 4, h: 4 }, [], { z: spec.kind === 'rung' ? 4 : 1, embers: embers });
    r.cv.className += ' ah-rest'; r.spec = spec; r.still = calmOn(); r.vis = false; el.__ahRest = r; r.free = false;
    if (IO) IO.observe(el); else { layoutRest(r); r.vis = true; restKick(); }
  };
  ladder.querySelectorAll('.sk-rung').forEach(function (rung) {
    var n = +rung.dataset.n, xs = rung.querySelector('.sk-marks .sk-xs'); if (!xs) return;
    rung.classList.add('ah-hot', 'ah-hot' + n);
    if (n === 4 && !rung.querySelector('.ah-edge')) { var ed = D.createElement('i'); ed.className = 'ah-edge'; ed.setAttribute('aria-hidden', 'true'); rung.appendChild(ed); }
    if (n < 2) return; reg(xs, rung, { kind: 'rung', n: n, el: xs }, n === 4 ? 520 : 0);
  });
  if (idx) idx.querySelectorAll('button').forEach(function (b) { var n = +b.dataset.jump; if (n < 2) return; reg(b, b, { kind: 'idx', n: n, el: b }, 0); });
}

/* ---- Stakes (the one-page checkpoint: the card, the row of four levels, "I agree to X", then "Name one favor") ----
   Every flame here is rooted OUTSIDE the words: on the card's picture above its text, in the band above the title, along the two side edges of the screen.
   And every one carries avoid:true, so wherever a line, a button or the sound button is, the fire is cut away and burns around it (see needZones). */
function cardZone() {
  var card = D.querySelector('.sk-scene .sk-card'); if (!card) return null; var info = card.querySelector('.sk-info'), cr = card.getBoundingClientRect(); if (!cr.height) return null;
  var base = info ? info.getBoundingClientRect().top + 14 : cr.bottom - 40, top = cr.top + 3;
  return { x: cr.left + 6, y: top, w: cr.width - 12, h: Math.max(0, base - top) };
}
/* the band above the first block of words (title) on the page: the screen's crown. null when it is too thin to hold a flame */
function crownZone() {
  var HR = layer().getBoundingClientRect(), zs = needZones(4), top = 1e9, i;
  for (i = 0; i < zs.length; i++) { var z = zs[i]; if (z.r - z.l > HR.width * .25 && z.t > HR.top + 20 && z.t < top) top = z.t; }
  if (top > HR.top + HR.height * .5) return null; var h = top - HR.top; return h >= 26 ? { x: HR.left + 6, y: HR.top, w: HR.width - 12, h: h } : null;
}
var SK_DUR = [900, 1250, 1500, 1700];
function stakesFire(n, o) {
  o = o || {}; var Lr = layer().getBoundingClientRect(), z = o.card === false ? null : cardZone(), cw = crownZone(), calm = calmOn(), first = true, sd = function () { var r = first && o.sound !== false; first = false; return r; };
  function bed(zn, lv, k) { if (!zn || zn.h < 20) return; var h = Math.min(zn.h + 6, k.max || 260);
    heat.pop({ x: zn.x, y: zn.y + zn.h - 2, w: zn.w, h: 0 }, lv, { mode: 'bed', width: zn.w, height: h, rootY: 0, avoid: true, glowA: k.glowA == null ? .6 : k.glowA, alpha: k.alpha || .95, duration: k.dur || SK_DUR[lv - 1], emberK: k.emberK, sound: sd() }); }
  function sprites(zn, lv, hh) { if (!zn || zn.h < 22) return; heat.pop({ x: zn.x + zn.w / 2, y: zn.y + zn.h - 2, w: 0, h: 0 }, lv, { engine: 'sprite', h: Math.min(hh, zn.h + 4), rootY: 0, avoid: true, sound: sd() }); }
  if (n <= 2) { var zn = z || cw; if (!zn && !calm) return; if (zn) sprites(zn, n, n === 1 ? 58 : 84); if (n === 2 && cw && z) sprites(cw, 1, 46); return; }
  if (n === 3) { bed(z, 3, {}); bed(cw, 3, { max: 110, glowA: .4 }); }
  else bed(z, 4, { max: 200 }), bed(cw, 4, { max: 130, glowA: .5 });
  heat.pop({ x: Lr.left, y: Lr.top, w: Lr.width, h: Lr.height }, n === 4 ? 4 : 3, { mode: 'edges', pad: 0, ew: n === 4 ? .13 : .1, duration: SK_DUR[n - 1], glowA: n === 4 ? 1 : .8, gw: 9, gb: 0, avoid: true, alpha: 1, sound: sd() });
}
/* ---- Stakes: a level is tapped (the card changes under the tap; the fire is read after it has) ---- */
var CAP_PICK = ['A warm start.', 'Warmer.', 'Well. Look at you.', 'Oh, we are doing this.'];
function stakesPick(rung) {
  var n = +rung.dataset.n; if (!n || rung.getAttribute('aria-pressed') === 'true' || !gate('pick', 250)) return; note('stakes-pick', n);
  setTimeout(function () { if (D.hidden || !rung.isConnected) return; stakesFire(n, {});
    var zn = cardZone(), Lr = layer().getBoundingClientRect(); if (zn && zn.h > 30) caption(CAP_PICK[n - 1], zn.x + zn.w / 2 - Lr.left, zn.y + zn.h * .42 - Lr.top, { big: n >= 3, ms: n >= 4 ? 950 : 1250 }); }, 60);
}
/* ---- Stakes: "I agree to X" (the page then turns to the favor) ---- */
var CAP_AGREE = ['Agreed.', 'Agreed.', 'Agreed. Hot.', 'The room just caught.'];
function agreed(btn) {
  if (btn.disabled || !gate('agree', 800)) return; var n = marksOf((btn.textContent || '').replace(/^I agree to/, '')) || 1; note('stakes-agree', n);
  /* calm: the page turns at once and the still marks are placed once, so they wait for the favor screen */
  if (calmOn()) setTimeout(function () { stakesFire(n, {}); }, 220); else stakesFire(n, {});
  var Lr = layer().getBoundingClientRect(); setTimeout(function () { caption(CAP_AGREE[n - 1], Lr.width / 2, Lr.height * .5, { big: n >= 3, ms: 1500, wide: true }); }, calmOn() ? 100 : 950);
}
/* ---- Stakes: favor chips and the sealed favor ---- */
function chip(c) {
  if (c.classList.contains('sk-locked') || c.getAttribute('aria-disabled') === 'true') { if (gate('chiplock', 400)) { note('stakes-chip-locked', 0); playSound(1, 'hiss'); } return; } if (!gate('chip', 250)) return;
  var n = +c.dataset.lv || 1; note('stakes-chip', n);
  /* a small flame rooted on the chip's top edge: it rises into the gap above the row and never over the mark itself */
  var r = c.getBoundingClientRect(); heat.pop({ x: r.left + r.width / 2, y: r.top - 1, w: 0, h: 0 }, Math.min(n, 2), { engine: 'sprite', h: 22 + 5 * n, rootY: 0, avoid: true, hold: 420, sound: n >= 2, embers: n >= 2 });
}
var CAP_SEAL = ['Sealed. Sweet.', 'Sealed. Noted.', 'Sealed. Hot.', 'She wrote that down.'];
function favorSealed(d) {
  if (!once(d, 'seal')) return; var n = marksOf((d.querySelector('small') || {}).textContent) || 1, host = layer(), Lr = host.getBoundingClientRect();
  note('stakes-seal', n);
  var st = D.querySelector('.sk-scene'); if (!st) st = D;
  /* calm: the still marks are placed once, so they wait until the sealed card has finished fading in (words at opacity < .12 are invisible to needZones and the marks would land on them) */
  function go() { stakesFire(n, { card: false }); setTimeout(function () { caption(CAP_SEAL[n - 1], Lr.width / 2, Lr.height * .5, { big: n >= 3, ms: 1500, wide: true }); }, calmOn() ? 100 : 300); }
  if (!calmOn()) { go(); return; }
  var sd = D.querySelector('.sk-sealed') || d, t0 = performance.now();
  (function wait() {
    if (D.hidden || !d.isConnected) return;
    var fading = false; try { sd.getAnimations({ subtree: true }).forEach(function (a) { if (a.playState === 'running' || a.playState === 'pending') fading = true; }); } catch (e) {}
    if ((fading || !shown(sd)) && performance.now() - t0 < 900) { setTimeout(wait, 40); return; }
    zc.t = -1e9; go();
  })();
}
/* ---- Stakes intro: the gilt line ---- */
function introGild(p) {
  if (!once(p, 'gild')) return;
  setTimeout(function () {
    if (!p.isConnected || D.hidden) return; var rg = D.createRange(); rg.selectNodeContents(p); var rs = rg.getClientRects(); if (!rs.length) return; var last = rs[rs.length - 1];
    note('stakes-intro', 1); var host = layer(), Lr = host.getBoundingClientRect(), nodes = [];
    for (var i = 0; i < rs.length; i++) { var r = rs[i], g = D.createElement('div'); g.className = 'ah-hglow'; g.style.cssText = 'position:absolute;pointer-events:none;border-radius:10px;z-index:4;left:' + (r.left - Lr.left - 6) + 'px;top:' + (r.top - Lr.top) + 'px;width:' + (r.width + 12) + 'px;height:' + r.height + 'px;box-shadow:0 7px 16px -2px rgba(216,59,77,.75),0 0 22px rgba(224,193,127,.35);opacity:0'; host.appendChild(g); nodes.push(g);
      anim(g, [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: .8, offset: .6 }, { opacity: 0 }], { duration: calmOn() ? 1600 : 1500, fill: 'both' }); }
    setTimeout(function () { nodes.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); }); }, 1700);
    /* the small flame burns on the card's picture, above the words, at the right: never at the end of the line it is announcing */
    var zn = cardZone(), cx = zn && zn.h > 30 ? zn.x + zn.w * .82 : null;
    if (cx != null) { heat.pop({ x: cx, y: zn.y + zn.h - 2, w: 0, h: 0 }, 1, { engine: 'sprite', h: Math.min(44, zn.h), rootY: 0, avoid: true, embers: true });
      caption('How far, though?', cx - Lr.left, zn.y + zn.h * .35 - Lr.top, { ms: 1700 }); }
  }, calmOn() ? 400 : 1300);
}

/* ---- the spice meter ---- */
heat.riseHook = function (info) { if (window.ahSpice && window.ahSpice.__spiceUp) return; /*ahspiceup*/
  var d = info.delta, lv = d >= 1.5 ? 3 : d >= 1 ? 2 : 1; if (info.to >= 4) lv = Math.min(4, lv + 1);
  var pill = info.el || D.querySelector('#ah-spice .ahs-b'); if (!pill || !pill.isConnected) return;
  note('meter-rise', lv, { from: info.from, to: info.to, via: info.via });
  var host = layer(), HR = host.getBoundingClientRect(), pr = pill.getBoundingClientRect(), phone = D.getElementById('phone'), pv = phone && phone.isConnected && phone.getBoundingClientRect(), up = !!(pv && pv.height > 200 && pv.width > 150 && pr.top >= pv.top - 2 && pr.bottom <= pv.bottom);
  shake(lv, up ? phone : null);
  var calm = calmOn();
  setTimeout(function () {
    if (D.hidden || !pill.isConnected) return;
    if (lv <= 1) heat.pop(pill, 1, { engine: 'sprite', rootY: .5, h: 60 });
    else heat.pop(pill, lv, { mode: 'bed', width: Math.max(pr.width, 70) * [0, 1.15, 1.4, 1.6][lv - 1], height: [0, 84, 118, 140][lv - 1], rootY: .8, glowA: .55, alpha: 1, emberK: lv >= 3 ? 1.3 : 1 });
    if (lv >= 3 && up) heat.pop(phone, 4, { mode: 'edges', pad: 18, ew: .1, duration: 1250, glowA: .5, gw: 7, gb: .06, alpha: .95, sound: false });
    if (lv >= 2) caption(lv === 2 ? 'Honest. Hot.' : lv === 3 ? 'Now we\u2019re talking.' : 'Oh, you are dangerous.', (up ? pv.left + pv.width / 2 : pr.left + pr.width / 2) - HR.left, (up ? pv.top + pv.height * .6 : pr.bottom + 12) - HR.top, { chip: up, big: lv >= 3, ms: 1350, wide: true });
  }, calm ? 0 : 110);
};
/* the shake that comes before the flame (the spiceup pass, when present, owns it and this stays out) */
function shake(lv, phone) {
  if (calmOn() || D.hidden || manual != null) return; if (W.ahSpice && W.ahSpice.__spiceUp) return;
  var amp = [3, 5, 7, 9][lv - 1], ms = [170, 200, 230, 260][lv - 1], els = phone ? [phone, D.getElementById('ah-spice')] : [stageEl()];
  note('meter-shake', lv);
  els.forEach(function (el) { if (!el || !el.animate) return;
    try { el.animate([{ translate: '0 0' }, { translate: (-amp) + 'px ' + (amp * .4) + 'px', offset: .12 }, { translate: (amp * .8) + 'px ' + (-amp * .5) + 'px', offset: .3 }, { translate: (-amp * .5) + 'px 0px', offset: .5 }, { translate: (amp * .25) + 'px 0px', offset: .74 }, { translate: '0 0' }], { duration: ms, easing: 'linear' }); } catch (e) {} });
}
var inRise = 0;
function wrapMeter(S) {
  if (!S || S.__ahHeat) return; S.__ahHeat = 1;
  var raise = S.raise, sealed = S.sealed, reset = S.reset;
  S.raise = function (n) {
    var from = S.level || 0, wasShown = S.shown, r = raise.apply(this, arguments), to = S.level || 0;
    if (to > from) { var via = inRise ? 'sealed' : 'raise'; var go = function () { try { heat.riseHook({ from: from, to: to, delta: to - from, via: via, first: !wasShown, el: D.querySelector('#ah-spice .ahs-b') }); } catch (e) {} };
      /* fx M6 sends an ember to the pill (650 ms): the flame fires on the landing */
      var wait = W.AHMO && !calmOn() ? 620 : 320; if (calmOn()) wait = 200; setTimeout(go, wait); }
    return r; };
  S.sealed = function (w) {
    if (w && w.heat >= 1) { var card = D.querySelector('.ah-sealed') || D.querySelector('.ah-hand'); if (card && once(card, 'wish')) { var lv = clamp(Math.round(w.heat), 1, 4); note('wish-sealed', lv, { id: w.id }); wish(card, lv); } }
    inRise++; try { return sealed.apply(this, arguments); } finally { inRise--; } };
  S.reset = function () { var r = reset.apply(this, arguments); try { heat.reset(); } catch (e) {} return r; };
}
var CAP_WISH = ['', '', 'Well, hello.', 'Oh. She dared.'];
function wish(card, lv) {
  /* the sealed wish: the fire is rooted on the card's bottom edge and cut away wherever the wish is written */
  var host = layer(), Lr = host.getBoundingClientRect(), vr = visRect(card), r = { x: vr.x, y: vr.y, w: vr.w, h: vr.h };
  if (lv <= 2) heat.pop({ x: r.x + r.w / 2, y: r.y + r.h, w: 0, h: 0 }, lv, { engine: 'sprite', h: lv === 1 ? 52 : 72, rootY: 0, avoid: true });
  else if (lv === 3) heat.pop({ x: r.x, y: r.y + r.h, w: r.w, h: 0 }, 3, { mode: 'bed', width: r.w, height: 170, rootY: 0, glowA: .75, alpha: .9, avoid: true });
  else heat.pop({ x: Lr.left, y: Lr.top, w: Lr.width, h: Lr.height }, 4, { mode: 'frame', duration: 1700, avoid: true });
  if (CAP_WISH[lv - 1]) caption(CAP_WISH[lv - 1], Lr.width / 2, Math.max(70, r.y - Lr.top - 18), { big: true });
}

/* ---- the Great Hall: the favors beat, and her eyes ---- */
function hallFav(fav) {
  var b = +fav.dataset.b; if (b < 2 || !once(fav, 'b2')) return;
  var n = (function () { var l = fav.querySelectorAll('.ahh-fa .ahh-x.lit').length; return clamp(l || 3, 1, 4); })(), row = fav.querySelector('.ahh-fa .ahh-xs') || fav.querySelector('.ahh-fa');
  if (!row) return; note('hall-favors', n);
  /* her marks row stays readable for the whole effect: the flames on the marks are rooted at each mark's top edge (they rise above the row, never over the X),
     and the bed of levels 3 and 4 burns on the two SIDE edges of the stakes box (never across the rows, and never over the words under them) */
  var host = layer(), pts = [].map.call(fav.querySelectorAll('.ahh-fa .ahh-x.lit'), function (s) { var r = relRect(s, host); return { x: r.x + r.w / 2, y: r.y + r.h * .12, h: 22 + 2 * n }; });
  if (pts.length && !calmOn()) { var fl = restMake(host, { x: pts[0].x - 30, y: pts[0].y - 70, w: pts[pts.length - 1].x - pts[0].x + 60, h: 90 }, pts, { life: { up: 220, hold: 1100, down: 500 }, z: 7, embers: 400, avoid: true }); }
  var box = fav.querySelector('.ahh-frows') || row, q = box.getBoundingClientRect();
  if (n <= 2) heat.pop(row, Math.min(n, 3), { engine: 'sprite', h: 44, rootY: .08, avoid: true });
  else { var pad = Math.max(10, Math.min(34, q.left - 6)); heat.pop({ x: q.left, y: q.top - 78, w: q.width, h: q.height + 78 }, 3, { mode: 'edges', pad: pad, ew: .12, duration: 1100, glowA: .5, gw: 8, gb: 0, alpha: 1, avoid: true }); }
}
function hallLine(btn, i) {
  if (!once(btn, 'eyes')) return; var lv = i < 2 ? 2 : 1; note('hall-yours', lv, { i: i });
  heat.pop(btn, lv, lv === 2 ? { mode: 'lick', width: 130, height: 90, rootY: .5, avoid: true } : { mode: 'lick', width: 96, height: 64, rootY: .5, avoid: true });
}

/* the mask is raised: no words in the castle, only a warm light from below and embers drifting up */
function warmDrift() {
  var host = layer(), calm = calmOn(), HR = host.getBoundingClientRect(), g = mk('ah-hglow', 'inset:0;z-index:4;background:radial-gradient(ellipse at 50% 112%,rgba(216,59,77,.5),rgba(140,18,40,.24) 38%,rgba(140,18,40,0) 72%)', host);
  g.style.opacity = 0; anim(g, [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: .7, offset: .6 }, { opacity: 0 }], { duration: calm ? 1800 : 2100, fill: 'both' });
  at(calm ? 2000 : 2250, function () { if (g.parentNode) g.parentNode.removeChild(g); }); setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g); }, calm ? 2200 : 2400);
  if (calm) return; playSound(1);
  for (var i = 0; i < 15; i++) { var sz = rnd(2, 4.2), x = rnd(.08, .92) * HR.width, em = D.createElement('span'); em.className = 'ah-he';
    em.style.cssText = 'position:absolute;pointer-events:none;border-radius:50%;left:' + x + 'px;top:' + (HR.height - 6) + 'px;width:' + sz + 'px;height:' + sz + 'px;z-index:6;background:#f5dfac;box-shadow:0 0 ' + (sz * 2.2) + 'px ' + (sz * .6) + 'px rgba(224,193,127,.75);opacity:0'; host.appendChild(em);
    var rise = rnd(.25, .6) * HR.height, dx = rnd(-26, 26), dur = rnd(1100, 1700), dl = rnd(0, 450);
    anim(em, [{ transform: 'translate(0,0) scale(1)', opacity: 0 }, { transform: 'translate(' + dx * .3 + 'px,' + -rise * .2 + 'px) scale(1)', opacity: 1, offset: .15 }, { transform: 'translate(' + dx + 'px,' + -rise * .7 + 'px) scale(.7)', opacity: .8, offset: .65 }, { transform: 'translate(' + dx * 1.3 + 'px,' + -rise + 'px) scale(.2)', opacity: 0 }], { duration: dur, delay: dl, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' });
    (function (em) { at(dl + dur + 100, function () { if (em.parentNode) em.parentNode.removeChild(em); }); setTimeout(function () { if (em.parentNode) em.parentNode.removeChild(em); }, dl + dur + 250); })(em); }
}
/* ---- the dance, and any choice that carries data-heat ---- */
function choiceClick(b) {
  /* the picture cards (class prefix ahq) carry the title in .ahq-cap b and a line of hers in .ahq-cap i: the title is what is matched */
  var cap = b.querySelector && b.querySelector('.ahq-cap b'), t = ((cap ? cap.textContent : b.textContent) || '').replace(/\s+/g, ' ').trim();
  if (b.dataset && b.dataset.heat) { if (!gate('ch', 400)) return; var lv = clamp(+b.dataset.heat || 1, 1, 4); note('choice-bolder', lv); heat.pop(b, lv, lv > 2 ? { mode: 'lick', rootY: .5, width: 160 } : { engine: 'sprite', h: 40 + 14 * lv, rootY: .4, avoid: true }); return; }
  if (/^Open it and read it$/.test(t)) { if (!gate('open', 900)) return; note('choice-open', 2); heat.pop(b, 2, { mode: 'lick', width: 120, height: 84, rootY: .5, avoid: true }); return; }
  if (/\bahr-card-follow\b/.test(b.className || '') || /^Follow him$/.test(t)) { if (!gate('follow', 900)) return; note('reception-follow', 2); heat.pop(b, 2, { mode: 'lick', width: 130, height: 88, rootY: .9, avoid: true }); return; }
  if (/^Raise the mask$/.test(t)) { if (!gate('mask', 1200)) return; note('raise-the-mask', 2); warmDrift(); return; }
  if (t === 'Dance') { if (!gate('dance', 800)) return; note('dance-accept', 2); heat.pop(b, 2, { mode: 'lick', width: 130, height: 90, rootY: .5, avoid: true }); }
  else if (t === 'Talk first' || t === 'Make him ask once more') { if (!gate('coy', 800)) return; note('dance-coy', 1); heat.pop(b, 1, { mode: 'lick', width: 90, height: 60, rootY: .5, avoid: true }); }
}

/* ---- watching the page for the moments (no other module is edited) ---- */
var AO = new MutationObserver(function (recs) {
  for (var i = 0; i < recs.length; i++) { var t = recs[i].target, a = recs[i].attributeName;
    if (a === 'class' && t.classList) {
      if (false) {}
      else if (t.classList.contains('ahh-picked') && t.classList.contains('pick') && t.dataset.i != null) hallLine(t, +t.dataset.i);      /* polish5: the picture-card answer line, same flame as the old pick */
      else if (t.classList.contains('ahh-line') && t.classList.contains('pick')) { var ls = t.parentNode.querySelectorAll('.ahh-line'); hallLine(t, [].indexOf.call(ls, t)); }
      else if (t.classList.contains('ah-sealed')) { /* wish card: handled through ahSpice.sealed, with its level */ }
    } else if (a === 'data-b' && t.classList.contains('ahh-fav')) hallFav(t);
  }
});
/* the 3D silk: one flame when the cloth is leaving, whichever way it was taken off (the button, a tap, or dragged away by hand). Once per silk element. */
var SO = new MutationObserver(function (recs) { for (var i = 0; i < recs.length; i++) silkOff(recs[i].target); });
function silkOff(root) {
  if (!root || !root.classList || !root.classList.contains('off') || !once(root, 'silkoff')) return;
  var b = root.querySelector('.ahs-btn'); if (!b) return;
  if (!gate('silk', 900)) return; note('silk-take-it-off', 2);
  heat.pop(b, 2, { engine: 'sprite', h: 46, rootY: .95, hold: 600 });
}
/* the flat silk (calm mode, or no WebGL): "Take it off" is a plain button in #silk .ask; whatever takes the cloth off (the button, a drag) removes .ask.
   One flame where the button was, once per silk, and gated against the 3D path ('silk' gate) so one silk never burns twice. */
function silkFlat(root) {
  if (!once(root, 'flat')) return; var rect = null, fired = false;
  function remember() { var b = root.querySelector('.ask button'); if (!b || !b.isConnected) return; var r = b.getBoundingClientRect(); if (r.width > 20 && r.height > 10 && r.top > 0 && r.top < innerHeight && +getComputedStyle(b).opacity > .5) rect = { x: r.left + r.width / 2, y: r.top + r.height * .5 }; }
  var iv = setInterval(function () { if (!root.isConnected || fired) { clearInterval(iv); return; } remember(); }, 120);
  var mo = new MutationObserver(function (recs) {
    for (var i = 0; i < recs.length; i++) for (var j = 0; j < recs[i].removedNodes.length; j++) { var x = recs[i].removedNodes[j];
      if (x.nodeType === 1 && x.classList.contains('ask') && !fired) { fired = true; mo.disconnect(); clearInterval(iv);
        if (!gate('silk', 900)) return; note('silk-take-it-off', 2); var at = rect || { x: innerWidth / 2, y: innerHeight * .68 };
        heat.pop({ x: at.x, y: at.y, w: 0, h: 0 }, 2, { engine: 'sprite', h: 54, rootY: 1, hold: 600, avoid: true }); } } });
  mo.observe(root, { childList: true }); setTimeout(remember, 900);
}
function seen(n) {
  if (n.nodeType !== 1) return; var q = n.matches ? n : null, sel;
  var all = [n].concat([].slice.call(n.querySelectorAll ? n.querySelectorAll('.sk-ladder,.sk-gild,.sk-sealed,.ahh-fav,.ahh-hook,#ah-spice,.ahs,#silk') : []));
  for (var i = 0; i < all.length; i++) { var e = all[i], c = e.classList; if (!c) continue;
    if (c.contains('sk-ladder')) { AO.observe(e, { attributes: true, subtree: true, attributeFilter: ['class'] }); setTimeout(function (el) { return function () { if (el.isConnected) restMarks(el); }; }(e), 60); }
    else if (c.contains('sk-gild')) introGild(e);
    else if (c.contains('sk-sealed')) favorSealed(e);
    else if (c.contains('ahh-fav')) { AO.observe(e, { attributes: true, attributeFilter: ['data-b'] }); if (e.dataset.b) hallFav(e); }
    else if (c.contains('ahs')) { SO.observe(e, { attributes: true, attributeFilter: ['class'] }); silkOff(e); }
    else if (c.contains('ahh-hook')) AO.observe(e, { attributes: true, subtree: true, attributeFilter: ['class'] });
    else if (e.id === 'ah-spice') meterRest(e);
    else if (e.id === 'silk') silkFlat(e);
  }
}
/* the meter at rest: its flame glyph and pips get the heat look (CSS) and a small living flame once she has some */
function meterRest(root) { if (!once(root, 'rest')) return; var b = root.querySelector('.ahs-b'); if (b) root.setAttribute('data-heat', '1'); }
var MO = new MutationObserver(function (recs) { for (var i = 0; i < recs.length; i++) { var a = recs[i].addedNodes; for (var j = 0; j < a.length; j++) seen(a[j]); } });
D.addEventListener('click', function (e) {
  var t = e.target; if (!t || !t.closest) return;
  var rg = t.closest('.sk-scene .sk-row .sk-rung'); if (rg) { stakesPick(rg); return; }
  var ag = t.closest('[data-agree]'); if (ag && ag.closest('.sk-scene')) { agreed(ag); return; }
  var ch = t.closest('.sk-chip'); if (ch) { chip(ch); return; }
  var b = t.closest('button'); if (b) choiceClick(b);
}, true);

/* (the silk is watched by its own state, see silkOff: a tap, a drag by hand and the button all end in the same .ahs.off) */
D.addEventListener('pointerdown', function () { if (!gl && !fx.length && !calmOn() && !heat.noGL) { (W.requestIdleCallback || setTimeout)(function () { if (!gl && !fx.length && !D.hidden) heat.warm(); }); } }, true);
heat.reset = function () {
  heat.clear(); heat.log.length = 0; heat.counts = {}; stamp = {}; done = new WeakMap();
  rests.slice().forEach(killRest); rests.length = 0; D.querySelectorAll('.ah-edge').forEach(function (n) { n.remove(); });
  D.querySelectorAll('.ah-hc,.ah-hline').forEach(function (n) { n.remove(); });
};
function boot() {
  layer();
  if (!D.getElementById('ah-hdefs')) { var sv = D.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.id = 'ah-hdefs'; sv.setAttribute('width', '0'); sv.setAttribute('height', '0'); sv.setAttribute('aria-hidden', 'true'); sv.style.cssText = 'position:absolute;width:0;height:0';
    sv.innerHTML = '<defs><linearGradient id="ah-hflame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#8c1228"/><stop offset=".5" stop-color="#d83b4d"/><stop offset=".85" stop-color="#e0c17f"/><stop offset="1" stop-color="#f7f4ef"/></linearGradient></defs>'; D.body.appendChild(sv); } MO.observe(D.body, { childList: true, subtree: true }); seen(D.body);
  var tryMeter = function () { if (W.ahSpice) { wrapMeter(W.ahSpice); return true; } return false; };
  if (!tryMeter()) { var n = 0, iv = setInterval(function () { if (tryMeter() || ++n > 40) clearInterval(iv); }, 250); }
  /* compile the shader and decode the sprites while the title plays, so the first real flame never hitches */
  var go = function () { heat.warm(); }; if (W.requestIdleCallback) requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 1200);
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
