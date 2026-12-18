/* After Hours front door. window.frontDoor({root, calm, sound, media, onStart}).
   1. The After Hours seal is poured and stamped (film from the app, tap skips).
   2. Sample sign in: nothing can be typed, nothing is sent.
   3. Play with your partner, or with Jordan. The player is Gold.
      Partner: the second line, the wax, the line, seal it, what their phone receives, the knock, the two halves meet.
      Jordan: Jordan takes the second line and the seal closes.
   The same wax seal is one element that travels through every moment. */
(function () {
  'use strict';
  var ME = 'Ava', THEM = 'Sam';
  var WAX = {
    blush: { name: 'Blush', tease: 'Sweet. With a look.', tint: 'sepia(.25) hue-rotate(-14deg) saturate(.75) brightness(1.75) contrast(.92)',
      lines: ['I wrote one name on this. Yours. Come and find me.', 'Tonight you don’t know me. Come and introduce yourself.', 'Save me the first dance. And the last one.'] },
    burgundy: { name: 'Burgundy', tease: 'They’ll read it twice.', tint: 'none',
      lines: ['I’ll be the one in the mask, watching your hands.', 'Come as a stranger. I plan to get to know you with my mouth.', 'Whoever loses tonight owes a favor. I’ve already picked mine.'] },
    plum: { name: 'Black plum', tease: 'Don’t open it at work.', tint: 'hue-rotate(-42deg) saturate(.75) brightness(.58) contrast(1.1)',
      lines: ['There’s a silk ribbon upstairs, long enough for both your wrists. I checked.', 'Tonight you ask before you touch me. I want to hear you ask.', 'You’ll be on your knees before the ninth bell. Say yes at the door.'] }
  };
  var WAX_KEYS = ['blush', 'burgundy', 'plum'];
  /* where the seal sits in the film frame (1080x1920 source) and in the envelope photo */
  var FILM_SEAL = { x: 520 / 1080, y: 640 / 1920, d: 940 / 1080 };

  window.frontDoor = function (opts) {
    opts = opts || {};
    var root = opts.root, calm = !!opts.calm, sound = opts.sound || {}, media = opts.media || 'front/media/', onStart = opts.onStart || function () {};
    if (!root) throw new Error('frontDoor needs a root');
    var dead = false, started = false, timers = [], offs = [];
    var SKIP = { skip: true };

    /* ---------- little helpers ---------- */
    function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
    function $(s, r) { return (r || box).querySelector(s); }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function wait(ms) { return new Promise(function (r) { if (dead) return; timers.push(setTimeout(r, ms)); }); }
    function on(t, ev, fn, o) { t.addEventListener(ev, fn, o); offs.push(function () { t.removeEventListener(ev, fn, o); }); }
    function frame() { return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); }); }
    /* a step the Skip button can cut short */
    var skipReject = null, skipped = false, skipping = false;
    function step(p) {
      if (!skipping) return p;
      if (skipped) return Promise.reject(SKIP);
      return Promise.race([p, new Promise(function (_, rej) { skipReject = rej; })]);
    }
    function tap(btn) { return step(new Promise(function (r) { on(btn, 'click', function () { r(); }, { once: true }); })); }
    function pause(ms) { return step(wait(ms)); }

    /* ---------- sound: synthesized, quiet, silent when off ---------- */
    function ac() { try { return sound.on && sound.on() && sound.ctx ? sound.ctx() : null; } catch (e) { return null; } }
    /* every sound here goes through one master: the sound button silences what is already ringing, not only what comes next */
    var master = null;
    function out(c) { if (!master || master.context !== c) { master = c.createGain(); master.want = 1; master.connect(c.destination); } return master; }
    function hush() { if (!master) return; var on = !!(sound.on && sound.on()), n = master.context.currentTime, g = master.gain, to = on ? 1 : 0;
      if (master.want === to) return; master.want = to; g.cancelScheduledValues(n); g.setValueAtTime(g.value, n); g.linearRampToValueAtTime(to, n + .08); }
    var hushes = setInterval(hush, 40); offs.push(function () { clearInterval(hushes); });
    function tone(f, t, g, type, to, at) {
      var c = ac(); if (!c) return;
      var o = c.createOscillator(), a = c.createGain(), n = c.currentTime + (at || 0);
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to || f, n + t);
      a.gain.setValueAtTime(0, n); a.gain.linearRampToValueAtTime(g, n + .008); a.gain.exponentialRampToValueAtTime(.0001, n + t);
      o.connect(a).connect(out(c)); o.start(n); o.stop(n + t + .03);
    }
    function noise(t, g, f, kind, at) {
      var c = ac(); if (!c) return;
      var len = Math.max(1, Math.floor(c.sampleRate * t)), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin(Math.PI * i / len), 2);
      var s = c.createBufferSource(), q = c.createBiquadFilter(), a = c.createGain(), n = c.currentTime + (at || 0);
      s.buffer = b; q.type = kind || 'bandpass'; q.frequency.value = f || 2000; q.Q.value = .8; a.gain.value = g;
      s.connect(q).connect(a).connect(out(c)); s.start(n);
    }
    var fx = {
      pour: function () { noise(1.1, .035, 900, 'lowpass'); },
      stamp: function () { tone(110, .32, .07, 'sine', 48); noise(.12, .04, 500, 'lowpass'); },
      /* the second half of the slogan lands on a low bell */
      bell: function () { tone(110, 2.6, .07, 'sine'); tone(220, 2.2, .04, 'sine'); tone(277, 1.7, .022, 'sine'); tone(440, 1.1, .016, 'triangle'); noise(.08, .03, 300, 'lowpass'); },
      /* thunder: a crack, then weight rolling away */
      thunder: function (p) {
        var c = ac(); if (!c) return; p = p || .5;
        var len = Math.floor(c.sampleRate * 3.4), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0), br = 0, roll = 0;
        for (var i = 0; i < len; i++) { var t = i / c.sampleRate; br = (br + (Math.random() * 2 - 1) * .045) / 1.012; if (i % 900 === 0) roll = .55 + Math.random() * .9; d[i] = br * 5 * Math.min(1, t / .012) * Math.exp(-t * 1.25) * (t < .12 ? 1.5 : roll * .5 + .5); }
        var s = c.createBufferSource(), q = c.createBiquadFilter(), a = c.createGain(), n = c.currentTime + .03 + (1 - p) * .5;
        s.buffer = b; q.type = 'lowpass'; q.frequency.setValueAtTime(p > .8 ? 2600 : 420, n); q.frequency.exponentialRampToValueAtTime(110, n + .9); a.gain.value = .34 * p; s.connect(q).connect(a).connect(out(c)); s.start(n);
        if (p > .8) { noise(.09, .07, 2400, 'highpass', .03); tone(54, 1.6, .16, 'sine', 30, .03); }
      },
      /* rain on stone, under everything, until the story begins */
      rain: function () {
        if (fx.bed) return; var made = null, level = null;
        fx.bed = setInterval(function () {
          var c = ac(); if (!c) { if (level) level.gain.setTargetAtTime(0, level.context.currentTime, .15); return; }
          if (!made) { var n = c.sampleRate * 4, b = c.createBuffer(2, n, c.sampleRate); for (var k = 0; k < 2; k++) { var d = b.getChannelData(k), y = 0; for (var i = 0; i < n; i++) { var w = Math.random() * 2 - 1; y += (w - y) * .35; d[i] = y * .5 + (Math.random() < .0016 ? w * .9 : 0); } for (i = 0; i < 2000; i++) d[i] = d[i] * (i / 2000) + d[n - 2000 + i] * (1 - i / 2000); }
            made = c.createBufferSource(); made.buffer = b; made.loop = true; made.loopEnd = (n - 2000) / c.sampleRate; var hp = c.createBiquadFilter(), lp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380; lp.type = 'lowpass'; lp.frequency.value = 5200; level = c.createGain(); level.gain.value = 0; made.connect(hp).connect(lp).connect(level).connect(out(c)); made.start(); fx.bedStop = function () { level.gain.setTargetAtTime(0, c.currentTime, .4); made.stop(c.currentTime + 2); }; }
          level.gain.setTargetAtTime(document.hidden ? 0 : .045, c.currentTime, .9);
        }, 250);
        offs.push(function () { clearInterval(fx.bed); if (fx.bedStop) fx.bedStop(); });
      },
      chime: function () { tone(659, .5, .03, 'triangle'); tone(988, .7, .022, 'sine', 988, .09); },
      nib: function () { for (var i = 0; i < 5; i++) noise(.05, .02, 4200, 'bandpass', i * .09); },
      card: function () { noise(.22, .03, 2600, 'bandpass'); },
      hiss: function () { noise(.7, .03, 1500, 'bandpass'); },
      send: function () { tone(520, .18, .035, 'sine', 1150); },
      get: function () { tone(880, .14, .03); tone(1318, .22, .026, 'sine', 1318, .09); },
      crack: function () { noise(.07, .06, 3000, 'highpass'); tone(180, .12, .04, 'triangle', 90, .02); noise(.4, .02, 2200, 'bandpass', .08); },
      knock: function () { [0, .2, .55].forEach(function (t) { tone(95, .14, .07, 'sine', 60, t); noise(.05, .03, 400, 'lowpass', t); }); },
      join: function () { tone(392, .9, .03, 'triangle'); tone(587, 1.1, .024, 'sine', 587, .12); tone(784, 1.3, .016, 'sine', 784, .24); }
    };

    /* ---------- the stage ---------- */
    var box = el('<div class="fd' + (calm ? ' fd-calm' : '') + '" role="region" aria-label="After Hours">' +
      '<div class="fd-bg"><div class="fd-live"></div><i></i></div>' +
      '<div class="fd-film"><img class="fd-blur" alt="" src="' + media + (calm ? 'seal-last' : 'seal-first') + '.jpg">' +
        '<div class="fd-frame"><img class="fd-poster" alt="" src="' + media + 'seal-first.jpg">' +
        '<video playsinline webkit-playsinline preload="auto" aria-label="After Hours. A hand lays a dark envelope on a table. Red wax is poured and pressed with a brass stamp. The seal reads AH."></video>' +
        '<img class="fd-end" alt="" src="' + media + 'seal-last.jpg"></div>' +
        '<div class="fd-tapnote" hidden>Paused. Tap to go on.</div><button class="fd-btn fd-gate" hidden>Open After Hours</button></div>' +
      '<div class="fd-wax fd-snap" aria-hidden="true"><b class="fd-l"></b><b class="fd-r"></b></div>' +
      '<button class="fd-skip" hidden>Skip</button></div>');
    var waxURL; try { waxURL = new URL(media + 'wax.webp', document.baseURI).href; } catch (e) { waxURL = media + 'wax.webp'; }
    box.style.setProperty('--fd-wax-img', 'url("' + waxURL.replace(/"/g, '%22') + '")');
    root.appendChild(box);
    var wax = $('.fd-wax'), filmEl = $('.fd-film'), video = $('video'), skipBtn = $('.fd-skip');
    var scene = null;
    /* the title's lettering is ready before the film ends */
    try { ['500 40px', '600 30px', 'italic 500 40px'].forEach(function (f) { document.fonts.load(f + ' "Cormorant Garamond"').catch(function () {}); }); } catch (e) {}
    /* the living castle waits in the dark behind the film */
    var cast = window.ahCastle ? window.ahCastle($('.fd-live'), { media: media + 'castle/', calm: calm }) : null;
    function view(extra) { var as = box.clientWidth / Math.max(1, box.clientHeight), z = Math.min(1, Math.max(.8, as / .5625 / .97)); return Object.assign({ x: .51, y: box.clientWidth > box.clientHeight ? .58 : .678, z: z }, extra || {}); }
    var onStorm = null;
    if (cast) cast.onStrike = function (p) { if (onStorm) onStorm(p); fx.thunder(p); box.classList.remove('fd-lit'); void box.offsetWidth; box.classList.add('fd-lit'); };

    /* move the seal onto a slot (or a rectangle), in root coordinates */
    function waxTo(target, how) {
      how = how || {};
      var r = box.getBoundingClientRect(), t = target.getBoundingClientRect ? target.getBoundingClientRect() : target;
      var d = t.width, x = t.left - r.left, y = t.top - r.top;
      var tr = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + (d / 200).toFixed(4) + ')';
      if (how.snap || (calm && wax.style.opacity === '1' && !how.keep)) {
        if (calm && !how.snap) {
          /* calm: no travel. The seal fades out and appears in its new place. */
          wax.style.opacity = '0';
          return wait(220).then(function () { wax.classList.add('fd-snap'); wax.style.transform = tr; return frame(); }).then(function () { wax.style.opacity = '1'; });
        }
        wax.classList.add('fd-snap'); wax.style.transform = tr; wax.style.opacity = '1';
        return frame();
      }
      wax.classList.remove('fd-snap'); wax.style.transform = tr; wax.style.opacity = '1';
      return wait(calm ? 50 : (how.ms || 950));
    }
    function tint(key) { wax.style.setProperty('--fd-tint', key ? WAX[key].tint : 'none'); }
    function waxState(cls) { ['fd-split', 'fd-fall', 'fd-ghost', 'fd-glow'].forEach(function (c) { wax.classList.toggle(c, (' ' + cls + ' ').indexOf(' ' + c + ' ') >= 0); }); }
    function once(cls) { wax.classList.remove(cls); void wax.offsetWidth; wax.classList.add(cls); }

    /* swap the screen: the old one fades, the new one arrives, the seal goes to its slot */
    function show(html, host) {
      var next = el('<div class="' + (host ? 'fd-sub' : 'fd-scene') + '">' + html + '</div>');
      var prev = host ? null : scene;
      (host || box).insertBefore(next, host ? null : wax);
      if (!host) {
        scene = next;
        if (prev) { prev.classList.add('fd-out'); timers.push(setTimeout(function () { prev.remove(); }, 420)); }
      }
      return next;
    }
    /* ink: letters arrive left to right */
    function ink(node, text, per) {
      per = per || 34;
      node.classList.add('fd-ink'); node.classList.remove('fd-blank');
      var words = text.split(' '), i = 0;
      node.innerHTML = words.map(function (w) {
        return '<span style="display:inline-block;animation:none">' + w.split('').map(function (ch) {
          return '<span style="animation-delay:' + (calm ? 0 : (i++ * per)) + 'ms">' + esc(ch) + '</span>';
        }).join('') + '</span>';
      }).join(' ');
      return wait(calm ? 60 : i * per + 220);
    }

    /* ---------- 1. the After Hours seal ---------- */
    function film() {
      return new Promise(function (resolve) {
        var done = false, poster = $('.fd-poster'), end = $('.fd-end');
        function finish() {
          if (done) return; done = true;
          end.classList.add('fd-on'); video.pause();
          resolve();
        }
        if (calm) { end.classList.add('fd-on'); $('.fd-tapnote').hidden = true; timers.push(setTimeout(finish, 1600)); on(box, 'click', finish, { once: true }); return; }
        /* the app's own intro, whole, with its own sound */
        var gate = $('.fd-gate'), note = $('.fd-tapnote'), began = false, stall = null, loud = function () { video.muted = !(sound.on ? sound.on() : true); };
        function watch() { clearTimeout(stall); if (!done && !video.paused) { stall = setTimeout(finish, 10000); timers.push(stall); } }
        function rest(yes) { if (done || !began) return; if (yes) { video.pause(); clearTimeout(stall); } else { video.play().catch(finish); watch(); } note.hidden = !yes; skipBtn.hidden = false; }
        function leave() { clearTimeout(stall); skipBtn.hidden = true; gate.hidden = true; note.hidden = true; finish(); }
        var shown = function () { if (!done) video.classList.add('fd-on'); };
        function begun() { began = true; gate.hidden = true; skipBtn.hidden = false; watch(); if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(function () { requestAnimationFrame(shown); }); else shown(); }
        function start() { loud(); return video.play().then(begun); }
        video.src = media + 'seal.mp4';
        on(video, 'timeupdate', function () {
          if (done) return; loud(); watch();
          if (video.currentTime > 3) $('.fd-blur').src = media + 'seal-last.jpg';
        });
        on(video, 'ended', leave);
        on(video, 'error', leave);
        on(skipBtn, 'click', function () { if (!done) leave(); });
        on(gate, 'click', function (e) { e.stopPropagation(); if (sound.wake) sound.wake(); start().catch(leave); });
        on(filmEl, 'click', function () { rest(!video.paused); });
        on(document, 'keydown', function (e) { if (done || !began || e.key !== ' ' || (e.target.closest && e.target.closest('button'))) return; e.preventDefault(); e.stopPropagation(); rest(!video.paused); });
        on(document, 'visibilitychange', function () { if (document.hidden) rest(true); });
        /* phones keep sound back until the first touch: wait on the first picture for it */
        start().catch(function () { if (!done) { gate.hidden = false; } });
      });
    }
    function sealOnFilm() {
      var r = box.getBoundingClientRect(), f = $('.fd-frame').getBoundingClientRect();
      var d = f.width * FILM_SEAL.d;
      return { left: f.left + f.width * FILM_SEAL.x - d / 2, top: f.top + f.height * FILM_SEAL.y - d / 2, width: d };
    }

    /* ---------- 2. the title, and the sample sign in ----------
       Black, the seal still hanging where the film left it. Lightning: the castle is there. The camera comes down out of the
       storm while the windows wake from the door upward, the seal drops to its place, and the slogan lands on the second strike. */
    /* what the night is holding. Once the title has landed, each strike of the storm shows a few seconds of the two of them,
       rain falling over it, and then takes it back. Kiss, her fingers at his tie, him in the doorway. Then the castle again. */
    function glimpses() {
      if (calm || !cast || !cast.live) return { strike: function () {}, stop: function () {} };
      /* the kiss starts a second in, once their faces are clear of where the seal hangs; each is a short look, then the castle
         has the screen to itself for a while. The film never fills it: the castle ghosts through. */
      var v = document.createElement('video'), cuts = [[1.0, 3.0], [4.4, 3.2], [7.6, 2.8]], i = 0, busy = false, off = false, ids = [], quiet = 0, GAP = 8000, UP = .85;
      v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('data-ambient', ''); v.loop = true; v.preload = 'auto'; v.src = media + 'tease.mp4'; v.load();
      cast.vision(v);
      function later(ms, f) { var id = setTimeout(f, ms); ids.push(id); timers.push(id); }
      var wait1 = null, up = false;
      function drop(ms) { ids.forEach(clearTimeout); ids = []; if (wait1) { v.removeEventListener('seeked', wait1); v.removeEventListener('canplay', wait1); wait1 = null; }
        if (up) cast.see(0, ms); up = false; box.classList.remove('fd-vision'); v.pause(); busy = false; }
      /* the film stalls, or the phone is put away: take it back at once, never leave half a look on screen */
      on(v, 'waiting', function () { if (up) { drop(400); quiet = performance.now() + GAP; } });
      on(document, 'visibilitychange', function () { if (document.hidden && busy) { drop(0); quiet = performance.now() + GAP; } });
      return {
        strike: function () {
          if (busy || off || v.readyState < 1 || document.hidden || box.clientWidth > box.clientHeight || performance.now() < quiet) return;
          busy = true; var c = cuts[i % cuts.length];
          wait1 = function () { if (off || up || v.seeking || v.readyState < 3) return;
            v.removeEventListener('seeked', wait1); v.removeEventListener('canplay', wait1); wait1 = null; ids.forEach(clearTimeout); ids = [];
            up = true; i++; v.play().catch(function () {}); cast.see(UP, 420, 'out'); box.classList.add('fd-vision');
            later(c[1] * 1000 - 1250, function () { cast.see(0, 1000); box.classList.remove('fd-vision'); });
            later(c[1] * 1000 - 150, function () { up = false; v.pause(); busy = false; quiet = performance.now() + GAP; }); };
          v.addEventListener('seeked', wait1); v.addEventListener('canplay', wait1);
          /* not ready in time: skip this strike, the next one will try again */
          later(1500, function () { if (!up) drop(0); });
          try { v.currentTime = c[0] + .02; } catch (e) { drop(0); }
        },
        stop: function () { off = true; drop(320); later(360, function () { cast.vision(null); v.removeAttribute('src'); v.load(); }); },
      };
    }
    async function signIn() {
      var cue = [], settled = false, tease = null;
      await waxTo(sealOnFilm(), { snap: true });
      if (cast) await Promise.race([cast.ready, wait(1500)]);
      var live = !!(cast && cast.live);
      box.classList.add('fd-titled'); box.classList.toggle('fd-still', !live);
      var s = show(
        '<div class="fd-grow"></div>' +
        '<div class="fd-slot" style="width:min(21cqw,9.6cqh,84px)"></div>' +
        '<div class="fd-word fd-small-word fd-name">After Hours</div>' +
        '<h1 class="fd-slogan"><span class="fd-l1">Win or lose,</span> <span class="fd-l2">you both get lucky.</span></h1>' +
        '<p class="fd-p fd-pitch">Play for each other’s favors. Collect them for real.</p>' +
        '<div class="fd-swing"><div class="fd-form" role="group" aria-label="Sample sign in">' +
          '<div class="fd-field" aria-label="Name, already filled: ' + ME + '"><small>Name</small><span>' + ME + '</span></div>' +
          '<div class="fd-field" aria-label="Password, already filled"><small>Password</small><span class="fd-dots">••••••••</span></div>' +
          '<button class="fd-btn" data-go>Sign in</button>' +
          '<p class="fd-honest">Sample sign in. Nothing is sent.</p>' +
        '</div></div>');
      s.classList.add('fd-open');
      filmEl.classList.add('fd-gone');
      timers.push(setTimeout(function () { filmEl.hidden = true; video.removeAttribute('src'); video.load(); }, 1000));
      await frame(); fx.rain();
      if (!live || calm) { if (cast) { cast.to(view()); cast.light(1.7); cast.expose(1); cast.shade(1); } waxTo($('.fd-slot', s), { ms: 1100 }); }
      else {
        var at = function (ms, f) { var id = setTimeout(f, ms); cue.push([id, f]); timers.push(id); };
        cast.shade(0); cast.expose(0); cast.light(0); cast.to({ x: .5, y: .27, z: 1.42, glow: 0 });
        at(620, function () { cast.strike(.33, 1); once('fd-pulse'); });
        at(800, function () { cast.expose(1, 1250, 'out'); cast.shade(1, 3000); cast.to(view(), 3500); waxTo($('.fd-slot', s), { ms: 1500 }); });
        at(1150, function () { cast.light(1.7, 2700, 'out'); });
        at(2180, function () { fx.stamp(); });
        at(2900, function () { cast.strike(.74, .62, true); fx.bell(); if (tease) tease.strike(); });  /* the first look rides the bell */
        at(4100, function () { cast.storm(true); settled = true; });
        /* anyone in a hurry taps once and everything is in its place */
        on(s, 'pointerdown', function (e) { if (settled || e.target.closest('.fd-swing')) return; settled = true; cue.forEach(function (c) { clearTimeout(c[0]); }); s.classList.add('fd-now'); cast.expose(1, 350); cast.shade(1, 350); cast.light(1.7, 600); cast.to(view(), 700, 'out'); waxTo($('.fd-slot', s), { ms: 500 }); cast.storm(true); });
        on(window, 'resize', function () { if (settled && scene === s) { cast.to(view(), 200); waxTo($('.fd-slot', s), { snap: true }); } });
      }
      tease = glimpses(); onStorm = function () { if (settled && scene === s) tease.strike(); };
      var go = $('[data-go]', s), from = null;
      on(s, 'pointerdown', function (e) { from = e.target; }, true);
      on(s, 'pointerup', function (e) { var b = go.getBoundingClientRect(), over = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
        if (!calm && from && from.closest('.fd-swing') && over !== go.contains(from) && (over || go.contains(from))) go.click(); from = null; }, true);
      await tap(go); go.disabled = true; settled = true; cue.forEach(function (c) { clearTimeout(c[0]); }); onStorm = null; tease.stop();
      fx.stamp(); fx.chime(); once('fd-pulse'); s.classList.add('fd-sent');
      /* signed in: the camera goes for the door */
      if (cast && cast.live) { cast.storm(false); cast.to({ x: .51, y: .515, z: 1.75, glow: .5 }, 3200); cast.shade(.75, 1200); }
      await pause(calm ? 0 : 420);
    }

    /* ---------- 3. who is coming with you ---------- */
    async function choose() {
      box.classList.add('fd-deep'); box.classList.remove('fd-titled');
      var s = show(
        '<div class="fd-grow"></div>' +
        '<div class="fd-slot" style="width:min(30cqw,16cqh,128px)"></div>' +
        '<div class="fd-eyebrow fd-in" style="margin-top:16px">Tonight you’re Gold</div>' +
        '<h2 class="fd-h fd-in fd-d1">Who’s coming with you?</h2>' +
        '<p class="fd-p fd-in fd-d2">One seal admits two.</p>' +
        /*ah-stakes*/(window.ahStakesLine ? window.ahStakesLine() : '') +
        '<div class="fd-grow"></div>' +
        '<div class="fd-choices">' +
          '<button class="fd-choice fd-in fd-d3" data-w="partner"><span class="fd-mini fd-two"><b class="fd-l"></b><b class="fd-r"></b></span><span><b>Play with your partner</b><span>Two phones. Send them an invitation.</span></span></button>' +
          '<button class="fd-choice fd-in fd-d4" data-w="jordan"><span class="fd-mini fd-one"><b class="fd-l"></b><b class="fd-r"></b></span><span><b>Play with Jordan</b><span>Jordan takes the other seat, right on this phone.</span></span></button>' +
        '</div>' +
        '<div class="fd-grow"></div>');
      await frame();
      waxTo($('.fd-slot', s));
      return new Promise(function (r) {
        s.querySelectorAll('[data-w]').forEach(function (b) { on(b, 'click', function () { fx.card(); r(b.dataset.w); }, { once: true }); });
      });
    }

    /* three cards: swipe or tap. Returns the index picked. onFocus is told which card is in front. */
    function rail(s, cards, onFocus, buttonLabel) {
      var railEl = $('.fd-rail', s), pips = s.querySelectorAll('.fd-pips i'), btn = $('[data-pick]', s), here = 0, els = railEl.children;
      function mark(i) {
        if (i === here && els[i].classList.contains('fd-here')) return;
        here = i;
        for (var k = 0; k < els.length; k++) { els[k].classList.toggle('fd-here', k === i); pips[k] && pips[k].classList.toggle('fd-here', k === i); }
        if (btn) btn.textContent = buttonLabel(i);
        onFocus && onFocus(i);
      }
      on(railEl, 'scroll', function () {
        var mid = railEl.scrollLeft + railEl.clientWidth / 2, best = 0, bd = 1e9;
        for (var k = 0; k < els.length; k++) { var c = els[k].offsetLeft + els[k].offsetWidth / 2, dd = Math.abs(c - mid); if (dd < bd) { bd = dd; best = k; } }
        if (best !== here) { mark(best); fx.card(); }
      }, { passive: true });
      mark(0); els[0].classList.add('fd-here');
      return step(new Promise(function (r) {
        for (var k = 0; k < els.length; k++) (function (k) {
          on(els[k], 'click', function () {
            if (k !== here) { els[k].scrollIntoView({ behavior: calm ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); mark(k); return; }
            r(k);
          });
        })(k);
        on(btn, 'click', function () { r(here); });
      }));
    }

    /* ---------- partner: the invitation ---------- */
    async function partner() {
      skipBtn.hidden = false; skipping = true;
      on(skipBtn, 'click', function () { skipped = true; skipBtn.hidden = true; if (skipReject) skipReject(SKIP); });

      /* S1 the empty line */
      var s = show(
        '<div class="fd-grow"></div>' +
        '<div class="fd-paper fd-sealcard fd-in" style="padding-top:calc(min(28cqw,15cqh,118px)/2 + 10px)">' +
          '<div class="fd-slot" style="width:min(28cqw,15cqh,118px)"></div>' +
          '<div class="fd-eyebrow">The Ninth Bell</div>' +
          '<h2 class="fd-h">One seal admits two.</h2>' +
          '<div class="fd-lines">' +
            '<div class="fd-line"><em>First name</em>' + ME + '</div>' +
            '<button class="fd-line fd-blank" data-name aria-label="Second line. Tap to write them in"><em>Second name</em>Their name</button>' +
          '</div>' +
        '</div>' +
        '<p class="fd-p fd-in fd-d1" style="margin-top:16px">You’re on the first line. Who’s on the second?</p>' +
        '<div class="fd-grow"></div>' +
        '<button class="fd-btn fd-in fd-d2" data-go>Write them in</button>' +
        '<p class="fd-small fd-in fd-d3">Only you see this. It stays on this phone.</p>');
      await frame(); waxTo($('.fd-slot', s));
      await step(new Promise(function (r) { on($('[data-name]', s), 'click', r, { once: true }); on($('[data-go]', s), 'click', r, { once: true }); }));
      $('[data-go]', s).disabled = true;
      fx.nib();
      var line2 = $('[data-name]', s); line2.innerHTML = '<em>Second name</em><span></span>';
      await ink(line2.querySelector('span'), THEM, 110);
      await pause(700);

      /* S2 the wax */
      s = show(
        '<div class="fd-grow"></div>' +
        '<div class="fd-slot" style="width:min(34cqw,18cqh,150px)"></div>' +
        '<h2 class="fd-h fd-in" style="margin-top:10px">How hot do you want this to land?</h2>' +
        '<p class="fd-p fd-in fd-d1">Pick a wax. Swipe to see all three.</p>' +
        '<div class="fd-rail fd-in fd-d2">' + WAX_KEYS.map(function (k) {
          return '<button class="fd-card fd-paper" aria-label="' + WAX[k].name + '. ' + WAX[k].tease + '"><span class="fd-drop fd-w-' + k + '"></span><b>' + WAX[k].name + '</b><i>' + WAX[k].tease + '</i></button>';
        }).join('') + '</div>' +
        '<div class="fd-pips fd-in fd-d2"><i></i><i></i><i></i></div>' +
        '<div class="fd-grow"></div>' +
        '<button class="fd-btn fd-in fd-d3" data-pick>Use this wax</button>');
      await frame(); waxTo($('.fd-slot', s));
      var w = WAX_KEYS[await rail(s, WAX_KEYS, function (i) { tint(WAX_KEYS[i]); }, function (i) { return 'Seal it in ' + WAX[WAX_KEYS[i]].name.toLowerCase(); })];
      tint(w); fx.hiss(); once('fd-pulse');
      await pause(500);

      /* S3 the line */
      s = show(
        '<div class="fd-grow"></div>' +
        '<div class="fd-slot" style="width:min(24cqw,12cqh,104px)"></div>' +
        '<h2 class="fd-h fd-in" style="margin-top:8px">What does the card say?</h2>' +
        '<p class="fd-p fd-in fd-d1">Three lines for ' + WAX[w].name.toLowerCase() + '. Pick the one you mean.</p>' +
        '<div class="fd-rail fd-in fd-d2">' + WAX[w].lines.map(function (l) {
          return '<button class="fd-card fd-paper"><p class="fd-says">“' + esc(l) + '”</p></button>';
        }).join('') + '</div>' +
        '<div class="fd-pips fd-in fd-d2"><i></i><i></i><i></i></div>' +
        '<div class="fd-grow"></div>' +
        '<button class="fd-btn fd-in fd-d3" data-pick>Write this one</button>');
      await frame(); waxTo($('.fd-slot', s));
      var line = WAX[w].lines[await rail(s, null, null, function () { return 'Write this one'; })];
      fx.nib();

      /* S4 seal it */
      s = show(
        '<div class="fd-grow"></div>' +
        '<h2 class="fd-h fd-in">This is what they’ll get.</h2>' +
        '<div class="fd-label fd-in fd-d1">The message</div>' +
        '<div class="fd-msg fd-in fd-d1">This came with your name on it.<span class="fd-link">afterhours · The Ninth Bell</span></div>' +
        '<div class="fd-label fd-in fd-d2">Inside, once they break the wax</div>' +
        '<div class="fd-paper fd-sealcard fd-in fd-d2" style="margin-top:calc(min(28cqw,14cqh,116px)/2 + 8px);padding-top:calc(min(28cqw,14cqh,116px)/2 + 10px);min-height:min(30cqh,220px)"><div class="fd-slot" style="width:min(28cqw,14cqh,116px)"></div><p class="fd-says fd-big" data-line></p></div>' +
        '<p class="fd-small fd-in fd-d3">The card never says who it’s from. They’ll know.</p>' +
        '<div class="fd-grow"></div>' +
        '<button class="fd-btn fd-in fd-d4" data-go>Seal it and send</button>');
      await frame();
      waxState('');
      $('[data-go]', s).disabled = true;
      await waxTo($('.fd-slot', s));
      await step(ink($('[data-line]', s), '“' + line + '”', 22));
      $('[data-go]', s).disabled = false;
      await tap($('[data-go]', s));
      $('[data-go]', s).disabled = true;
      once('fd-stamp'); timers.push(setTimeout(fx.stamp, calm ? 0 : 300));
      await pause(calm ? 400 : 900);
      fx.send();
      /* the seal goes with the message */
      var br = box.getBoundingClientRect();
      if (calm) wax.style.opacity = '0'; else waxTo({ left: br.left + br.width + 30, top: br.top + br.height * .3, width: 70 }, { ms: 700 });
      var sent = el('<div class="fd-sent"><h2 class="fd-h fd-in">It’s out of your hands.</h2><p class="fd-small fd-in fd-d1">Acted out here. Nothing leaves this phone.</p></div>');
      box.classList.add('fd-dimmed'); box.insertBefore(sent, wax);
      await pause(1500);
      sent.remove();

      /* their phone: what they receive */
      var them = el('<div class="fd-them" role="group" aria-label="Their phone. What ' + THEM + ' receives.">' +
        '<div class="fd-tag"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="2" width="12" height="20" rx="3"/></svg>' + THEM + '’s phone · what they get</div>' +
        '<div class="fd-body2"><div class="fd-glass"><div class="fd-bar"><span>9:41</span><span class="fd-isle"></span><span>●●●</span></div><div class="fd-host"></div></div></div></div>');
      box.insertBefore(them, wax);
      var host = $('.fd-host', them); host.style.cssText = 'flex:1;min-height:0;display:flex;flex-direction:column';
      /* the seal leaves with the message: it waits off to the side until their card opens */
      wax.style.opacity = '0';
      await pause(calm ? 200 : 700);
      timers.push(setTimeout(fx.get, calm ? 100 : 600));
      var g = show('<div class="fd-screen fd-lock"><div class="fd-clock">9:41</div><div class="fd-date">Friday</div>' +
        '<button class="fd-note" data-open aria-label="New message: This came with your name on it. Tap to open."><span class="fd-app"><svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.4 6L4.5 21l4.3-2.3c1 .3 2.1.4 3.2.4 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/></svg></span><span><small><em>' + ME + '</em><i>now</i></small><span>This came with your name on it.</span></span></button>' +
        '<div class="fd-tapme">Tap the message</div></div>', host);
      await tap($('[data-open]', g));
      fx.card();

      /* G1 the sealed card */
      g.remove();
      g = show('<div class="fd-screen fd-g"><div class="fd-env"><img alt="A cream envelope on a dark desk by candlelight" src="' + media + 'envelope.jpg"><div class="fd-slot"></div></div>' +
        '<h2 class="fd-h fd-in" style="margin-top:2px">This one has your name on it.</h2>' +
        '<p class="fd-p fd-in fd-d1" style="font-size:14px">One seal admits two. Somebody wrote you in next to them.</p>' +
        /*ah-stakes*/(window.ahStakesTheirs ? window.ahStakesTheirs() : '') +
        '<div class="fd-grow"></div>' +
        '<button class="fd-btn fd-in fd-d2" data-go style="margin-top:10px">I’m 18 or older. Break the seal</button></div>', host);
      await frame();
      await waxTo($('.fd-slot', g), { snap: true });
      await tap($('[data-go]', g));

      /* G2 the line writes itself */
      fx.crack(); waxState('fd-fall');
      if (w === 'plum') $('.fd-env', g).classList.add('fd-low');
      var btn = $('[data-go]', g); btn.remove();
      $('.fd-h', g).textContent = 'The wax gives.';
      $('.fd-p', g).outerHTML = '<div class="fd-paper fd-in" style="margin-top:8px"><p class="fd-says" data-line></p></div>';
      await pause(calm ? 100 : 450);
      await step(ink($('[data-line]', g), '“' + line + '”', 26));
      var knock = el('<button class="fd-btn fd-in" data-go style="margin-top:12px">Knock on the door</button>');
      g.firstChild.appendChild(knock);
      await tap(knock);
      fx.knock();

      /* back to her phone: the knock */
      them.classList.add('fd-leave'); wax.style.opacity = '0';
      await pause(calm ? 300 : 550);
      them.remove(); box.classList.remove('fd-dimmed');
      waxState('fd-split');
      s = show(
        '<div class="fd-grow"></div>' +
        '<div class="fd-slot" style="width:min(48cqw,26cqh,200px)"></div>' +
        '<div class="fd-grow"></div>' +
        '<h2 class="fd-h fd-in">Somebody’s on the steps.</h2>' +
        '<p class="fd-p fd-in fd-d1">Someone calling themselves “' + THEM + '” would like to join you.</p>' +
        '<p class="fd-small fd-in fd-d2">Only let in the person you invited.</p>' +
        '<div class="fd-grow"></div>' +
        '<button class="fd-btn fd-in fd-d3" data-go>Let them in</button>' +
        '<button class="fd-quiet fd-in fd-d4" data-no>Not this person</button>');
      await frame();
      await waxTo($('.fd-slot', s), { snap: true });
      on($('[data-no]', s), 'click', function () { var p = $('.fd-small', s); p.textContent = 'Then the door stays shut. Here, it’s Sam, so let them in when you’re ready.'; });
      await tap($('[data-go]', s));
      skipping = false;
    }

    /* ---------- Jordan takes the second line ---------- */
    async function jordan() {
      var s = show(
        '<div class="fd-grow"></div>' +
        '<div class="fd-paper fd-sealcard fd-in" style="padding-top:calc(min(28cqw,15cqh,118px)/2 + 10px)">' +
          '<div class="fd-slot" style="width:min(28cqw,15cqh,118px)"></div>' +
          '<div class="fd-eyebrow">The Ninth Bell</div>' +
          '<h2 class="fd-h">One seal admits two.</h2>' +
          '<div class="fd-lines">' +
            '<div class="fd-line"><em>First name</em>' + ME + '</div>' +
            '<div class="fd-line fd-blank" data-name><em>Second name</em><span>&nbsp;</span></div>' +
          '</div>' +
        '</div>' +
        '<p class="fd-p fd-in fd-d1" style="margin-top:16px">Jordan plays the other part, right here. Nobody else is invited.</p>' +
        '<div class="fd-grow"></div>');
      await frame();
      await waxTo($('.fd-slot', s));
      waxState('fd-split fd-ghost'); fx.crack();
      await wait(calm ? 300 : 900);
      fx.nib();
      await ink($('[data-name] span', s), 'Jordan', 110);
      await wait(calm ? 200 : 500);
    }

    /* ---------- the two halves meet ---------- */
    async function together(withWhom) {
      skipBtn.hidden = true; skipping = false;
      box.querySelectorAll('.fd-sent').forEach(function (n) { n.remove(); });
      box.classList.remove('fd-dimmed');
      $('.fd-them') && $('.fd-them').remove();
      var other = withWhom === 'jordan' ? 'Jordan' : THEM;
      var s = show(
        '<div class="fd-grow"></div>' +
        '<div class="fd-names"><span class="fd-in">' + ME + '</span><div class="fd-slot"></div><span class="fd-in">' + other + '</span></div>' +
        '<h2 class="fd-h fd-in fd-d2" style="margin-top:18px">Two names. One seal.</h2>' +
        '<p class="fd-p fd-in fd-d3">' + (withWhom === 'jordan' ? 'Jordan takes the other seat. Come in as strangers.' : 'The doors are open. Come in as strangers.') + '</p>' +
        '<div class="fd-grow"></div>' +
        '<button class="fd-btn fd-in fd-d4" data-go>' + (withWhom === 'jordan' ? 'Go in with Jordan' : 'Go in together') + '</button>');
      await frame();
      if (!wax.classList.contains('fd-split')) waxState(withWhom === 'jordan' ? 'fd-split fd-ghost' : 'fd-split');
      wax.classList.remove('fd-ghost');
      await waxTo($('.fd-slot', s));
      await wait(calm ? 100 : 250);
      waxState('fd-glow'); fx.join();
      await new Promise(function (r) { on($('[data-go]', s), 'click', r, { once: true }); });
      $('[data-go]', s).disabled = true;
    }

    function cleanup() {
      dead = true;
      if (cast) setTimeout(function () { cast.destroy(); }, 900);
      timers.forEach(clearTimeout); timers = [];
      offs.forEach(function (f) { try { f(); } catch (e) {} }); offs = [];
      try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) {}
      box.remove();
    }
    function finish(withWhom) {
      if (started) return; started = true;
      cleanup();
      onStart({ who: 'gold', withWhom: withWhom });
    }

    /*ah-stakes*/var stakesApi = { box: box, root: root, calm: calm, fx: fx, wax: wax, cast: cast, $: $, el: el, esc: esc, on: on, wait: wait, frame: frame, tap: tap, step: step, pause: pause,
      show: show, waxTo: waxTo, once: once, tone: tone, noise: noise, view: view };
    (async function run() {
      await film();
      await signIn();
      /*ah-stakes*/if (window.ahStakesRun) { try { await window.ahStakesRun(stakesApi); } catch (e) { console.error('stakes', e); } }
      var w = await choose();
      if (w === 'jordan') await jordan();
      else {
        try { await partner(); }
        catch (e) { if (e !== SKIP) throw e; }
      }
      await together(w);
      finish(w);
    })();
  };
})();
