/* After Hours: motion layer, "wax and gilt light". Installed as motion/motion.js by apply.py. Global: window.AHMO.
   Rules: never blocks input (pointer-events none), every effect has a hard timeout, nothing changes a film, sound only through the page's own `ac`
   and only when not muted, calm = cuts or plain fades. Loaded AFTER the main inline script (reads its globals: calm, muted, ac, vids, cur, still, dim, film). */
(function () {
  if (window.AHMO) return;
  var D = document, $ = function (s, r) { return (r || D).querySelector(s) };
  var stage = $('#stage'), ui = $('#ui'), filmEl = $('#film');
  if (!stage || !ui || !filmEl) return;
  var CALM = (typeof calm !== 'undefined') && calm;
  var NOW = function () { return performance.now() };
  var OX = 'cubic-bezier(.2,.7,.2,1)';
  function noid(e) { e.removeAttribute('id'); e.querySelectorAll('[id]').forEach(function (x) { x.removeAttribute('id') }) }
  function safe(f) { return function () { try { return f.apply(this, arguments) } catch (e) { if (window.AHMO) AHMO.err = (AHMO.err || 0) + 1 } } }
  function rel(r) { var s = stage.getBoundingClientRect(); return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height, sw: s.width, sh: s.height } }

  /* ---------- sound: the page's own audio context, only when it is on ---------- */
  function live() { return typeof ac !== 'undefined' && ac && typeof muted !== 'undefined' && !muted && ac.state !== 'closed' }
  var nbuf = null, nbufCtx = null;
  function noiseBuf() { if (nbuf && nbufCtx === ac) return nbuf; var n = Math.floor(ac.sampleRate * 1.2), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; nbuf = b; nbufCtx = ac; return b }
  function env(g, t0, a, peak, dur) { g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur) }
  function osc(type, f0, f1, dur, peak, at, lp) {
    var t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain(), out = g;
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, .006, peak, dur); o.connect(g);
    if (lp) { var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; g.connect(f); out = f }
    out.connect(ac.destination); o.start(t); o.stop(t + dur + .03)
  }
  function noise(ftype, f0, f1, dur, peak, at) {
    var t = ac.currentTime + (at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf(); f.type = ftype; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = ftype === 'bandpass' ? .8 : .5;
    env(g, t, Math.min(.04, dur / 3), peak, dur); s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t, Math.random() * .5, dur + .03); s.stop(t + dur + .05)
  }
  var SND = {
    thud: function (k) { osc('sine', 95, 55, .18, .05 * k); noise('lowpass', 220, 220, .06, .03 * k) },
    crack: function () { for (var i = 0; i < 3; i++) noise('bandpass', 2200, 2200, .03, .04, i * .025) },
    paper: function () { noise('bandpass', 3000, 3000, .35, .035) },
    buzz: function () { osc('square', 150, 150, .11, .03, 0, 400); osc('square', 150, 150, .11, .03, .17, 400) },
    glass: function () { osc('sine', 2600, 3100, .12, .012) },
    ember: function () { noise('lowpass', 400, 1600, .5, .02) },
    rain: function () { noise('lowpass', 1200, 1200, .7, .025) },
    bloom: function (g) { osc('sine', 392, 392, .6, .015 * (g || 1)); osc('sine', 587, 587, .6, .012 * (g || 1)) },
    clasp: function () { noise('bandpass', 1200, 1200, .04, .03) }
  };
  function snd(k, a) { if (!live()) return; try { SND[k](a) } catch (e) {} }

  /* ---------- the one overlay layer (above everything, never takes a tap) and the registry of live effects ---------- */
  var top = D.createElement('div'); top.id = 'mo-top'; top.setAttribute('aria-hidden', 'true'); stage.append(top);
  var holdHost = D.createElement('div'); holdHost.id = 'mo-holdhost'; holdHost.setAttribute('aria-hidden', 'true'); /* the living hold sits above #dim and the shade, below all the page's words and buttons */
  var tbar = $('.top', stage); if (tbar) stage.insertBefore(holdHost, tbar); else stage.append(holdHost);
  var live_ = new Set();
  function reg(el, ms, host) { /* put el on the layer; it is removed by a hard timeout whatever happens */
    (host || top).append(el);
    var h = { el: el, anims: [], t: setTimeout(function () { kill(h) }, ms), exp: NOW() + ms + 250 };
    live_.add(h); return h
  }
  function kill(h) { if (!h || !live_.has(h)) return; live_.delete(h); clearTimeout(h.t); h.anims.forEach(function (a) { try { a.cancel() } catch (e) {} }); if (h.stop) try { h.stop() } catch (e) {} h.el.remove() }
  function an(h, keys, opt) { var a = h.el.animate(keys, opt); h.anims.push(a); return a }
  function mk(cls, css, html) { var e = D.createElement('div'); e.className = cls; if (css) e.style.cssText = css; if (html) e.innerHTML = html; return e }
  function wd(fn, ms) { return setTimeout(safe(fn), ms) }
  setInterval(function () { var t = NOW(); live_.forEach(function (h) { if (t > h.exp) kill(h) }) }, 1000); /* watchdog: nothing outlives its deadline */

  /* ---------- the visible frame (a paused video or the still), pushed slowly ---------- */
  var fr = { el: null, scale: 1, anims: [] };
  function vis() { return $('video.on', filmEl) || (typeof still !== 'undefined' && still.classList.contains('on') ? still : null) }
  function push(to, dur, origin, ease) {
    if (CALM) return; var el = vis(); if (!el) return;
    if (fr.el !== el) { frameReset(); fr.el = el; fr.scale = 1 }
    el.style.transformOrigin = origin;
    var a = el.animate([{ transform: 'scale(' + fr.scale + ')' }, { transform: 'scale(' + to + ')' }], { duration: dur, easing: ease || 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
    fr.anims.push(a); fr.scale = to; return a
  }
  function freeze() { fr.anims.forEach(function (a) { try { if (a.playState === 'running') a.pause() } catch (e) {} }) }
  function frameReset(el) { /* el given: only if it is that one */
    if (el && fr.el && fr.el !== el) return;
    fr.anims.forEach(function (a) { try { a.cancel() } catch (e) {} }); fr.anims = [];
    if (fr.el) { fr.el.style.transform = ''; fr.el.style.transformOrigin = '' } fr.el = null; fr.scale = 1
  }

  /* ---------- helpers ---------- */
  function whenFilmOn(n, cb, max) {
    var t0 = NOW(), done = 0, fin = function (ok) { if (!done) { done = 1; cb(ok) } };
    (function f() { if (done) return; var v = null; for (var i = 0; i < vids.length; i++) if (vids[i].dataset.n === n && vids[i].classList.contains('on')) v = vids[i];
      if (v) fin(true); else if (NOW() - t0 > max) fin(false); else requestAnimationFrame(f) })();
    setTimeout(function () { fin(false) }, max + 100)
  }
  function ringAt(r, dur, size) {
    var c = r.x + r.w / 2, d = size || Math.max(r.w, 60), e = mk('mo-ring', 'left:' + (c - d / 2) + 'px;top:' + (r.y + r.h / 2 - d / 2) + 'px;width:' + d + 'px;height:' + d + 'px'), h = reg(e, dur + 300);
    an(h, [{ transform: 'scale(.8)', opacity: .95 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: dur, easing: OX, fill: 'forwards' }); return h
  }
  function card(a, b, ms) { /* a time card in the black band under the film; never on a face or a caption */
    var e = mk('mo-card', '', '<span class="a">' + a + '</span><span class="b">' + b + '</span>'), h = reg(e, ms + 1200);
    var f = rel(filmEl.getBoundingClientRect()), bottom = f.y + f.h, band = f.sh - bottom, ch = e.offsetHeight || 52;
    e.style.top = Math.round(band >= ch + 12 ? bottom + (band - ch) / 2 : bottom - ch - 8) + 'px';
    var inn = an(h, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: CALM ? 340 : 450, easing: OX, fill: 'forwards' });
    h.out = function () { if (h.o) return; h.o = 1; try { inn.cancel() } catch (x) {} an(h, [{ opacity: 1 }, { opacity: 0 }], { duration: CALM ? 340 : 400, fill: 'forwards' }).onfinish = function () { kill(h) } };
    h.tt = setTimeout(h.out, ms); var k = h.stop; h.stop = function () { clearTimeout(h.tt) }; return h
  }
  var theCard = null;
  function setCard(a, b, ms) { if (theCard) kill(theCard); theCard = card(a, b, ms) }

  /* ---------- M1 the living hold ---------- */
  var hold = null;
  function stopHold() { /* light and grain go; the push stays where it is until the next film covers it */
    freeze(); if (!hold) return; var h = hold; hold = null;
    try { h.anims.forEach(function (a) { try { a.cancel() } catch (e) {} }); var a = h.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 340, fill: 'forwards' }); a.onfinish = function () { kill(h) }; setTimeout(function () { kill(h) }, 560) } catch (e) { kill(h) }
  }
  function startHold(origin, seal) {
    stopHold(); if (!vis()) return;
    var lx = seal ? 53.7 : 50, ly = seal ? 51.7 : 42, at = 'left:' + lx + '%;top:' + ly + '%';
    var root = mk('mo-hold'), vig = mk('mo-vig'), rim = mk('mo-rim'), light = mk('mo-light', at), flame = mk('mo-flame', at); root.append(vig, rim, light, flame);
    var h = reg(root, 90000, holdHost); hold = h;
    if (CALM) { light.style.opacity = '.14'; vig.style.opacity = '.7'; try { root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: 'ease-in-out' }) } catch (e) {} return }
    h.anims.push(light.animate([{ opacity: .12 }, { opacity: .34 }], { duration: 3200, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' }));
    h.anims.push(flame.animate([{ opacity: .16 }, { opacity: .44, offset: .13 }, { opacity: .22, offset: .29 }, { opacity: .52, offset: .41 }, { opacity: .2, offset: .58 }, { opacity: .4, offset: .72 }, { opacity: .16, offset: .86 }, { opacity: .16 }], { duration: 2300, iterations: Infinity }));
    h.anims.push(rim.animate([{ opacity: .15 }, { opacity: .95 }], { duration: 4200, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' }));
    var g = mk('mo-grain'); g.style.backgroundImage = 'url(' + grainURL() + ')'; root.append(g);
    var sheen = mk('mo-sheen'), sheen2 = mk('mo-sheen mo-s2'); root.append(sheen, sheen2);
    var tk = h, pass = function (e) { return function () { if (hold !== tk || !live_.has(tk)) return; e.animate([{ transform: 'translateX(-130%)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'translateX(330%)', opacity: 0 }], { duration: 2200, easing: 'ease-in-out', fill: 'forwards' }) } };
    wd(function () { pass(sheen)(); snd('bloom') }, 500); wd(pass(sheen2), 4300);
    push(1.075, 7000, origin)
  }
  var gURL = null;
  function grainURL() { if (gURL) return gURL; var c = D.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'), im = x.createImageData(128, 128), d = im.data;
    for (var i = 0; i < d.length; i += 4) { var v = Math.random() * 255 | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255 } x.putImageData(im, 0, 0); gURL = c.toDataURL('image/png'); return gURL }

  /* ---------- rain (one light canvas, a third of the resolution, 15 fps) ---------- */
  var rain = null;
  function rainStart() {
    if (rain) return rain; var w = Math.max(80, Math.round(stage.clientWidth / 2)), hh = Math.max(140, Math.round(stage.clientHeight / 2));
    var c = D.createElement('canvas'); c.id = 'mo-rain'; c.width = w; c.height = hh; var x = c.getContext('2d'); if (!x) return null;
    var st = [], i; for (i = 0; i < 80; i++) st.push({ x: Math.random() * (w + 40) - 20, y: Math.random() * hh, l: 12 + Math.random() * 20, v: 8 + Math.random() * 7, a: .16 + Math.random() * .26 });
    var be = []; for (i = 0; i < 22; i++) be.push({ x: Math.random() * w, y: Math.random() * hh, r: .6 + Math.random() * .6, v: .4 + Math.random() * 1.2, a: .3 + Math.random() * .3 });
    var h = reg(c, 4200), last = 0, raf = 0, alive = true;
    function draw(t) { if (!alive) return; raf = requestAnimationFrame(draw); if (t - last < 66) return; last = t; x.clearRect(0, 0, w, hh); x.lineWidth = .9; x.lineCap = 'round';
      for (var i = 0; i < st.length; i++) { var s = st[i]; s.y += s.v; s.x -= s.v * .22; if (s.y > hh + 20) { s.y = -20; s.x = Math.random() * (w + 40) } x.strokeStyle = 'rgba(190,210,230,' + s.a + ')'; x.beginPath(); x.moveTo(s.x, s.y); x.lineTo(s.x + s.l * .22, s.y - s.l); x.stroke() }
      for (i = 0; i < be.length; i++) { var b = be[i]; b.y += b.v; if (b.y > hh + 4) { b.y = -4; b.x = Math.random() * w } x.fillStyle = 'rgba(205,222,238,' + b.a + ')'; x.beginPath(); x.arc(b.x, b.y, b.r, 0, 6.3); x.fill() } }
    raf = requestAnimationFrame(draw); h.stop = function () { alive = false; cancelAnimationFrame(raf); if (rain === h) rain = null };
    rain = h; return h
  }
  function rainOut(ms) { var h = rain; if (!h) return; rain = null; h.t && clearTimeout(h.t); var a = h.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }); a.onfinish = function () { kill(h) }; setTimeout(function () { kill(h) }, ms + 300) }

  /* ---------- the play() wrapper: M2 door, M3 rain, hold start, frame reset ---------- */
  var frontEl = null, doorR = null;
  function cacheDoor() { var w = $('.fd-wax'); if (w) { var r = w.getBoundingClientRect(); if (r.width > 20) doorR = rel(r) } }
  D.addEventListener('pointerdown', safe(function (e) { var t = e.target; if (t && t.closest) { if (t.closest('#front')) cacheDoor(); if (t.closest('#wax')) cacheWax() } }), true);
  D.addEventListener('click', safe(function (e) { var t = e.target; if (t && t.closest && t.closest('#front')) cacheDoor() }), true);

  function door() {
    var r = doorR || { x: 0, y: 0, w: 0, h: 0, sw: stage.clientWidth, sh: stage.clientHeight };
    var cx = doorR ? r.x + r.w / 2 : r.sw / 2, cy = doorR ? r.y + r.h / 2 : r.sh * .46, side = Math.max(r.sw, r.sh) * 2.2;
    var e = mk('mo-door'); var h = reg(e, 3400);
    /* "Go in together" used to cut from the dark seal screen to the bright office inside two frames. The cover is as dark as the screen it leaves, sits
       under the sound button (before .top, like the iris), and lifts over 0.85 s (opacity only), so the office arrives through the dark, not in one step.
       Calm: the same cover, a plain 420 ms fade. */
    var cv = mk('mo-cover', CALM ? '' : 'background:radial-gradient(circle at ' + cx + 'px ' + cy + 'px,rgba(36,26,15,.96) 0,rgba(11,12,17,1) 46%)'), hc = reg(cv, 3400, stage); stage.insertBefore(cv, $('.top', stage) || null);
    var lift = function (ms) { an(hc, [{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' }).onfinish = function () { kill(hc) } };
    if (CALM) { e.style.cssText = 'display:none'; h.fade = function () { lift(700); kill(h) }; return h }
    e.style.cssText = 'left:' + (cx - side / 2) + 'px;top:' + (cy - side / 2) + 'px;width:' + side + 'px;height:' + side + 'px';
    /* the bloom is one animation (rise 0.5 s, then it opens out and goes), so nothing is cut off when the cover starts to lift */
    an(h, [{ transform: 'scale(.12)', opacity: 0 }, { transform: 'scale(.55)', opacity: .5, offset: .34 }, { transform: 'scale(.95)', opacity: 0 }], { duration: 1500, easing: 'ease-in-out', fill: 'forwards' }).onfinish = function () { kill(h) };
    snd('bloom'); snd('thud');
    h.fade = function () { lift(850) };
    return h
  }

  /* a double tap on the wax (or a tap right as a film starts) must not land on the film's tap-to-pause */
  var guardT = 0;
  D.addEventListener('click', safe(function (e) { var t = e.target; if (t && t.id === 'hit' && NOW() - guardT < 650) { e.stopImmediatePropagation(); e.preventDefault() } }), true);
  D.addEventListener('pointerdown', safe(function (e) { var t = e.target; if (t && t.closest && t.closest('#wax')) guardT = NOW() }), true);

  var P = window.play, lastEnd = 0;
  window.play = function (n) {
    var args = arguments, self = this;
    stopHold(); guardT = NOW(); var prev = fr.el;
    if (n === '2-seal') { filmEl.classList.add('mo-xf'); setTimeout(function () { filmEl.classList.remove('mo-xf') }, 1500) } /* wax -> seal film: the held frame and the film trade places over 420 ms, not in one frame */
    var fromDoor = frontEl && !frontEl.isConnected; if (fromDoor) frontEl = null;
    var car = (n === 'g-car' && !CALM), r, dh = null;
    if (fromDoor) { try { dh = (window.ahFall && ahFall.took()) ? { fade: function () {} } : door() } catch (e) { dh = null } }
    if (car) {
      var wash = mk('mo-wash'), wh = reg(wash, 4600); an(wh, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'forwards' });
      try { rainStart() } catch (e) {} snd('rain'); if (theCard) { kill(theCard); theCard = null }
      r = new Promise(function (res) { setTimeout(res, 380) }).then(function () {
        var p = P.apply(self, args);
        whenFilmOn(n, function () { frameReset(prev); wd(function () { setCard('10:30 PM', 'Front entrance', 2400) }, 200); wd(function () { rainOut(700); an(wh, [{ opacity: 1 }, { opacity: 0 }], { duration: 800, fill: 'forwards' }) }, 400) }, 2500);
        return p
      })
    } else {
      r = P.apply(self, args);
      whenFilmOn(n, function (ok) { frameReset(prev); if (dh) { dh.fade && dh.fade(); wd(function () { setCard('', '4:31 PM', 2400) }, CALM ? 300 : 700) } }, 2500);
    }
    r.then(safe(function () { onEnd(n) }));
    return r
  };
  function onEnd(n) {
    if (theCard) theCard.out && theCard.out();
    requestAnimationFrame(function () { requestAnimationFrame(safe(function () {
      if (!vis()) return; if (D.hidden) return;
      if (n === '1-intro') startHold('53.7% 51.7%', true);
      else if (n === '4-phone') startHold('50% 40%', false) })) })
  }

  /* ---------- the observers: what arrives on #ui ---------- */
  var seen = new WeakSet();
  function once(n, k) { var key = n; if (!n || seen.has(n)) return false; seen.add(n); return true }
  var waxR = null;
  function cacheWax() { var w = $('#wax'); if (w) { var r = w.getBoundingClientRect(); if (r.width > 20) waxR = rel(r) } }
  var lastGo = '';

  function onAdded(n) {
    if (n.nodeType !== 1 || n.classList.contains('mo-ghost')) return;
    if (n.id === 'front') { clearAll(true); frontEl = n; watchFront(n); return }
    if (n.id === 'phone') { stopHold(); return onPhone(n) }
    if (n.id === 'wax') { stopHold(); return onWax(n) } /* the intro film's light and grain must not sit on the wax */
    if (n.classList.contains('hold')) { stopHold(); return onHoldCards(n) }
    if (n.classList.contains('wished')) return onWished(n);
    if (n.id === 'silk3d' || n.id === 'room' || n.id === 'hall' || n.id === 'read' || (n.dataset && n.dataset.score === 'seal')) { stopHold(); return }
  }
  new MutationObserver(safe(function (ms) { for (var i = 0; i < ms.length; i++) { for (var j = 0; j < ms[i].addedNodes.length; j++) safe(onAdded)(ms[i].addedNodes[j]); for (j = 0; j < ms[i].removedNodes.length; j++) { var rn = ms[i].removedNodes[j]; if (rn.nodeType === 1 && rn.id === 'wax') surFade(560) } } })).observe(ui, { childList: true });

  /* the first night's front door was drawn before this script loaded */
  setTimeout(function () { var f0 = $('#front', ui); if (f0 && !frontEl) { frontEl = f0; watchFront(f0) } }, 0);

  /* M10 the seal presses when the Stakes are sealed and "Who's coming" arrives */
  function watchFront(f) {
    var mo = new MutationObserver(safe(function (ms) {
      if (f.dataset.mo10 || CALM && false) return; if (!f.isConnected) { mo.disconnect(); return }
      var p = $('[data-w=partner]', f); if (!p || !p.offsetParent) return;
      f.dataset.mo10 = '1'; mo.disconnect();
      wd(function () { var w = $('.fd-wax', f); if (!w || !f.isConnected) return; var r = rel(w.getBoundingClientRect()); if (r.w < 20) return; doorR = r;
        snd('thud'); if (CALM) return; var h = ringAt(r, 520, r.w * 1.05);
        var p2 = mk('mo-ring mo-press', 'left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px'), hp = reg(p2, 900);
        an(hp, [{ transform: 'scale(1.25)', opacity: 0 }, { transform: 'scale(1)', opacity: .9, offset: .27 }, { transform: 'scale(1.02)', opacity: 0 }], { duration: 520, easing: OX, fill: 'forwards' }) }, 80)
    })); mo.observe(f, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] }); h10(f, mo)
  }
  function h10(f, mo) { setTimeout(function () { try { mo.disconnect() } catch (e) {} }, 600000) }

  /* M9 the phone: a buzz, a glint, a pocket thud on the way out */
  function onPhone(p) {
    if (!once(p)) return; snd('buzz'); try { if (!CALM) navigator.vibrate && navigator.vibrate([16, 70, 16]) } catch (e) {}
    /* fault 2 (the phone arrives in one step): the page's lift is a 0.62 s front-loaded slide that lands white on a dark frame inside ~250 ms.
       fx.css stretches it to a 1.05 s S-curve; here the glass also fades in with it (opacity only), so the white arrives over ~600 ms and never in one step.
       Calm (the page then runs every CSS animation at 0.01 ms) = a plain 360 ms crossfade, no travel. */
    try { p.animate(CALM ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0 }, { opacity: .55, offset: .38 }, { opacity: 1 }], { duration: CALM ? 700 : 1000, easing: CALM ? 'ease-in-out' : 'ease-out' }) } catch (e) {}
    if (!CALM) requestAnimationFrame(safe(function () {
      p.classList.add('mo-glint'); setTimeout(function () { p.classList.remove('mo-glint') }, 1900);
      /* a soft light rides in with the glass (a child of the phone, so it moves with it; the old one measured the phone's rect while it was still off screen) */
      var gl = mk('mo-glow'); p.append(gl); try { gl.animate([{ opacity: 0 }, { opacity: .32, offset: .5 }, { opacity: 0 }], { duration: 1100, delay: 450, easing: 'ease-in-out', fill: 'both' }) } catch (e) {}
      setTimeout(function () { gl.remove() }, 1800) }));
    var mo = new MutationObserver(safe(function () {
      var go = $('.go', p); if (go) lastGo = go.textContent || lastGo;
      if (p.classList.contains('away') && !p.dataset.moAway) { p.dataset.moAway = '1'; snd('thud', .5); mo.disconnect();
        /* The page drops the phone in 0.45 s and removes it at 0.43 s (in calm: removes it after 30 ms), so the white glass leaves a dark frame in under 300 ms.
           A copy of the phone (marked mo-ghost, which the arrival code ignores) takes over the exit: it drops with the same tilt over 0.76 s while it fades (transform and opacity only);
           calm = the copy only fades, 0.62 s, no travel. The real phone is hidden at once and goes as the page removes it. */
        try { var gh = p.cloneNode(true); gh.classList.remove('away'); gh.classList.add('mo-ghost'); gh.setAttribute('aria-hidden', 'true'); gh.removeAttribute('aria-label'); noid(gh); /* a copy must never repeat the page's id (#phone is unique: scripts and tests look it up) */
          var cs = getComputedStyle(p); ['position', 'top', 'left', 'right', 'bottom', 'zIndex', 'borderRadius', 'backgroundImage', 'backgroundColor', 'padding', 'boxShadow', 'fontFamily', 'color', 'colorScheme', 'letterSpacing'].forEach(function (k) { gh.style[k] = cs[k] });
          p.classList.add('mo-hide'); p.after(gh);
          var m0 = $('.msgs', p), m1 = $('.msgs', gh); if (m0 && m1) m1.scrollTop = m0.scrollTop;
          gh.animate(CALM ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'translateY(0) rotate(0deg)', opacity: 1 }, { transform: 'translateY(108%) rotate(3deg)', opacity: 0 }],
            { duration: CALM ? 620 : 760, easing: CALM ? 'ease-in-out' : 'cubic-bezier(.4,.05,.6,.95)', fill: 'forwards' }).onfinish = function () { gh.remove() };
          setTimeout(function () { gh.remove() }, 1100) } catch (e) {}
        if (/put the phone away/i.test(lastGo) && typeof dim !== 'undefined') { dim.style.opacity = .5; setTimeout(function () { if (!$('.hold', ui) && dim.style.opacity === '0.5' && !$('#phone', ui)) dim.style.opacity = 0 }, 2500) } } }));
    mo.observe(p, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true }); setTimeout(function () { mo.disconnect() }, 240000)
  }

  /* M7 the surround closes in on the seal like an iris. It is a stage-sized gradient (cheap to paint), not the page's 2000 px shadow, which stalled its first paint. */
  var sur = null;
  function surFade(ms) { var h = sur; if (!h) return; sur = null; try { var o0 = +getComputedStyle(h.el).opacity; var a = h.el.animate([{ opacity: isNaN(o0) ? 1 : o0 }, { opacity: 0 }], { duration: Math.max(ms || 0, 340), fill: 'forwards' }); a.onfinish = function () { kill(h) } } catch (e) { kill(h) } setTimeout(function () { kill(h) }, Math.max(ms || 0, 340) + 300) }
  function surround(r) {
    if (sur) kill(sur); var cx = r.x + r.w / 2, cy = r.y + r.h / 2, R = Math.round(r.w / 2);
    var e = mk('mo-sur', 'background:radial-gradient(circle at ' + cx + 'px ' + cy + 'px,rgba(8,4,5,0) ' + (R - 1) + 'px,rgba(8,4,5,.62) ' + (R + 7) + 'px);transform-origin:' + cx + 'px ' + cy + 'px');
    var h = reg(e, 240000, stage); stage.insertBefore(e, $('.top', stage) || null); sur = h;
    if (CALM) { an(h, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-in-out', fill: 'forwards' }); return h }
    an(h, [{ transform: 'scale(3.4)', opacity: 0 }, { transform: 'scale(1.5)', opacity: .8, offset: .55 }, { transform: 'scale(1)', opacity: 1 }], { duration: 760, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }); return h
  }
  function onWax(w) {
    if (!once(w)) return; w.classList.add('mo-in'); setTimeout(function () { w.classList.remove('mo-in') }, 650);
    requestAnimationFrame(safe(function () { cacheWax(); if (waxR) surround(waxR); if (waxR && !CALM) ringAt(waxR, 600, waxR.w * 1.0); snd('bloom', .8) }));
    var mo = new MutationObserver(safe(function () {
      if (!w.classList.contains('hit') || w.dataset.moHit) return; w.dataset.moHit = '1'; mo.disconnect(); surFade(560); if (!waxR) cacheWax(); crack(waxR) }));
    mo.observe(w, { attributes: true, attributeFilter: ['class'] }); setTimeout(function () { mo.disconnect() }, 240000)
  }
  function crack(r) {
    snd('crack'); snd('thud'); if (CALM || !r) return; var cx = r.x + r.w / 2, cy = r.y + r.h / 2, i;
    /* a warm flash centred on the seal (120 ms), a ring, then chips with gravity */
    var fl = mk('mo-flare', 'left:' + (cx - r.w * 1.3) + 'px;top:' + (cy - r.w * 1.3) + 'px;width:' + r.w * 2.6 + 'px;height:' + r.w * 2.6 + 'px'), fh = reg(fl, 600);
    an(fh, [{ transform: 'scale(.35)', opacity: .9 }, { transform: 'scale(1)', opacity: .55, offset: .4 }, { transform: 'scale(1.25)', opacity: 0 }], { duration: 320, easing: 'ease-out', fill: 'forwards' });
    ringAt(r, 380, r.w * 1.05).el.classList.add('mo-flash');
    for (i = 0; i < 11; i++) {
      var a = Math.PI * 2 * i / 11 + Math.random() * .5, sp = 70 + Math.random() * 90, vx = Math.cos(a) * sp, vy = Math.sin(a) * sp - 70, s = 8 + Math.random() * 6, g = 330, D_ = 620, kf = [], k;
      var e = mk('mo-chip', 'left:' + (cx - s * .8) + 'px;top:' + (cy - s / 2) + 'px;width:' + s * 1.6 + 'px;height:' + s + 'px;background:' + (i % 3 === 0 ? '#e0c17f' : i % 2 ? '#8c1228' : '#d83b4d')), h = reg(e, D_ + 400);
      for (k = 0; k <= 5; k++) { var t = k / 5, ts = t * D_ / 1000; kf.push({ transform: 'translate(' + (vx * ts) + 'px,' + (vy * ts + .5 * g * ts * ts) + 'px) rotate(' + (a * 80 + t * 520) + 'deg)', opacity: t < .7 ? 1 : 1 - (t - .7) / .3 }) }
      an(h, kf, { duration: D_, easing: 'linear', fill: 'forwards' })
    }
  }

  /* M4 the wishes: oxblood table (CSS), the frame under it pushes and darkens, a candle behind the cards, paper. M5 into her bag */
  function onHoldCards(h) {
    if (!once(h)) return; snd('paper'); /* paper fan at the page's own card entrance */
    if (!CALM) { push(1.03, 450, '50% 40%', 'ease-out'); h.prepend(mk('mo-bloom')) }
    if (typeof dim !== 'undefined') dim.style.opacity = .66;
    var mo = new MutationObserver(safe(function () {
      if (!h.classList.contains('away') || h.dataset.moAway) return; h.dataset.moAway = '1'; mo.disconnect(); snd('paper'); wd(function () { snd('clasp') }, 300);
      if (!CALM) intoBag(h); else try { var gt = h.cloneNode(true); gt.classList.remove('away'); gt.classList.add('mo-ghost'); noid(gt); h.after(gt); gt.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 620, easing: 'ease-in-out', fill: 'forwards' }).onfinish = function () { gt.remove() }; setTimeout(function () { gt.remove() }, 900) } catch (e) {} }));
    mo.observe(h, { attributes: true, attributeFilter: ['class'] }); setTimeout(function () { mo.disconnect() }, 240000)
  }
  /* M5 the sealed card goes into her bag. The page fades the whole table in 0.4 s and removes it 0.42 s after, so the card is copied onto the top layer
     (the copy shows only the sealed card) and slides down and out while the table fades under it. */
  function intoBag(h) {
    var mount = h.lastElementChild, card = $('.ah-sealed', h); if (!mount || !card) return;
    var r = rel(mount.getBoundingClientRect()); if (r.w < 40 || r.h < 40) return;
    var c = mount.cloneNode(true); c.classList.add('mo-clone'); noid(c); c.style.cssText += ';position:absolute;left:0;top:0;width:' + mount.offsetWidth + 'px;height:' + mount.offsetHeight + 'px;margin:0;pointer-events:none';
    var w = mk('mo-bag', 'left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px'); w.append(c);
    var k = reg(w, 1400);
    an(k, [{ transform: 'translateY(0) rotate(0) scale(1)', opacity: 1 }, { transform: 'translateY(-10px) rotate(1deg) scale(1.02)', opacity: 1, offset: .16 }, { transform: 'translateY(' + Math.round(r.h * .5) + 'px) rotate(-5deg) scale(.8)', opacity: 0 }], { duration: 640, easing: 'cubic-bezier(.45,0,.8,.45)', fill: 'forwards' })
  }
  function onWished(a) {
    if (!once(a)) return; var h2 = $('h2', a);
    if (h2 && !CALM && !h2.dataset.moW) { h2.dataset.moW = '1'; var words = (h2.textContent || '').trim().split(/\s+/); h2.setAttribute('aria-label', words.join(' ')); h2.textContent = '';
      words.forEach(function (w, i) { var s = D.createElement('span'); s.className = 'mo-w'; s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--i', i); s.textContent = w; h2.append(s); if (i < words.length - 1) h2.append(' ') }) }
    /* the frame comes back already alive: a dissolve of light, not a cut */
    if (typeof dim !== 'undefined' && !CALM) dim.style.opacity = .4; /* the frame was under .66 of dark: let the light be seen */
    startHold('50% 40%', false)
  }

  /* M6 an ember from what she chose to the meter */
  var lastEmber = 0;
  function ember() {
    if (CALM) return; var t = NOW(); if (t - lastEmber < 400) return; lastEmber = t;
    requestAnimationFrame(safe(function () {
      var pill = $('#ah-spice .ahs-b') || $('#ah-spice'); if (!pill) return; var pr = pill.getBoundingClientRect(); if (pr.width < 10) return;
      var src = null, ph = $('#phone', ui), first = false;
      if (ph) { var ms = ph.querySelectorAll('.m.me'); src = ms[ms.length - 1]; first = !ph.dataset.moWarm; if (first) ph.dataset.moWarm = '1' }
      else { src = $('.ah-sealed', ui) }
      if (!src) return; var s = rel(src.getBoundingClientRect()), tt = rel(pr), sx = s.x + s.w * (src.classList.contains('me') ? .85 : .5), sy = s.y + s.h / 2, tx = tt.x + tt.w / 2, ty = tt.y + tt.h / 2, dx = tx - sx, dy = ty - sy;
      snd('ember');
      for (var i = 0; i < 7; i++) { var e = mk('mo-ember' + (i ? ' tr' : ''), 'left:' + (sx - 7) + 'px;top:' + (sy - 7) + 'px'), h = reg(e, 1600), sc = i ? 1 - i * .11 : 1, op = i ? .75 - i * .1 : 1; if (i) e.style.opacity = 0;
        an(h, [{ transform: 'translate(0,0) scale(' + sc + ')', opacity: op }, { transform: 'translate(' + dx * .45 + 'px,' + (dy * .45 - 54) + 'px) scale(' + sc + ')', opacity: op, offset: .5 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.45)', opacity: 0 }], { duration: 720, delay: i * 38, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'both' }) }
      try { pill.animate([{ scale: 1 }, { scale: 1.15, offset: .45 }, { scale: 1 }], { duration: 520, delay: 700, easing: 'ease-out' }) } catch (e) {}
      if (ph && first) { ph.classList.add('mo-warm'); setTimeout(function () { ph.classList.remove('mo-warm') }, 1100) }
    }))
  }
  (function () { var S = window.ahSpice; if (!S || S.__mo) return; S.__mo = 1;
    ['show', 'raise', 'sealed'].forEach(function (k) { var o = S[k]; if (typeof o !== 'function') return; S[k] = function () { var r = o.apply(this, arguments); safe(ember)(); return r } }) })();

  /* ---------- clean-up: every new night, and the page's own "Play it again" ---------- */
  function clearAll(keepFront) {
    if (theCard) { kill(theCard); theCard = null }
    rain = null; Array.from(live_).forEach(kill); if (hold) hold = null; frameReset();
    D.querySelectorAll('.mo-hold,.mo-bloom').forEach(function (e) { e.remove() })
  }
  var O = window.opening; if (typeof O === 'function') window.opening = function () { safe(clearAll)(); frontEl = null; return O.apply(this, arguments) };
  D.addEventListener('visibilitychange', function () { if (!D.hidden) { var t = NOW(); live_.forEach(function (h) { if (t > h.exp) kill(h) }) } });
  window.AHMO = { v: 1, clear: clearAll, live: function () { return live_.size }, err: 0 };
})();
