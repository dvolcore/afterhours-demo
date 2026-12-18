/*ah-guard*/if(window.AHB&&AHB.id!=="202612181930-h25rabfav")throw AHB.stale("climb/climb.js");
/* After Hours, THE LADDER.  window.ahClimb.road(env)  ->  Promise, resolves when the Follow road is over (the film has played to its end).
   The film follows her out onto the terrace; the door shuts; she knocks at the rear door and nobody comes. Here the film holds on its own
   frame and two cards come up: "Knock again" (a knock, a beat, the film carries on: Luc opens the door) or "Climb down the ladder" (the fall
   film, then a card: "You died." and a way back to the door).
   Nothing here makes or alters a film. The held frame is a whole frame of follow.mp4. Music is never in a film: it plays from the game, and is
   made only of passages of the project's own song library (media/mourn-*.mp3: "Two Halves", the instrumental pieces of the ninth-bell score).
   Small sounds (the knock, a held wind, rain) are made here in WebAudio. With the sound off nothing audible is created.
   env (from the page, see climb/apply.py): { playRoom, load, vids(), cur(), ui, film, still, topBar, calm, muted(), ac(), ended(set?), follow, cuts, base, drop, $, el } */
(function () {
  'use strict';
  var H = 43.875;          /* the held frame of follow.mp4: frame 1053, the last calm frame. She has knocked (41.8, 42.05, 42.35) and listened; the latch is at 44.05, the door opens on a cut at 44.667 */
  var T_SLIP = 22.02, T_IMP = 24.375;   /* fall.mp4 = Gold-Window-Fall-v3 (30.71 s, 737 frames; picture and sound identical to v2 up to 26.7 s, then the blood close-up, 26.75 s to the last frame f736 = 30.708): her grip goes at the window ledge (sound onset 22.018, f528; the moss comes away at f533-534) and she lands on the road (picture contact f584 to f585 = 24.333 to 24.375; the thud rises from 24.35 and peaks at 24.41) */
  /* music: "Two Halves" (part-gold = the low layer, together = the full piece, the two share one time line). D minor, bars of 2.95 s: Dm Bb F A | Dm C Bb Gm | A Bb A | Dm.
     File time = song time - BASE (8.0: the excerpts start at song second 8, so the low layer can run from the first frame of the 30 s fall film). The song's bar 10 (Dm, song second 32.69) is laid on the impact. */
  var MU = { base: 8.0, pImp: 32.69, loopA: 11.99, loopB: 32.65, jumpP: 35.55 };
  MU.tJump = T_IMP + (MU.jumpP - MU.pImp);          /* film second where the song leaves bar 10 for its loop */
  MU.L = MU.loopB - MU.loopA;                         /* seven bars */
  var LEVEL = { low: .15, open: .90, dip: .10, hit: 1.55, settle: 1.0, cardMul: .62 };   /* gains on excerpts whose peaks are .5; measured on the page's output in the tests */
  var LAG = .07;     /* measured on the page's own output: the film clock (video.currentTime) runs about 0.07 s behind what the speakers get, so the music is set that much early to land on the picture */
  /* the blood shot: the close-up that starts at f642 = 26.75 s and runs to the last frame (3.96 s). It is shown whole and undimmed: nothing is laid over it while the film plays, and the drain does not begin until it has been on the screen for T_SEEN seconds */
  var T_BLOOD = 26.75, T_SEEN = 5.0;
/* calm-mode still run: the music clock starts at T; stills (name, seconds): 20.0 + 2.0 = 22.0 (the slip), + 2.375 = 24.375 (the impact), + 3.0 = the loop. A later module (door.js) should read window.ahClimb.calm instead of keeping its own copy. */
  var CALM = { T: 20.0, seq: [['fall-s1.jpg', 2.0], ['fall-s2.jpg', 2.375], ['fall-last.jpg', 3.0]] };
  /* the blood shot hold, one place for every road (this one and door.js): waits until the blood shot has been on the screen long enough. seen = seconds of it already shown; skipped = she pressed Skip or the stills run was used (2.5 s in all). */
  function bloodHold(seen, skipped) { var left = Math.max(0, (skipped ? 2.5 : T_SEEN) - (seen || 0)); return new Promise(function (r) { setTimeout(r, left * 1000); }); }
  var LOG = [];
  function note(s) { LOG.push([Math.round(performance.now()), s]); if (LOG.length > 400) LOG.shift(); }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------------------------------------------------------------- sound */
  function Sound(env) {
    var S = { bufs: null, loading: null, run: null, clock: null, mode: 'off', bed: null, bedWant: { wind: 0, rain: 0 }, tick: 0, enterCard: 0, cardLevel: 1, made: 0 };
    var raw = {}, rawP = null;
    function ctx() { var c = env.ac(); return c && c.state !== 'closed' ? c : null; }
    function live() { var c = ctx(); return !!c && !env.muted() && !document.hidden; }
    S.prefetch = function () { /* fetches only: no audio is made */
      if (rawP) return rawP;
      rawP = Promise.all(['mourn-low', 'mourn-full'].map(function (n) { return fetch(env.base + 'media/' + n + '.mp3').then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (b) { raw[n] = b; }).catch(function () { raw[n] = null; }); }));
      return rawP;
    };
    function decodeAll(c) {
      if (S.bufs) return Promise.resolve(S.bufs);
      if (S.loading) return S.loading;
      S.loading = S.prefetch().then(function () {
        if (!raw['mourn-low'] || !raw['mourn-full']) throw new Error('no music files');
        var d = function (b) { return new Promise(function (res, rej) { var p = c.decodeAudioData(b.slice(0), res, rej); if (p && p.then) p.then(res, rej); }); };
        return Promise.all([d(raw['mourn-low']), d(raw['mourn-full'])]);
      }).then(function (b) { S.bufs = { low: b[0], full: b[1] }; return S.bufs; }).catch(function (e) { S.loading = null; S.failed = true; note('music failed ' + e); return null; });
      return S.loading;
    }
    function runPos() { var c = ctx(); return S.run && c ? S.run.t0 + (c.currentTime - S.run.c0) + LAG : null; }
    S.pos = runPos;
    /* a gain curve from key frames [t, value] (linear between), scheduled from film second tFrom on */
    function curve(param, keys, tFrom, C) {
      var v0 = keys[0][1], i;
      for (i = 0; i < keys.length; i++) { if (keys[i][0] <= tFrom) v0 = keys[i][1]; }
      for (i = 0; i < keys.length - 1; i++) { if (keys[i][0] <= tFrom && tFrom < keys[i + 1][0]) { var a = keys[i], b = keys[i + 1]; v0 = a[1] + (b[1] - a[1]) * (tFrom - a[0]) / (b[0] - a[0]); } }
      param.setValueAtTime(v0, C(tFrom));
      keys.forEach(function (k) { if (k[0] > tFrom) { if (k[2] === 'set') param.setValueAtTime(k[1], C(k[0])); else param.linearRampToValueAtTime(k[1], C(k[0])); } });
    }
    function src(c, buf, run, off, at, stopAt, gate) {
      var s = c.createBufferSource(); s.buffer = buf; var g = c.createGain(); S.made++;
      s.connect(g); run.nodes.push(s, g); s.start(Math.max(at, c.currentTime), Math.max(0, off)); if (stopAt != null) s.stop(stopAt); return { s: s, g: g };
    }
    /* the whole score from film second tFrom (so it can start anywhere: after a pause, a skip, the card) */
    S.start = function (tFrom) {
      var c = ctx(); if (!c || !S.bufs) return false;
      S.stop(.03);
      var now = c.currentTime + .08, C = function (t) { return now + (t - tFrom) - LAG; };
      var out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
      var run = { out: out, t0: tFrom, c0: now, nodes: [out] }; S.run = run;
      var pos = function (t) { return MU.pImp + (t - T_IMP) - MU.base; };
      out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(S.cardLevel, now + (S.mode === 'card' ? 1.8 : tFrom >= T_IMP - .05 ? .05 : 1.4));
      /* the low layer: the bass of the piece alone, dark, under the climb */
      if (tFrom < T_SLIP + .9) {
        var a = src(c, S.bufs.low, run, pos(tFrom), now, C(T_SLIP + 1.0)), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620; lp.Q.value = .5; run.nodes.push(lp);
        a.g.connect(lp); lp.connect(out);
        curve(a.g.gain, [[0, 0], [2.0, LEVEL.low], [T_SLIP - .3, LEVEL.low], [T_SLIP + .9, 0]], tFrom, C);
      }
      /* the full piece: opens on the slip, drops to a breath, lands on the impact, carries on */
      if (tFrom < MU.tJump + .05) {
        var t1 = Math.max(tFrom, T_SLIP - .3), b = src(c, S.bufs.full, run, pos(t1), C(t1), C(MU.tJump) + .04), gate = c.createGain(), lp2 = c.createBiquadFilter(); run.nodes.push(gate, lp2); S.made++;
        lp2.type = 'lowpass'; lp2.Q.value = .4; b.g.connect(lp2); lp2.connect(gate); gate.connect(out);
        curve(b.g.gain, [[T_SLIP - .3, 0], [T_SLIP + .9, LEVEL.open], [T_IMP - .2, LEVEL.open], [T_IMP - .02, LEVEL.dip], [T_IMP, LEVEL.dip, 'set'], [T_IMP + .03, LEVEL.hit], [T_IMP + 3.0, LEVEL.settle]], t1, C);
        curve(lp2.frequency, [[T_SLIP - .3, 520], [T_SLIP + .9, 5200], [T_IMP, 9000, 'set']], t1, C);
        curve(gate.gain, [[0, 1], [MU.tJump, 1], [MU.tJump + .03, 0]], t1, C);
      }
      /* the loop that holds under the card: seven bars from Dm to the A that leads home to Dm, as long as she stays */
      for (var k = 0; k < 8; k++) {
        var ts = MU.tJump + k * MU.L, te = ts + MU.L; if (C(te) <= c.currentTime) continue;
        var from = Math.max(ts, tFrom), off = MU.loopA - MU.base + (from - ts), l = src(c, S.bufs.full, run, off, C(from), C(te) + .03), gt = c.createGain(); run.nodes.push(gt); S.made++;
        l.g.gain.value = LEVEL.settle; l.g.connect(gt); gt.connect(out);
        curve(gt.gain, [[ts, 0], [ts + .03, 1], [te, 1], [te + .03, 0]], from, C);
      }
      note('music start at film ' + tFrom.toFixed(2));
      return true;
    };
    S.stop = function (fade) {
      var r = S.run; if (!r) return; S.run = null; var c = ctx(); fade = fade == null ? .25 : fade;
      try { if (c) { r.out.gain.cancelScheduledValues(c.currentTime); r.out.gain.setValueAtTime(r.out.gain.value, c.currentTime); r.out.gain.linearRampToValueAtTime(0, c.currentTime + fade); } } catch (e) { }
      setTimeout(function () { r.nodes.forEach(function (n) { try { if (n.stop) n.stop(); } catch (e) { } try { n.disconnect(); } catch (e) { } }); }, fade * 1000 + 120);
      note('music stop');
    };
    S.level = function (mul, sec) { S.cardLevel = mul; var c = ctx(); if (c && S.run) { try { S.run.out.gain.cancelScheduledValues(c.currentTime); S.run.out.gain.setValueAtTime(S.run.out.gain.value, c.currentTime); S.run.out.gain.linearRampToValueAtTime(mul, c.currentTime + (sec || 1)); } catch (e) { } } };
    /* what plays now: 'film' follows a clock (the fall film's time), 'card' holds the bed under the end card */
    S.follow = function (clockFn) { S.mode = 'film'; S.clock = clockFn; S.cardLevel = 1; };
    S.card = function () {
      if (S.mode === 'card') return; var p = runPos(); S.mode = 'card'; S.clock = null; S.enterCard = performance.now();
      if (S.run && p != null && p >= T_IMP - .02) { S.level(LEVEL.cardMul, 4); } else { S.stop(1.2); S.cardLevel = LEVEL.cardMul; if (S.bufs && live()) S.start(T_IMP + 3.1); }   /* the old run fades out while the loop comes in: no hole */
    };
    S.off = function (fade) { S.mode = 'off'; S.clock = null; S.stop(fade == null ? 1.2 : fade); S.cardLevel = 1; };
    /* synthesized small sounds: only ever made when the sound is on */
    function noiseBuf(c, sec) { var b = c.createBuffer(1, Math.ceil(c.sampleRate * sec), c.sampleRate), d = b.getChannelData(0), last = 0; var mx = 0.001; for (var i = 0; i < d.length; i++) { var w = Math.random() * 2 - 1; last = (last + .04 * w) / 1.04; d[i] = w * .45 + last * 9; if (Math.abs(d[i]) > mx) mx = Math.abs(d[i]); } for (i = 0; i < d.length; i++) d[i] /= mx * 1.15; return b; }
    S.knock = function (n) {
      if (!live()) return; var c = ctx(); n = n || 3; var t = c.currentTime + .03;
      for (var i = 0; i < n; i++) {
        var at = t + [0, .27, .52, .8][i], o = c.createOscillator(), g = c.createGain(); S.made++;
        o.type = 'sine'; o.frequency.setValueAtTime(185 - i * 6, at); o.frequency.exponentialRampToValueAtTime(70, at + .12); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.62, at + .006); g.gain.exponentialRampToValueAtTime(.0008, at + .16);
        o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + .2);
        var nb = c.createBufferSource(), f = c.createBiquadFilter(), ng = c.createGain(); nb.buffer = noiseBuf(c, .08); f.type = 'bandpass'; f.frequency.value = 1150 - i * 60; f.Q.value = 1.3; ng.gain.setValueAtTime(.5, at); ng.gain.exponentialRampToValueAtTime(.001, at + .06);
        nb.connect(f); f.connect(ng); ng.connect(c.destination); nb.start(at); nb.stop(at + .09);
      }
    };
    /* wind and rain: one quiet bed that can be raised and let go */
    S.wind = function (wind, rain) { S.bedWant.wind = wind || 0; S.bedWant.rain = rain || 0; S.sync(); };
    function bedBuild(c) {
      var b = { nodes: [] }, nb = noiseBuf(c, 4), mk = function () { var s = c.createBufferSource(); s.buffer = nb; s.loop = true; b.nodes.push(s); S.made++; return s; };
      var w = mk(), wf = c.createBiquadFilter(), wg = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); wf.type = 'bandpass'; wf.frequency.value = 340; wf.Q.value = .7; wg.gain.value = 0;
      lfo.frequency.value = .13; lg.gain.value = 120; lfo.connect(lg); lg.connect(wf.frequency); lfo.start(); b.nodes.push(lfo, lg, wf, wg); w.connect(wf); wf.connect(wg); wg.connect(c.destination); w.start(0, Math.random() * 3);
      var r = mk(), rf = c.createBiquadFilter(), rg = c.createGain(); rf.type = 'highpass'; rf.frequency.value = 3800; rg.gain.value = 0; b.nodes.push(rf, rg); r.connect(rf); rf.connect(rg); rg.connect(c.destination); r.start(0, Math.random() * 3);
      b.wg = wg; b.rg = rg; return b;
    }
    S.sync = function () {
      var c = ctx(), want = S.bedWant, any = want.wind > 0 || want.rain > 0;
      if (any && live() && c.state === 'running') {
        if (!S.bed) { S.bed = bedBuild(c); }
        var n = c.currentTime; S.bed.wg.gain.setTargetAtTime(want.wind * .55, n, .6); S.bed.rg.gain.setTargetAtTime(want.rain * .16, n, .8);
      } else if (S.bed) {
        var bd = S.bed; S.bed = null; try { var n2 = c ? c.currentTime : 0; bd.wg.gain.setTargetAtTime(0, n2, .25); bd.rg.gain.setTargetAtTime(0, n2, .25); } catch (e) { }
        setTimeout(function () { bd.nodes.forEach(function (x) { try { if (x.stop) x.stop(); } catch (e) { } try { x.disconnect(); } catch (e) { } }); }, 1600);
      }
    };
    /* the one clock that keeps the music and the bed true to the sound button, the tab and the film */
    S.run_ = function () {
      var c = ctx();
      if (c && c.state === 'suspended' && !document.hidden && !env.muted()) { try { c.resume(); } catch (e) { } }
      S.sync();
      if (!live() || c.state !== 'running' || S.mode === 'off') { if (S.run) S.stop(.15); return; }
      if (!S.bufs) { if (!S.loading && !S.failed) decodeAll(c); return; }
      if (S.mode === 'film') {
        var t = S.clock ? S.clock() : null;
        if (t == null) { var nw = performance.now(); if (!S.nullAt) S.nullAt = nw; if (nw - S.nullAt > 300 && S.run) S.stop(.15); return; } S.nullAt = 0;
        var p = runPos(); if (!S.run || p == null || Math.abs(p - t) > .3) S.start(t);
      } else if (S.mode === 'card') {
        if (!S.run) S.start(T_IMP + 3.1);        /* the bed alone: the impact has been and gone */
      }
    };
    S.begin = function () { if (!S.tick) S.tick = setInterval(S.run_, 70); document.addEventListener('visibilitychange', S.run_); };
    S.end = function () { clearInterval(S.tick); S.tick = 0; document.removeEventListener('visibilitychange', S.run_); S.mode = 'off'; S.bedWant = { wind: 0, rain: 0 }; S.stop(.4); S.sync(); };
    return S;
  }

  /* ---------------------------------------------------------------- the road */
  function road(env) {
    var calm = !!env.calm, base = env.base, FOLLOW = env.follow, FALL = env.cuts + 'fall', $ = env.$, el = env.el, ui = env.ui, film = env.film;
    var snd = Sound(env), mount = null, hold = null, veil = null, tint = null;
    var near = /[?&]climb=near/.test(location.search);       /* test only: starts the film four seconds before the hold */
    var dbg = { phase: 'follow', picks: [] }; window.ahClimb.dbg = dbg; window.ahClimb.sound = snd;
    var sk = function () { var s = $('#skip'); return s; };
    function vf() { return env.vids().filter(function (v) { return v.dataset.n === FOLLOW; })[0]; }
    function vfall() { return env.vids().filter(function (v) { return v.dataset.n === FALL; })[0]; }
    function img(src) { return new Promise(function (r) { var i = new Image(); i.onload = i.onerror = function () { r(i); }; i.src = src; }); }

    /* ---- the held frame. The paused player itself shows the frame (so there is no change of tone at the hold: Chrome draws video and pictures through
       different colour paths, about 4 levels apart on this dark frame). Under the players lies the same frame as a picture (hold.jpg, frame 1053 of
       follow.mp4): if the player ever drops its picture (a tab put away and brought back) the frame is still there. */
    function mkHold() {
      if (hold) return hold; hold = el('<img class="ahc-hold" alt="" src="' + base + 'media/hold.jpg?v=c43acdf8" decoding="sync">'); hold.style.opacity = 1; film.insertBefore(hold, film.firstChild);
      veil = el('<div class="ahc-veil" aria-hidden="true"></div>'); tint = el('<div class="ahc-tint" aria-hidden="true"></div>'); film.append(tint, veil); return hold;
    }
    /* put the follow player back on, paused on the held frame (seeking there to be sure it has it) */
    async function followOn() {
      var v = vf(); if (!v) return null; env.vids().forEach(function (x) { x.classList.toggle('on', x === v); }); env.still.classList.remove('on');
      try { v.pause(); if (Math.abs(v.currentTime - H) > .02 || v.readyState < 2) { var sk_ = new Promise(function (r) { v.addEventListener('seeked', r, { once: true }); }); v.currentTime = H; await Promise.race([sk_, sleep(1000)]); } } catch (e) { }
      return v;
    }
    function film_(on) { film.classList.toggle('ahc-x', !!on && !calm); }
    function mountUI() {
      if (mount && mount.isConnected) return mount;
      mount = el('<div class="ahc" data-score="none"><div class="ahc-shade"></div><p class="ahc-live" role="status" aria-live="polite"></p></div>'); if (calm) mount.classList.add('ahc-calm');
      ui.append(mount); return mount;
    }
    function say(t) { var l = mount && mount.querySelector('.ahc-live'); if (l) l.textContent = t; }

    /* ---- the film up to the hold: the page's own player, its own Skip, pause and sound; it stops at the held frame or, if she skips, at once */
    var wiv = 0;
    function watch(v, r) {
      var done = false, fin = function () { if (done) return; done = true; clearInterval(wiv); try { v.pause() } catch (e) { } note('hold at ' + v.currentTime.toFixed(3)); r(); };
      clearInterval(wiv); wiv = setInterval(function () { if (v.currentTime >= H - .004) fin(); }, 20);
      if (v.requestVideoFrameCallback) { var cb = function (n, md) { if (done) return; if (md.mediaTime >= H - .001) fin(); else v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); }
    }
    async function toHold(first) {
      var o = first ? { until: H, watch: watch, from: near ? H - 4 : 0 } : null;
      try { await env.playRoom(FOLLOW, env.drop, null, o); } finally { clearInterval(wiv); }
    }

    /* ---- the choice */
    var CARDS = { knock: { label: 'Knock again', pic: 'door.jpg', pos: '50% 6%', size: '100%' }, climb: { label: 'Climb down the ladder', pic: 'ladder.jpg', pos: '16% 80%', size: '160%' } };
    function choice(again) {
      return new Promise(function (res0) { var res = res0; (async function () {
        dbg.phase = 'choice'; mountUI(); mount.classList.remove('ahc-gone'); env.film.classList.remove('ahc-drained', 'ahc-black');
        mount.querySelectorAll('.ahc-stack').forEach(function (n) { n.remove(); });
        var st = el('<div class="ahc-stack"><p class="ahc-line" aria-hidden="true"></p><div class="ahc-cards" role="group" aria-label="What she does"></div></div>'), line = st.querySelector('.ahc-line'), cards = st.querySelector('.ahc-cards');
        line.textContent = 'No one comes.'; mount.append(st); requestAnimationFrame(function () { mount.classList.add('ahc-on'); });
        say('No one comes.'); snd.wind(.06, 0);
        await sleep(calm ? 0 : again ? 600 : 800); line.classList.add('ahc-up');
        await sleep(calm ? 0 : 1500);
        if (!mount.isConnected) return;
        var btns = [];
        ['knock', 'climb'].forEach(function (k, i) {
          var c = CARDS[k], b = document.createElement('button'); b.type = 'button'; b.className = 'ahc-card ahc-card-' + k; b.setAttribute('data-k', k); b.setAttribute('aria-label', c.label);
          b.innerHTML = '<span class="ahc-card-in"><span class="ahc-pic" aria-hidden="true" style="background-image:url(' + base + 'media/' + c.pic + ');background-position:' + c.pos + ';background-size:' + c.size + '"></span><b>' + c.label + '</b><i></i></span>';
          b.style.animationDelay = (i * .13) + 's'; b.addEventListener('click', function () { pick(k); }); cards.append(b); btns.push(b);
        });
        say('Two cards: Knock again, or Climb down the ladder.');
        var picked = false, key = function (e) {
          var i = btns.indexOf(document.activeElement);
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); btns[Math.min(btns.length - 1, i + 1)].focus({ preventScroll: true }); }
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); btns[Math.max(0, i < 0 ? 0 : i - 1)].focus({ preventScroll: true }); }
        };
        document.addEventListener('keydown', key);
        function pick(k) {
          if (picked) return; picked = true; document.removeEventListener('keydown', key); dbg.picks.push(k);
          btns.forEach(function (b) { b.disabled = true; b.classList.add(b.getAttribute('data-k') === k ? 'ahc-picked' : 'ahc-passed'); });
          line.classList.remove('ahc-up'); setTimeout(function () { st.remove(); res(k); }, calm ? 0 : 520);
        }
        setTimeout(function () { try { btns[0].focus({ preventScroll: true }); } catch (e) { } }, calm ? 0 : 400);
        window.ahClimb.pick = pick;
      })().catch(function (e) { note('choice error ' + e); res0('knock'); }); });
    }

    /* ---- knock again: three raps, a beat, and the film carries on */
    async function knock() {
      dbg.phase = 'knock'; mountUI(); var l = el('<div class="ahc-stack"><p class="ahc-line ahc-up"></p></div>'); mount.append(l); l.firstChild.textContent = 'You knock again.'; say('You knock again.');
      snd.knock(3); await sleep(calm ? 700 : 1200 + 800);          /* the raps take 0.8 s; then the beat of about 1.2 s */
      snd.wind(0, 0); l.remove(); dbg.phase = 'resume';
    }
    async function resume() {
      await followOn();
      if (mount) { mount.classList.remove('ahc-on'); }
      await env.playRoom(FOLLOW, function () { setTimeout(function () { if (mount) { mount.remove(); mount = null; } if (hold) { hold.remove(); veil && veil.remove(); tint && tint.remove(); hold = veil = tint = null; } }, calm ? 0 : 420); }, null, { resume: true });
      if (hold) { hold.remove(); veil && veil.remove(); tint && tint.remove(); hold = veil = tint = null; }
      if (mount) { mount.remove(); mount = null; }
      film_(false);
    }

    /* ---- climb down the ladder: the fall film, then the card */
    function fallClock() {
      /* once the film has ended (or she skipped) the clock goes on from where the film stopped, so the music runs on into the card without a stop or a jump */
      var v = vfall(), endT = null, endAt = 0;
      return function () {
        if (!v || document.hidden) return null;
        var dur = isFinite(v.duration) ? v.duration : 30.708;
        if (endT == null && (v.ended || (v.paused && env.still.classList.contains('on')))) { endT = v.ended ? dur : v.currentTime; endAt = performance.now(); }
        if (endT != null) return endT + (performance.now() - endAt) / 1000;
        var t = !v.paused && v.readyState > 2 ? v.currentTime : null;
        if (env.topBar) env.topBar.style.opacity = t != null && t >= T_BLOOD ? '.25' : '';   /* the page's own buttons step back while the blood shot plays */
        return t;
      };
    }
    async function climb() {
      var seen = 0, need = T_SEEN; dbg.phase = 'fall'; snd.wind(0, 0);
      if (mount) { mount.classList.remove('ahc-on'); }
      var other = env.vids().filter(function (x) { return x.dataset.n !== FOLLOW; })[0]; if (other && other.dataset.n !== FALL) env.load(other, FALL);
      snd.prefetch();
      if (!calm) {
        film_(true);
        await env.playRoom(FALL, function () { snd.follow(fallClock()); dbg.phase = 'fall-film'; note('fall film shown'); }, null, null);
        var fv = vfall(), dur = fv && isFinite(fv.duration) ? fv.duration : 30.708, at = fv ? fv.currentTime : 0;
        if (at >= dur - .2) { seen = dur - T_BLOOD; need = T_SEEN; } else { seen = Math.max(0, at - T_BLOOD); need = 2.5; }   /* seconds of the blood shot already on the screen; a skip lands on the still of the last frame and holds it 2.5 s in all */
      } else { seen = await stillsRun(); need = 2.5; }
      await card(!calm, seen, need);
    }
    /* reduced motion: three stills instead of the film, a hard cut each, the same music from the climb on */
    async function stillsRun() {
      dbg.phase = 'stills'; var t0 = performance.now(), T = CALM.T; snd.follow(function () { return T + (performance.now() - t0) / 1000; });
      var done = false, stop; var ends = new Promise(function (r) { stop = r; env.ended(function () { done = true; stop(); }); });
      env.topBar.hidden = false; sk().hidden = false; $('#pause').hidden = true; $('#hit').hidden = true;
      var seq = CALM.seq;   /* 20.0 + 2.0 = 22.0 (the slip), + 2.375 = 24.375 (the impact), + 3.0 = the loop */
      for (var i = 0; i < seq.length && !done; i++) {
        env.still.src = base + 'media/' + seq[i][0]; try { await env.still.decode(); } catch (e) { } env.still.classList.add('on'); env.vids().forEach(function (x) { x.classList.remove('on'); });
        await Promise.race([sleep(seq[i][1] * 1000), ends]);
      }
      env.ended(null); sk().hidden = true; env.still.src = base + 'media/fall-last.jpg?v=5d953bdb'; try { await env.still.decode(); } catch (e) { }
      return done ? 0 : seq[2][1];   /* seconds of the blood still already shown */
    }
    async function card(withDrain, seen, need) {
      snd.card(); mountUI(); mkHold(); snd.wind(.14, .5);
      if (mount) mount.classList.remove('ahc-on');
      /* the blood shot is seen before anything dims: the held last frame stays whole until the blood shot has been on the screen T_SEEN s (5.0 s), or 2.5 s if she skipped or the stills run */
      dbg.phase = 'blood'; var left = Math.max(0, (need == null ? T_SEEN : need) - (seen || 0)); dbg.bloodHold = left; dbg.bloodAt = performance.now(); await bloodHold(seen, need < T_SEEN);
      if (env.topBar) env.topBar.style.opacity = '';   /* the page's buttons come back with the drain */
      dbg.phase = 'drain';
      if (calm) film.classList.add('ahc-calm'); film.classList.remove('ahc-lift');
      var end = el('<div class="ahc-end"><h2>You died.</h2><i class="ahc-rule" aria-hidden="true"></i><p class="ahc-says">Nobody came, and the night went on without her.</p><button type="button" class="ahc-back">Back to the door</button></div>'); if (calm) end.classList.add('ahc-calm');
      say('You died. Nobody came, and the night went on without her.');
      if (calm) { film.classList.add('ahc-drained', 'ahc-black'); mount.append(end); end.classList.add('ahc-in', 'ahc-said', 'ahc-ask'); dbg.phase = 'card'; }
      else {
        void film.offsetWidth; film.classList.add('ahc-drained'); await sleep(4000);                       /* about 4 s: cool silver, then dark */
        film.classList.add('ahc-black'); mount.append(end); void end.offsetWidth; end.classList.add('ahc-in'); dbg.phase = 'card';
        await sleep(1900); end.classList.add('ahc-said'); await sleep(2500); end.classList.add('ahc-ask');   /* the line, then about 2.5 s, then the one way on */
      }
      var b = end.querySelector('.ahc-back'); try { b.focus({ preventScroll: true }); } catch (e) { }
      await new Promise(function (r) { b.addEventListener('click', r, { once: true }); });
      /* back to the door: the held frame is laid under the black, the music and the bed let go, the black lifts */
      dbg.phase = 'back'; snd.off(1.2); snd.wind(0, 0);
      env.vids().forEach(function (x) { if (x.dataset.n === FALL) { try { x.pause(); } catch (e) { } } });
      await followOn();                                    /* under the black */
      end.style.transition = calm ? 'none' : 'opacity .6s'; end.style.opacity = 0; film.classList.add('ahc-lift'); film.classList.remove('ahc-black', 'ahc-drained');
      await sleep(calm ? 0 : 900); end.remove(); film_(false); film.classList.remove('ahc-lift');
    }

    return (async function () {
      snd.begin();
      try {
        mkHold(); img(base + 'media/hold.jpg?v=c43acdf8'); img(base + 'media/door.jpg?v=a3028900'); img(base + 'media/ladder.jpg?v=870df670'); snd.prefetch();
        await toHold(true);
        var v = vf(); if (!v || v.error) { dbg.phase = 'no hold'; return; }   /* the film never played: the road is as it was */
        var skipped = v.currentTime < H - .15;
        try { v.pause(); } catch (e) { }
        if (skipped) await followOn(); else env.vids().forEach(function (x) { if (x !== v) x.classList.remove('on'); });
        var again = false;
        for (var guard = 0; guard < 40; guard++) {
          var k = await choice(again); again = true;
          if (k === 'knock') { await knock(); await resume(); dbg.phase = 'on'; return; }
          await climb();
        }
      } finally {
        snd.end(); if (env.topBar) env.topBar.style.opacity = ''; if (hold) { hold.remove(); veil && veil.remove(); tint && tint.remove(); hold = veil = tint = null; } if (mount) { mount.remove(); mount = null; } film_(false); film.classList.remove('ahc-drained', 'ahc-black', 'ahc-calm');
      }
    })();
  }
  window.ahClimb = { road: road, Sound: Sound, H: H, T_SLIP: T_SLIP, T_IMP: T_IMP, MU: MU, log: LOG, version: 1, cut: 'v3', T_BLOOD: T_BLOOD, T_SEEN: T_SEEN, calm: CALM, bloodHold: bloodHold };
})();
