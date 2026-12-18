/*ah-guard*/if(window.AHB&&AHB.id!=="202612182000-h26polish")throw AHB.stale("room/look/look.js");
/*ah-fresh*/
/* After Hours, THE RECEPTION: a room you look across by dragging.
   var r = window.ahReception(host, { media, calm, sound:{on(),ctx()}, backdrop });
   host      a positioned element (the story page's #ui); the room fills it
   media     address of this folder's media/ (default: beside this file)
   backdrop  the <video> or <img> last shown; the room arrives from behind a passing shoulder, as the film does
   returns   { ready: Promise<boolean>, done: Promise<'follow'|'stay'>, destroy(), saw() }
             ready is false only if nothing at all could be shown (then use the present two-button question).
             saw() is true if the man was seen before the answer.
   window.ahReception.warm(media) fetches the room ahead of time (call it while the film before is playing).
   Film carries the people. Nothing here is drawn or generated: every picture is a frame of the film. */
(function () {
  'use strict';
  var cs = document.currentScript, BASE = cs && cs.src ? cs.src.replace(/[?#].*$/, '').replace(/[^\/]*$/, '') : '';
  var packs = {};
  /* ---- the room's film: one file, read as it arrives ---- */
  function fetchPack(media) {
    if (packs[media]) return packs[media];
    var P = { meta: null, offs: null, buf: null, got: 0, all: false, failed: false, waits: [] };
    function note() { P.waits = P.waits.filter(function (w) { return !w(); }); }
    P.when = function (test) { return new Promise(function (res, rej) { var w = function () { if (P.failed) { rej(new Error('room film did not load')); return true; } if (test()) { res(); return true; } return false; }; if (!w()) P.waits.push(w); }); };
    P.has = function (i) { return !!P.offs && P.got >= P.offs[i + 1]; };
    P.blob = function (i) { return new Blob([P.buf.subarray(P.offs[i], P.offs[i + 1])], { type: 'image/webp' }); };
    function head() {
      if (P.meta || P.got < 4) return; var n = new DataView(P.buf.buffer, 0, 4).getUint32(0, true); if (P.got < 4 + n) return;
      P.meta = JSON.parse(new TextDecoder().decode(P.buf.subarray(4, 4 + n))); var o = 4 + n, offs = [o]; P.meta.sizes.forEach(function (s) { o += s; offs.push(o); }); P.offs = offs;
    }
    P.done = fetch(media + 'room.bin').then(function (r) {
      if (!r.ok) throw new Error('room.bin ' + r.status);
      var len = +r.headers.get('content-length') || 0;
      if (!r.body || !r.body.getReader) return r.arrayBuffer().then(function (a) { P.buf = new Uint8Array(a); P.got = P.buf.length; head(); P.all = true; note(); });
      P.buf = new Uint8Array(len || 1 << 23); var rd = r.body.getReader();
      return (function pump() { return rd.read().then(function (x) {
        if (x.done) { P.all = true; head(); note(); return; }
        if (P.got + x.value.length > P.buf.length) { var b = new Uint8Array(Math.max(P.buf.length * 2, P.got + x.value.length)); b.set(P.buf.subarray(0, P.got)); P.buf = b; }
        P.buf.set(x.value, P.got); P.got += x.value.length; head(); note(); return pump(); }); })();
    }).catch(function (e) { P.failed = true; note(); delete packs[media]; });
    packs[media] = P; return P;
  }
  var sounds = {};
  function fetchSounds(media) { if (!sounds[media]) sounds[media] = Promise.all(['hall', 'music', 'desk', 'corridor'].map(function (n) { return fetch(media + n + '.mp3').then(function (r) { return r.ok ? r.arrayBuffer() : null; }).catch(function () { return null; }); })); return sounds[media]; }
  function needCss() { if (document.querySelector('link[data-ahr],style[data-ahr]')) return; var has = [].some.call(document.styleSheets, function (s) { return /look\.css/.test(s.href || ''); }); if (has) return; var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = BASE + 'look.css'; l.setAttribute('data-ahr', ''); document.head.appendChild(l); }
  function decode(blob) {
    if (window.createImageBitmap) return createImageBitmap(blob).catch(function () { return viaImg(blob); });
    return viaImg(blob);
  }
  function viaImg(blob) { return new Promise(function (res, rej) { var u = URL.createObjectURL(blob), i = new Image(); i.onload = function () { URL.revokeObjectURL(u); res(i); }; i.onerror = function () { URL.revokeObjectURL(u); rej(new Error('picture')); }; i.src = u; }); }
  function loadImg(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error(src)); }; i.src = src; }); }
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; }, mix = function (a, b, t) { return a + (b - a) * t; },
    sstep = function (a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---- where things are. x is how far you have looked, in screen widths; right is positive ---- */
  var G = {
    start: 0, enterFrom: -0.72,
    crowdL: -44 / 36, crowdR: 46 / 36,            /* film frames 90 .. 0 of the crowd, 36 frames to a screen width */
    deskJoin: -44 / 36 - 14 / 24,                 /* frames 90 .. 104: the feathered mask crosses the lens */
    desk: -1.98, min: -2.26,
    /* the shoulder that joins the crowd to the corridor: smaller and quicker than before, so the dark lasts a moment, never a wall.
       Its width is 1.306*bodyH screen heights; at the film's 9:16 that is ~2.1 screen widths, gone in (.5+bw/2)/bodySpeed either side */
    bodyIn: 1.09, bodyMid: 1.40, bodyOut: 1.71, bodySpeed: 4.6, bodyH: .8,
    corridor: 1.92, max: 2.2,
    seeDesk: -1.52, seeMan: 1.52
  };
  var LIFE = 0;   /* frames either side the crowd lives through when left alone */
  var DOOR = [0.62, 0.235, 0.905, 0.61], DESK = [0.34, 0.30, 1.0, 0.80], CANDLE = [0.553, 0.318];
  var FEATHER = [[95, -0.3], [96, -0.12], [97, 0.06], [98, 0.2], [99, 0.3], [100, 0.46], [101, 0.7], [102, 0.86], [103, 1.05], [104, 1.3]];
  function featherEdge(f) { for (var i = 1; i < FEATHER.length; i++) if (f <= FEATHER[i][0]) { var a = FEATHER[i - 1], b = FEATHER[i]; return mix(a[1], b[1], clamp((f - a[0]) / (b[0] - a[0]), 0, 1)); } return 1.3; }

  var VS = 'attribute vec2 p;uniform vec4 m;varying vec2 uv;varying vec2 sc;void main(){sc=p;uv=p*m.zw+m.xy;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}';
  var FS_STRIP = 'precision highp float;uniform sampler2D A,B,FA,FB,D;uniform float t,mc,dch,par,warm,time,flick,glow,aspect;uniform vec4 tile,cut,door;uniform vec2 hp,candle;varying vec2 uv;varying vec2 sc;' +
    'vec2 dec(vec2 c){vec2 s=c*2.-1.;return sign(s)*s*s*vec2(192./720.,192./1268.);}' +
    'void main(){vec2 u=uv;if(dch>=0.){vec3 d=texture2D(D,clamp(u,0.,1.)).rgb;float z=dch<.5?d.r:d.g;u.x+=(z-.3)*par;}' +
    'float in_=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);vec3 c;' +
    'if(mc>.5){vec2 tu=tile.xy+clamp(u,hp,1.-hp)*tile.zw;vec3 a=texture2D(FA,tu).rgb,b=texture2D(FB,tu).rgb;float w=a.b;' +
    'vec3 ca=texture2D(A,u+dec(a.rg)*2.*t).rgb,cb=texture2D(B,u+dec(b.rg)*2.*(1.-t)).rgb;float wa=t<.5?1.-2.*t*(1.-w):2.*(1.-t)*w;c=mix(cb,ca,wa);}else c=texture2D(A,u).rgb;' +
    /* light that belongs to the place: the candle breathes, the doorway warms when it can be touched, and the call falls across the floor from the right */
    'if(flick>0.){vec2 dd=(u-candle)*vec2(1.,1./aspect*.5677*1.76);float f=exp(-dot(dd,dd)/.02);c*=1.+flick*f*(.10*sin(time*9.1)+.07*sin(time*14.7+1.3)+.05*sin(time*23.));}' +
    'if(glow>0.){vec2 q=(u-door.xy)/door.zw;float g=exp(-dot(q,q)*1.6);c+=c*vec3(1.25,.82,.42)*g*glow*(.85+.15*sin(time*1.7))+vec3(.05,.032,.012)*g*glow;}' +
    /* the call: a door opens off to the right. A wedge of warm light lies across the floor from the right edge, and the edge itself glows */
    'if(warm>0.){float y0=.62+.16*(1.-sc.x);float band=exp(-pow((sc.y-y0)/(.10+.10*sc.x),2.))*smoothstep(.0,.95,sc.x);float edge=smoothstep(.62,1.,sc.x)*smoothstep(.12,.55,sc.y)*(1.-.5*smoothstep(.85,1.,sc.y));float m=band+.55*edge;c+=c*vec3(1.9,1.15,.5)*m*warm+vec3(.22,.13,.045)*m*warm;}' +
    'float al=in_;if(cut.z>.5){float e=cut.x;al*=cut.w>0.?smoothstep(e-.004,e+.004,sc.x):1.-smoothstep(e-.004,e+.004,sc.x);}if(cut.z<-.5){al*=1.-smoothstep(cut.x-.24,cut.x-.03,u.x);}' +
    'gl_FragColor=vec4(c,al);}';
  /* the passing shoulder: velvet, not a hole. The corridor's lamp catches its right edge and a faint sheen rides the cloth */
  var FS_BODY = 'precision mediump float;uniform sampler2D A;uniform float dim,rim;varying vec2 uv;void main(){if(uv.x<0.||uv.x>1.||uv.y<0.){gl_FragColor=vec4(0.);return;}vec2 q=vec2(uv.x,min(uv.y,1.));vec4 c=texture2D(A,q);' +
    'float r=.5*clamp(c.a-texture2D(A,q+vec2(.02,0.)).a,0.,1.)+.35*clamp(c.a-texture2D(A,q+vec2(.06,-.01)).a,0.,1.)+.15*clamp(c.a-texture2D(A,q+vec2(.12,-.02)).a,0.,1.);float sh=c.a*(.35+.65*smoothstep(.1,.95,uv.x))*(1.-smoothstep(.2,1.,uv.y));' +
    'vec3 col=c.rgb*dim+vec3(.36,.24,.13)*r*rim+vec3(.075,.045,.032)*sh*rim;gl_FragColor=vec4(col*c.a,c.a);}';
  var FS_PIC = 'precision mediump float;uniform sampler2D A;uniform vec4 cut;uniform float fade;varying vec2 uv;varying vec2 sc;void main(){float in_=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);vec3 c=texture2D(A,clamp(uv,0.,1.)).rgb*in_*fade;float al=1.;if(cut.z>.5)al=1.-smoothstep(cut.x-.004,cut.x+.004,sc.x);gl_FragColor=vec4(c,al);}';
  var FS_POST = 'precision mediump float;uniform float veil,time,low;varying vec2 sc;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453);}void main(){vec2 q=sc-.5;float v=smoothstep(.36,.95,length(q*vec2(1.05,.92)))*.5;float b=smoothstep(.62,1.,sc.y)*low;float n=(h(gl_FragCoord.xy)-.5)*.035;gl_FragColor=vec4(vec3(0.),clamp(max(max(v,b),veil)+n,0.,1.));}';
  var VS_DUST = 'attribute vec4 q;uniform float time,look,dpr;uniform vec2 res;varying float a;void main(){float z=q.z;vec2 p=q.xy;p.x=fract(p.x-look*(.25+z*1.1)+time*(.004+.006*q.w)+.02*sin(time*.21+q.w*40.));p.y=fract(p.y-time*(.003+.008*q.w)+.015*sin(time*.17+q.w*17.));a=(.05+.11*z)*(.6+.4*sin(time*(.4+q.w)+q.w*31.));gl_PointSize=(1.5+z*z*9.)*dpr;gl_Position=vec4(p.x*2.2-1.1,1.1-p.y*2.2,0.,1.);}';
  var FS_DUST = 'precision mediump float;varying float a;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d)*4.;gl_FragColor=vec4(vec3(1.,.86,.62)*a*smoothstep(1.,.2,r),0.);}';

  function ahReception(host, o) {
    o = o || {}; if (!host) throw new Error('ahReception needs a host'); needCss();
    var media = o.media || BASE + 'media/', calm = !!o.calm, snd = o.sound || {}, dead = false, offs = [], timers = [], raf = 0, readyR, doneR, answered = false;
    var ready = new Promise(function (r) { readyR = r; }), done = new Promise(function (r) { doneR = r; });
    var root = document.createElement('div'); root.className = 'ahr' + (calm ? ' ahr-calm' : ''); root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'The reception. Drag, or use the arrow keys, to look around.'); root.tabIndex = -1;
    root.innerHTML = '<canvas class="ahr-gl" aria-hidden="true"></canvas><div class="ahr-plainview" hidden><img alt=""><img alt=""></div><div class="ahr-drag"></div>' +
      '<div class="ahr-looks"><button data-v="stairs">Staircase</button><button data-v="desk">Desk</button><button data-v="corridor">Corridor</button></div>' +
      '<button class="ahr-hot ahr-hot-desk" aria-label="The porter’s desk" disabled></button><button class="ahr-hot ahr-hot-door" aria-label="The arched door" disabled></button>' +
      '<h2 class="ahr-say">You’re inside.<span class="ahr-say-sub">A man in a dark coat slips out a side door.</span></h2><div class="ahr-cards"></div><p class="ahr-live" aria-live="polite"></p>';
    host.appendChild(root);
    var cv = root.querySelector('.ahr-gl'), dragEl = root.querySelector('.ahr-drag'), say = root.querySelector('.ahr-say'), cardsEl = root.querySelector('.ahr-cards'), hotDesk = root.querySelector('.ahr-hot-desk'), hotDoor = root.querySelector('.ahr-hot-door'), looks = root.querySelector('.ahr-looks'), live = root.querySelector('.ahr-live'), plainEl = root.querySelector('.ahr-plainview');
    function on(t, e, f, p) { t.addEventListener(e, f, p); offs.push(function () { t.removeEventListener(e, f, p); }); }
    function later(ms, f) { var id = setTimeout(function () { if (!dead) f(); }, ms); timers.push(id); return id; }
    var S = { x: G.enterFrom, v: 0, tx: null, tw: 2.2, drag: false, idle: 0, t: 0, clock: 0, seen: false, gone: false, tc: -1, td: -1, deskTouched: false, called: 0, warm: 0, warmT: 0, lean: 0, drifted: false, veil: 0, veilT: 0, zoom: 1.06, zoomT: 1, pivot: [.5, .45], enter: 0, entering: true, cards: [], pick: null, glowDoor: 0, glowDesk: 0, drift: 0, plain: false, view: 'stairs', scale: 1, slow: 0, lifeA: 0, lifePh: 0, lifeF: 0 };
    var gl = null, prog = {}, quad, dustBuf, texes = {}, pack = null, T = null, bodyTex = null, depthTex = null, backTex = null, backBox = null, atlasA = null, atlasB = null, W = 1, H = 1, RW = 1, RH = 1, FX = 0, FY = 0, dpr = 1;

    /* ================= sound: everything comes from where it is ================= */
    var A = null, bufs = null, audioData = null;
    function audio() {
      if (A || dead || !snd.ctx) return A; var c; try { c = snd.ctx(); } catch (e) { } if (!c || !audioData) return null;
      var master = c.createGain(); master.gain.value = 0; master.connect(c.destination); A = { c: c, master: master, src: {}, live: [] }; bufs = {};
      ['hall', 'music', 'desk', 'corridor'].forEach(function (n, i) { var d = audioData[i]; if (!d) return; try { var p = c.decodeAudioData(d.slice(0), function (b) { got(n, b); }, function () { }); if (p && p.then) p.then(function (b) { got(n, b); }).catch(function () { }); } catch (e) { } });
      /* the corridor's own air: a low, close hush that is only there when you face it */
      var nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0), l = 0; for (var i = 0; i < d.length; i++) { l = l * .985 + (Math.random() * 2 - 1) * .015; d[i] = l * 6; }
      A.air = place(loop(nb), G.corridor, .0, 420); return A;
    }
    function got(n, b) { if (!A || dead || bufs[n]) return; bufs[n] = b; if (n === 'hall') A.hall = place(loop(b), .1, .0, 0, .5); if (n === 'music') A.music = place(loop(b), -.5, .0, 1500, .8); }
    function loop(b) { var s = A.c.createBufferSource(); s.buffer = b; s.loop = true; s.start(); A.live.push(s); return s; }
    function place(node, at, gain, lp, spread) {
      var c = A.c, g = c.createGain(), pn = c.createStereoPanner ? c.createStereoPanner() : null, f = null, last = node; g.gain.value = gain;
      if (lp) { f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; last.connect(f); last = f; }
      last.connect(g); if (pn) { g.connect(pn); pn.connect(A.master); } else g.connect(A.master);
      return { g: g, pn: pn, f: f, at: at, spread: spread == null ? 1 : spread };
    }
    function shot(name, at, gain) { if (!A || !bufs[name]) return; var s = A.c.createBufferSource(); s.buffer = bufs[name]; var p = place(s, at, gain); p.one = true; s.start(); A.src[name] = p; }
    function hear(p, base, X, k) { if (!p) return; var d = p.at - X, n = A.c.currentTime; p.g.gain.setTargetAtTime(base / (1 + Math.pow(Math.abs(d) * (k || .55), 2)), n, .12); if (p.pn) p.pn.pan.setTargetAtTime(clamp(d * .62 * p.spread, -1, 1), n, .08); }
    function soundTick(X) {
      var a = audio(); if (!a) return; var onNow = !snd.on || snd.on(), n = a.c.currentTime; a.master.gain.setTargetAtTime(onNow && !S.fadeOut ? 1 : 0, n, S.fadeOut ? .22 : .08);
      hear(a.hall, 1.7, X, .42); hear(a.music, .75, X, .5); if (a.music && a.music.f) a.music.f.frequency.setTargetAtTime(1700 - 900 * clamp(Math.abs(a.music.at - X) / 2.2, 0, 1), n, .2);
      hear(a.air, .085 * sstep(1.0, 2.0, X), X, .2); hear(a.src.desk, 1.0, X, .5); hear(a.src.corridor, 1.1, X, .45);
    }
    function noise(dur, f, q, g, pan, at, type) { if (!A) return; var c = A.c, n = c.currentTime + (at || 0), b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.2); var s = c.createBufferSource(), fl = c.createBiquadFilter(), gn = c.createGain(); s.buffer = b; fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q; gn.gain.value = g; s.connect(fl); fl.connect(gn); out(gn, pan); s.start(n); }
    function thud(f0, f1, dur, g, pan, at) { if (!A) return; var c = A.c, n = c.currentTime + (at || 0), os = c.createOscillator(), gn = c.createGain(); os.frequency.setValueAtTime(f0, n); os.frequency.exponentialRampToValueAtTime(f1, n + dur); gn.gain.setValueAtTime(0, n); gn.gain.linearRampToValueAtTime(g, n + .008); gn.gain.exponentialRampToValueAtTime(.0001, n + dur); os.connect(gn); out(gn, pan); os.start(n); os.stop(n + dur + .03); }
    function out(node, pan) { var c = A.c; if (c.createStereoPanner) { var p = c.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1); node.connect(p); p.connect(A.master); } else node.connect(A.master); }
    var fx = {
      latch: function (pan) { noise(.035, 2900, 5, .5, pan, 0); noise(.03, 2100, 6, .38, pan, .085); thud(128, 62, .22, .5, pan, .1); noise(.5, 520, 3.5, .07, pan, .16); },
      rise: function (pan, at) { noise(.34, 1300, .8, .10, pan, at); thud(92, 54, .16, .30, pan, (at || 0) + .30); noise(.03, 1800, 3, .12, pan, (at || 0) + .30); },
      pick: function () { thud(74, 38, .5, .6, 0, 0); noise(.5, 700, .7, .12, 0, 0); }
    };

    /* ================= pictures ================= */
    function tex(img, lin) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lin === false ? gl.NEAREST : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    function texRGB(img) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    /* film frames: a few kept small for fast looks, the rest decoded as the look reaches them */
    var fine = {}, coarse = {}, busy = {}, nbusy = 0, KEEP = 18, stamp = 0, smallCv = null;
    function wantFrame(i) {
      if (fine[i] || busy[i] || nbusy >= 3 || !pack.has(2 + i)) return; busy[i] = 1; nbusy++;
      decode(pack.blob(2 + i)).then(function (bm) { delete busy[i]; nbusy--; if (dead || !gl) { bm.close && bm.close(); return; } fine[i] = { t: texRGB(bm), s: ++stamp }; bm.close && bm.close(); }).catch(function () { delete busy[i]; nbusy--; });
    }
    function trim(keep) { var ks = Object.keys(fine); if (ks.length <= KEEP) return; ks.sort(function (a, b) { return fine[a].s - fine[b].s; }); for (var i = 0; i < ks.length && Object.keys(fine).length > KEEP; i++) { if (keep[ks[i]]) continue; gl.deleteTexture(fine[ks[i]].t); delete fine[ks[i]]; } }
    function makeCoarse(i) { return decode(pack.blob(2 + i)).then(function (bm) { if (dead || !gl) return; if (!smallCv) { smallCv = document.createElement('canvas'); smallCv.width = 432; smallCv.height = 761; } var c = smallCv.getContext('2d'); c.drawImage(bm, 0, 0, 432, 761); bm.close && bm.close(); coarse[i] = texRGB(smallCv); }); }
    function nearestCoarse(seg, k) { var best = null, bd = 1e9; seg.f.forEach(function (fi, j) { if (coarse[fi] && Math.abs(j - k) < bd) { bd = Math.abs(j - k); best = coarse[fi]; } }); return best; }

    function sizeUp() {
      var r = root.getBoundingClientRect(), fr = o.frame && o.frame.getBoundingClientRect ? o.frame.getBoundingClientRect() : null; RW = Math.max(1, r.width); RH = Math.max(1, r.height);
      if (fr && fr.width > 2 && fr.height > 2) { FX = fr.left - r.left; FY = fr.top - r.top; W = fr.width; H = fr.height; } else { FX = FY = 0; W = RW; H = RH; }
      var box = 'left:' + FX.toFixed(1) + 'px;top:' + FY.toFixed(1) + 'px;width:' + W.toFixed(1) + 'px;height:' + H.toFixed(1) + 'px;right:auto;bottom:auto';
      cv.style.cssText = box + (cv.style.display === 'none' ? ';display:none' : ''); plainEl.style.cssText = box; root.style.setProperty('--ahr-fb', Math.max(0, RH - FY - H).toFixed(1) + 'px');
      dpr = Math.min(2, window.devicePixelRatio || 1) * S.scale;
      var w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } if (gl) gl.viewport(0, 0, w, h);
      if (o.backdrop && o.backdrop.getBoundingClientRect) { var b = o.backdrop.getBoundingClientRect(); if (b.width > 2) backBox = [(b.left - r.left - FX) / W, (b.top - r.top - FY) / H, b.width / W, b.height / H]; }
    }
    function program(vs, fs) { function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; } var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 0, 'q'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p: p, u: u }; }
    function setupGL() {
      gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep }) || cv.getContext('experimental-webgl'); if (!gl) throw new Error('no WebGL');
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      prog.strip = program(VS, FS_STRIP); prog.body = program(VS, FS_BODY); prog.pic = program(VS, FS_PIC); prog.post = program(VS, FS_POST); prog.dust = program(VS_DUST, FS_DUST);
      quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      var n = 54, d = new Float32Array(n * 4), sd = 7; function rnd() { sd = (sd * 16807) % 2147483647; return sd / 2147483647; } for (var i = 0; i < n; i++) { d[i * 4] = rnd(); d[i * 4 + 1] = rnd(); d[i * 4 + 2] = Math.pow(rnd(), 1.8); d[i * 4 + 3] = rnd(); }
      dustBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); S.dustN = n;
      gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      on(cv, 'webglcontextlost', function (e) { e.preventDefault(); if (!dead && !answered) goPlain().then(function (ok) { if (ok && !S.started) { S.started = true; S.begun = true; begin(); readyR(true); } }); });
    }

    /* ---- geometry: a plate is always a little larger than the screen, so there is room to turn inside it ---- */
    var PA = 864 / 1522;
    function plateMap(pan, shiftX, zoom, pivot, swx, swy) {
      var sa = W / H, ph = Math.max(1, sa / PA) * 1.055, pw = ph * PA / sa, slack = pw - 1, ox = -slack * clamp(pan, 0, 1) + shiftX + swx, oy = -(ph - 1) * .42 + swy;
      /* uv = (s - o)/size, with a push in about the pivot */
      var z = zoom, px = pivot[0], py = pivot[1]; return [(px - px / z - ox) / pw, (py - py / z - oy) / ph, 1 / (z * pw), 1 / (z * ph)];
    }
    function toScreen(m, u, v) { return [(u - m[0]) / m[2], (v - m[1]) / m[3]]; }
    function pair(seg, f) { var n = seg.f.length, k = clamp(Math.floor((f - seg.a) / 2), 0, n - 2), t = clamp((f - seg.a - 2 * k) / 2, 0, 1); return { seg: seg, k: k, t: t, A: seg.f[k], B: seg.f[k + 1], tile: seg.t + k }; }
    function bind(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
    function useQuad(p) { gl.useProgram(p.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
    function drawStrip(pr, m, q) {
      var p = prog.strip, u = p.u, a = fine[pr.A], b = fine[pr.B], mc = 0, one = null;
      if (a && b) { mc = 1; a.s = b.s = ++stamp; } else { one = (pr.t < .5 ? a || b : b || a); if (one) one.s = ++stamp; one = one ? one.t : nearestCoarse(pr.seg, pr.k + (pr.t < .5 ? 0 : 1)); if (!one) return false; }
      useQuad(p); gl.uniform4fv(u.m, m); gl.uniform1f(u.mc, mc); gl.uniform1f(u.t, pr.t);
      if (mc) { bind(0, a.t); bind(1, b.t); bind(2, atlasA); bind(3, atlasB); var at = pack.meta.atlas, c = pr.tile % at.c, r = Math.floor(pr.tile / at.c); gl.uniform4f(u.tile, c / at.c, r / at.r, 1 / at.c, 1 / at.r); gl.uniform2f(u.hp, .5 / at.gw, .5 / at.gh); } else { bind(0, one); bind(1, one); }
      bind(4, depthTex); gl.uniform1i(u.A, 0); gl.uniform1i(u.B, 1); gl.uniform1i(u.FA, 2); gl.uniform1i(u.FB, 3); gl.uniform1i(u.D, 4);
      gl.uniform1f(u.dch, q.dch == null ? -1 : q.dch); gl.uniform1f(u.par, q.par || 0); gl.uniform1f(u.warm, q.warm || 0); gl.uniform1f(u.time, S.clock % 600); gl.uniform1f(u.flick, q.flick || 0); gl.uniform1f(u.glow, q.glow || 0); gl.uniform1f(u.aspect, W / H);
      gl.uniform4fv(u.cut, q.cut || [0, 0, 0, 0]); gl.uniform4fv(u.door, q.door || [0, 0, 1, 1]); gl.uniform2fv(u.candle, CANDLE);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return true;
    }
    function bodyAt(cx, rim) {
      if (!bodyTex) return; var bh = G.bodyH, bw = 1.306 * bh * H / W, p = prog.body; useQuad(p); gl.uniform4f(p.u.m, -(cx - bw / 2) / bw, .035 / bh, 1 / bw, 1 / bh); bind(0, bodyTex); gl.uniform1i(p.u.A, 0); gl.uniform1f(p.u.dim, 1); gl.uniform1f(p.u.rim, rim == null ? 1 : rim); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    /* ================= one frame ================= */
    var segs = null, last = 0, acc = 0, nacc = 0;
    function lookX() { return S.x + S.drift + S.lean; }
    function frame(now) {
      raf = 0; if (dead) return; raf = requestAnimationFrame(frame); if (now === last) return; var dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; if (document.hidden) return;
      /* keep 60: drop resolution before frames */
      acc += dt; nacc++; if (nacc >= 45) { var avg = acc / nacc; acc = nacc = 0; if (avg > .0205 && S.scale > .62) { S.slow++; if (S.slow >= 2) { S.scale = Math.max(.6, S.scale * .82); S.slow = 0; sizeUp(); } } else S.slow = 0; }
      step(dt); if (S.plain) return; draw(dt);
    }
    function step(dt) {
      S.clock += dt; if (!S.entering || S.enter > .3) S.t += dt;
      /* the look: follows the finger with a little weight, carries on when let go, never rests behind a body */
      if (S.entering) { S.enter += dt / 3.3; var e = clamp(S.enter, 0, 1); if (!S.drag && S.tx == null) S.x = mix(G.enterFrom, G.start, 1 - Math.pow(1 - e, 3)); if (e >= 1) S.entering = false; }
      if (S.drag) { var k = 1 - Math.exp(-dt * 26); var nx = S.x + (S.fx - S.x) * k; S.v = mix(S.v, (nx - S.x) / dt, .35); S.x = nx; S.idle = 0; }
      else if (S.tx != null) { var w = S.tw, a = -2 * w * S.v - w * w * (S.x - S.tx); S.v += a * dt; S.x += S.v * dt; if (Math.abs(S.x - S.tx) < .002 && Math.abs(S.v) < .01) { S.x = S.tx; S.v = 0; S.tx = null; } S.idle = 0; }
      else if (!S.entering) {
        S.x += S.v * dt; S.v *= Math.exp(-dt * 2.9); if (Math.abs(S.v) < .004) S.v = 0;
        if (S.x < G.min) { S.v += (G.min - S.x) * 60 * dt; S.v *= Math.exp(-dt * 9); } if (S.x > G.max) { S.v += (G.max - S.x) * 60 * dt; S.v *= Math.exp(-dt * 9); }
        if (Math.abs(S.v) < .5) { var to = null; if (S.x > G.bodyIn + .08 && S.x < G.bodyOut + .02) to = (S.v > .05 || (Math.abs(S.v) <= .05 && S.x > G.bodyMid)) ? G.corridor : G.bodyIn - .06; else if (S.x < G.crowdL - .04 && S.x > G.deskJoin - .08) to = (S.v < -.05 || (Math.abs(S.v) <= .05 && S.x < (G.crowdL + G.deskJoin) / 2)) ? G.desk : G.crowdL + .1; if (to != null) glide(to, 3.2); }
        S.idle += dt;
      }
      /* left alone, the room goes on moving */
      var amp = calm ? 0 : (S.x > G.crowdL && S.x < G.bodyIn ? .055 : .02) * sstep(.9, 3, S.idle); S.driftPh = (S.driftPh || 0) + dt * (S.idle > .5 ? 1 : .2); var dT = amp * (Math.sin(S.driftPh * .47) + .35 * Math.sin(S.driftPh * 1.13 + 1)); S.drift += (dT - S.drift) * (1 - Math.exp(-dt * 1.5));
      /* the crowd's own time: hands off, the film runs on near where you look (slow, both ways), so heads and hands keep moving */
      var still = !S.drag && S.tx == null && !S.entering && Math.abs(S.v) < .08 && !answered;
      S.lifeA += ((still && !calm ? 1 : 0) - S.lifeA) * (1 - Math.exp(-dt * (still ? .9 : 4)));
      S.lifePh += dt * (2 * Math.PI / 9); S.lifeF = S.lifeA * LIFE * Math.sin(S.lifePh);
      var X = lookX();
      if (S.td < 0 && X < G.seeDesk) { S.td = 0; shot('desk', G.desk, 1); } else if (S.td >= 0) S.td += dt;
      if (S.tc < 0 && X > G.seeMan) { S.tc = 0; S.seen = true; shot('corridor', G.corridor, 1.25); root.classList.add('ahr-seen'); } else if (S.tc >= 0) S.tc += dt;
      if (S.seen && !S.gone && S.tc > 3.5) { S.gone = true; later(700, function () { showCards(['follow', 'stay']); }); }
      /* the room calls: a latch and warm light from the right. Then, if still nobody looks, the look goes there itself */
      if (!S.seen && !answered && !S.deskCard && !S.cards.length) {
        if (!S.called && S.t > 7) { S.called = 1; S.warmT = 1; if (audio()) fx.latch(.85); later(3200, function () { if (!S.seen) S.warmT = .6; }); }
        if (S.called) S.lean += ((S.drag || S.tx != null ? 0 : (.24 * sstep(7.2, 8.3, S.t) - .14 * sstep(10.2, 12.2, S.t))) - S.lean) * (1 - Math.exp(-dt * 3));
        if (!S.plain && !S.drifted && S.t > 14 && !S.drag && S.idle > .8 && !S.deskCard) { S.drifted = true; glide(G.corridor, 1.15); }
      } else { S.warmT = 0; S.lean *= Math.exp(-dt * 3); }
      S.warm += (S.warmT - S.warm) * (1 - Math.exp(-dt * (S.warmT > S.warm ? 3.2 : .7)));
      S.veil += (S.veilT - S.veil) * (1 - Math.exp(-dt * 6)); S.zoom += (S.zoomT - S.zoom) * (1 - Math.exp(-dt * (answered ? 2.2 : 1.1)));
      if (!S.sayOff && S.t > 7) { S.sayOff = 1; say.classList.add('ahr-off'); }
      S.glowDoor += ((S.gone && !answered ? 1 : 0) - S.glowDoor) * (1 - Math.exp(-dt * 1.2));
      soundTick(X); if (S.plain) plainTick();
    }
    function fold() { if (S.lifeF && S.x > G.crowdL && S.x < G.crowdR) S.x -= S.lifeF * sstep(G.crowdR + .1, G.crowdR - .3, S.x) / 36; S.lifeA = 0; S.lifeF = 0; }
    function glide(to, w) { fold(); S.tx = clamp(to, G.min, G.max); S.tw = w || 2.2; S.entering = false; }
    function deskFrame() { if (S.td < 0) return 104; var f = 104 + S.td * 24; if (f <= 166) return f; var tt = S.td - 62 / 24; return 166 - 7 * (1 - Math.cos(tt * .8)); }
    function corFrame() { return S.tc < 0 ? 240 : Math.min(324, 240 + S.tc * 24); }
    function draw(dt) {
      if (!gl || !segs) return; var X = lookX(), sw = calm ? 0 : 1, swx = sw * .0035 * (Math.sin(S.clock * .53) + .5 * Math.sin(S.clock * 1.21 + 2)), swy = sw * .003 * Math.sin(S.clock * .41 + 1), need = {}, list = [];
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      var z = S.zoom, pv = S.pivot, dir = S.v < 0 ? -1 : 1, hot = { desk: null, door: null };
      function plan(pr, ahead) { need[pr.A] = need[pr.B] = 1; list.push(pr.A, pr.B); if (ahead) { for (var j = 1; j <= 3; j++) { var k = pr.k + (ahead > 0 ? 1 + j : -j); if (k >= 0 && k < pr.seg.f.length) list.push(pr.seg.f[k]); } } }
      var warm = S.warm * (calm ? .6 : 1) * sstep(G.deskJoin, G.crowdL + .2, X);   /* at the desk the film has its own door and its own light */
      /* the entry: the last film picture, and the shoulder that takes it away */
      var eb = S.enter < .46 && backTex ? S.enter / .46 : -1, ecx = eb >= 0 ? mix(2.35, -1.45, eb) : 0;
      if (X <= G.deskJoin) {                                     /* the desk */
        var pd = pair(segs.desk, deskFrame()); plan(pd, 1); var mD = plateMap(mix(.98, .42, sstep(G.deskJoin + .1, G.min, X)), 0, z, pv, swx, swy);
        drawStrip(pd, mD, { dch: 0, par: (X - G.desk) * .05 + swx * 1.6, warm: warm, glow: 0 }); hot.desk = mD;
      } else if (X < G.bodyOut) {                                /* the crowd, and either join */
        var f = X >= G.crowdL ? clamp(46 - 36 * X + S.lifeF * sstep(G.crowdR + .1, G.crowdR - .3, X), 0, 90) : 90 + (G.crowdL - X) * 24, pc = pair(segs.crowd, f); plan(pc, -dir * (Math.abs(S.v) > .05 ? 1 : 0) || 1);
        var pan = X >= G.crowdL ? mix(.08, .92, (X - G.crowdL) / (G.crowdR - G.crowdL)) : mix(.08, .98, sstep(93, 98, f)), shift = X > G.crowdR ? -(X - G.crowdR) * .9 : 0;
        var cx = .5 + (G.bodyMid - X) * G.bodySpeed, inJoin = X > G.bodyIn - .02, mC = plateMap(Math.min(1, pan + Math.max(0, X - G.crowdR) * .3), shift, z, pv, swx, swy);
        if (eb >= 0) { var pp = prog.pic; useQuad(pp); var bb = backBox || [0, 0, 1, 1]; gl.uniform4f(pp.u.m, -bb[0] / bb[2], -bb[1] / bb[3], 1 / bb[2], 1 / bb[3]); bind(0, backTex); gl.uniform1i(pp.u.A, 0); gl.uniform1f(pp.u.fade, 1); gl.uniform4f(pp.u.cut, 0, 0, 0, 0); gl.blendFunc(gl.ONE, gl.ZERO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        drawStrip(pc, mC, { warm: warm, cut: eb >= 0 ? [ecx, 0, 1, 1] : inJoin && cx < 1.4 ? [cx, 0, 1, -1] : null });
        if (f > 96.5) { var pd2 = pair(segs.desk, deskFrame()); plan(pd2, 0); drawStrip(pd2, mC, { warm: warm, cut: [featherEdge(f), 0, -1, 0] }); hot.desk = f > 101 ? mC : null; }
        if (inJoin) {
          if (cx < 1.4) { var pk = pair(segs.cor, corFrame()); plan(pk, 1); var mK = plateMap(mix(0, .72, sstep(G.bodyMid - .1, G.bodyOut, X)), .30 * (1 - sstep(G.bodyMid - .2, G.bodyOut, X)), z, pv, swx, swy); drawStrip(pk, mK, { dch: 1, par: (X - G.corridor) * .05, warm: warm * .5, flick: calm ? 0 : 1, cut: [cx, 0, 1, 1], glow: S.glowDoor * .16, door: doorGlow() }); if (X > G.seeMan) hot.door = mK; }
          else { var pk0 = pair(segs.cor, 240); list.push(pk0.A, pk0.B); }
          bodyAt(cx, 1 + .4 * S.warm);
        } else if (X > .3) { var pk1 = pair(segs.cor, corFrame()); list.push(pk1.A, pk1.B); }
        if (X < G.crowdL + .5) { var pd3 = pair(segs.desk, deskFrame()); list.push(pd3.A, pd3.B); }
        if (eb >= 0) bodyAt(ecx);
      } else {                                                   /* the corridor */
        var pk2 = pair(segs.cor, corFrame()); plan(pk2, 1); var mK2 = plateMap(mix(.72, 1, sstep(G.bodyOut, G.max, X)), 0, z, pv, swx, swy);
        drawStrip(pk2, mK2, { dch: 1, par: (X - G.corridor) * .05 + swx * 1.6, warm: warm * .5, flick: calm ? 0 : 1, glow: S.glowDoor * .16, door: doorGlow() }); hot.door = mK2;
      }
      /* dust in the light, then the dark at the edges */
      if (!calm) { var pdu = prog.dust; gl.useProgram(pdu.p); gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.uniform1f(pdu.u.time, S.clock); gl.uniform1f(pdu.u.look, X); gl.uniform1f(pdu.u.dpr, dpr); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, S.dustN); }
      var po = prog.post; useQuad(po); gl.uniform4f(po.u.m, 0, 0, 1, 1); gl.uniform1f(po.u.veil, S.veil); gl.uniform1f(po.u.time, calm ? 0 : S.clock % 10); gl.uniform1f(po.u.low, S.cards.length ? .62 : .38); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      list.forEach(wantFrame); trim(need); placeHots(hot);
    }
    function doorGlow() { return [(DOOR[0] + DOOR[2]) / 2 + .03, (DOOR[1] + DOOR[3]) / 2 + .02, .12, .2]; }
    function placeHots(hot) {
      function put(b, m, r, live) {
        if (!m || !live) { if (!b.disabled) { b.disabled = true; b.style.display = 'none'; } return; }
        var a = toScreen(m, r[0], r[1]), c = toScreen(m, r[2], r[3]), x0 = FX + clamp(a[0], 0, 1) * W, x1 = FX + clamp(c[0], 0, 1) * W, y0 = Math.max(64, FY + clamp(a[1], 0, 1) * H), y1 = Math.min(FY + clamp(c[1], 0, 1) * H, RH - (S.cards.length ? cardsEl.offsetHeight + 8 : 0));
        if (x1 - x0 < 44 || y1 - y0 < 44) { if (!b.disabled) { b.disabled = true; b.style.display = 'none'; } return; }
        b.style.cssText = 'display:block;transform:translate(' + x0.toFixed(1) + 'px,' + y0.toFixed(1) + 'px);width:' + (x1 - x0).toFixed(1) + 'px;height:' + (y1 - y0).toFixed(1) + 'px'; b.disabled = false;
      }
      put(hotDesk, hot.desk, DESK, !answered && !S.entering); put(hotDoor, hot.door, DOOR, !answered && S.gone);
    }

    /* ================= the answer rises out of the room ================= */
    var CARD = { follow: { label: 'Follow him', sub: 'Whoever he is, he’s in a hurry.', pic: 'corridor-after.jpg', pos: '96% 37%', size: '200%' }, stay: { label: 'Stay at the desk', sub: 'Be good. Hand over the envelope.', pic: 'desk.jpg', pos: '100% 29%', size: '143%' } };
    function showCards(keys) {
      if (answered || dead) return; var added = 0;
      keys.forEach(function (k) {
        if (S.cards.indexOf(k) >= 0) return; var c = CARD[k], b = document.createElement('button'); b.className = 'ahr-card ahr-card-' + k; b.setAttribute('data-k', k); b.setAttribute('aria-label', c.label + '. ' + c.sub);
        b.innerHTML = '<span class="ahr-card-in"><span class="ahr-pic" style="background-image:url(' + media + c.pic + ');background-position:' + c.pos + ';background-size:' + c.size + '"></span><b>' + c.label + '</b><em class="ahr-sub">' + c.sub + '</em><i></i></span>';
        b.style.animationDelay = (added * .13) + 's'; on(b, 'click', function () { choose(k); });
        if (k === 'follow') cardsEl.insertBefore(b, cardsEl.firstChild); else cardsEl.appendChild(b); S.cards.push(k); if (audio() && !calm) fx.rise(k === 'follow' ? .5 : -.5, added * .13); added++;
      });
      if (!added) return; cardsEl.classList.toggle('ahr-two', S.cards.length > 1); root.classList.add('ahr-has-cards'); say.classList.add('ahr-off');
      live.textContent = S.cards.length > 1 ? 'Two cards: Follow him, or Stay at the desk.' : 'A card: Stay at the desk.';
    }
    function choose(k) {
      if (answered || dead) return; answered = true; S.pick = k; root.classList.add('ahr-answered'); [].forEach.call(cardsEl.children, function (b) { b.disabled = true; b.classList.add(b.getAttribute('data-k') === k ? 'ahr-picked' : 'ahr-passed'); });
      hotDesk.disabled = hotDoor.disabled = true; if (audio()) fx.pick();
      var fin = function () { if (S.finished) return; S.finished = true; S.fadeOut = true; doneR(k); };
      if (S.plain || calm) { root.classList.add('ahr-dark'); later(calm ? 120 : 520, fin); return; }
      /* the look goes where you chose, and in */
      /* the look leans into what you chose and goes in; it never swings back across the whole room (the film cuts there instead) */
      S.drag = false; var to = k === 'follow' ? G.corridor + .08 : G.desk; if (Math.abs(to - lookX()) < .6) glide(to, 3.4); else { fold(); S.tx = null; S.v = 0; }
      S.pivot = k === 'follow' ? [.72, .40] : [.62, .46]; S.zoomT = 1.22;
      later(420, function () { S.veilT = .82; }); later(760, fin); on(root, 'pointerdown', function () { S.veilT = .82; fin(); });
    }

    /* ================= touch, keys ================= */
    var pid = null, px = 0, trail = [], tap0 = null;
    on(dragEl, 'pointerdown', function (e) {
      if (answered || S.plain || pid != null) return; pid = e.pointerId; tap0 = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0 }; try { dragEl.setPointerCapture(pid); } catch (_) { } px = e.clientX; trail = [[px, performance.now()]]; fold(); S.drag = true; S.tx = null; S.fx = S.x; S.entering = false; S.x += S.drift; S.fx = S.x; S.drift = 0; root.classList.add('ahr-touched'); later(900, function () { say.classList.add('ahr-off'); }); audio();
    });
    on(dragEl, 'pointermove', function (e) {
      if (e.pointerId !== pid) return; if (tap0) tap0.far = Math.max(tap0.far, Math.hypot(e.clientX - tap0.x, e.clientY - tap0.y)); var dx = (e.clientX - px) / W; px = e.clientX; var over = S.fx < G.min ? G.min - S.fx : S.fx > G.max ? S.fx - G.max : 0; S.fx -= dx * 1.05 / (1 + over * 9); trail.push([px, performance.now()]); if (trail.length > 6) trail.shift();
    });
    function up(e) {
      if (e.pointerId !== pid) return; pid = null; S.drag = false; var a = trail[0], b = trail[trail.length - 1], dtm = (b[1] - a[1]) / 1000; var v = dtm > .01 && performance.now() - b[1] < 90 ? -(b[0] - a[0]) / W / dtm * 1.05 : 0; S.v = clamp(mix(S.v, v, .7), -4.5, 4.5);
      var t = tap0; tap0 = null; if (e.type !== 'pointerup' || !t) return; t.far = Math.max(t.far, Math.hypot(e.clientX - t.x, e.clientY - t.y));
      if (t.far < 9 && performance.now() - t.t < 450) { S.v = 0; S.fx = S.x; [hotDoor, hotDesk].some(function (h) { if (h.disabled || h.style.display === 'none') return false; var q = h.getBoundingClientRect(); if (e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom) { h.click(); return true; } return false; }); }
    }
    on(dragEl, 'pointerup', up); on(dragEl, 'pointercancel', up); on(dragEl, 'lostpointercapture', function (e) { if (e.pointerId === pid) up({ pointerId: pid, type: 'pointercancel', clientX: px, clientY: 0 }); });
    var VIEW = { stairs: G.start, desk: G.desk, corridor: G.corridor };
    [].forEach.call(looks.children, function (b) { on(b, 'click', function () { var v = b.getAttribute('data-v'); root.classList.add('ahr-touched'); say.classList.add('ahr-off'); if (S.plain) plainShow(v); else glide(VIEW[v], 2.4); }); });
    on(document, 'keydown', function (e) {
      if (answered || dead || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return; var tg = e.target; if (tg && (/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || tg.isContentEditable)) return; var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); say.classList.add('ahr-off');
      if (S.plain) { var order = ['desk', 'stairs', 'corridor'], i = clamp(order.indexOf(S.view) + d, 0, 2); plainShow(order[i]); return; }
      if (S.drag) { pid = null; tap0 = null; S.drag = false; }   /* the keys take over from a finger that never lifted */
      var stops = [G.desk, -.75, G.start, .75, G.corridor], cur = S.tx != null ? S.tx : S.x, j = 0; stops.forEach(function (s, n) { if (Math.abs(s - cur) < Math.abs(stops[j] - cur)) j = n; }); glide(stops[clamp(j + d, 0, stops.length - 1)], 2.6);
    });
    on(hotDesk, 'click', function () { if (answered) return; S.deskTouched = true; say.classList.add('ahr-off'); if (S.seen) { if (S.gone) showCards(['follow', 'stay']); } else { S.deskCard = true; showCards(['stay']); } });
    on(hotDoor, 'click', function () { if (answered || !S.gone) return; showCards(['follow', 'stay']); var b = cardsEl.querySelector('.ahr-card-follow'); if (b) { b.classList.remove('ahr-nudge'); void b.offsetWidth; b.classList.add('ahr-nudge'); } });
    on(window, 'resize', function () { sizeUp(); });

    /* ================= the plain room: three views, real buttons, the same answers ================= */
    var plainImgs = plainEl.querySelectorAll('img'), plainTop = 0;
    function goPlain(soft) {
      if (S.plain || dead) return Promise.resolve(false); S.plain = true; S.soft = !!soft; root.classList.add('ahr-plain'); cv.style.display = 'none'; dragEl.style.display = 'none'; plainEl.hidden = false; hotDesk.style.display = hotDoor.style.display = 'none'; if (!soft) freeGL();
      return loadImg(media + 'stairs.jpg').then(function () { plainImgs[0].src = media + 'stairs.jpg'; plainImgs[0].className = 'on'; ['desk.jpg', 'corridor.jpg', 'corridor-after.jpg'].forEach(function (n) { loadImg(media + n).catch(function () { }); }); looks.querySelector('[data-v=stairs]').setAttribute('aria-current', 'true'); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } return true; }).catch(function () { return false; });
    }
    /* the film arrived late: leave the plain views for the moving room, from the view you are on */
    function upgrade() {
      if (!S.plain || !S.soft || dead || answered || !gl) return; S.plain = false; S.soft = false; root.classList.remove('ahr-plain'); cv.style.display = ''; dragEl.style.display = ''; sizeUp();
      S.x = VIEW[S.view] != null ? VIEW[S.view] : S.x; S.v = 0; S.tx = null; S.entering = false; S.enter = 1; plainEl.style.transition = 'opacity .6s'; plainEl.style.opacity = 0; later(650, function () { plainEl.hidden = true; plainEl.style.opacity = ''; plainEl.style.transition = ''; });
      [].forEach.call(looks.children, function (b) { b.removeAttribute('aria-current'); });
    }
    function plainPic(n) { var nx = plainImgs[1 - plainTop], old = plainImgs[plainTop]; nx.src = media + n; nx.className = 'on'; old.className = ''; plainTop = 1 - plainTop; }
    function plainShow(v) {
      if (answered || S.view === v) return; S.view = v; [].forEach.call(looks.children, function (b) { if (b.getAttribute('data-v') === v) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      plainPic(v === 'stairs' ? 'stairs.jpg' : v === 'desk' ? 'desk.jpg' : S.gone ? 'corridor-after.jpg' : 'corridor.jpg'); S.x = VIEW[v];
      if (v === 'corridor' && !S.seen) { S.seen = true; S.tc = 0; shot('corridor', G.corridor, 1.25); later(calm ? 1500 : 2300, function () { S.gone = true; if (S.view === 'corridor') plainPic('corridor-after.jpg'); later(calm ? 200 : 900, function () { showCards(['follow', 'stay']); }); }); }
      if (v === 'desk') { if (S.td < 0) { S.td = 0; shot('desk', G.desk, 1); } if (!S.seen) { S.deskCard = true; later(calm ? 150 : 700, function () { if (S.view === 'desk' && !S.seen) showCards(['stay']); }); } }
    }
    function plainTick() { if (!S.seen && !answered && !S.drifted && S.t > 14 && !S.deskCard) { S.drifted = true; plainShow('corridor'); } if (!S.seen && !S.called && S.t > 7) { S.called = 1; if (audio()) fx.latch(.85); } }

    /* ================= start ================= */
    function freeGL() { if (!gl) return; try { Object.keys(fine).forEach(function (k) { gl.deleteTexture(fine[k].t); }); Object.keys(coarse).forEach(function (k) { gl.deleteTexture(coarse[k]); }); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { } fine = {}; coarse = {}; gl = null; }
    function destroy() {
      if (dead) return; dead = true; if (raf) cancelAnimationFrame(raf); timers.forEach(clearTimeout); offs.forEach(function (f) { f(); }); offs = [];
      if (A) { try { var n = A.c.currentTime; A.master.gain.cancelScheduledValues(n); A.master.gain.setTargetAtTime(0, n, .08); var a = A; setTimeout(function () { a.live.forEach(function (s) { try { s.stop(); } catch (e) { } }); try { a.master.disconnect(); } catch (e) { } }, 500); } catch (e) { } A = null; }
      freeGL(); cv.width = cv.height = 1; root.remove(); if (!S.finished) { S.finished = true; }
    }
    fetchSounds(media).then(function (d) { audioData = d; });
    function begin() {
      sizeUp(); last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); root.classList.add('ahr-on'); var ae = document.activeElement; if (!ae || ae === document.body || !ae.offsetParent) try { root.focus({ preventScroll: true }); } catch (e) { } on(document, 'visibilitychange', function () { if (!document.hidden) last = performance.now(); });
    }
    (function start() {
      var test = /[?&]ahr=plain/.test(location.search);
      if (calm || test || o.plain) { goPlain().then(function (ok) { if (ok) begin(); readyR(ok); }); return; }
      try { setupGL(); } catch (e) { if (window.console) console.info('After Hours reception: ' + e.message); goPlain().then(function (ok) { if (ok) begin(); readyR(ok); }); return; }
      pack = fetchPack(media); var late = false, tm = setTimeout(function () { late = true; if (!S.started) goPlain(true).then(function (ok) { if (ok || S.plain) { if (!S.begun) { S.begun = true; begin(); } } readyR(ok || !!S.plain); }); }, o.patience || 2500);
      Promise.all([pack.when(function () { return pack.all && pack.meta; }), loadImg(media + 'body.webp'), loadImg(media + 'depth.webp')]).then(function (r) {
        if (dead || (late && !S.soft)) return; segs = pack.meta.segs;
        var first = pair(segs.crowd, 46 - 36 * G.enterFrom), coarseList = []; segs.crowd.f.forEach(function (fi, j) { if (j % 4 === 0) coarseList.push(fi); }); coarseList.push(segs.desk.f[0], segs.desk.f[segs.desk.f.length - 1], segs.cor.f[0], segs.cor.f[segs.cor.f.length - 1]);
        return Promise.all([decode(pack.blob(0)), decode(pack.blob(1))].concat(coarseList.map(makeCoarse))).then(function (at) {
          if (dead || (late && !S.soft) || !gl) return; clearTimeout(tm); atlasA = tex(at[0]); atlasB = tex(at[1]); at[0].close && at[0].close(); at[1].close && at[1].close();
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); bodyTex = tex(r[1]); depthTex = tex(r[2]);
          if (o.backdrop) { try { sizeUp(); backTex = tex(o.backdrop); if (gl.getError()) backTex = null; } catch (e) { backTex = null; } }
          if (!backTex) S.enter = .46;
          [first.A, first.B].forEach(wantFrame); if (late) { if (window.console) console.info('After Hours reception: the film arrived late; the room moves now'); upgrade(); return; }
          S.started = true; begin(); readyR(true);
        });
      }).catch(function (e) { if (dead || late) { if (S.soft) { S.soft = false; freeGL(); } return; } clearTimeout(tm); if (window.console) console.info('After Hours reception: ' + (e && e.message)); goPlain().then(function (ok) { if (ok) begin(); readyR(ok); }); });
    })();
    return { ready: ready, done: done, destroy: destroy, saw: function () { return S.seen; }, el: root, _s: S, _g: G, _glide: glide, _look: lookX, _a: function () { return A; } };
  }
  ahReception.warm = function (media) { media = media || BASE + 'media/'; needCss(); fetchSounds(media); var p = fetchPack(media); ['stairs.jpg', 'body.webp', 'depth.webp', 'desk.jpg', 'corridor-after.jpg'].forEach(function (n) { var i = new Image(); i.src = media + n; }); return p.done; };
  window.ahReception = ahReception;
})();
