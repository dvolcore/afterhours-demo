/* After Hours: the spice level-up. Loads right after first/meter.js. No edits to meter.js: it wraps ahSpice.raise.
   Whenever the meter's level goes up:  1 SHAKE (the screen takes a hard hit, peak on the first frame)  ->  2 FLAME (sprite fire out of the meter,
   racing round the border of the screen from level II)  ->  3 it GROWS INTO an oxblood wax crest in a gilt bezel with the level's flames, numeral
   and name plaque; the crest STAMPS (a second jolt), holds, flies back into the meter, and the meter stays visibly changed.
   A half step inside the same named level is a short "stoke" (0.75 s).   Named level = Math.ceil(level).

   window.ahSpiceUp = { play(from,to,opts)->Promise({skipped,level,ms}), skip(), reset(), playing, names, lines, stats, log, ... }
   Respects the page's own `calm`, `muted`, `ac`, `tone`, `hiss` (lexical globals of index.html). It never creates an AudioContext.
   Fire = the same rendered sprite atlas as the heat module (assets/flame_s.webp), drawn on ONE canvas, 1 css px = 1 canvas px.
   Also (section "rises"): from this module only, it raises the meter at the later spicy moments, by calling the meter's own raise. */
(function () {
'use strict';
var WIN = window, D = document;
if (WIN.ahSpiceUp) return;

var SCR = D.currentScript, BASE = SCR && SCR.src ? SCR.src.replace(/[^\/]*$/, '') : 'first/spiceup/';
var NAMES = ['Simmer', 'Slow Burn', 'Smolder', 'Ravenous', 'Scorching'];
var LINES = ['Mm. Hello there.', 'Somebody\u2019s blushing.', 'Now we\u2019re talking.', 'Lock the door.', 'Don\u2019t you dare stop.'];
var ROMAN = ['I', 'II', 'III', 'IV', 'V'];
/* per level, index 0..4 (ms unless noted). All distances are for a 390 wide stage and scaled by W/390. */
var AMP = [4, 7, 10, 13, 16], ROT = [.15, .3, .5, .75, 1], TAU = [90, 110, 140, 170, 210], SHK = [220, 280, 360, 440, 520];
var FE = [420, 560, 700, 820, 940], CS = [280, 360, 440, 520, 600], ST = [600, 740, 860, 980, 1080], HE = [950, 1120, 1380, 1640, 1850], TOT = [1250, 1500, 1850, 2200, 2550];
var CSC = [.62, .7, .8, .9, 1], SJ = [1.5, 2.5, 4, 5, 6], RUM = [0, 0, 0, 2, 3], FL = [0, .3, .5, .75, 1], STEP = [36, 38, 40, 42, 44], FH = [66, 78, 90, 104, 118];
var EMB = [8, 16, 28, 42, 60], RINGS = [0, 0, 1, 2, 2], VEIL = [0, 0, .35, .4, .45], RAYS = [0, 0, .28, .38, .5], HOTL = [.2, .4, .6, .8, 1];
var VIB = [[18], [30, 30, 18], [40, 30, 40, 30, 24], [50, 30, 50, 30, 60], [70, 40, 50, 40, 60, 40, 130]];
var STOKE = 750, CALM_MS = 1600;
var PI = Math.PI;

var U = { names: NAMES, lines: LINES, playing: false, manual: false, log: [], stats: { dt: [], record: false }, plays: 0, lastShake: { x: 0, y: 0, r: 0 }, version: 1 };
WIN.ahSpiceUp = U;

/* ------------------------------------------------------------------ small helpers */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function k01(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
function lerp(a, b, k) { return a + (b - a) * k; }
function sst(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
function eo2(k) { k = clamp(k, 0, 1); return 1 - (1 - k) * (1 - k); }
function eo3(k) { k = clamp(k, 0, 1); return 1 - Math.pow(1 - k, 3); }
function ei2(k) { k = clamp(k, 0, 1); return k * k; }
function ei3(k) { k = clamp(k, 0, 1); return k * k * k; }
function iot(k) { k = clamp(k, 0, 1); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
function bell(t, a, b) { var k = k01(t, a, b); return Math.sin(k * PI); }
function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function mk(tag, cls, parent, html) { var n = D.createElement(tag); if (cls) n.className = cls; if (html) n.innerHTML = html; if (parent) parent.appendChild(n); return n; }
function isCalm() {
  try { if (typeof calm !== 'undefined') return !!calm; } catch (e) {}
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}
function soundOk() { try { return typeof muted !== 'undefined' ? !muted && typeof tone === 'function' : false; } catch (e) { return false; } }
function T_(f, d, g, ty, to, at) { try { if (soundOk()) tone(f, d, g, ty || 'sine', to == null ? f : to, at || 0); } catch (e) {} }
function H_(d, g, f) { try { if (soundOk() && typeof hiss === 'function') hiss(d, g, f); } catch (e) {} }

/* ------------------------------------------------------------------ state */
var stage, layer, E = {}, cur = null, raf = 0, cv = null, cx2 = null, warmed = false, listening = false;
var ATL = { img: null, ready: false, cw: 96, ch: 144, cols: 8, ign: 10, loop: 24 };
var FPS_IGN = 45, glowSpr = null, deferred = [];

/* ------------------------------------------------------------------ the sprite atlas (the same bytes the heat module uses) */
function loadAtlas() {
  if (ATL.img || isCalm()) return;
  try {
    var a = WIN.ahHeat && WIN.ahHeat.atlas;
    if (a && a.s && a.meta && a.meta.s) { var m = a.meta.s; ATL.img = a.s; ATL.cw = m.cw; ATL.ch = m.ch; ATL.cols = m.cols; ATL.ign = m.ign[1]; ATL.loop = m.loop[1] - m.loop[0]; ATL.ready = true; warmAtlas(); return; }
  } catch (e) {}
  var im = new Image(); im.decoding = 'async';
  im.onload = function () { ATL.ready = true; warmAtlas(); };
  im.src = BASE + 'assets/flame_s.webp'; ATL.img = im;
}
function warmAtlas() {
  /* decode + upload once, on a canvas that is never attached, so the first real flame does not hitch */
  try { var c = D.createElement('canvas'); c.width = c.height = 150; var g = c.getContext('2d'); g.globalAlpha = .02; g.drawImage(ATL.img, 0, 0, ATL.cw, ATL.ch, 0, 0, ATL.cw, ATL.ch); if (ATL.img.decode) ATL.img.decode().catch(function () {}); } catch (e) {}
  if (!glowSpr) {
    glowSpr = D.createElement('canvas'); glowSpr.width = glowSpr.height = 128; var q = glowSpr.getContext('2d'), gr = q.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,200,120,.85)'); gr.addColorStop(.35, 'rgba(240,120,60,.5)'); gr.addColorStop(.7, 'rgba(216,59,77,.2)'); gr.addColorStop(1, 'rgba(216,59,77,0)'); q.fillStyle = gr; q.fillRect(0, 0, 128, 128);
  }
}

/* ------------------------------------------------------------------ the crest (built once per level, at idle) */
var FLAME_SVG = '<svg viewBox="0 0 40 56" aria-hidden="true"><path d="M22 1C19 9 32 16 34 30C36 44 29 54 20 54C11 54 4 46 6 35C7 28 12 25 14 18C15 24 18 23 19 16C20 11 23 8 22 1Z" fill="url(#sug-FID)" stroke="#f5dfac" stroke-width=".9" stroke-linejoin="round"/><path d="M20.500 24C20 31 28 34 28 43C28 49 24.500 52 20 52C15.500 52 12 49 12 43C12 38 16 36 17 31C18 34 20 30 20.500 24Z" fill="#fff0c4" opacity=".92"/></svg>';
function waxEdge() {
  var pts = [], n = 96, i;
  for (i = 0; i < n; i++) { var a = i / n * 2 * PI, r = 118 + 3.6 * Math.sin(7 * a + .6) + 2.6 * Math.sin(13 * a + 1.1) + 2 * Math.sin(3 * a) + 1.3 * Math.sin(23 * a); pts.push((150 + r * Math.cos(a)).toFixed(1) + ' ' + (140 + r * Math.sin(a)).toFixed(1)); }
  return 'M' + pts.join('L') + 'Z';
}
function flameLayout(N) {
  var out = [], sp = [0, 0, 56, 50, 44, 40][N], fw = [0, 70, 54, 48, 42, 38][N];
  for (var i = 0; i < N; i++) {
    var m = (N - 1) / 2, d = N > 1 ? (i - m) / m : 0, sc = 1.12 - .26 * d * d;
    out.push({ cx: 150 + (i - m) * sp, base: 190 - (N > 1 ? 9 * d * d : 0), w: fw * sc, h: fw * sc * 1.4 });
  }
  return out;
}
function crestHTML(L) {
  var id = 'sug' + L, edge = waxEdge(), name = NAMES[L - 1];
  var svg = '<svg viewBox="0 0 300 330" aria-hidden="true"><defs>' +
    '<radialGradient id="' + id + '-wax" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#cf2f47"/><stop offset=".5" stop-color="#8c1228"/><stop offset="1" stop-color="#430a16"/></radialGradient>' +
    '<radialGradient id="' + id + '-face" cx=".4" cy=".34" r=".8"><stop offset="0" stop-color="#7a1126"/><stop offset=".7" stop-color="#4a0a18"/><stop offset="1" stop-color="#32060f"/></radialGradient>' +
    '<linearGradient id="' + id + '-gilt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbebc2"/><stop offset=".35" stop-color="#e0c17f"/><stop offset=".62" stop-color="#9b7d3c"/><stop offset="1" stop-color="#f0d596"/></linearGradient>' +
    '<linearGradient id="' + id + '-plq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e4b4"/><stop offset=".4" stop-color="#e0c17f"/><stop offset=".74" stop-color="#b8975a"/><stop offset="1" stop-color="#dcbc7a"/></linearGradient>' +
    '<radialGradient id="' + id + '-spec" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="' + id + '-shade" cx=".5" cy=".5" r=".5"><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>' +
    '<linearGradient id="' + id + '-fg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#d83b4d"/><stop offset=".45" stop-color="#ff8f3d"/><stop offset="1" stop-color="#f5dfac"/></linearGradient>' +
    '</defs>' +
    '<path d="' + edge + '" fill="url(#' + id + '-wax)"/><path d="' + edge + '" fill="url(#' + id + '-shade)"/><path d="' + edge + '" fill="none" stroke="#2b050d" stroke-opacity=".6" stroke-width="1.6"/>' +
    '<circle cx="150" cy="140" r="106" fill="none" stroke="rgba(40,0,10,.5)" stroke-width="3"/><circle cx="151" cy="141" r="106" fill="none" stroke="rgba(255,170,150,.2)" stroke-width="1.4"/>' +
    '<circle cx="150" cy="140" r="98" fill="none" stroke="url(#' + id + '-gilt)" stroke-width="5.5"/>' +
    '<circle cx="150" cy="140" r="91" fill="none" stroke="#e0c17f" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="0.1 6.35" opacity=".8"/>' +
    '<circle cx="150" cy="140" r="85" fill="url(#' + id + '-face)" stroke="url(#' + id + '-gilt)" stroke-width="1.5"/>' +
    '<ellipse cx="112" cy="84" rx="56" ry="30" fill="url(#' + id + '-spec)" transform="rotate(-28 112 84)"/>' +
    '<text x="150" y="80" text-anchor="middle" font-family="\'Cormorant Garamond\',\'Cormorant\',Georgia,serif" font-weight="600" font-size="24" letter-spacing="4" fill="#e0c17f">' + ROMAN[L - 1] + '</text>' +
    '<path d="M104 204H140M160 204H196" stroke="#caaa67" stroke-width="1.2" opacity=".8"/><path d="M150 198.500l5.500 5.500-5.500 5.500-5.500-5.500z" fill="#e0c17f"/>' +
    '<rect x="38" y="236" width="224" height="52" rx="8" fill="#2a0711" opacity=".5" transform="translate(0 4)"/><rect x="38" y="236" width="224" height="52" rx="8" fill="url(#' + id + '-plq)"/>' +
    '<rect x="43" y="241" width="214" height="42" rx="5" fill="none" stroke="#6c5424" stroke-opacity=".7" stroke-width="1.2"/>' +
    '<circle cx="52" cy="262" r="2.4" fill="#7b6128"/><circle cx="248" cy="262" r="2.4" fill="#7b6128"/>' +
    '<text x="150.6" y="263" text-anchor="middle" dominant-baseline="middle" style="font-variant-caps:all-small-caps" font-family="\'Cormorant Garamond\',\'Cormorant\',Georgia,serif" font-weight="600" font-size="31" letter-spacing="2.4" fill="#fff4d0" opacity=".7">' + name + '</text>' +
    '<text x="150" y="262.200" text-anchor="middle" dominant-baseline="middle" style="font-variant-caps:all-small-caps" font-family="\'Cormorant Garamond\',\'Cormorant\',Georgia,serif" font-weight="600" font-size="31" letter-spacing="2.4" fill="#33080f">' + name + '</text>' +
    '</svg>';
  return svg;
}
function buildCrest(L) {
  var c = mk('div', 'su-crest', layer); c.setAttribute('data-l', L);
  c.innerHTML = crestHTML(L);
  var hot = mk('div', 'su-hot', c), sheen = mk('div', 'su-sheen', c, '<i></i>');
  var lay = flameLayout(L), id = 'sug' + L, fl = [];
  lay.forEach(function (f) {
    var d = mk('div', 'su-fl', c, FLAME_SVG.replace('FID', 'sug' + L + '-fg'));
    d.style.left = f.cx - f.w / 2 + 'px'; d.style.top = f.base - f.h + 'px'; d.style.width = f.w + 'px'; d.style.height = f.h + 'px';
    fl.push({ el: d, x: f.cx - 150, y: f.base - f.h * .5 - 140 });
  });
  var line = mk('div', 'su-line', c); line.textContent = LINES[L - 1];
  return { el: c, hot: hot, sheen: sheen, sheenI: sheen.firstChild, flames: fl, line: line };
}
function buildLayer() {
  if (layer && layer.isConnected) return layer;
  stage = D.getElementById('stage') || D.body;
  layer = D.getElementById('su-layer') || mk('div', '', stage); layer.id = 'su-layer'; layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = '';
  E.veil = mk('div', 'su-veil', layer); E.scrim = mk('div', 'su-scrim', layer); E.halo = mk('div', 'su-halo', layer);
  E.glow = mk('div', 'su-glow', layer); E.rays = mk('div', 'su-rays', layer);
  E.crest = []; for (var L = 1; L <= 5; L++) E.crest.push(buildCrest(L));
  E.ring = [mk('div', 'su-ring', layer), mk('div', 'su-ring', layer)];
  return layer;
}
function warmLayer() {
  /* paint every crest once, at 1 % opacity, so its first real paint is already rasterised (no hitch on the first level-up) */
  if (warmed || !layer || isCalm() && false) return; warmed = true;
  try {
    layer.classList.add('on'); E.crest.forEach(function (c) { c.el.classList.add('on'); c.el.style.opacity = .01; c.el.style.transform = 'translate3d(0,0,0)'; c.flames.forEach(function (f) { f.el.style.opacity = .01; }); c.line.style.opacity = .01; });
    var done = function () { E.crest.forEach(function (c) { c.el.classList.remove('on'); c.el.style.opacity = 0; c.flames.forEach(function (f) { f.el.style.opacity = 0; }); c.line.style.opacity = 0; }); if (!cur) layer.classList.remove('on'); };
    var n = 0, t = setTimeout(done, 700), step = function () { if (++n < 8) requestAnimationFrame(step); else { clearTimeout(t); done(); } }; requestAnimationFrame(step);
  } catch (e) {}
}
function ensureCanvas(W, H) {
  if (cv && cv.isConnected) { if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } return; }
  cv = mk('canvas', '', layer); cv.id = 'su-cv'; cv.width = W; cv.height = H; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cx2 = cv.getContext('2d');
}
function dropCanvas() { if (cv && cv.parentNode) cv.parentNode.removeChild(cv); cv = null; cx2 = null; }

/* ------------------------------------------------------------------ the meter */
function meterEls() {
  var root = D.getElementById('ah-spice'); if (!root) return null;
  var b = root.querySelector('.ahs-b'); if (!b) return null;
  var mf = b.querySelector('.su-mf'); if (!mf) { mf = D.createElement('span'); mf.className = 'su-mf'; mf.setAttribute('aria-hidden', 'true'); b.insertBefore(mf, b.firstChild); }
  return { root: root, btn: b, mf: mf, pips: [].slice.call(root.querySelectorAll('.ahs-v i')), flame: root.querySelector('.ahs-f') };
}
function paintPips(M, level, pop, from) {
  M.pips.forEach(function (p, i) {
    var v = clamp(level - i, 0, 1);
    p.classList.toggle('on', v >= 1); p.classList.toggle('half', v >= .5 && v < 1); p.classList.remove('pop');
    if (pop && i + 1 > from && v > 0) { void p.offsetWidth; p.classList.add('pop'); }
  });
}
function setHot(M, level, glow) {
  var L = clamp(Math.ceil(level - 1e-6), 0, 5);
  M.root.style.setProperty('--su-h', L ? HOTL[L - 1] : 0); M.root.classList.toggle('su-heated', L > 0);
  if (glow && L > 0 && !isCalm()) { M.root.classList.remove('su-after'); void M.root.offsetWidth; M.root.classList.add('su-after'); clearTimeout(setHot.t); setHot.t = setTimeout(function () { M.root.classList.remove('su-after'); }, 2500); }
}

/* ------------------------------------------------------------------ one run */
function measure(R) {
  var sr = stage.getBoundingClientRect(); R.sx = sr.left; R.sy = sr.top;
  R.W = stage.clientWidth || Math.round(sr.width); R.H = stage.clientHeight || Math.round(sr.height); R.sf = clamp(R.W / 390, .78, 1.15);
  var M = R.M, r = M.btn.getBoundingClientRect();
  R.mx = r.left - R.sx + r.width / 2; R.my = r.top - R.sy + r.height / 2; R.mb = r.bottom - R.sy;
  if (!r.width) { R.mx = 90 * R.sf; R.my = 30; R.mb = 52; }
  R.bub = bubble(R);
}
function bubble(R) {
  try {
    var ph = D.getElementById('phone'); if (!ph || !ph.isConnected) return null;
    var all = ph.querySelectorAll('.msgs .me'); if (!all.length) return null;
    var b = all[all.length - 1], r = b.getBoundingClientRect(); if (!r.width || !r.height) return null;
    return { x: r.left - R.sx, y: r.top - R.sy, w: r.width, h: r.height };
  } catch (e) { return null; }
}
function place(R, smooth) {
  /* the crest centre sits in the upper half; its bottom edge (plaque and line) stays 12 px above her last bubble even at the forge's peak scale (EF) */
  var L = R.L, W = R.W, H = R.H, EF = 1.12, k = W * .79 * (R.calm ? 1 : CSC[L - 1]) / 300, topMin = Math.max(56, (R.mb || 52) + 8);
  var bot = R.bub ? R.bub.y - 12 : H * .7, avail = bot - topMin, ext = (140 + 190) * EF * k;
  var below = false;
  if (R.bub && ext > avail) { /* short screen: if the roomier space is under her bubble (over the keyboard), use that; the bubble itself is never covered */
    var tB = R.bub.y + R.bub.h + 12, aB = H - 10 - tB;
    if (aB > avail * 1.25) { below = true; topMin = tB; avail = aB; }
  }
  if (ext > avail) k = Math.max(.3, avail / ((140 + 190) * EF));
  var up = 140 * EF * k, dn = 190 * EF * k, cy = topMin + up + Math.max(0, avail - up - dn) / 2;
  if (!below && cy > H * .5) cy = Math.max(H * .5, topMin + up);
  if (!R.bub && cy - up < 48) cy = 48 + up;
  R.kT = k; R.CyT = cy; if (!(smooth && R.k)) { R.k = k; R.Cy = cy; }
  R.Cx = W / 2;
}
function holeFor(R) {
  if (!R.bub) { R.hole = null; return 'none'; }
  var pad = AMP[R.L - 1] + 5, b = R.bub, x = b.x - pad, y = b.y - pad, w = b.w + 2 * pad, h = b.h + 2 * pad, r = Math.min(24 + pad, w / 2, h / 2), W = R.W, H = R.H;
  R.hole = { x: x, y: y, w: w, h: h };
  return 'path(evenodd,"M0 0H' + W + 'V' + H + 'H0Z M' + (x + r) + ' ' + y + 'H' + (x + w - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w) + ' ' + (y + r) + 'V' + (y + h - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w - r) + ' ' + (y + h) + 'H' + (x + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + x + ' ' + (y + h - r) + 'V' + (y + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + r) + ' ' + y + 'Z")';
}

/* the border path, clockwise from the top-left corner (inset 5px); fire joins it at the top edge above the meter */
function buildFire(R) {
  var L = R.L, Li = L - 1, W = R.W, H = R.H, sf = R.sf, rg = rng(5 + L * 13), T = R.T, i;
  R.flames = []; R.mflames = []; R.embers = [];
  var mx = R.mx, my = R.my, cX = R.Cx, cY = R.Cy;
  /* flames that rise out of the meter itself */
  var nm = 3 + L;
  for (i = 0; i < nm; i++) R.mflames.push({ x: mx + (i - (nm - 1) / 2) * 11 * sf, y: my + 16 * sf, h: (62 + 14 * Li + rg() * 14) * sf, tb: 40 + i * 14, ph: (rg() * 24) | 0, ang: (i - (nm - 1) / 2) * .15 });
  if (R.stoke) { for (i = 0; i < 10; i++) { var a0 = -PI / 2 + (rg() - .5) * 1.4, v0 = 60 + rg() * 110; R.embers.push({ x: mx + (rg() - .5) * 24, y: my, vx: Math.cos(a0) * v0, vy: Math.sin(a0) * v0, b: 50 + rg() * 250, life: 400 + rg() * 300, r: (.9 + rg() * 1.3) * sf, gold: rg() < .6, s: 0 }); } R.flameT = []; return; }
  if (L >= 2) {
    var m = 5, x0 = m, y0 = m, x1 = W - m, y1 = H - m, w = x1 - x0, h = y1 - y0, Pm = 2 * (w + h);
    var pt = function (s) { s = ((s % Pm) + Pm) % Pm; if (s < w) return { x: x0 + s, y: y0 }; if (s < w + h) return { x: x1, y: y0 + s - w }; if (s < 2 * w + h) return { x: x1 - (s - w - h), y: y1 }; return { x: x0, y: y1 - (s - 2 * w - h) }; };
    var s0 = clamp(mx - x0, 0, w), La = FL[Li] * Pm, cw = La, ccw = 0;
    if (L >= 3) { cw = La * (L === 3 ? .6 : .5); ccw = La - cw; }
    var dm = Math.hypot(mx - (x0 + s0), my - y0), Ltot = dm + Math.max(cw, ccw), step = STEP[Li] * sf, hh = FH[Li] * sf, RC = T.FE - 40;
    var gat0 = T.CS - 30, gat1 = T.ST - 40;
    var add = function (s, d, big, bed) {
      var p = pt(s), dx, dy, dl, vx, vy; if (p.x <= x0 + .5 && p.y > y0 + .5 && p.y < y1 - .5) p = { x: p.x + 16 * sf, y: p.y }; else if (p.x >= x1 - .5 && p.y > y0 + .5 && p.y < y1 - .5) p = { x: p.x - 16 * sf, y: p.y };
      dx = cX - p.x; dy = cY - p.y; dl = Math.hypot(dx, dy) || 1;
      if (big) { vx = dx / dl; vy = dy / dl; } else if (Math.abs(p.y - y0) < .5) { vx = .25 * dx / dl; vy = 1; } else if (Math.abs(p.y - y1) < .5) { vx = .2 * dx / dl; vy = -1; } else { vx = (p.x > W / 2 ? -.4 : .4); vy = -1; }
      var ang = Math.atan2(vx, -vy) + (rg() - .5) * .3;
      R.flames.push({ x: p.x, y: p.y, ang: ang, h: hh * (bed ? 1.5 : big ? 1.3 : .58 + rg() * .85), tb: bed ? 60 + rg() * 380 : 40 + RC * (dm + d) / Ltot + rg() * 25, ph: (rg() * 24) | 0, gs: gat0 + rg() * (gat1 - gat0) * .5, sw: rg() < .5 ? 1 : -1, ge: gat1 - rg() * 40 });
    };
    var d, corners = [0, w, w + h, 2 * w + h];
    for (d = 0; d <= cw; d += step) add(s0 + d, d, false);
    for (d = step; d <= ccw; d += step) add(s0 - d, d, false);
    corners.forEach(function (c) { var dd = (((c - s0) % Pm) + Pm) % Pm; if (dd > 0 && dd <= cw) add(c, dd, true); else { var d2 = Pm - dd; if (d2 > 0 && d2 <= ccw) add(c, d2, true); } });
    if (L >= 5) { for (d = 0; d <= w; d += 58 * sf) { var p0 = pt(2 * w + h - d); R.flames.push({ x: p0.x, y: p0.y + 4, ang: (rg() - .5) * .25, h: (118 + rg() * 70) * sf, tb: 80 + rg() * 380, ph: (rg() * 24) | 0, gs: gat0 + rg() * (gat1 - gat0) * .5, sw: rg() < .5 ? 1 : -1, ge: gat1 - rg() * 40 }); } }
    for (i = 0; i < EMB[Li]; i++) {
      var f = R.flames[(rg() * R.flames.length) | 0]; if (!f) break; var dx2 = cX - f.x, dy2 = cY - f.y, dl2 = Math.hypot(dx2, dy2) || 1;
      R.embers.push({ x: f.x, y: f.y, vx: dx2 / dl2 * (20 + rg() * 40), vy: dy2 / dl2 * (20 + rg() * 40) - 25 - rg() * 30, b: f.tb + rg() * 300, life: 600 + rg() * 600, r: (.9 + rg() * 1.6) * sf, gold: rg() < .6, s: 0 });
    }
  } else {
    for (i = 0; i < EMB[Li]; i++) { var a = -PI / 2 + (rg() - .5) * 1.6, v = 60 + rg() * 120; R.embers.push({ x: mx + (rg() - .5) * 30, y: my, vx: Math.cos(a) * v, vy: Math.sin(a) * v, b: 60 + rg() * 300, life: 500 + rg() * 400, r: (.9 + rg() * 1.4) * sf, gold: rg() < .6, s: 0 }); }
  }
  /* the stamp: sparks off the rim; embers lift off the crest while it holds; a trail home */
  var rc = R.k * 118, nb = 6 + L * 8;
  for (i = 0; i < nb && L >= 2; i++) { var a2 = rg() * 2 * PI, sp = (90 + rg() * (140 + L * 40)) * R.sf; R.embers.push({ x: cX + Math.cos(a2) * rc * .9, y: R.Cy + Math.sin(a2) * rc * .9, vx: Math.cos(a2) * sp, vy: Math.sin(a2) * sp - 40, b: T.ST + rg() * 50, life: 450 + rg() * 450, r: (1 + rg() * 1.6) * sf, gold: rg() < .7, s: 1 }); }
  if (L >= 4) for (i = 0; i < 6 + 12 * (L - 3); i++) { var a3 = rg() * 2 * PI; R.embers.push({ x: cX + Math.cos(a3) * rc * .8, y: R.Cy + Math.sin(a3) * rc * .8, vx: (rg() - .5) * 24, vy: -(40 + rg() * 60), b: T.ST + 60 + rg() * (T.HE - T.ST - 300), life: 900 + rg() * 700, r: (1.2 + rg() * 1.6) * sf, gold: rg() < .6, s: 0 }); }
  /* each flame the crest has just gained lights with a spit of fire */
  var nNew = R.nNew, stp = Math.min(110, (T.HE - T.ST) * .6 / nNew);
  R.flameT = []; for (i = 0; i < nNew; i++) R.flameT.push(T.ST + 60 + i * stp);
}

/* ------------------------------------------------------------------ the shake: a function of time, peak on the first frame */
function shakeAt(R, t, out) {
  var L = R.L, A, tau, dur, rot, x = 0, y = 0, r = 0, w = t / 1000 * 2 * PI;
  if (R.stoke) { A = 3 * R.sf; tau = 70; dur = 220; rot = .1; } else { A = AMP[L - 1]; tau = TAU[L - 1]; dur = SHK[L - 1]; rot = ROT[L - 1]; }
  if (t < dur) {
    var env = Math.exp(-t / tau) * (1 - sst((t - .55 * dur) / (.45 * dur)));
    x = A * env * Math.cos(w * 15); y = A * .7 * env * Math.cos(w * 11 + 1); r = rot * env * Math.cos(w * 9 + .4);
  }
  if (!R.stoke) {
    var rum = RUM[L - 1];
    if (rum && t > 80 && t < R.T.ST) { var rk = sst(k01(t, 80, R.T.CS)); x += rum * rk * Math.sin(t * .27); y += rum * rk * Math.cos(t * .31); }
    var q = t - R.T.ST;
    if (q >= 0 && q < 260) { var A2 = SJ[L - 1], e2 = Math.exp(-q / 70) * (1 - sst((q - 140) / 120)), w2 = q / 1000 * 2 * PI; x += A2 * e2 * Math.cos(w2 * 14); y += A2 * .8 * e2 * Math.cos(w2 * 10 + .6); r += rot * .3 * e2 * Math.cos(w2 * 9); }
  }
  out.x = x; out.y = y; out.r = r; return out;
}
var shEls = [], shSave = [];
function shakeTargets() {
  /* Shake what is drawn, never a box that other boxes are measured against: a transform makes its element the containing block of its absolute
     children, so a static, auto-height wrapper (#ui) must not be shaken itself; its positioned children are. */
  shEls = []; shSave = [];
  var add = function (n, depth) {
    if (n === layer || n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.tagName === 'LINK') return;
    var cs; try { cs = getComputedStyle(n); } catch (e) { return; }
    if (cs.display === 'none') return;
    if (cs.position !== 'static' || !n.children.length) { shEls.push(n); shSave.push([n.style.translate, n.style.rotate]); return; }
    if (depth < 3) for (var i = 0; i < n.children.length; i++) add(n.children[i], depth + 1);
  };
  var kids = stage ? stage.children : []; for (var i = 0; i < kids.length; i++) add(kids[i], 0);
}
var SH = { x: 0, y: 0, r: 0 };
function applyShake(x, y, r) {
  U.lastShake.x = x; U.lastShake.y = y; U.lastShake.r = r;
  var tr = x || y ? x.toFixed(2) + 'px ' + y.toFixed(2) + 'px' : '', ro = r ? r.toFixed(3) + 'deg' : '';
  for (var i = 0; i < shEls.length; i++) { var s = shEls[i].style; s.translate = tr; s.rotate = ro; }
}
function clearShake() {
  for (var i = 0; i < shEls.length; i++) { var s = shEls[i].style; s.translate = shSave[i][0] || ''; s.rotate = shSave[i][1] || ''; }
  U.lastShake.x = U.lastShake.y = U.lastShake.r = 0;
}

/* ------------------------------------------------------------------ drawing */
function drawSprite(c, f, t, ang, x, y, h, a) {
  if (a <= .01) return; var age = t - f.tb; if (age < 0) return;
  var igMs = ATL.ign / FPS_IGN * 1000, fi;
  if (age < igMs) fi = (age / igMs * ATL.ign) | 0; else fi = ATL.ign + ((((age - igMs) / 33.3) | 0) + f.ph) % ATL.loop;
  var col = fi % ATL.cols, row = (fi / ATL.cols) | 0, w = h * ATL.cw / ATL.ch;
  c.globalAlpha = a * Math.min(1, age / 90); c.setTransform(1, 0, 0, 1, x, y); c.rotate(ang);
  c.drawImage(ATL.img, col * ATL.cw, row * ATL.ch, ATL.cw, ATL.ch, -w / 2, -h * .985, w, h);
}
function drawFire(R, t) {
  var c = cx2; if (!c) return;
  var W = R.W, H = R.H, L = R.L, T = R.T, i, f;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, W, H);
  if (!ATL.ready) return;
  c.globalCompositeOperation = 'lighter';
  var hole = R.bub, A = 1;
  /* the flames out of the meter */
  var fa = R.stoke ? 1 - sst((t - 380) / 260) : 1 - sst((t - (T.FE * .62)) / 260);
  for (i = 0; i < R.mflames.length; i++) { f = R.mflames[i]; drawSprite(c, f, t, f.ang, f.x, f.y, f.h * (R.stoke ? .72 : 1), fa); }
  if (!R.stoke) {
    /* the burning frame: licks inward, then closes in on the crest in a spiral and is gone before the stamp */
    for (i = 0; i < R.flames.length; i++) {
      f = R.flames[i]; if (t < f.tb) continue;
      var x = f.x, y = f.y, h = f.h, a = 1, ang = f.ang;
      if (t > f.gs) {
        var k = clamp((t - f.gs) / (f.ge - f.gs), 0, 1), e = k * k * (1.4 - .4 * k), rx = f.x - R.Cx, ry = f.y - R.Cy, th = f.sw * e * 1.15, cs = Math.cos(th), sn = Math.sin(th), rr = 1 - e;
        x = R.Cx + (rx * cs - ry * sn) * rr; y = R.Cy + (rx * sn + ry * cs) * rr; h = f.h * (1 - .5 * e); a = 1 - sst((k - .6) / .4);
        var tx = R.Cx - x, ty = R.Cy - y; if (Math.abs(tx) + Math.abs(ty) > 2) { var ta = Math.atan2(tx, -ty), da = ta - ang; da = Math.atan2(Math.sin(da), Math.cos(da)); ang = ang + da * sst(k * 1.4); }
        if (k >= 1) continue;
      }
      drawSprite(c, f, t, ang, x, y, h, a * .85);
    }
    /* the fireball: out of the meter, swelling as it travels to where the crest is forged */
    var fb0 = T.CS - 170, fb1 = T.CS + 120;
    if (t >= fb0 && t < T.CS + 280) {
      var kb = iot(k01(t, fb0, fb1)), D0 = R.k * 236, rb = lerp(12 * R.sf, D0 * .5, eo2(kb)), px = lerp(R.mx, R.Cx, kb) - 46 * R.sf * Math.sin(PI * kb), py = lerp(R.my, R.Cy, kb);
      var ab = 1 - sst((t - (T.CS + 60)) / 220);
      c.globalAlpha = .5 * ab; c.setTransform(1, 0, 0, 1, px, py); var gs = rb * 3.4; c.drawImage(glowSpr, -gs / 2, -gs / 2, gs, gs);
      var nF = 5; for (i = 0; i < nF; i++) { var aa = (i - (nF - 1) / 2) * .3, fo = { tb: fb0 + i * 18, ph: i * 5 }; drawSprite(c, fo, t, aa, px + Math.sin(aa) * rb * .5, py + rb * .55, rb * (1.7 + .3 * Math.cos(i * 1.7)), ab * .85); }
    }
  } else {
    /* a spit of fire from the meter (the meter itself swells) */
  }
  /* embers and sparks */
  c.globalCompositeOperation = 'lighter';
  for (i = 0; i < R.embers.length; i++) {
    var e2 = R.embers[i], tt = t - e2.b; if (tt < 0 || tt > e2.life) continue;
    var s = tt / 1000, kk = tt / e2.life, ex = e2.x + e2.vx * s, ey = e2.y + e2.vy * s + (e2.s ? 160 : 40) * s * s;
    c.globalAlpha = (kk < .15 ? kk / .15 : 1 - (kk - .15) / .85) * .95; c.fillStyle = kk < .5 && e2.gold ? '#e0c17f' : '#ff6a54';
    c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.arc(ex, ey, e2.r * (1 - kk * .5), 0, 6.283); c.fill();
  }
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0);
}

/* the crest and the glow around it, as a function of t */
function crestPose(R, t) {
  var T = R.T, k = R.k, p = { x: R.Cx, y: R.Cy, s: 1, rot: 0, op: 0, fade: 1, kr: 0 };
  if (t < T.CS) { p.op = 0; p.s = .1; }
  else if (t < T.ST - 70) { var b = eo3(k01(t, T.CS, T.ST - 70)); p.s = lerp(.16, 1.12, b); p.op = Math.min(1, (t - T.CS) / 110); p.rot = -7 * (1 - b); }
  else if (t < T.ST) { p.s = lerp(1.12, .97, ei2(k01(t, T.ST - 70, T.ST))); p.op = 1; }
  else { var rb = k01(t, T.ST, T.ST + 200); p.s = .97 + .03 * eo2(rb) + .04 * Math.sin(rb * PI) * (.5 + .1 * R.L); p.op = 1; }
  if (t >= T.HE) {
    var kr = k01(t, T.HE, T.TOT - 50), e = ei3(kr) * .5 + iot(kr) * .5, a = 1 - e, sf = R.sf;
    var qx = R.Cx + 120 * sf, qy = lerp(R.Cy, R.my, .45) - 10 * sf;
    p.x = a * a * R.Cx + 2 * a * e * qx + e * e * R.mx; p.y = a * a * R.Cy + 2 * a * e * qy + e * e * R.my;
    p.s = lerp(p.s, .09 / Math.max(.1, k) * (22 / 30) * 1, ei2(kr)); p.rot = 16 * iot(kr); p.fade = 1 - sst(k01(t, T.TOT - 140, T.TOT - 30)); p.kr = kr;
  }
  return p;
}
function renderCrest(R, t) {
  var T = R.T, L = R.L, C = E.crest[L - 1], P = crestPose(R, t), k = R.k, i;
  var op = P.op * P.fade;
  C.el.style.opacity = op.toFixed(3);
  C.el.style.transform = 'translate3d(' + (P.x - 150).toFixed(1) + 'px,' + (P.y - 140).toFixed(1) + 'px,0) scale(' + (P.s * k).toFixed(4) + ') rotate(' + P.rot.toFixed(2) + 'deg)';
  /* white-hot to oxblood over about 400 ms from the moment it is forged */
  var ho = t < T.CS ? 0 : Math.max(0, 1 - (t - T.CS) / 400); C.hot.style.opacity = (ho * .9).toFixed(3);
  var sk = k01(t, T.ST + 80, T.ST + 80 + 380 + 20 * L); C.sheen.style.opacity = sk > 0 && sk < 1 ? .8 : 0; C.sheenI.style.transform = 'translateX(' + lerp(-140, 330, sk).toFixed(1) + '%) skewX(-14deg)';
  /* the flames in it: the ones she already had are lit with the crest; each new one pops in turn */
  var stp = Math.min(110, (T.HE - T.ST) * .6 / R.nNew);
  for (i = 0; i < C.flames.length; i++) {
    var f = C.flames[i], fk, fs;
    if (i < R.fromL) { fk = 1; fs = 1; } else { var a0 = T.ST + 60 + (i - R.fromL) * stp; fk = k01(t, a0, a0 + 260); fs = fk < .55 ? lerp(.1, 1.45, eo2(fk / .55)) : lerp(1.45, 1, eo2((fk - .55) / .45)); }
    var fl2 = 1 + .06 * Math.sin(t * .021 + i * 1.7) + .04 * Math.sin(t * .037 + i * 2.9);
    f.el.style.opacity = Math.min(1, fk * 3).toFixed(2); f.el.style.transform = 'scale(' + fs.toFixed(3) + ',' + (fs * fl2).toFixed(3) + ')';
  }
  /* the line, fading in under the plaque inside the crest's own dark halo */
  var lo = sst(k01(t, T.ST + 60, T.ST + 240)) * (1 - sst(k01(t, T.HE - 100, T.HE + 80))); C.line.style.opacity = lo.toFixed(3);
  var hl = sst(k01(t, T.CS + 100, T.ST)) * (1 - sst(k01(t, T.HE - 20, T.HE + 220)));
  E.halo.style.opacity = (hl * .95).toFixed(3); E.halo.style.transform = 'translate3d(' + R.Cx.toFixed(1) + 'px,' + (R.Cy + 40 * k).toFixed(1) + 'px,0) scale(' + (k * 1.12).toFixed(3) + ')';
  /* behind it, the thread dims during the hold only (her last bubble is cut out of every overlay) */
  var so = sst(k01(t, T.ST, T.ST + 140)) * (1 - sst(k01(t, T.HE - 60, T.HE + 140))); E.scrim.style.opacity = so.toFixed(3);
  var vo = VEIL[L - 1] ? sst(k01(t, 40, T.FE)) * (1 - sst(k01(t, T.HE - 20, T.TOT - 150))) : 0; E.veil.style.opacity = (vo * VEIL[L - 1]).toFixed(3);
  var gk = k01(t, T.CS, T.ST), go = (t < T.HE ? gk : 1 - sst(k01(t, T.HE, T.TOT - 100))) * (t >= T.ST ? .85 + .15 * Math.sin((t - T.ST) * .012) : 1);
  E.glow.style.opacity = (go * (.4 + .12 * L)).toFixed(3); E.glow.style.transform = 'translate3d(' + P.x.toFixed(1) + 'px,' + P.y.toFixed(1) + 'px,0) scale(' + (k * (.9 + .6 * L / 5) * (.85 + .2 * gk) * (t >= T.HE ? lerp(1, .25, P.kr) : 1)).toFixed(3) + ')';
  if (RAYS[L - 1]) { E.rays.style.opacity = (go * RAYS[L - 1]).toFixed(3); E.rays.style.transform = 'translate3d(' + P.x.toFixed(1) + 'px,' + P.y.toFixed(1) + 'px,0) scale(' + (k * (.9 + .5 * L / 5)).toFixed(3) + ') rotate(' + (t * .012 * (L >= 5 ? 1.4 : 1)).toFixed(2) + 'deg)'; } else E.rays.style.opacity = 0;
  /* gilt rings at the stamp */
  for (i = 0; i < 2; i++) {
    var rk = k01(t, T.ST + i * 130, T.ST + 520 + i * 130), on = i < RINGS[L - 1] && rk > 0 && rk < 1;
    E.ring[i].style.opacity = on ? ((1 - rk) * (i ? .6 : .9)).toFixed(3) : 0;
    if (on) E.ring[i].style.transform = 'translate3d(' + R.Cx.toFixed(1) + 'px,' + R.Cy.toFixed(1) + 'px,0) scale(' + (k * lerp(.8, 1.9 + .45 * (L - 3) + (i ? -.1 : 0), eo3(rk))).toFixed(3) + ')';
  }
}
function hideCrestStuff() {
  var i; if (!E.crest) return;
  E.crest.forEach(function (c) { c.el.classList.remove('on'); c.el.style.opacity = 0; c.hot.style.opacity = 0; c.sheen.style.opacity = 0; c.line.style.opacity = 0; c.flames.forEach(function (f) { f.el.style.opacity = 0; }); });
  E.veil.style.opacity = 0; E.scrim.style.opacity = 0; E.halo.style.opacity = 0; E.glow.style.opacity = 0; E.rays.style.opacity = 0; E.ring[0].style.opacity = 0; E.ring[1].style.opacity = 0;
}

/* the meter during the piece */
function renderMeter(R, t) {
  var M = R.M, T = R.T, root = M.root, arrive = R.stoke ? 80 : T.TOT - 110;
  if (R.first) { root.style.visibility = t < 120 ? 'hidden' : ''; }
  if (!R.pipped && t >= arrive) { R.pipped = 1; paintPips(M, R.to, !R.calm, R.fromLv); setHot(M, R.to, true); }
  var sc = 1, fl;
  if (R.stoke) {
    sc = 1 + .5 * Math.sin(k01(t, 40, 300) * PI * .5) * (t < 300 ? 1 : 0) + (t >= 300 ? .5 * (1 - eo3(k01(t, 300, 700))) : 0);
    fl = Math.max(bell(t, 30, 420) * .8, 0);
  } else {
    var pun = bell(t, 0, 300) * .1;
    var fl0 = bell(t, 40, T.FE) * .75, arr = k01(t, arrive - 30, T.TOT + 120), swal = arr > 0 && arr < 1 ? Math.sin(arr * PI) : 0;
    sc = 1 + pun + .45 * eo2(k01(t, arrive, T.TOT)); fl = Math.min(.9, fl0 + swal * .9);
    if (R.first) { var pk = k01(t, 120, 360); sc *= pk <= 0 ? .6 : lerp(.6, 1, eo3(pk)) * (1 + .12 * Math.sin(pk * PI)); }
  }
  root.style.transform = sc !== 1 ? 'scale(' + sc.toFixed(3) + ')' : '';
  M.mf.style.opacity = fl.toFixed(3); M.mf.style.transform = 'scale(' + (1 + .6 * fl).toFixed(2) + ')';
}

/* ------------------------------------------------------------------ cues (sound is the page's own tone/hiss; nothing here makes an audio object) */
function cues(R) {
  var L = R.L, T = R.T, c = [], g = .09 + .03 * L, key = 587 * Math.pow(1.122, L), tg = function (t, fn) { c.push([t, fn]); };
  if (R.stoke) { tg(0, function () { T_(150, .24, .1, 'sine', 70); H_(.12, .06, 900); }); tg(90, function () { T_(880, .25, .03, 'sine', 1320); }); }
  else {
    tg(0, function () { T_(150, .3, g, 'sine', 62); T_(78, .38, g * 1.3, 'sine', 38); H_(.14, .05 + .015 * L, 900); });
    tg(T.FE * .12, function () { H_((T.ST - 100) / 1000, .035 + .012 * L, 700 + 260 * L); });
    var f0 = 196 * Math.pow(1.06, L * 2); tg(T.CS, function () { T_(f0, (T.ST - T.CS) / 1000, .045 + .01 * L, 'triangle', f0 * 2.5); T_(f0 * 1.5, (T.ST - T.CS) / 1000, .025, 'sine', f0 * 3.75); });
    tg(T.ST, function () { T_(140, .22, g, 'sine', 66); T_(70, .42, g * 1.4, 'sine', 34); H_(.16, .04 + .01 * L, 3200); T_(key, .9, .045, 'sine', key); T_(key * 1.5, .8, .03, 'sine', key * 1.5); T_(key * 2, .7, .02, 'sine', key * 2); });
    tg(T.HE, function () { T_(1500, (T.TOT - T.HE) / 1000, .03, 'sine', 420); });
    tg(T.TOT - 110, function () { T_(key * 2.667, .5, .04, 'sine', key * 2.667); H_(.3, .03, 4200); });
  }
  return c;
}

/* ------------------------------------------------------------------ play / frame / settle */
function play(from, to, o) {
  o = o || {};
  if (!(to > from)) return Promise.resolve(null);
  if (cur) settle(cur, true);
  var M = meterEls(); if (!M) return Promise.resolve(null);
  buildLayer(); hookHeat();
  var calmMode = o.calm != null ? !!o.calm : isCalm(), L = clamp(Math.ceil(to - 1e-6), 1, 5), fromL = clamp(Math.ceil(from - 1e-6), 0, 5);
  var stoke = fromL === L && from > 0, manual = !!(o.manual || U.manual);
  var R = { L: L, from: from, to: to, fromLv: from, fromL: fromL, nNew: Math.max(1, L - fromL), stoke: stoke, calm: calmMode, first: !!o.first && !stoke, manual: manual, M: M, t: 0, cue: 0, pipped: 0 };
  R.T = stoke ? { ST: 1e9, HE: 1e9, TOT: calmMode ? 400 : STOKE, FE: 1e9, CS: 1e9 } : calmMode ? { ST: 1e9, HE: 1e9, TOT: CALM_MS, FE: 1e9, CS: 1e9 } : { FE: FE[L - 1], CS: CS[L - 1], ST: ST[L - 1], HE: HE[L - 1], TOT: TOT[L - 1] };
  U.plays++;
  var p = new Promise(function (res) { R.resolve = res; });
  cur = R; U.playing = true; R.t0 = performance.now();
  measure(R); place(R, false); R.cues = (calmMode || manual) ? [] : cues(R);
  M.root.classList.add('su-owned', 'su-live'); M.root.classList.toggle('calm', calmMode);
  /* the meter's own paint already lit the new pips and the flame: hold the pips at the old level until the crest comes home */
  if (!calmMode) { paintPips(M, from, false, 0); }
  M.btn.style.visibility = '';
  if (calmMode) {
    paintPips(M, to, false, from); setHot(M, to, false); R.pipped = 1;
    if (!stoke) { var C = E.crest[L - 1]; layer.classList.add('on', 'su-calm'); layer.style.clipPath = holeFor(R); C.el.classList.add('on'); }
  } else {
    layer.classList.add('on'); layer.classList.remove('su-calm'); layer.style.clipPath = holeFor(R);
    if (stoke) { R.fromL = L; } else { var C2 = E.crest[L - 1]; C2.el.classList.add('on'); }
    loadAtlas(); ensureCanvas(R.W, R.H); cv.classList.add('on'); buildFire(R);
    shakeTargets();
    if (!manual) { try { if (navigator.vibrate) navigator.vibrate(stoke ? [14] : VIB[L - 1]); } catch (e) {} }
  }
  if (!manual) listen(true);
  frame(R, 0);
  if (!manual) raf = requestAnimationFrame(loop);
  return p;
}
function frame(R, t) {
  R.t = t;
  if (R.calm) { calmFrame(R, t); return; }
  var T = R.T;
  shakeAt(R, t, SH); applyShake(SH.x, SH.y, SH.r);
  renderMeter(R, t);
  while (R.cue < R.cues.length && t >= R.cues[R.cue][0]) R.cues[R.cue++][1]();
  if (!R.stoke) {
    if ((R.fr = (R.fr || 0) + 1) % (R.manual ? 1 : 4) === 0) { var b = bubble(R); if (b && (!R.bub || Math.abs(b.y - R.bub.y) > 1 || Math.abs(b.h - R.bub.h) > 1)) { R.bub = b; layer.style.clipPath = holeFor(R); place(R, true); } else if (!b && R.bub) { R.bub = null; layer.style.clipPath = 'none'; place(R, true); } }
    if (R.kT && (Math.abs(R.k - R.kT) > .002 || Math.abs(R.Cy - R.CyT) > .3)) { R.k = lerp(R.k, R.kT, .35); R.Cy = lerp(R.Cy, R.CyT, .35); }
    renderCrest(R, t);
  }
  drawFire(R, t);
}
function calmFrame(R, t) {
  var M = R.M, T = R.T;
  if (R.stoke) { M.mf.style.opacity = (bell(t, 0, 400) * .85).toFixed(3); return; }
  var C = E.crest[R.L - 1], o = sst(k01(t, 0, 200)) * (1 - sst(k01(t, T.TOT - 300, T.TOT)));
  if (!R.calmInit) {
    R.calmInit = 1; var k = R.k;
    C.el.style.transform = 'translate3d(' + (R.Cx - 150).toFixed(1) + 'px,' + (R.Cy - 140).toFixed(1) + 'px,0) scale(' + k.toFixed(4) + ')';
    C.flames.forEach(function (f) { f.el.style.opacity = 1; f.el.style.transform = 'none'; }); C.line.style.opacity = 1; C.hot.style.opacity = 0; C.sheen.style.opacity = 0;
    E.scrim.style.opacity = 0; E.glow.style.opacity = 0;
  }
  C.el.style.opacity = o.toFixed(3); E.scrim.style.opacity = (o * .9).toFixed(3); E.halo.style.opacity = 0;
}
function loop(now) {
  raf = 0; var R = cur; if (!R) return;
  if (!R.rebased) { R.rebased = true; R.t0 = Math.max(R.t0, now); }  /* the first painted frame is frame 0 (the peak), not a frame already 16 ms into the decay */
  var t = Math.max(0, now - R.t0);
  if (U.stats.record) { if (R.last) U.stats.dt.push(now - R.last); R.last = now; }
  if (t >= R.T.TOT) { settle(R, false); return; }
  frame(R, t); raf = requestAnimationFrame(loop);
}
U.seek = function (ms) { if (!cur) return false; if (ms >= cur.T.TOT) { settle(cur, false); return false; } frame(cur, ms); return true; };
function settle(R, skipped) {
  if (!R || cur !== R) return; cur = null; U.playing = false;
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  listen(false);
  var M = R.M; clearShake();
  if (M.root.isConnected) {
    M.root.classList.remove('su-live'); M.root.classList.add('su-swollen'); clearTimeout(settle.t); settle.t = setTimeout(function () { M.root.classList.remove('su-swollen'); }, 600); M.root.style.visibility = ''; M.root.style.transform = '';
    paintPips(M, R.to, !R.pipped && !R.calm, R.fromLv); setHot(M, R.to, !R.pipped || true);
    M.mf.style.opacity = 0; M.mf.style.transform = '';
  }
  if (layer) {
    layer.classList.remove('on', 'su-calm'); layer.style.clipPath = ''; hideCrestStuff();
    if (cx2) { cx2.setTransform(1, 0, 0, 1, 0, 0); cx2.clearRect(0, 0, cv.width, cv.height); } if (cv) cv.classList.remove('on');
  }
  if (skipped) { try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) {} }
  var ms = Math.round(performance.now() - R.t0), rec = { from: R.from, to: R.to, level: R.L, stoke: R.stoke, calm: R.calm, skipped: !!skipped, ms: ms, at: Math.round(performance.now()) };
  U.log.push(rec); if (U.log.length > 80) U.log.shift();
  R.resolve({ skipped: !!skipped, level: R.L, ms: ms, stoke: R.stoke });
  flushDeferred();
}
function onTap() { if (cur) settle(cur, true); }
function onVis() { if (D.hidden && cur) settle(cur, true); }
function listen(on) {
  if (on === listening) return; listening = on;
  var f = on ? 'addEventListener' : 'removeEventListener';
  D[f]('pointerdown', onTap, true); D[f]('keydown', onTap, true); D[f]('visibilitychange', onVis, true);
}
U.debug = function () {
  var R = cur; if (!R) return null; var C = E.crest && E.crest[R.L - 1], cr = C && C.el.getBoundingClientRect(), on = C && C.el.classList.contains('on');
  return { L: R.L, from: R.from, to: R.to, stoke: R.stoke, calm: R.calm, first: R.first, T: R.T, t: R.t, bub: R.bub, hole: R.hole, k: R.k, Cx: R.Cx, Cy: R.Cy, sx: R.sx, sy: R.sy, W: R.W, H: R.H,
    crest: cr && on ? { x: cr.left - R.sx, y: cr.top - R.sy, w: cr.width, h: cr.height, op: +C.el.style.opacity } : null, canvas: !!(cv && cv.isConnected), layerOn: layer ? layer.classList.contains('on') : false };
};
U.play = play; U.skip = function () { if (cur) settle(cur, true); };
U.reset = function () {
  if (cur) settle(cur, true);
  var M = meterEls(); if (M) { M.root.classList.remove('su-heated', 'su-after', 'su-live', 'su-owned', 'su-swollen'); clearTimeout(settle.t); M.root.style.removeProperty('--su-h'); M.root.style.transform = ''; M.root.style.visibility = ''; M.mf.style.opacity = 0; }
  dropCanvas(); if (layer) { layer.classList.remove('on'); layer.style.clipPath = ''; } deferred.length = 0; U.log.length = 0; U.plays = 0; U.stats.dt.length = 0; rises = {};
};

/* ------------------------------------------------------------------ the heat module: one owner for the meter's rise */
var popWrapped = false;
function hookHeat() {
  var H = WIN.ahHeat; if (!H) return;
  try {
    H.onSpiceRise = null; H.spiceRiseOwner = 'ahSpiceUp';
    if (typeof H.riseHook === 'function' && !H.riseHook.__su) { var nop = function () {}; nop.__su = 1; H.riseHook = nop; }
    if (!popWrapped && typeof H.pop === 'function') {
      popWrapped = true; var pop = H.pop;
      H.pop = function (target) {
        if (U.playing && !(target && target.closest && target.closest('.says,.ahh-lines,.sk-ladder'))) { var a = arguments, self = this; return new Promise(function (res) { deferred.push(function () { res(pop.apply(self, a)); }); }); }
        return pop.apply(this, arguments);
      };
    }
  } catch (e) {}
}
function flushDeferred() { if (!deferred.length) return; var d = deferred.splice(0); setTimeout(function () { d.forEach(function (f) { try { f(); } catch (e) {} }); }, 60); }

/* ------------------------------------------------------------------ hooking the real meter */
var wrapped = false;
function wrapMeter() {
  var S = WIN.ahSpice; if (!S || S.__spiceUp || wrapped) return !!(S && S.__spiceUp);
  wrapped = true; var orig = S.raise, origReset = S.reset;
  S.raise = function (n) {
    var was = S.level, first = !S.shown, r = orig.apply(S, arguments), root = D.getElementById('ah-spice');
    if (root) root.classList.add('su-owned');
    if (S.level > was) { try { play(was, S.level, { first: first }); } catch (e) { try { if (console && console.error) console.error(e); } catch (_) {} } }
    return r;
  };
  if (typeof S.sealed === 'function') { var origSealed = S.sealed; S.sealed = function (w) { var r = origSealed.apply(S, arguments); if (w && w.heat < 3) raiseLater(.5, 'the wish sealed at heat ' + w.heat); return r; }; }
  S.reset = function () { U.skip(); var r = origReset.apply(S, arguments); U.reset(); return r; };
  S.__spiceUp = true; hookHeat();
  return true;
}

/* ------------------------------------------------------------------ rises: the later spicy moments (this module only; hooks, no edits)
   Each is a CHOICE of hers (or her own Stakes level, which she chose), and calls the meter's own raise. RISES.md lists every one. */
var rises = {};
function stakesN() { var n = WIN.ahNight && Math.round(+WIN.ahNight.stakes); return n >= 1 && n <= 4 ? n : 3; }
function once(key, el) { var m = rises[key] || (rises[key] = new WeakSet()); if (m.has(el)) return false; m.add(el); return true; }
function raiseLater(by, why) {
  var S = WIN.ahSpice; if (!S || typeof S.raise !== 'function' || !(by > 0)) return;
  var go = function () { try { S.raise(by); U.log.push({ rise: by, why: why, level: S.level }); } catch (e) {} };
  var wait = function () { if (U.playing) { setTimeout(wait, 120); return; } setTimeout(go, isCalm() ? 200 : 520); };
  setTimeout(wait, 0);
}
function raiseNow(by, why) {
  /* same tick as the hall's own raise: the meter goes up once, so only the top level plays */
  var S = WIN.ahSpice; if (!S || typeof S.raise !== 'function' || !(by > 0)) return;
  try { S.raise(by); U.log.push({ rise: by, why: why, level: S.level }); } catch (e) {}
}
function onMut(recs) {
  for (var i = 0; i < recs.length; i++) {
    var r = recs[i], t = r.target; if (!t || !t.classList) continue;
    if (r.attributeName === 'data-b' && t.classList.contains('ahh-fav')) { if (+t.getAttribute('data-b') >= 2 && once('fav', t)) { var s = stakesN(); raiseLater(s >= 4 ? 1 : .5, 'hall favors read out at stakes ' + s); } }
    else if (r.attributeName === 'class' && t.classList.contains('ahh-line') && t.classList.contains('pick') && once('line', t)) {
      var idx = [].indexOf.call(t.parentNode.querySelectorAll('.ahh-line'), t); raiseNow([1, .5, .5][idx] || 0, 'hall: And yours? line ' + idx);
    }
  }
}
function watchRises() {
  try { var mo = new MutationObserver(onMut); mo.observe(stage || D.body, { attributes: true, attributeFilter: ['data-b', 'class'], subtree: true }); } catch (e) {}
  D.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('button'); if (!b) return;
    var t = (b.textContent || '').replace(/\s+/g, ' ').trim();
    /* C-hall F8/F9: a picture card's text is its label PLUS its sub line ("DanceLet him lead. For now."), so the rule reads the card's own title (.ahq-cap b) */
    var cb = b.classList && b.classList.contains('ahq-card') ? b.querySelector('.ahq-cap b') : null, lab = cb ? (cb.textContent || '').replace(/\s+/g, ' ').trim() : '';
    if ((t === 'Dance' || lab === 'Dance') && once('dance', b)) raiseLater(.5, 'the dance accepted');
    else if ((t === 'Open it and read it' || lab === 'Open it' || /\bahr-card-follow\b/.test(b.className || '') || t === 'Follow him') && once('boldcard', b)) raiseLater(.5, 'the bolder card: ' + (lab || t));
    else if (b.getAttribute('data-heat') && +b.getAttribute('data-heat') >= 1 && once('bold', b)) raiseLater(.5, 'the bolder card');
  }, true);
}

/* ------------------------------------------------------------------ boot */
function boot() {
  stage = D.getElementById('stage') || D.body;
  var tryMeter = function () { return wrapMeter(); };
  if (!tryMeter()) { var n = 0, iv = setInterval(function () { if (tryMeter() || ++n > 40) clearInterval(iv); }, 250); }
  watchRises();
  var idle = function (f) { (WIN.requestIdleCallback ? WIN.requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 400)); };
  idle(function () { try { buildLayer(); loadAtlas(); } catch (e) {} idle(function () { try { warmLayer(); } catch (e) {} }); });
}
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
