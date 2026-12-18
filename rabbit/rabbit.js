/* After Hours: the fall. Installed as rabbit/rabbit.js by apply.py. Global: window.ahFall.
   Between "Go in together" (the last front-door screen) and the first story film, the player falls down a shaft: the screen shrinks into the wax seal and drops
   away, a dark spiralling shaft rushes past (gilt motes, masks, cards, an invitation, wax, a keyhole; no words), and the fall lands, through a keyhole of light,
   on the first frame of the film, which then begins. 4.0 s. Drawn in code (WebGL shader, or a canvas if WebGL is off). Sound is synthesized on the page's own audio
   context, only when the sound is on. Calm: a still 1.0 s dissolve (no motion). It never touches a film: it shows media/1-intro-first.jpg as it is, and the
   film starts at the moment the fall lands. Taps are held only while it plays. Loaded AFTER the main script and motion/motion.js. */
(function () {
  'use strict';
  if (window.ahFall) return;
  var D = document, $ = function (s, r) { return (r || D).querySelector(s) };
  var stage = $('#stage'), filmEl = $('#film');
  if (!stage || !filmEl) return;
  var CALM = (typeof calm !== 'undefined') && calm;
  var NOW = function () { return performance.now() };
  var TOTAL = 4000, ROOT_MS = 900, CALM_ROOT = 420, CALM_TOTAL = 1000;
  var TWIST = .34, RING = 1.4, WALL = .17;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x }
  function sstep(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
  function mix(a, b, k) { return a + (b - a) * k }
  function hash(n) { var s = Math.sin(n * 91.345) * 47453.5453; return s - Math.floor(s) }

  /* ---------- the motion curves: depth Z(t) and spin(t), tabulated once ---------- */
  var VMAX = 2.6, DT = .01, ZT = [0], ST = [0];
  function speed(t) { return (.25 + (VMAX - .25) * sstep(0, 1.5, t)) * (1 - sstep(2.9, 4.0, t)) }
  function spinRate(t) { return .45 * sstep(0, 1.3, t) * (1 - sstep(3.0, 4.0, t)) }
  (function () { for (var i = 1; i <= 460; i++) { var t = (i - .5) * DT; ZT[i] = ZT[i - 1] + speed(t) * DT; ST[i] = ST[i - 1] + spinRate(t) * DT } })();
  function tab(A, t) { var x = clamp(t, 0, 4.59) / DT, i = Math.floor(x); return A[i] + (A[i + 1] - A[i]) * (x - i) }
  var Zof = function (t) { return tab(ZT, t) }, Sof = function (t) { return tab(ST, t) };

  /* ---------- the things that fall past: [kind, second it passes the camera, angle, how far from the wall] ---------- */
  var ITEMS = [['seal', 1.05, .3, .5], ['card', 1.45, 2.1, .62], ['mask', 1.75, 4.2, .66], ['key', 2.0, 1.0, .58], ['inv', 2.25, 3.3, .64], ['card', 2.5, 5.4, .6], ['mask', 2.7, .4, .68], ['seal', 2.85, 2.7, .52]];
  ITEMS.forEach(function (it) { it.W = Zof(it[1]) + .3 });
  var MOTES = [];
  (function () { for (var i = 0; i < 64; i++) MOTES.push({ a: hash(i + 1) * 6.2832, W: hash(i + 77) * 8, f: .25 + hash(i + 33) * .72, s: hash(i + 5), g: hash(i + 9) > .8 }) })();

  /* ---------- pictures: the film's own first frame, as it is ---------- */
  var IMG = {};
  function pic(name) { if (IMG[name]) return IMG[name]; var i = new Image(); i.decoding = 'async'; i.src = new URL('media/' + name + '.jpg', D.baseURI).href; IMG[name] = i; return i }

  /* ---------- the shaft: one shader, or (WebGL off) a canvas drawing of the same ---------- */
  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
    'uniform vec2 uRes;uniform vec2 uC;uniform float uZ;uniform float uSp;uniform float uAmt;uniform float uT;uniform float uGlow;\n' +
    'float h1(float n){return fract(sin(n*91.345)*47453.5453);}\n' +
    'void main(){\n' +
    ' vec2 p=(gl_FragCoord.xy-uC*uRes)/uRes.y;\n' +
    ' float r=length(p);float a=atan(p.y,p.x);\n' +
    ' float d=' + WALL + '/(r+.012);\n' +
    ' float z=d+uZ;float ang=(a+uSp+z*' + TWIST + ')/6.2831853;\n' +
    ' float fog=smoothstep(.0,.42,r);float far=smoothstep(.05,.24,r);\n' +
    ' vec3 col=mix(vec3(.031,.035,.043),vec3(.105,.017,.034),fog);\n' +
    ' float cz=z*' + RING + ';float iz=floor(cz);float fz=fract(cz);\n' +
    ' float sa=ang*18.+h1(iz)*3.;float fa=fract(sa);float ia=floor(sa);\n' +
    ' col*=.78+.5*h1(iz*7.+ia*3.1);\n' +
    ' float seam=(1.-smoothstep(0.,.09,fz))+(1.-smoothstep(0.,.06,fa))*.7;\n' +
    ' col+=vec3(.88,.70,.42)*seam*.34*far;\n' +
    ' float la=ang*30.;float lid=floor(la);float lf=fract(la)-.5;float sd=h1(lid+3.);\n' +
    ' float ln=1.-smoothstep(0.,.03+.05*sd,abs(lf));\n' +
    ' float q=fract(z*(.16+.18*sd)+sd*13.);\n' +
    ' float al=smoothstep(0.,.05,q)*(1.-smoothstep(.12,.34,q));\n' +
    ' col+=mix(vec3(.88,.70,.42),vec3(.96,.87,.67),sd)*ln*al*(.35+.65*h1(lid))*fog*far*.95;\n' +
    ' float rg=1.-smoothstep(0.,.035,abs(fract(z*.35)-.5));\n' +
    ' col+=vec3(.82,.23,.30)*rg*.42*fog*far;\n' +
    ' col*=pow(fog,.8)*(1.-.5*smoothstep(.5,1.,r));\n' +
    ' col+=vec3(1.,.82,.5)*exp(-r*r*34./(.25+uGlow))*uGlow*.9;\n' +
    ' col*=uAmt;\n' +
    ' col+=(h1(gl_FragCoord.x*1.7+gl_FragCoord.y*3.1+uT*60.)-.5)*.014;\n' +
    ' gl_FragColor=vec4(col,1.);}';
  var gl_ = null, glTried = false;
  function glBuild() {
    if (glTried) return gl_; glTried = true;
    try {
      var c = D.createElement('canvas'); c.width = 160; c.height = 256;
      var gl = c.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return null;
      var mk = function (t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null };
      var v = mk(gl.VERTEX_SHADER, VS), f = mk(gl.FRAGMENT_SHADER, FS); if (!v || !f) return null;
      var pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
      gl.useProgram(pr);
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var al = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
      var u = {}; ['uRes', 'uC', 'uZ', 'uSp', 'uAmt', 'uT', 'uGlow'].forEach(function (k) { u[k] = gl.getUniformLocation(pr, k) });
      c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); gl_ = null }, false);
      gl_ = { c: c, gl: gl, u: u }; return gl_;
    } catch (e) { return null }
  }

  /* ---------- the drawn things (unit shapes, size 1 = about half their width) ---------- */
  function keyhole(x) {
    x.moveTo(-.22, .02); x.lineTo(-.4, .98); x.lineTo(.4, .98); x.lineTo(.22, .02);
    x.arc(0, -.36, .5, .43, Math.PI - .43, true); x.closePath();
  }
  /* the shaft's own light: far things sit in its dark red-black, near things are lit; k = 0 (lit) .. 1 (in the dark) */
  function sh(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, T = [14, 4, 10];
    return 'rgb(' + Math.round(mix(r, T[0], k)) + ',' + Math.round(mix(g, T[1], k)) + ',' + Math.round(mix(b, T[2], k)) + ')';
  }
  function drawItem(x, kind, S, a, k) {
    x.save(); x.globalAlpha = a; k = k || 0;
    var GILT = sh('#e0c17f', k), RUBY = sh('#d83b4d', k), OX = sh('#8c1228', k), CREAM = '#f7f4ef', BLK = '#08090b';
    if (kind === 'mask') {
      x.beginPath(); x.moveTo(-1, -.1); x.quadraticCurveTo(-1, -.58, -.4, -.52); x.quadraticCurveTo(0, -.36, .4, -.52); x.quadraticCurveTo(1, -.58, 1, -.1);
      x.quadraticCurveTo(.92, .52, .36, .42); x.quadraticCurveTo(0, .16, -.36, .42); x.quadraticCurveTo(-.92, .52, -1, -.1); x.closePath();
      x.moveTo(-.62, -.05); x.quadraticCurveTo(-.4, -.28, -.16, -.05); x.quadraticCurveTo(-.4, .18, -.62, -.05); x.closePath();
      x.moveTo(.62, -.05); x.quadraticCurveTo(.4, -.28, .16, -.05); x.quadraticCurveTo(.4, .18, .62, -.05); x.closePath();
      var mg = x.createLinearGradient(-1, -.6, 1, .6); mg.addColorStop(0, sh('#2a1217', k)); mg.addColorStop(1, sh('#0d0507', k)); x.fillStyle = mg; x.fill('evenodd'); x.lineWidth = .06; x.strokeStyle = GILT; x.stroke();
      x.beginPath(); x.moveTo(-1, -.1); x.quadraticCurveTo(-1, -.58, -.4, -.52); x.quadraticCurveTo(0, -.36, .4, -.52); x.quadraticCurveTo(1, -.58, 1, -.1); x.lineWidth = .03; x.strokeStyle = sh('#f5dfac', Math.min(1, k + .25)); x.stroke();
    } else if (kind === 'card') {
      x.beginPath(); if (x.roundRect) x.roundRect(-.62, -.9, 1.24, 1.8, .12); else x.rect(-.62, -.9, 1.24, 1.8);
      var cg = x.createLinearGradient(-.62, -.9, .62, .9); cg.addColorStop(0, sh(CREAM, k * .6)); cg.addColorStop(1, sh(CREAM, Math.min(1, k * .6 + .38))); x.fillStyle = cg; x.fill(); x.lineWidth = .05; x.strokeStyle = GILT; x.stroke();
      x.beginPath(); x.moveTo(0, .34); x.bezierCurveTo(-.5, -.04, -.26, -.42, 0, -.16); x.bezierCurveTo(.26, -.42, .5, -.04, 0, .34); x.fillStyle = RUBY; x.fill();
    } else if (kind === 'inv') {
      x.beginPath(); x.rect(-.85, -.6, 1.7, 1.2); var ig = x.createLinearGradient(-.85, -.6, .85, .6); ig.addColorStop(0, sh('#e9dfc9', k * .6)); ig.addColorStop(1, sh('#e9dfc9', Math.min(1, k * .6 + .38))); x.fillStyle = ig; x.fill(); x.lineWidth = .045; x.strokeStyle = GILT; x.stroke();
      x.beginPath(); x.moveTo(-.85, -.6); x.lineTo(0, .12); x.lineTo(.85, -.6); x.lineWidth = .04; x.strokeStyle = 'rgba(140,18,40,.55)'; x.stroke();
      x.beginPath(); x.arc(0, .12, .2, 0, 6.3); x.fillStyle = OX; x.fill(); x.lineWidth = .03; x.strokeStyle = RUBY; x.stroke();
    } else if (kind === 'seal') {
      x.beginPath(); x.arc(0, 0, .78, 0, 6.3); x.fillStyle = OX; x.fill();
      x.lineWidth = .07; x.strokeStyle = RUBY; x.stroke();
      x.beginPath(); x.arc(0, 0, .5, 0, 6.3); x.lineWidth = .045; x.strokeStyle = GILT; x.stroke();
      x.beginPath(); x.arc(-.2, -.22, .2, 0, 6.3); x.fillStyle = 'rgba(245,223,172,.22)'; x.fill();
    } else if (kind === 'key') {
      x.beginPath(); keyhole(x); x.fillStyle = BLK; x.fill(); x.lineWidth = .08; x.strokeStyle = GILT; x.stroke();
    }
    x.restore();
  }

  /* ---------- the sound: a rising rush, a low swell, a few glass notes, a soft landing ---------- */
  var nb = null, nbc = null;
  function noiseBuf(c) { if (nb && nbc === c) return nb; var n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; nb = b; nbc = c; return b }
  function soundOn() { return typeof ac !== 'undefined' && ac && typeof muted !== 'undefined' && !muted && ac.state !== 'closed' }
  function sound(calmMode) {
    if (!soundOn()) return null;
    try {
      var c = ac, t0 = c.currentTime + .03, nodes = [], T = calmMode ? CALM_TOTAL / 1000 + .3 : TOTAL / 1000 + .7;
      var mst = c.createGain(); mst.gain.setValueAtTime(0, t0); mst.gain.linearRampToValueAtTime(.45, t0 + .2);
      var cmp = c.createDynamicsCompressor(); cmp.threshold.value = -22; cmp.knee.value = 14; cmp.ratio.value = 6; cmp.attack.value = .01; cmp.release.value = .3;
      mst.connect(cmp); cmp.connect(c.destination);
      var an = null; if (window.__ahFallDbg) { an = c.createAnalyser(); an.fftSize = 1024; cmp.connect(an) }
      var env = function (g, pts) { g.gain.setValueAtTime(.0001, t0); pts.forEach(function (p) { g.gain.linearRampToValueAtTime(Math.max(.0001, p[1]), t0 + p[0]) }) };
      var osc = function (type, f0, f1, dur, pts, lp) {
        var o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur); env(g, pts); o.connect(g);
        if (lp) { var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; g.connect(f); f.connect(mst) } else g.connect(mst); o.start(t0); o.stop(t0 + T); nodes.push(o)
      };
      if (calmMode) { osc('sine', 55, 62, 1.2, [[0, 0], [.5, .11], [1.0, .08], [1.3, 0]]); osc('sine', 110, 124, 1.2, [[0, 0], [.5, .03], [1.3, 0]]) }
      else {
        var ns = c.createBufferSource(); ns.buffer = noiseBuf(c); ns.loop = true; var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .9;
        bp.frequency.setValueAtTime(260, t0); bp.frequency.exponentialRampToValueAtTime(2800, t0 + 2.7); bp.frequency.exponentialRampToValueAtTime(700, t0 + 4.0);
        var rg = c.createGain(); env(rg, [[0, 0], [.6, .05], [2.2, .17], [2.9, .12], [3.6, .03], [4.0, 0]]); ns.connect(bp); bp.connect(rg); rg.connect(mst); ns.start(t0); ns.stop(t0 + T); nodes.push(ns);
        var n2 = c.createBufferSource(); n2.buffer = noiseBuf(c); n2.loop = true; var hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4200; var hg = c.createGain(); env(hg, [[0, 0], [1.2, .01], [2.4, .035], [3.2, .015], [3.8, 0]]);
        n2.connect(hp); hp.connect(hg); hg.connect(mst); n2.start(t0 + .1, .3); n2.stop(t0 + T); nodes.push(n2);
        osc('sine', 49, 66, 3.3, [[0, 0], [1.3, .14], [3.0, .16], [3.7, .08], [4.2, 0]]);
        osc('triangle', 98, 131, 3.3, [[0, 0], [1.4, .05], [3.0, .06], [4.2, 0]], 420);
        osc('sine', 196, 784, 3.2, [[0, 0], [1.6, .008], [2.8, .02], [3.6, 0]]);
        [[1.25, 1318.5], [1.7, 1568], [2.05, 1976], [2.4, 2349], [2.75, 1760], [3.05, 2093], [3.35, 2637]].forEach(function (p) {
          var o = c.createOscillator(), g = c.createGain(), s = t0 + p[0]; o.type = 'sine'; o.frequency.value = p[1]; g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(.011, s + .008); g.gain.exponentialRampToValueAtTime(.0001, s + .55);
          o.connect(g); g.connect(mst); o.start(s); o.stop(s + .6); nodes.push(o) });
        var th = c.createOscillator(), tg = c.createGain(), s = t0 + 3.5; th.type = 'sine'; th.frequency.setValueAtTime(78, s); th.frequency.exponentialRampToValueAtTime(38, s + .6); tg.gain.setValueAtTime(.0001, s); tg.gain.linearRampToValueAtTime(.15, s + .03); tg.gain.exponentialRampToValueAtTime(.0001, s + .7);
        th.connect(tg); tg.connect(mst); th.start(s); th.stop(s + .8); nodes.push(th);
        var ex = c.createBufferSource(); ex.buffer = noiseBuf(c); var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 280; var eg = c.createGain(); eg.gain.setValueAtTime(.0001, s); eg.gain.linearRampToValueAtTime(.05, s + .12); eg.gain.exponentialRampToValueAtTime(.0001, s + .9);
        ex.connect(lp); lp.connect(eg); eg.connect(mst); ex.start(s, .5); ex.stop(s + 1); nodes.push(ex);
      }
      var end = calmMode ? CALM_TOTAL / 1000 + .1 : TOTAL / 1000 + .2;
      mst.gain.setValueAtTime(.45, t0 + end - .35); mst.gain.linearRampToValueAtTime(0, t0 + end + .05);
      var h = { peak: 0, on: true, muteWatch: setInterval(function () {
        if (!soundOn() && h.on) { h.on = false; try { var n = c.currentTime; mst.gain.cancelScheduledValues(n); mst.gain.setValueAtTime(mst.gain.value, n); mst.gain.linearRampToValueAtTime(0, n + .06) } catch (e) {} }
        if (an) { var b = new Float32Array(an.fftSize); an.getFloatTimeDomainData(b); for (var i = 0; i < b.length; i++) h.peak = Math.max(h.peak, Math.abs(b[i])) } }, 50),
        stop: function () { clearInterval(h.muteWatch); try { mst.disconnect() } catch (e) {} nodes.forEach(function (o) { try { o.stop() } catch (e) {} }) } };
      setTimeout(h.stop, (end + .6) * 1000); return h;
    } catch (e) { return null }
  }

  /* ---------- the state of one fall ---------- */
  var st = { active: false, took: false, landed: null, from: 'intro', dbg: { marks: {}, runs: 0, gl: null, sound: null, calm: false } };
  function mark(k) { st.dbg.marks[k] = Math.round(NOW() - (st.t0 || NOW())) }

  function grab(film) { /* frame 0 of the first film, as the browser decodes it */
    try {
      for (var i = 0; i < vids.length; i++) { var v = vids[i];
        if (v.dataset.n === '1-intro' && v.readyState >= 2 && v.videoWidth && v.currentTime < .05 && !v.error) {
          var k = Math.min(3, window.devicePixelRatio || 1), c = D.createElement('canvas'); c.width = Math.round(film.w * k); c.height = Math.round(film.h * k);
          var x = c.getContext('2d'); x.drawImage(v, 0, 0, c.width, c.height); var px = x.getImageData(c.width >> 1, c.height >> 1, 1, 1).data; if (px[3] === 0) return null; return c } }
    } catch (e) {}
    return null
  }
  /* Prime the two film elements while the tap's own chain is still running (begin() is called from it). iPhone Safari refuses an unmuted play() on an element
     no finger has started; the first film starts 4 s later, from a timer, so without this index.html's play() would fall back to muted and the intro would be silent.
     Same as score.js's decks: play(), then pause and back to 0, volume held at 0 for that instant. The element play('1-intro') will use is vids[1-cur] (the one cue('1-intro') loaded);
     the other one is primed too, because the later films alternate between the two. */
  function prime() {
    var out = [];
    try {
      var want = vids[1 - cur] || vids[1], list = [want]; for (var i = 0; i < vids.length; i++) if (vids[i] !== want) list.push(vids[i]);
      if (!want.dataset.n && typeof load === 'function') { try { load(want, '1-intro') } catch (e) {} }
      list.forEach(function (v) {
        var rec = { n: v.dataset.n || null, ok: false };
        try {
          var vol = v.volume, mu = v.muted; v.muted = (typeof muted !== 'undefined') ? !!muted : mu; try { v.volume = 0 } catch (e) {}
          var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
          v.pause(); try { v.currentTime = 0 } catch (e) {} try { v.volume = vol } catch (e) {}
          rec.ok = true; rec.muted = v.muted;
        } catch (e) { rec.err = String(e) }
        out.push(rec);
      });
    } catch (e) {}
    return out;
  }
  function begin(info) {
    if (st.active || !info || !info.root) return Promise.resolve();
    st.dbg.primed = prime();
    var root = info.root, wax = info.wax, scrub = !!window.__ahFallScrub, calmRun = CALM;
    st.active = true; st.took = false; st.played = false; st.dbg.runs++; st.dbg.calm = calmRun; st.t0 = NOW(); st.dbg.marks = {}; st.from = 'intro';
    var sr = stage.getBoundingClientRect(), W = sr.width, H = sr.height;
    var wr = wax && wax.isConnected ? wax.getBoundingClientRect() : null;
    var sx = wr && wr.width > 8 ? wr.left - sr.left + wr.width / 2 : W / 2, sy = wr && wr.width > 8 ? wr.top - sr.top + wr.height / 2 : H * .46;
    var fr = filmEl.getBoundingClientRect(), film = { x: fr.left - sr.left, y: fr.top - sr.top, w: fr.width, h: fr.height }; var fcx = film.x + film.w / 2, fcy = film.y + film.h / 2;
    var bgc = getComputedStyle(stage).backgroundColor || '#08090b';

    /* the overlay: under the sound button and the meter, over the films and the front door's film */
    var ov = D.createElement('div'); ov.id = 'ah-fall'; ov.setAttribute('aria-hidden', 'true'); if (calmRun) ov.classList.add('af-calm');
    var top = $('.top', stage); stage.insertBefore(ov, top || null);
    /* the first frame: the film's own decoded frame 0 when the film is loaded (so the hand-over matches in any browser), else the first-frame still shipped with it */
    var snapC = grab(film), image, land;
    if (snapC) { image = snapC; land = D.createElement('canvas'); land.width = snapC.width; land.height = snapC.height; land.getContext('2d').drawImage(snapC, 0, 0) }
    else { image = pic('1-intro-first'); land = D.createElement('img'); land.alt = ''; land.src = image.src }
    land.className = 'af-land'; land.style.cssText = 'left:' + film.x + 'px;top:' + film.y + 'px;width:' + film.w + 'px;height:' + film.h + 'px'; st.dbg.src = snapC ? 'video' : 'jpg'; ov.append(land);
    root.style.pointerEvents = 'none'; root.style.willChange = 'transform,opacity'; root.style.overflow = 'hidden';

    var resolveLanded, landedP = new Promise(function (r) { resolveLanded = r }); st.landed = landedP;
    var done = false, raf = 0, snd = null, rootAnim = null, resolveRoot, rootP = new Promise(function (r) { resolveRoot = r });
    var guard = setTimeout(function () { finish(true) }, 9000);
    var cvBg = null, cvFg = null, fx = null, q = 1, GL = null, g2 = null, bgW = 0, bgH = 0;

    if (calmRun) {
      var veil = D.createElement('div'); veil.className = 'af-veil'; ov.insertBefore(veil, land);
      ov.style.background = 'transparent'; veil.style.background = '#08090b';
      var a0 = veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CALM_ROOT, easing: 'ease-in-out', fill: 'forwards' });
      rootAnim = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CALM_ROOT, easing: 'ease-in-out', fill: 'forwards' });
      var la = land.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, delay: 480, easing: 'ease-in-out', fill: 'both' }); land.style.display = 'block';
      snd = sound(true); st.dbg.sound = !!snd; st.snd = snd;
      setTimeout(function () { resolveRoot() }, CALM_ROOT + 30);
      setTimeout(function () { mark('landed'); ov.style.background = bgc; land.style.opacity = 1; try { la.cancel() } catch (e) {} land.style.display = 'block'; if (veil) veil.remove(); clearTimeout(guard); resolveLanded(); st.watch(ov, root) }, CALM_TOTAL);
      return rootP;
    }

    /* the picture the shaft is drawn on */
    GL = glBuild(); st.dbg.gl = !!GL;
    q = Math.min(1.5, window.devicePixelRatio || 1);
    bgW = Math.max(120, Math.round(W * .5)); bgH = Math.max(190, Math.round(H * .5));
    if (GL) { cvBg = GL.c; cvBg.width = bgW; cvBg.height = bgH; GL.gl.viewport(0, 0, bgW, bgH); GL.gl.uniform2f(GL.u.uRes, bgW, bgH) }
    else { cvBg = D.createElement('canvas'); cvBg.width = bgW; cvBg.height = bgH; g2 = cvBg.getContext('2d') }
    cvFg = D.createElement('canvas'); cvFg.width = Math.round(W * q); cvFg.height = Math.round(H * q); fx = cvFg.getContext('2d');
    ov.insertBefore(cvBg, land); ov.insertBefore(cvFg, land);

    /* the screen goes first: it shrinks into the seal and drops away */
    root.style.transformOrigin = sx + 'px ' + sy + 'px';
    rootAnim = root.animate([
      { transform: 'scale(1)', opacity: 1, borderRadius: '0px', boxShadow: '0 0 0 1px rgba(224,193,127,0)' },
      { transform: 'scale(.46)', opacity: 1, borderRadius: '70px', boxShadow: '0 0 0 1px rgba(224,193,127,.35)', offset: .5 },
      { transform: 'scale(.05)', opacity: 0, borderRadius: '160px', boxShadow: '0 0 0 1px rgba(224,193,127,.5)' }
    ], { duration: ROOT_MS, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'forwards' });
    if (scrub) rootAnim.pause();

    var cxy = function (t) { var k = sstep(.55, 2.6, t); return [mix(sx, fcx, k), mix(sy, fcy, k)] };
    var pt = function (cx, cy, R, a) { return [cx + R * Math.cos(a) * H, cy - R * Math.sin(a) * H] };
    var amtOf = function (t) { return sstep(0, .35, t) * (1 - sstep(3.1, 3.75, t)) };

    function render(t) {
      var Z = Zof(t), sp = Sof(t), c = cxy(t), amt = amtOf(t), glow = sstep(2.0, 3.0, t) * (1 - sstep(3.4, 3.9, t)) * .6;
      /* the shaft */
      if (GL) {
        var g = GL.gl; g.uniform2f(GL.u.uC, c[0] / W, 1 - c[1] / H); g.uniform1f(GL.u.uZ, Z % 64); g.uniform1f(GL.u.uSp, sp); g.uniform1f(GL.u.uAmt, sstep(0, .25, t) * (1 - sstep(3.4, 3.9, t))); g.uniform1f(GL.u.uT, t % 10); g.uniform1f(GL.u.uGlow, glow); g.drawArrays(g.TRIANGLES, 0, 3);
      } else {
        var w = bgW, h = bgH, k = h, cx = c[0] / W * w, cy = c[1] / H * h, am = sstep(0, .25, t) * (1 - sstep(3.4, 3.9, t));
        g2.globalAlpha = 1; g2.fillStyle = '#08090b'; g2.fillRect(0, 0, w, h);
        var gr = g2.createRadialGradient(cx, cy, 0, cx, cy, h * .75); gr.addColorStop(0, '#050506'); gr.addColorStop(.35, 'rgba(26,4,10,1)'); gr.addColorStop(1, 'rgba(40,6,14,1)'); g2.globalAlpha = am; g2.fillStyle = gr; g2.fillRect(0, 0, w, h);
        g2.lineCap = 'round';
        var i, z0 = Math.floor((Z + .15) * RING);
        for (i = z0; i < z0 + 14; i++) { var d = i / RING - Z; if (d < .16) continue; var r = (WALL / d - .012) * k; if (r < 1) continue; var fg = clamp(r / (.42 * k), 0, 1); g2.strokeStyle = 'rgba(224,193,127,' + (.2 * fg * am) + ')'; g2.lineWidth = Math.max(1, r * .018); g2.beginPath(); g2.arc(cx, cy, r, 0, 6.3); g2.stroke() }
        for (i = 0; i < 30; i++) { var sd = hash(i + 4 + 0), rr = .16 + .18 * sd, la = (i + .5) / 30 * 6.2832, n0 = Math.floor(Z * rr + sd * 13) - 1;
          for (var nn = n0; nn < n0 + 4; nn++) { var zs = (nn - sd * 13) / rr, d1 = Math.max(zs - Z, .2), d2 = zs + .34 / rr - Z; if (d2 < .25 || d1 > 8) continue; var r1 = (WALL / d1 - .012) * k, r2 = (WALL / d2 - .012) * k; if (r1 < 2) continue;
            var a1 = la - sp - (Z + d1) * TWIST, a2 = la - sp - (Z + d2) * TWIST; g2.strokeStyle = 'rgba(' + (sd > .5 ? '245,223,172' : '224,193,127') + ',' + (.6 * am * clamp(r2 / (.3 * k), 0, 1)) + ')'; g2.lineWidth = Math.max(1, 1.4 + r1 * .004);
            g2.beginPath(); g2.moveTo(cx + r1 * Math.cos(a1), cy - r1 * Math.sin(a1)); g2.lineTo(cx + r2 * Math.cos(a2), cy - r2 * Math.sin(a2)); g2.stroke() } }
        if (glow > .01) { var gg = g2.createRadialGradient(cx, cy, 0, cx, cy, h * .22); gg.addColorStop(0, 'rgba(255,220,150,' + (glow * .8) + ')'); gg.addColorStop(1, 'rgba(255,220,150,0)'); g2.fillStyle = gg; g2.fillRect(0, 0, w, h) }
      }
      /* what falls past */
      fx.setTransform(q, 0, 0, q, 0, 0); fx.clearRect(0, 0, W, H);
      var i2, fa = amtOf(t); if (fa > .01) {
        fx.lineCap = 'round';
        for (i2 = 0; i2 < MOTES.length; i2++) { var m = MOTES[i2], d0 = (((m.W - Z) % 8) + 8) % 8 + .2; if (d0 > 6) continue; var len = Math.min(.9, .08 + speed(t) * .16 * (.6 + m.s));
          var a = m.a - sp - m.W * TWIST, p1 = pt(c[0], c[1], m.f * (WALL / d0 - .012), a), p2 = pt(c[0], c[1], m.f * (WALL / (d0 + len) - .012), a);
          fx.globalAlpha = clamp((6 - d0) / 3, 0, 1) * clamp((d0 - .2) * 3, 0, 1) * fa * (m.g ? .9 : .55); fx.strokeStyle = m.g ? '#f5dfac' : '#e0c17f'; fx.lineWidth = m.g ? 1.6 : 1.1; fx.beginPath(); fx.moveTo(p1[0], p1[1]); fx.lineTo(p2[0], p2[1]); fx.stroke() }
        for (i2 = 0; i2 < ITEMS.length; i2++) { var it = ITEMS[i2], d = it.W - Z; if (d > 3.6 || d < .2) continue;
          var al = sstep(3.6, 2.0, d) * sstep(.2, .5, d) * fa; if (al < .01) continue; var R = it[3] * (WALL / d - .012), aa = it[2] - sp - it.W * TWIST, pp = pt(c[0], c[1], R, aa), sz = H * .05 / d * (it[0] === 'seal' ? .8 : 1);
          fx.save(); fx.translate(pp[0], pp[1]); fx.rotate(-aa * .6 + it[2] + sp * 1.4); fx.scale(sz, sz); drawItem(fx, it[0], sz, al, .6 * sstep(1.0, 3.4, d)); fx.restore() }
        fx.globalAlpha = 1;
      }
      /* the landing: the first frame, seen through a keyhole of light that opens to fill the screen */
      var ap = sstep(2.65, 3.75, t);
      if (ap > 0 && (image.tagName === 'CANVAS' || (image.complete && image.naturalWidth))) {
        var u = H * .05 * Math.exp(Math.log(34) * ap), s = mix(.62, 1, 1 - Math.pow(1 - clamp((t - 2.65) / 1.1, 0, 1), 3)), cx2 = fcx + (c[0] - fcx), cy2 = fcy + (c[1] - fcy) + u * .22;
        fx.save(); fx.beginPath(); fx.save(); fx.translate(c[0], c[1] - u * .0); fx.scale(u, u); keyhole(fx); fx.restore();
        fx.save(); fx.clip(); fx.fillStyle = bgc; fx.fillRect(0, 0, W, H);
        fx.translate(fcx, fcy); fx.scale(s, s); fx.drawImage(image, -film.w / 2, -film.h / 2, film.w, film.h); fx.restore();
        var ga = 1 - sstep(3.45, 3.8, t); if (ga > .01) { fx.lineJoin = 'round'; fx.strokeStyle = 'rgba(245,223,172,' + (.28 * ga) + ')'; fx.lineWidth = 12; fx.stroke(); fx.strokeStyle = 'rgba(245,223,172,' + (.85 * ga) + ')'; fx.lineWidth = 1.8; fx.stroke() }
        fx.restore();
      }
    }

    function swapToPicture() { land.style.display = 'block'; land.style.opacity = 1; if (cvFg) cvFg.style.display = 'none'; if (cvBg) cvBg.style.display = 'none'; ov.style.background = bgc }

    function finish(force) {
      if (done) return; done = true; clearTimeout(guard); cancelAnimationFrame(raf);
      swapToPicture(); if (force) mark('forced'); resolveRoot(); resolveLanded();
      st.watch(ov, root);
    }

    var landedAt = false;
    function frame(t) { /* t in seconds since the tap */
      if (t >= ROOT_MS / 1000 && !st.rootGone) { st.rootGone = true; root.style.visibility = 'hidden'; mark('rootGone'); resolveRoot() }
      render(Math.min(t, TOTAL / 1000));
      if (t >= (TOTAL - 90) / 1000 && !landedAt) { landedAt = true; swapToPicture(); mark('picture') }
      if (t >= TOTAL / 1000) { mark('landed'); finishLanded() }
    }
    function finishLanded() { if (done) return; done = true; clearTimeout(guard); cancelAnimationFrame(raf); resolveLanded(); st.watch(ov, root) }

    st.rootGone = false;
    st.scrub = scrub;
    if (scrub) {
      st.at = function (t) { if (rootAnim) rootAnim.currentTime = Math.min(t * 1000, ROOT_MS); frame(t) };
      return rootP;
    }
    snd = sound(false); st.dbg.sound = !!snd; st.snd = snd;
    var t0 = NOW();
    (function loop() { raf = requestAnimationFrame(loop); frame((NOW() - t0) / 1000) })();
    return rootP;
  }

  /* after the landing: keep the first frame up until the film (or the held frame) is really showing, then lift */
  st.watch = function (ov, root) {
    var t0 = NOW(), gone = false;
    var lift = function () {
      if (gone) return; gone = true; mark('overlayLift');
      var a = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' });
      var rm = function () { ov.remove(); try { root.style.visibility = '' } catch (e) {} st.active = false; st.scrub = false; mark('overlayGone') };
      a.onfinish = rm; setTimeout(rm, 600);
    };
    (function poll() {
      if (gone) return;
      var v = null; for (var i = 0; i < vids.length; i++) if (vids[i].dataset.n === '1-intro' && vids[i].classList.contains('on') && vids[i].currentTime > 0) v = vids[i];
      var still_ = (typeof still !== 'undefined') && still.classList.contains('on');
      var ok = v || (st.from === 'seal' && still_);
      if (ok) { mark('filmOn'); if (v && v.requestVideoFrameCallback) { var f = false; v.requestVideoFrameCallback(function () { f = true; lift() }); setTimeout(function () { if (!f) lift() }, 300) } else lift(); return }
      if (NOW() - t0 > 7000) { lift(); return }
      requestAnimationFrame(poll);
    })();
  };

  window.ahFall = { v: 1, begin: begin, st: st, get active() { return st.active }, took: function () { var t = st.took; st.took = false; return t }, at: function (t) { return st.at && st.at(t) } };

  /* ---------- the hand-over: the first film waits for the landing, the motion layer's own door is not drawn twice ---------- */
  var P = window.play;
  if (typeof P === 'function') {
    window.play = function (n) {
      var a = arguments, self = this;
      if (n === '1-intro' && st.active && st.landed && !st.played) {
        st.played = true; st.took = true;
        return st.landed.then(function () { mark('playCalled'); return P.apply(self, a) });
      }
      return P.apply(this, a);
    };
  }
  var G = window.goldNight;
  if (typeof G === 'function') window.goldNight = function (from) { if (st.active) { st.from = from === 'seal' ? 'seal' : 'intro'; st.played = false; if (from === 'seal') st.landed.then(function () { mark('sealStill') }) } return G.apply(this, arguments) };

  /* warm the shader and the first frame while the title is on screen, so the fall never stutters on its first frame */
  setTimeout(function () { try { pic('1-intro-first'); if (!CALM) glBuild() } catch (e) {} }, 2500);
})();
