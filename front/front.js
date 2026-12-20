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
    oxblood: { name: 'Oxblood', tease: 'Don’t open it at work.', tint: 'saturate(.85) brightness(.55) contrast(1.1)',
      lines: ['There’s a silk ribbon upstairs, long enough for both your wrists. I checked.', 'Tonight you ask before you touch me. I want to hear you ask.', 'You’ll be on your knees before the ninth bell. Say yes at the door.'] }
  };
  var WAX_KEYS = ['blush', 'burgundy', 'oxblood'];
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
    /* every sound here goes through one master (through a limiter and a hard ceiling, so a thunder strike on top of the song cannot clip): the sound button silences what is already ringing, not only what comes next */
    var master = null;
    /* The title's own output: master gain (the sound button) > trim > fast limiter > a hard ceiling. The ceiling is set so that the song
       (its loudest second peaks near -3.5 dBFS at the title's gain) plus the loudest this node can ever send stays under -1 dBFS in the real output,
       whatever size the phone is and whenever a strike lands on a loud bar. The limiter does the work; the ceiling is only the net under it. */
    var FX_TRIM = 1, FX_CEIL = .2;
    function out(c) {
      if (!master || master.context !== c) {
        master = c.createGain(); master.want = 1;
        var trim = c.createGain(); trim.gain.value = FX_TRIM;
        var lim = c.createDynamicsCompressor(); lim.threshold.value = -17; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .2;
        var net = c.createWaveShaper(), cv = new Float32Array(2049); for (var k = 0; k < cv.length; k++) cv[k] = Math.max(-FX_CEIL, Math.min(FX_CEIL, (k - 1024) / 1024)); net.curve = cv; net.oversample = '4x';
        master.connect(trim); trim.connect(lim); lim.connect(net); net.connect(c.destination);
      }
      return master;
    }
    function hush() { if (!master) return; var on = !!(sound.on && sound.on()), n = master.context.currentTime, g = master.gain, to = on ? 1 : 0;
      if (master.want === to) return; master.want = to; g.cancelScheduledValues(n); g.setValueAtTime(g.value, n); g.linearRampToValueAtTime(to, n + .05); }
    var hushes = setInterval(hush, 20); offs.push(function () { clearInterval(hushes); });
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
        /* every strike is the same size, whatever the random walk did: peak to 1 before the gain, so the level is set by the gain and not by luck */
        var pk = 0; for (var j = 0; j < len; j++) pk = Math.max(pk, Math.abs(d[j])); if (pk > 0) for (var j2 = 0; j2 < len; j2++) d[j2] /= pk;
        var s = c.createBufferSource(), q = c.createBiquadFilter(), a = c.createGain(), n = c.currentTime + .03 + (1 - p) * .5;
        s.buffer = b; q.type = 'lowpass'; q.frequency.setValueAtTime(p > .8 ? 2600 : 420, n); q.frequency.exponentialRampToValueAtTime(110, n + .9); a.gain.value = .115 * p; s.connect(q).connect(a).connect(out(c)); s.start(n);
        if (p > .8) { noise(.09, .025, 2400, 'highpass', .03); tone(54, 1.6, .06, 'sine', 30, .03); }
      },
      /* rain on stone, under everything, until the story begins */
      rain: function () {
        if (fx.bed) return; var made = null, level = null;
        fx.bed = setInterval(function () {
          var c = ac(); if (!c) { if (level) level.gain.setTargetAtTime(0, level.context.currentTime, .15); return; }
          if (!made) { var n = c.sampleRate * 4, b = c.createBuffer(2, n, c.sampleRate); for (var k = 0; k < 2; k++) { var d = b.getChannelData(k), y = 0; for (var i = 0; i < n; i++) { var w = Math.random() * 2 - 1; y += (w - y) * .35; d[i] = y * .5 + (Math.random() < .0016 ? w * .9 : 0); } for (i = 0; i < 2000; i++) d[i] = d[i] * (i / 2000) + d[n - 2000 + i] * (1 - i / 2000); }
            made = c.createBufferSource(); made.buffer = b; made.loop = true; made.loopEnd = (n - 2000) / c.sampleRate; var hp = c.createBiquadFilter(), lp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380; lp.type = 'lowpass'; lp.frequency.value = 5200; level = c.createGain(); level.gain.value = 0; made.connect(hp).connect(lp).connect(level).connect(out(c)); made.start(); fx.bedStop = function () { level.gain.setTargetAtTime(0, c.currentTime, .4); made.stop(c.currentTime + 2); }; }
          /*rain-under-music*/var sl = 0; try { var st = window.ahScore && window.ahScore.state; sl = st && st.playing ? (st.level || 0) : 0; } catch (e) {} var rainTo = sl > .05 ? Math.max(.02, Math.min(.06, .05 * sl)) : .05; level.gain.setTargetAtTime(document.hidden ? 0 : rainTo, c.currentTime, .9);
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
    var useLite = litePhone();
    var box = el('<div class="fd' + (calm ? ' fd-calm' : '') + '" role="region" aria-label="After Hours">' +
      '<div class="fd-bg"><div class="fd-live"></div><i></i></div>' +
      '<div class="fd-film"><img class="fd-blur" alt="" src="' + media + (calm ? 'seal-last' : 'seal-first') + '.jpg">' +
        '<div class="fd-frame"><img class="fd-poster" alt="" src="' + media + 'seal-first.jpg">' +
        '<video playsinline webkit-playsinline preload="auto" aria-label="After Hours. A hand lays a dark envelope on a table. Red wax is poured and pressed with a brass stamp. The seal reads AH."></video>' +
        '<img class="fd-end" alt=""></div>' +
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
    var cast = null, prepared = false;
    function view(extra) { var as = box.clientWidth / Math.max(1, box.clientHeight), z = Math.min(1, Math.max(.8, as / .5625 / .97)); return Object.assign({ x: .51, y: box.clientWidth > box.clientHeight ? .58 : .678, z: z }, extra || {}); }
    var onStorm = null;
    function prepareTitle() {
      if (prepared || dead) return;
      prepared = true;
      $('.fd-end').src = media + 'seal-last.jpg';
      if (window.ahCastle) cast = window.ahCastle($('.fd-live'), { media: media + 'castle/', calm: calm });
      if (cast) cast.onStrike = function (p) { if (onStorm) onStorm(p); fx.thunder(p); box.classList.remove('fd-lit'); void box.offsetWidth; box.classList.add('fd-lit'); };
    }
    if (!useLite || calm) prepareTitle();
    else on(video, 'progress', function () {
      // Give the short opening sound and picture the whole connection first.
      var b = video.buffered;
      if (b.length && b.start(0) <= video.currentTime && b.end(0) >= video.duration - .05) prepareTitle();
    });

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
      var next = el('<div class="' + (host ? 'fd-sub' : 'fd-scene') + '"' + (!host && /data-fit="(\w+)"/.test(html) ? ' data-fit="' + /data-fit="(\w+)"/.exec(html)[1] + '"' : '') + '>' + html + '</div>');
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
    function needTap() {
      if (!(sound.on ? sound.on() : true)) return false;
      var c = null; try { c = sound.ctx ? sound.ctx() : null; } catch (e) {}
      var tapped = navigator.userActivation ? navigator.userActivation.hasBeenActive : sawTap;
      return !(tapped && c && c.state === 'running');
    }
    /* Keep the front door playable on constrained phones without changing the
       desktop master.  The lite encodes preserve the source aspect ratio and
       soundtrack; connection hints are intentionally conservative. */
    function litePhone() {
      var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      return window.innerWidth <= 800 || !!(c && (c.saveData || /^(slow-2g|2g|3g)$/.test(c.effectiveType) || (c.downlink > 0 && c.downlink < 4)));
    }
    function frontMedia(v, name) {
      if (!useLite) { v.src = media + name; return; }
      [media + 'lite/' + name, media + name].forEach(function (url) {
        var src = document.createElement('source'); src.src = url; v.appendChild(src);
      });
      v.lastChild.onerror = function () { v.dispatchEvent(new Event('error')); };
      v.load();
    }
    var sawTap = false; ['pointerdown', 'touchend', 'keydown'].forEach(function (e) { on(document, e, function () { sawTap = true; }, true); });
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
        frontMedia(video, 'seal.mp4');
        on(video, 'timeupdate', function () {
          if (done) return; loud(); watch();
          if (prepared && video.currentTime > 3 && $('.fd-blur').src !== end.src) $('.fd-blur').src = end.src;
        });
        on(video, 'ended', leave);
        on(video, 'error', leave);
        on(skipBtn, 'click', function () { if (!done) leave(); });
        on(gate, 'click', function (e) { e.stopPropagation(); if (sound.wake) sound.wake(); start().catch(leave); });
        on(filmEl, 'click', function () { rest(!video.paused); });
        on(document, 'keydown', function (e) { if (done || !began || e.key !== ' ' || (e.target.closest && e.target.closest('button'))) return; e.preventDefault(); e.stopPropagation(); rest(!video.paused); });
        on(document, 'visibilitychange', function () { if (document.hidden) rest(true); });
        /* phones keep sound back until the first touch: wait on the first picture for it */
        /* the browser may let a film play with sound before anyone has touched the page, but then no sound can be made
           (no audio context, so no song, no rain, no thunder). So when no tap has come and the sound is on, the gate comes
           first: one tap, and everything after it can be heard. */
        if (needTap()) { gate.hidden = false; }
        else start().catch(function () { if (!done) { gate.hidden = false; } });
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
    /* ---------- the reel: the night, playing through under the title ----------
       One film of the whole night, shown whole (fitted, never cut into) under the same rain and lightning, looping. It is made
       to the song: its first frame sits about REEL_D seconds into "The Gates Open" and its cuts fall on the song's hits. Where the
       film is not ready, the castle simply stays. Gold, Silver, Luc and Belladonna are named the first time each is seen. */
    var REEL_D = 8.2;         /* the song second under the reel's first frame (8.14 on the file's own clock, plus the delay before a speaker is heard) */
    var REEL_LEAD = .03;      /* a film starts a moment after it is told to */
    /* [from, to, x, y, radius]: where a face is in the frame (fractions of the frame, radius of its width), read off gridded frames of the reel at three points in each shot */
    var REEL_FACES = [[0, 3, .58, .41, .13], [3, 4.417, .62, .32, .08], [3, 4.417, .05, .5, .1], [4.417, 12.833, .45, .5, .24], [4.417, 12.833, .8, .33, .12], [12.833, 17.083, .7, .28, .14], [15, 17.083, .2, .62, .1], [17.083, 21, .5, .4, .13], [21, 26.417, .5, .4, .14], [26.417, 31, .33, .27, .08], [31, 36, .5, .4, .13], [36, 40.5, .5, .28, .1], [49.083, 54.5, .78, .33, .12], [54.5, 58.417, .6, .27, .13], [58.417, 62.083, .65, .37, .1], [58.417, 62.083, .25, .3, .08], [62.083, 64.375, .65, .4, .11], [64.375, 67.542, .68, .36, .13]];
    /* [name, from, to, x, y, side]: the hero shots of reel.json; where the name sits so it is never on a face */
    var REEL_CUTS = [4.417, 12.833, 17.083, 21, 26.417, 31, 36, 40.5, 44.5, 49.083, 54.5, 58.417, 62.083, 64.375];
    var REEL_BOX = [[0.0,[[0.202,0.174,0.599,0.42]]],[0.5,[[0.287,0.215,0.767,0.508]]],[1.0,[[0.322,0.25,0.789,0.536]]],[1.5,[[0.202,0.254,0.688,0.55]]],[2.0,[[0.552,0.269,0.731,0.393]]],[2.5,[[0.537,0.251,0.737,0.387]]],[3.0,[[0.573,0.245,0.779,0.384]]],[3.5,[[0.553,0.236,0.767,0.38]]],[4.0,[[0.568,0.237,0.785,0.382]]],[4.5,[[0.071,0.282,0.66,0.636]]],[5.0,[[0.027,0.342,0.581,0.677],[0.401,0.191,0.949,0.522]]],[5.5,[[0.039,0.366,0.577,0.692],[0.393,0.212,0.968,0.558]]],[6.0,[[0,0.338,0.526,0.682],[0.354,0.204,0.946,0.56]]],[6.5,[[0,0.308,0.526,0.642],[0.399,0.174,0.972,0.519]]],[7.0,[[0.02,0.295,0.584,0.635],[0.413,0.153,0.998,0.505]]],[7.5,[[0.09,0.3,0.654,0.64],[0.439,0.175,0.975,0.5]]],[8.0,[[0.432,0.22,0.959,0.54],[0.179,0.294,0.706,0.613]]],[8.5,[[0.372,0.183,0.887,0.496]]],[9.0,[[0.343,0.19,0.851,0.499]]],[9.5,[[0.37,0.232,0.843,0.521]]],[10.0,[[0.223,0.276,0.659,0.544]]],[10.5,[[0.281,0.24,0.736,0.519]]],[11.0,[[0.388,0.18,0.793,0.431]]],[11.5,[[0.451,0.145,0.884,0.411]]],[12.0,[[0.292,0.154,0.686,0.399]]],[12.5,[[0.078,0.145,0.447,0.376]]],[13.0,[]],[13.5,[]],[14.0,[]],[14.5,[[0.052,0,0.525,0.274]]],[15.0,[[0.08,0,0.749,0.396]]],[15.5,[[0.248,0.096,0.901,0.486]]],[16.0,[[0.377,0.17,0.993,0.54]]],[16.5,[[0.39,0.243,0.892,0.549]]],[17.0,[[0.294,0.288,0.647,0.51]]],[17.5,[[0.294,0.291,0.636,0.507]]],[18.0,[[0.303,0.294,0.628,0.5]]],[18.5,[[0.302,0.29,0.642,0.505]]],[19.0,[[0.29,0.284,0.665,0.518]]],[19.5,[[0.282,0.28,0.662,0.517]]],[20.0,[[0.276,0.278,0.664,0.519]]],[20.5,[[0.284,0.278,0.667,0.516]]],[21.0,[[0.273,0.227,0.828,0.562]]],[21.5,[[0.265,0.225,0.822,0.562]]],[22.0,[[0.244,0.218,0.813,0.561]]],[22.5,[]],[23.0,[[0.241,0.294,0.675,0.561]]],[23.5,[[0.26,0.301,0.701,0.572]]],[24.0,[[0.182,0.261,0.79,0.626]]],[24.5,[[0.16,0.297,0.762,0.659]]],[25.0,[[0.154,0.294,0.786,0.673]]],[25.5,[[0.202,0.289,0.748,0.619]]],[26.0,[[0.156,0.229,0.828,0.63]]],[26.5,[[0.27,0.204,0.497,0.355]]],[27.0,[[0.272,0.202,0.499,0.353]]],[27.5,[[0.273,0.202,0.502,0.354]]],[28.0,[[0.277,0.202,0.512,0.357]]],[28.5,[[0.28,0.197,0.525,0.358]]],[29.0,[[0.329,0.206,0.571,0.366]]],[29.5,[[0.332,0.201,0.59,0.369]]],[30.0,[[0.324,0.201,0.579,0.368]]],[30.5,[[0.308,0.2,0.566,0.368]]],[31.0,[[0.371,0.315,0.666,0.504]]],[31.5,[[0.381,0.286,0.685,0.48]]],[32.0,[[0.373,0.298,0.67,0.488]]],[32.5,[[0.385,0.298,0.707,0.502]]],[33.0,[[0.37,0.297,0.733,0.524]]],[33.5,[[0.371,0.32,0.707,0.532]]],[34.0,[[0.36,0.317,0.724,0.545]]],[34.5,[[0.302,0.293,0.71,0.546]]],[35.0,[[0.293,0.296,0.718,0.558]]],[35.5,[[0.302,0.312,0.734,0.578]]],[36.0,[]],[36.5,[]],[37.0,[[0.412,0.302,0.569,0.414]]],[37.5,[[0.405,0.278,0.584,0.402]]],[38.0,[[0.421,0.261,0.619,0.396]]],[38.5,[[0.43,0.222,0.653,0.37]]],[39.0,[[0.396,0.21,0.631,0.365]]],[39.5,[[0.374,0.199,0.617,0.359]]],[40.0,[[0.369,0.193,0.617,0.356]]],[40.5,[]],[41.0,[]],[41.5,[]],[42.0,[]],[42.5,[]],[43.0,[]],[43.5,[]],[44.0,[]],[44.5,[]],[45.0,[]],[45.5,[]],[46.0,[]],[46.5,[]],[47.0,[]],[47.5,[]],[48.0,[]],[48.5,[]],[49.0,[[0.178,0.206,0.346,0.324]]],[49.5,[[0.079,0.176,0.256,0.299]]],[50.0,[[0.039,0.17,0.238,0.305],[0.703,0.3,0.854,0.408]]],[50.5,[[0.714,0.301,0.869,0.411],[0,0.157,0.156,0.3]]],[51.0,[[0.705,0.287,0.896,0.418]]],[51.5,[[0.67,0.289,0.854,0.416]]],[52.0,[[0.636,0.286,0.831,0.419]]],[52.5,[[0.622,0.29,0.827,0.429]]],[53.0,[[0.601,0.272,0.834,0.426]]],[53.5,[[0.598,0.267,0.829,0.42]]],[54.0,[[0.549,0.269,0.812,0.44]]],[54.5,[]],[55.0,[]],[55.5,[]],[56.0,[]],[56.5,[]],[57.0,[]],[57.5,[]],[58.0,[]],[58.5,[]],[59.0,[[0.453,0.287,0.676,0.435]]],[59.5,[[0.473,0.293,0.718,0.454]]],[60.0,[[0.523,0.284,0.771,0.447],[0.277,0.217,0.48,0.354]]],[60.5,[[0.516,0.293,0.76,0.454],[0.258,0.218,0.473,0.362]]],[61.0,[[0.481,0.288,0.726,0.449],[0.233,0.216,0.441,0.356]]],[61.5,[[0.492,0.287,0.723,0.44]]],[62.0,[[0.343,0.256,0.566,0.405]]],[62.5,[[0.361,0.256,0.579,0.402]]],[63.0,[[0.356,0.257,0.59,0.412]]],[63.5,[[0.362,0.257,0.588,0.407]]],[64.0,[[0.342,0.245,0.586,0.405]]],[64.5,[]],[65.0,[[0.686,0.307,0.945,0.476]]],[65.5,[[0.601,0.31,0.871,0.485],[0.278,0.226,0.522,0.386]]],[66.0,[[0.526,0.32,0.782,0.487]]],[66.5,[[0.512,0.314,0.766,0.48]]],[67.0,[[0.511,0.32,0.757,0.482]]]];
    var REEL_NAMES = [['Gold', 17.083, 21, .5, .075, 'c'], ['Silver', 21, 26.417, .5, .048, 'c'], ['Luc', 26.417, 31, .62, .07, 'c'], ['Belladonna', 31, 36, .5, .105, 'c']];
    var rv = null;
    function reelLoad() {
      if (rv || calm || !window.ahCastle || box.clientWidth > box.clientHeight) return;
      rv = document.createElement('video');
      rv.muted = true; rv.defaultMuted = true; rv.playsInline = true; rv.loop = true; rv.preload = 'auto';
      ['playsinline', 'webkit-playsinline', 'muted', 'data-ambient'].forEach(function (k) { rv.setAttribute(k, ''); });
      frontMedia(rv, 'reel.mp4');
    }
    function reelDrop() { if (!rv) return; var v = rv; rv = null; try { v.pause(); v.replaceChildren(); v.removeAttribute('src'); v.load(); } catch (e) {} }
    function reel(s) {
      var none = { stop: function () { reelDrop(); }, hurry: function () {} };
      if (calm || !cast || !cast.live || box.clientWidth > box.clientHeight) { reelDrop(); return none; }
      reelLoad(); var v = rv; if (!v) return none;
      var t0 = performance.now(), up = false, off = false, synced = false, faded = false, starter = 0, pulse = 0, stall = 0;
      var who = el('<div class="fd-who" aria-hidden="true"></div>');
      REEL_NAMES.forEach(function (n) { who.appendChild(el('<i data-s="' + n[5] + '"><b>' + esc(n[0]) + '</b></i>')); });
      box.appendChild(who);
      var tags = [].slice.call(who.children);
      cast.vision(v);
      /* the film covers the screen (full bleed). A narrow screen crops the sides of the film: the crop slides with the faces (REEL_BOX, found by the system's face finder on frames every half second) so every face stays in; a wide
         screen crops only the foot of the film, which is dark under the words anyway. A cut resets the slide, a shot with no face sits in the middle. */
      function table() { var W = box.clientWidth, H = box.clientHeight, hh = (W / H) / .5625, t = [];
        for (var i = 0; i <= REEL_CUTS.length; i++) { var a = i ? REEL_CUTS[i - 1] : 0, z = i < REEL_CUTS.length ? REEL_CUTS[i] : 1e9, k = [];
          if (hh < 1) REEL_BOX.forEach(function (s) { if (s[0] < a || s[0] >= z || !s[1].length) return;
            var fs = s[1].slice().sort(function (p, q) { return (q[2] - q[0]) - (p[2] - p[0]); }), lo = Math.min.apply(null, fs.map(function (f) { return f[0]; })), hi = Math.max.apply(null, fs.map(function (f) { return f[2]; }));
            /* every face if they fit (or overshoot by a hair, the cut shared evenly); if not, the biggest face and whoever fits beside it */
            if (hi - lo > hh * 1.15) { lo = fs[0][0]; hi = fs[0][2]; fs.slice(1).forEach(function (f) { if (Math.max(hi, f[2]) - Math.min(lo, f[0]) <= hh * .98) { lo = Math.min(lo, f[0]); hi = Math.max(hi, f[2]); } }); }
            k.push([s[0], Math.max(hh / 2, Math.min(1 - hh / 2, (lo + hi) / 2))]); });
          t.push({ z: z, cy: hh > 1 ? .5 / hh : .5, k: k }); } return t; }
      var tbl = table(); cast.focus(tbl);
      function geo(t) { var W = box.clientWidth, H = box.clientHeight, fw = Math.max(W, H * .5625), fh = fw / .5625, e = cast.focusFor(t == null ? 1 : t);
        return { W: W, H: H, fw: fw, fh: fh, fl: W / 2 - e[0] * fw, ft: H / 2 - e[1] * fh }; }
      /* the film falls away to dark from just above the seal, so every word under it stays readable */
      function fall() { var slot = $('.fd-slot', s); if (!slot) return; var b = box.getBoundingClientRect(), r = slot.getBoundingClientRect(); cast.fall(Math.max(.3, Math.min(.8, (r.top - b.top) / b.height)), 0); }
      function place() { tbl = table(); cast.focus(tbl); tags.forEach(function (e, i) { var n = REEL_NAMES[i], g = geo(n[1] + .5); e.style.left = Math.round(g.fl + g.fw * n[3]) + 'px'; e.style.top = Math.round(Math.max(g.ft + g.fh * n[4], 34)) + 'px'; }); fall(); }
      place(); on(window, 'resize', place);
      function musicAt() { var st = window.ahScore && ahScore.state; return st && st.song === 'gates' && st.playing && st.level > .05 ? st.at : null; }
      /* the picture follows the song for the first pass: a nudge in speed, never a jump */
      var lastT = 0;
      function follow(t) {
        /* only the first pass follows the song: once the film loops (time falls back), or the song is past the film's end, it runs free */
        if (t < lastT - 1 || (v.duration > 0 && musicAt() != null && musicAt() - REEL_D > v.duration - .5)) synced = false;
        lastT = t;
        if (!synced || t > 66 || v.paused) { if (v.playbackRate !== 1) v.playbackRate = 1; return; }
        var m = musicAt(); if (m == null) { if (v.playbackRate !== 1) v.playbackRate = 1; return; }
        var err = t - (m - REEL_D);
        if (Math.abs(err) > .7) { synced = false; v.playbackRate = 1; }
        else v.playbackRate = Math.abs(err) > .012 ? 1 - Math.max(-.05, Math.min(.05, err * .6)) : 1;
      }
      function watch() {
        if (off) return; var t = v.currentTime, g = geo(t);
        tags.forEach(function (e, i) { var n = REEL_NAMES[i], c = !up || faded || t < n[1] + .2 ? '' : t < n[2] - .55 ? 'fd-on' : 'fd-gone'; if (e.dataset.c !== c) { e.dataset.c = c; e.className = c; } });
        /* the seal steps back while a face would be under it */
        var wr = wax.getBoundingClientRect(), br = box.getBoundingClientRect(), cx = wr.left - br.left + wr.width / 2, cy = wr.top - br.top + wr.height / 2, hit = false;
        if (up && !faded) REEL_FACES.forEach(function (f) { if (t >= f[0] && t < f[1] && Math.hypot(cx - (g.fl + g.fw * f[2]), (cy - (g.ft + g.fh * f[3])) * .65) < wr.width * .45 + g.fw * f[4] * 1.2) hit = true; });
        if (up && !faded) { var bs = REEL_BOX[Math.max(0, Math.min(REEL_BOX.length - 1, Math.round(t * 2)))][1], rr = wr.width * .42; bs.forEach(function (f) { var nx = Math.max(g.fl + g.fw * f[0], Math.min(cx, g.fl + g.fw * f[2])), ny = Math.max(g.ft + g.fh * f[1], Math.min(cy, g.ft + g.fh * f[3])); if (Math.hypot(cx - nx, cy - ny) < rr) hit = true; }); }
        box.classList.toggle('fd-seal-back', hit);
        follow(t);
      }
      function begin(onSong) {
        if (up || off) return; up = true; synced = onSong; clearInterval(starter);
        var p = v.play(); if (p) p.catch(function () { up = false; });
        cast.see(1, 900, 'out'); pulse = setInterval(watch, 40); timers.push(pulse);
      }
      /* wait for the picture and for the song's hit: never before the second strike has landed, never for ever */
      starter = setInterval(function () {
        if (up || off || document.hidden || v.readyState < 3) return;
        var el = performance.now() - t0; if (el < 1800) return;
        var m = musicAt(), onSong = m != null && m < REEL_D + 1;
        if (onSong ? m >= REEL_D - REEL_LEAD : el >= (m == null ? 2900 : 3800)) begin(onSong);
      }, 20); timers.push(starter);
      on(v, 'error', function () { clearInterval(starter); });
      /* a film that stalls is given back to the castle, and comes up again when it plays */
      on(v, 'waiting', function () { if (!up || stall) return; stall = setTimeout(function () { stall = 0; faded = true; cast.see(0, 700); }, 1200); timers.push(stall); });
      on(v, 'playing', function () { clearTimeout(stall); stall = 0; if (faded && up && !off) { faded = false; cast.see(1, 800, 'out'); } });
      /* the phone is put away: the film waits, and takes up where it was */
      on(document, 'visibilitychange', function () { if (off || !up) return; if (document.hidden) v.pause(); else { var p = v.play(); if (p) p.catch(function () {}); } });
      return {
        hurry: function () { t0 -= 1800; },
        stop: function () { if (off) return; off = true; clearInterval(starter); clearInterval(pulse); clearTimeout(stall); box.classList.remove('fd-seal-back');
          if (up) cast.see(0, 320); tags.forEach(function (e) { e.className = ''; e.dataset.c = ''; });
          timers.push(setTimeout(function () { cast.vision(null); reelDrop(); who.remove(); }, 380)); },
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
      timers.push(setTimeout(function () { filmEl.hidden = true; video.replaceChildren(); video.removeAttribute('src'); video.load(); }, 1000));
      await frame(); fx.rain();
      if (!live || calm) { if (cast) { cast.to(view()); cast.light(1.7); cast.expose(1); cast.shade(1); } waxTo($('.fd-slot', s), { ms: 1100 }); }
      else {
        var at = function (ms, f) { var id = setTimeout(f, ms); cue.push([id, f]); timers.push(id); };
        cast.shade(0); cast.expose(0); cast.light(0); cast.to({ x: .5, y: .27, z: 1.42, glow: 0 });
        at(620, function () { cast.strike(.33, 1); once('fd-pulse'); });
        at(800, function () { cast.expose(1, 1250, 'out'); cast.shade(1, 3000); cast.to(view(), 3500); waxTo($('.fd-slot', s), { ms: 1500 }); });
        at(1150, function () { cast.light(1.7, 2700, 'out'); });
        at(2180, function () { fx.stamp(); });
        at(2900, function () { cast.strike(.74, .62, true); fx.bell(); });
        at(4100, function () { cast.storm(true); settled = true; });
        /* anyone in a hurry taps once and everything is in its place */
        on(s, 'pointerdown', function (e) { if (settled || e.target.closest('.fd-swing')) return; settled = true; tease.hurry(); cue.forEach(function (c) { clearTimeout(c[0]); }); s.classList.add('fd-now'); cast.expose(1, 350); cast.shade(1, 350); cast.light(1.7, 600); cast.to(view(), 700, 'out'); waxTo($('.fd-slot', s), { ms: 500 }); cast.storm(true); });
        on(window, 'resize', function () { if (settled && scene === s) { cast.to(view(), 200); waxTo($('.fd-slot', s), { snap: true }); } });
      }
      tease = reel(s);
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

    /* A-front2: the envelope photo is cropped (cover) to the height the words leave it; keep the seal slot on the photo's seal */
    function fitEnv(g) {
      var env = $('.fd-env', g), im = env && $('img', env), sl = env && $('.fd-slot', env);
      if (!env || !im || !sl || !env.clientWidth || !env.clientHeight) return;
      var ih = env.clientWidth * 4 / 3, hb = env.clientHeight, off = Math.max(0, Math.min(Math.max(0, ih - hb), ih * .641 - hb * .42));
      im.style.objectPosition = '50% ' + (ih > hb ? off / (ih - hb) * 100 : 50).toFixed(2) + '%';
      sl.style.top = ((ih * .641 - off) / hb * 100).toFixed(2) + '%';
    }
    function watchEnv(g) {
      var env = $('.fd-env', g); fitEnv(g);
      if (!env || !window.ResizeObserver) return;
      var ro = new ResizeObserver(function () { if (!g.isConnected) { ro.disconnect(); return; } fitEnv(g); });
      ro.observe(env); offs.push(function () { ro.disconnect(); });
    }

    /* ---------- 3. who is coming with you ---------- */
    async function choose() {
      box.classList.add('fd-deep'); box.classList.remove('fd-titled');
      var s = show(
        '<div class="fd-grow"></div>' +
        '<div class="fd-slot" style="width:min(30cqw,16cqh,128px)"></div>' +
        '<div class="fd-eyebrow fd-in" style="margin-top:16px">Tonight, you’re Gold.</div>' +
        '<h2 class="fd-h fd-in fd-d1">Who’s coming with you?</h2>' +
        /*ah-stakes*/(window.ahStakesLine ? window.ahStakesLine() : '') +
        '<div class="fd-grow"></div>' +
        '<div class="fd-choices" data-fit="who">' +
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
            '<button class="fd-line fd-blank" data-name data-fit="name" aria-label="Second line. Tap to write them in"><em>Second name</em>Their name</button>' +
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
          return '<button class="fd-card fd-paper" aria-label="' + WAX[k].name + '. ' + WAX[k].tease + '"><span class="fd-drop" style="filter:' + (WAX[k].tint === 'none' ? '' : WAX[k].tint + ' ') + 'drop-shadow(0 6px 10px rgba(0,0,0,.4))"></span><b>' + WAX[k].name + '</b><i>' + WAX[k].tease + '</i></button>';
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
        '<div class="fd-label fd-in fd-d1" data-fit="seal">The message</div>' +
        '<div class="fd-msg fd-in fd-d1">This came with your name on it.<span class="fd-link">After Hours · The Ninth Bell</span></div>' +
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
        '<p class="fd-p fd-in fd-d1" style="font-size:14px">Somebody wrote you in next to them.</p>' +
        /*ah-stakes*/(window.ahStakesTheirs ? window.ahStakesTheirs() : '') +
        '<div class="fd-grow"></div>' +
        '<button class="fd-btn fd-in fd-d2" data-go style="margin-top:10px">I’m 18 or older. Break the seal</button></div>', host);
      await frame();
      watchEnv(g);
      await waxTo($('.fd-slot', g), { snap: true });
      await tap($('[data-go]', g));

      /* G2 the line writes itself */
      fx.crack(); waxState('fd-fall');
      if (w === 'oxblood') $('.fd-env', g).classList.add('fd-low');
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
      /*ah-fall*/ if (window.ahFall) { try { await window.ahFall.begin({ box: box, root: root, wax: wax, calm: calm }); } catch (e) { console.error('fall', e); } }
    }

    function cleanup() {
      dead = true;
      if (cast) setTimeout(function () { cast.destroy(); }, 900);
      timers.forEach(clearTimeout); timers = [];
      offs.forEach(function (f) { try { f(); } catch (e) {} }); offs = [];
      try { video.pause(); video.replaceChildren(); video.removeAttribute('src'); video.load(); } catch (e) {}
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
      prepareTitle(); // Also covers Skip and players that omit the final progress event.
      stakesApi.cast = cast;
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
