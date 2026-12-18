/*ah-guard*/if(window.AHB&&AHB.id!=="202612182000-h26polish")throw AHB.stale("door/door.js");
/* After Hours, THE REAR DOOR (Gold's phone). window.ahDoor = { road(env), lift(env), warm(o), note(beat), log }.
   road(env) plays the Follow road from the shut corridor door to the doors of the Great Hall, and resolves when the last film has ended:
     follow-1 -> the bolt -> follow-2 -> the "Knock" card -> the filmed knocks -> "Nobody comes." (two cards) ->
       "Climb down the ladder": the fall film, the "You died." card (+ the partner line, once), back to the two cards
       "Knock again": follow-3 (her knock, Luc opens, his six lines as captions) -> ONE forced card "Into the Great Hall" -> follow-4 (masks on, in).
   lift(env) is the Stay road's mask: nine rendered views drawn into the raise at the desk (resolves a clean-up function, or null).
   Nothing here makes or alters a film: every film is a page copy made whole from its master (see door/work/enc.py). The captions are what the
   film speaks (whisper, door/work/follow-3.json). Small sounds are made with WebAudio only when the sound is on. No music is made here:
   the fall plays the climb module's own score through ahClimb.Sound when it is there.
   env (from the page, see door/apply.py): { playRoom, load, cue, vids(), cur(), ui, film, still, topBar, dim(), shade, calm, muted(), ac(), ended(set?),
   $, el, ask, wait, follow, drop, box(), who(), wrapHall() } */
(function () {
  'use strict';
  if (window.ahDoor) return;
  var LOG = [];
  function note(b, x) { LOG.push({ beat: b, t: Math.round(performance.now()), x: x == null ? undefined : x }); if (LOG.length > 600) LOG.shift(); }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var PD = '../door/media/', PC = '../climb/media/', IMG = 'door/media/', CIMG = 'climb/media/';
  var F = { f1: PD + 'follow-1', f2: PD + 'follow-2', f3: PD + 'follow-3', f4: PD + 'follow-4', knock: PD + 'knock', fall: PC + 'fall' };
  var KN = [0.23, 0.50, 0.77];                /* the three filmed knocks, measured on the film's sound (spectrogram), seconds */
  /* Luc's six lines in follow-3, as the film speaks them: [from, to, text] in film seconds (whisper small.en, door/work/follow-3.json; the end of
     each line is the later of whisper's end and the end of the voice in the level trace) */
  var LINES = [[8.55, 9.55, 'Thank you.'], [10.85, 12.25, 'Coming in the back way?'], [16.15, 18.25, 'I noticed you the second you pulled up.'],
    [20.05, 22.40, 'We\u2019d better make sure you look like you belong.'], [27.05, 29.40, 'So do you always carry a second mask?'], [30.05, 31.85, 'First time I\u2019ve been glad I did.']];
  var ON_CARD = { k: 'hall', label: 'Into the Great Hall' };
  var LINE1 = 'Your partner has been told, gently. The house has paid them one favor for their trouble.';
  var LINE1J = 'Jordan has been told, gently. The house has paid Jordan one favor for the trouble.';
  var LINE2 = 'Your partner has heard this one before. No second favor.';
  var LINE2J = 'Jordan has heard this one before. No second favor.';

  /* ---------------------------------------------------------------- small sounds (only ever made while the sound is on) */
  function Snd(env) {
    var S = { made: 0 };
    function ctx() { var c = env.ac(); return c && c.state !== 'closed' ? c : null; }
    function live() { return !!ctx() && !env.muted() && !document.hidden; }
    function noise(c, sec) { var b = c.createBuffer(1, Math.ceil(c.sampleRate * sec), c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
    function tone(f, t, g, type, to, at) {
      if (!live()) return; var c = ctx(), n = c.currentTime + (at || 0), o = c.createOscillator(), a = c.createGain(); S.made++;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + t);
      a.gain.setValueAtTime(0, n); a.gain.linearRampToValueAtTime(g, n + .006); a.gain.exponentialRampToValueAtTime(.0001, n + t); o.connect(a); a.connect(c.destination); o.start(n); o.stop(n + t + .03);
    }
    function sweep(f0, f1, t, g, at, q) {
      if (!live()) return; var c = ctx(), n = c.currentTime + (at || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); S.made++;
      s.buffer = noise(c, t + .05); f.type = 'bandpass'; f.Q.value = q || 1.2; f.frequency.setValueAtTime(f0, n); f.frequency.exponentialRampToValueAtTime(f1, n + t);
      a.gain.setValueAtTime(0, n); a.gain.linearRampToValueAtTime(g, n + t * .25); a.gain.exponentialRampToValueAtTime(.0001, n + t); s.connect(f); f.connect(a); a.connect(c.destination); s.start(n); s.stop(n + t + .05);
    }
    S.deal = function (n) { try { for (var i = 0; i < (n || 1); i++) { sweep(900, 2600, .22, .05, i * .13); tone(150, .16, .06, 'sine', 70, .2 + i * .13); } tone(1500, .07, .02, 'triangle', 1900, .5); tone(2300, .5, .012, 'sine', 3100, .55); } catch (e) { } };
    S.scrape = function () { try { sweep(1800, 700, .22, .09, 0, 2); } catch (e) { } };
    S.stamp = function () { try { tone(120, .2, .16, 'sine', 55); sweep(2400, 900, .05, .05, 0, 3); } catch (e) { } };
    S.land = function (g) { try { tone(62, 1.1, .16 * (g || 1), 'sine', 42); tone(124, .6, .05, 'sine', 80); } catch (e) { } };
    S.silk = function () { try { sweep(500, 3200, .7, .05, 0, .7); } catch (e) { } };
    S.live = live; return S;
  }

  /* ---------------------------------------------------------------- the road */
  function road(env) {
    var calm = !!env.calm, $ = env.$, el = env.el, ui = env.ui, film = env.film, still = env.still;
    var snd = Snd(env), host = null, csnd = null, mourn = null, cm = null, tint = null, veil = null, watchIv = 0, watchOff = null, aborted = false;
    var S = { favor: false, deaths: 0, picks: [], who: env.who ? env.who() : null }; window.ahDoor.S = S;
    var partner = S.who === 'jordan' ? 'Jordan' : (function () { try { var n = (env.partnerName && env.partnerName()) || window.ahThem || ''; return typeof n === 'string' && /\S/.test(n) ? n.trim().slice(0, 24) : ''; } catch (e) { return ''; } })() || 'Your partner';   /* the typed name when the page gives one (env.partnerName() or window.ahThem), else the plain words */
    var vids = function () { return env.vids(); };
    function vOf(n) { return vids().filter(function (v) { return v.dataset.n === n; })[0]; }
    function img(src) { return new Promise(function (r) { var i = new Image(); i.onload = i.onerror = function () { r(i); }; i.src = src; }); }

    /* ---- the layer over the film: it has exactly the film's box (like the room's own layer), so every place below is a share of the film frame */
    function place() {
      if (!host) return; var a = film.getBoundingClientRect(), o = getComputedStyle(ui).position !== 'static' ? ui : $('#stage'), u = o.getBoundingClientRect();
      host.style.left = (a.left - u.left).toFixed(1) + 'px'; host.style.top = (a.top - u.top).toFixed(1) + 'px'; host.style.width = a.width.toFixed(1) + 'px';
      host.style.height = Math.max(a.height, u.bottom - a.top).toFixed(1) + 'px'; host.style.setProperty('--fh', a.height.toFixed(1) + 'px');   /* the layer is the film's width, and runs from the film's top to the bottom of the screen (the room under a 19.5:9 film) */
    }
    function mount() {
      if (host && host.isConnected) return host;
      host = el('<div class="ahd ahr" data-score="none"><div class="ahd-shade"></div><p class="ahd-live" role="status" aria-live="polite"></p></div>');
      if (calm) host.classList.add('ahd-calm'); ui.append(host); place(); return host;
    }
    var onResize = function () { place(); }; window.addEventListener('resize', onResize);
    function say(t) { var l = host && host.querySelector('.ahd-live'); if (l) l.textContent = t; }
    function controls(on) { env.topBar.hidden = false; $('#skip').hidden = $('#pause').hidden = $('#hit').hidden = !on; }
    async function stillOn(src) {
      still.src = src; try { await still.decode(); } catch (e) { } still.classList.add('on'); vids().forEach(function (x) { x.classList.remove('on'); x.pause(); });
    }
    function shake(a) {
      if (calm) return; a = a || .55; var k = 6 * a;
      try { film.animate([{ transform: 'translateX(-50%) translate(0,0)' }, { transform: 'translateX(-50%) translate(' + (-k) + 'px,' + (k * .5) + 'px)' }, { transform: 'translateX(-50%) translate(' + (k * .8) + 'px,' + (-k * .4) + 'px)' },
        { transform: 'translateX(-50%) translate(' + (-k * .3) + 'px,' + (k * .2) + 'px)' }, { transform: 'translateX(-50%) translate(0,0)' }], { duration: 190, easing: 'ease-out' }); } catch (e) { }
    }
    function dust(x, y, n) {
      if (calm || !host) return; var r = host.getBoundingClientRect();
      for (var i = 0; i < n; i++) {
        var d = el('<i class="ahd-dust" aria-hidden="true"></i>'), a = (Math.random() * 1.2 - .1) * Math.PI, sp = (10 + Math.random() * 26) * (r.width / 390);
        d.style.left = (x * 100) + '%'; d.style.top = (y * r.width * 16 / 9).toFixed(1) + 'px'; host.append(d);
        d.animate([{ transform: 'translate(0,0) scale(1)', opacity: .95 }, { transform: 'translate(' + (-Math.cos(a) * sp * 1.4).toFixed(1) + 'px,' + (-Math.sin(a) * sp * .8 + 6).toFixed(1) + 'px) scale(.2)', opacity: 0 }], { duration: 520 + Math.random() * 240, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = function (e) { try { e.target.effect.target.remove(); } catch (_) { } };
      }
    }

    /* ---- a film watcher: reads the film's own clock (frame callbacks, with a slow interval as a net), never timers */
    function watchStart(v, fn) {
      watchStop(); if (!v) return; var stopped = false; watchOff = function () { stopped = true; };
      if (v.requestVideoFrameCallback) { var cb = function (n, md) { if (stopped) return; fn(md.mediaTime); v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); }
      if (!v.requestVideoFrameCallback) watchIv = setInterval(function () { if (!stopped) fn(v.currentTime); }, 60);      /* one clock only: the frame callbacks; the interval is the net for a browser without them */
    }
    function watchStop() { clearInterval(watchIv); watchIv = 0; if (watchOff) { watchOff(); watchOff = null; } }

    /* ---- the dealt cards: the room's own .ahr-card markup and classes. opt: {title, sub, cards:[{k,label,src,pos,size}], onPick(btn,k), instant, floor} -> the key */
    function deal(o) {
      return new Promise(function (res) {
        var h = mount(); h.querySelectorAll('.ahd-stack').forEach(function (n) { n.remove(); });
        var st = el('<div class="ahd-stack"><h2 class="ahd-say"></h2><p class="ahd-sub"></p><div class="ahr-cards ahd-cards" role="group"></div></div>');
        var t = st.querySelector('.ahd-say'), sub = st.querySelector('.ahd-sub'), cards = st.querySelector('.ahd-cards'), btns = [];
        if (o.title) { o.title.split(' ').forEach(function (w, i) { var s = document.createElement('span'); s.textContent = w; s.style.transitionDelay = (calm ? 0 : i * .12) + 's'; t.append(s, document.createTextNode(' ')); }); t.setAttribute('aria-label', o.title); } else t.remove();
        if (o.sub) { sub.textContent = o.sub; } else sub.remove();
        if (o.floor) st.style.bottom = 'calc(' + o.floor + ' + env(safe-area-inset-bottom))';
        o.cards.forEach(function (c, i) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'ahr-card ahr-card-' + c.k + ' ahd-card'; b.setAttribute('data-k', c.k); b.setAttribute('aria-label', c.label);
          b.innerHTML = '<span class="ahr-card-in"><span class="ahr-pic" aria-hidden="true" style="background-image:url(' + c.src + ');background-position:' + c.pos + ';background-size:' + c.size + '"></span><b>' + c.label + '</b><i></i></span>';
          if (o.cards.length > 1) b.style.setProperty('--rz', (i ? 1.3 : -1.5) + 'deg'); b.style.animationDelay = ((o.title ? .55 : 0) + i * .13) + 's'; cards.append(b); btns.push(b);
        });
        cards.classList.toggle('ahr-two', btns.length > 1);
        h.append(st); void st.offsetWidth; h.classList.add('ahd-on'); st.classList.add('ahd-in'); if (calm) st.classList.add('ahd-in');
        say((o.title ? o.title + ' ' : '') + (o.sub ? o.sub + ' ' : '') + (btns.length > 1 ? 'Two cards: ' + o.cards.map(function (c) { return c.label; }).join(', or ') + '.' : 'A card: ' + o.cards[0].label + '.'));
        setTimeout(function () { snd.deal(btns.length); }, calm ? 0 : (o.title ? 550 : 60));
        var picked = false, key = function (e) {
          var i = btns.indexOf(document.activeElement);
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); btns[Math.min(btns.length - 1, i + 1)].focus({ preventScroll: true }); }
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); btns[Math.max(0, i < 0 ? 0 : i - 1)].focus({ preventScroll: true }); }
        };
        document.addEventListener('keydown', key);
        btns.forEach(function (b) {
          b.addEventListener('click', function () {
            if (picked) return; picked = true; document.removeEventListener('keydown', key); var k = b.getAttribute('data-k'); S.picks.push(k);
            btns.forEach(function (x) { x.disabled = true; if (!o.onPick) x.classList.add(x === b ? 'ahr-picked' : 'ahr-passed'); });
            if (o.onPick) o.onPick(b, k, st);
            setTimeout(function () { if (!o.keep) st.remove(); res(k); }, o.instant ? 0 : calm ? 0 : 520);
          });
        });
        setTimeout(function () { try { btns[0].focus({ preventScroll: true }); } catch (e) { } }, calm ? 0 : o.title ? 1300 : 700);
        deal.last = st;
      });
    }

    /* ---- 2. THE BOLT: the still of the iron bar, a band of gilt light along it, the hit, the words */
    async function bolt() {
      note('bolt'); var h = mount(); controls(false);
      var b = el('<div class="ahd-bolt"><div class="ahd-bolt-pic"><img src="' + IMG + 'bolt.webp" alt="An iron bar bolt on a dark planked door, a candlelit corridor behind it" draggable="false"><div class="ahd-sweep" aria-hidden="true"><i></i></div></div><p class="ahd-bolt-line">The bolt slides home.</p><div class="ahd-bolt-vig"></div></div>');
      h.append(b); say('The bolt slides home.'); var tap = new Promise(function (r) { var k = function (e) { if (e.code === 'Space' || e.key === 'Enter') { document.removeEventListener('keydown', k); r(); } }; b.addEventListener('pointerdown', function () { document.removeEventListener('keydown', k); r(); }, { once: true }); document.addEventListener('keydown', k); });
      var done = false, hurry = function () { done = true; };
      tap.then(hurry);
      void b.offsetWidth; b.classList.add('on');
      if (calm) { b.classList.add('ahd-calm-b'); await Promise.race([sleep(1600), tap]); return b; }
      await Promise.race([sleep(250), tap]);
      if (!done) { b.classList.add('ahd-run'); snd.scrape(); }
      await Promise.race([sleep(250), tap]);
      if (!done) { shake(.7); snd.stamp(); }
      await Promise.race([sleep(50), tap]); b.classList.add('ahd-said');
      await Promise.race([sleep(1050), tap]);
      return b;
    }

    /* ---- 4. THE KNOCK CARD: knock.mp4's first frame, dimmed; one card; the card flies to the knuckles and the film plays */
    async function knockCard() {
      note('knock-card'); await stillOn(IMG + 'knock-first.jpg'); controls(false); env.dim().style.opacity = .3;
      var k = await deal({ sub: 'The rear door. One lamp burning.', instant: true, keep: true,
        cards: [{ k: 'knock', label: 'Knock', src: IMG + 'knock-first.jpg', pos: '58% 24%', size: '150%' }],
        onPick: function (b, k, st) {
          var r = b.getBoundingClientRect(), hr = film.getBoundingClientRect(), dx = hr.left + hr.width * .5 - (r.left + r.width / 2), dy = hr.top + hr.height * .32 - (r.top + r.height / 2);
          b.style.animation = 'none'; st.querySelectorAll('.ahd-sub').forEach(function (n) { n.style.transition = 'opacity .12s'; n.style.opacity = 0; });
          if (calm) { b.style.opacity = 0; return; }
          try { b.animate([{ transform: 'rotateZ(0deg)', opacity: 1 }, { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(.6)', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }); } catch (e) { b.style.opacity = 0; }
        } });
      return k;
    }
    async function knockFilm() {
      note('knock'); var fired = 0;
      await env.playRoom(F.knock, function () {
        env.dim().style.opacity = 0; var st = host && host.querySelector('.ahd-stack'); if (st) setTimeout(function () { st.remove(); }, 320); if (host) host.classList.remove('ahd-on');
        var v = vids().filter(function (x) { return x.dataset.n === F.knock && x.classList.contains('on'); })[0];
        watchStart(v, function (t) { while (fired < KN.length && t >= KN[fired] - .012) { fired++; note('knock-' + fired, Math.round(t * 1000)); shake(.55); dust(.5, .32, 10); } });
      }, null, null);
      watchStop(); if (host) host.querySelectorAll('.ahd-stack').forEach(function (n) { n.remove(); });
    }

    /* ---- 6. NOBODY COMES: knock-last held; two cards */
    var CARDS = [{ k: 'again', label: 'Knock again', src: CIMG + 'door.jpg', pos: '50% 6%', size: '100%' }, { k: 'climb', label: 'Climb down the ladder', src: CIMG + 'ladder.jpg', pos: '16% 80%', size: '160%' }];
    async function nobody(again) {
      note('nobody'); await stillOn(IMG + 'knock-last.jpg'); controls(false); env.dim().style.opacity = 0;
      /* both players are free now: fetch the fall and follow-3 together (load, do not play) */
      try { var vs = vids(), fa = vOf(F.fall), f3 = vOf(F.f3), free = vs.filter(function (x) { return x !== fa && x !== f3; }); if (!fa && free.length) env.load(free.shift(), F.fall); if (!f3 && free.length) env.load(free.shift(), F.f3); } catch (e) { }
      await sleep(calm || again ? 0 : 800);
      return deal({ title: 'Nobody comes.', cards: CARDS });
    }

    /* ---- 7. THE FALL and the card */
    function fallClock() { var v = vOf(F.fall); return function () { return v && !v.paused && !v.ended && v.readyState > 2 && !document.hidden ? v.currentTime : null; }; }
    function mournOn() { if (csnd || !calm) return;   /* the fall film carries its own sound; the synthesized score is only for the calm stills, which have none */
       try { if (window.ahClimb && window.ahClimb.Sound) { csnd = window.ahClimb.Sound({ ac: env.ac, muted: env.muted, base: 'climb/' }); csnd.begin(); csnd.prefetch(); } } catch (e) { csnd = null; } }
    async function stillsRun() {
      var t0 = performance.now(), T = 19.0; if (csnd) csnd.follow(function () { return T + (performance.now() - t0) / 1000; });
      var done = false, stop, ends = new Promise(function (r) { stop = r; env.ended(function () { done = true; stop(); }); });
      controls(false); $('#skip').hidden = false;
      var seq = [['fall-s1.jpg', 2.0], ['fall-s2.jpg', 1.94], ['fall-last.jpg', 3.0]];
      for (var i = 0; i < seq.length && !done; i++) { await stillOn(CIMG + seq[i][0]); await Promise.race([sleep(seq[i][1] * 1000), ends]); }
      env.ended(null); $('#skip').hidden = true; await stillOn(CIMG + 'fall-last.jpg');
    }
    async function climb() {
      note('climb'); mournOn(); if (host) host.classList.remove('ahd-on'); if (host) host.querySelectorAll('.ahd-stack').forEach(function (n) { n.remove(); });
      if (!calm) { note('fall'); await env.playRoom(F.fall, function () { if (csnd) csnd.follow(fallClock()); }, null, null); } else { note('fall'); await stillsRun(); }
      await died();
    }
    async function died() {
      note('died'); S.deaths++; var first = !S.favor;
      if (first) { S.favor = true; try { if (window.ahNight) { window.ahNight.partnerFavor = (window.ahNight.partnerFavor || 0) + 1; } } catch (e) { } note('favor-paid'); }
      var named = partner !== 'Your partner', line = first ? (named ? LINE1J.replace(/Jordan/g, partner) : LINE1) : (named ? LINE2J.replace(/Jordan/g, partner) : LINE2);
      if (csnd) csnd.card();
      if (!cm || !cm.isConnected) { cm = el('<div class="ahc ahd-c" data-score="none"><p class="ahc-live" role="status" aria-live="polite"></p></div>'); if (calm) cm.classList.add('ahc-calm'); ui.append(cm); }
      if (!tint) { tint = el('<div class="ahc-tint" aria-hidden="true"></div>'); veil = el('<div class="ahc-veil" aria-hidden="true"></div>'); film.append(tint, veil); }
      if (calm) film.classList.add('ahc-calm');
      var end = el('<div class="ahc-end"><h2>You died.</h2><i class="ahc-rule" aria-hidden="true"></i><p class="ahc-says">Nobody came, and the night went on without you.</p><p class="ahc-says ahc-favor"></p><button type="button" class="ahc-back">Back to the rear door</button></div>');
      end.querySelector('.ahc-favor').textContent = line; if (calm) end.classList.add('ahc-calm');
      cm.querySelector('.ahc-live').textContent = 'You died. Nobody came, and the night went on without you. ' + line;
      if (calm) { film.classList.add('ahc-drained', 'ahc-black'); cm.append(end); end.classList.add('ahc-in', 'ahc-said', 'ahc-ask'); }
      else {
        void film.offsetWidth; film.classList.add('ahc-drained'); await sleep(1700);
        film.classList.add('ahc-black'); cm.append(end); void end.offsetWidth; end.classList.add('ahc-in'); snd.land(1.2);
        await sleep(1000); end.classList.add('ahc-said'); await sleep(2400); end.classList.add('ahc-ask');
      }
      if (calm) snd.land(1.2);
      var b = end.querySelector('.ahc-back'); try { b.focus({ preventScroll: true }); } catch (e) { }
      note('died-card', { line: line });
      await new Promise(function (r) { b.addEventListener('click', r, { once: true }); });
      note('back'); if (csnd) csnd.off(1.2);
      vids().forEach(function (x) { if (x.dataset.n === F.fall) { try { x.pause(); } catch (e) { } } });
      await stillOn(IMG + 'knock-last.jpg');                  /* under the black: the door, held, where she left it */
      end.style.transition = calm ? 'none' : 'opacity .6s'; end.style.opacity = 0; film.classList.add('ahc-lift'); film.classList.remove('ahc-black', 'ahc-drained');
      await sleep(calm ? 0 : 900); end.remove(); film.classList.remove('ahc-lift');
    }

    /* ---- 8. KNOCK AGAIN: follow-3, her filmed knock, Luc opens; his lines as captions timed to the film */
    async function lucFilm() {
      note('follow-3'); if (host) host.classList.remove('ahd-on'); var cap = null;
      await env.playRoom(F.f3, function () {
        var h = mount(); h.querySelectorAll('.ahd-stack').forEach(function (n) { n.remove(); }); cap = el('<p class="ahd-cap" aria-hidden="true"></p>'); h.append(cap);
        var v = vids().filter(function (x) { return x.dataset.n === F.f3 && x.classList.contains('on'); })[0], shown = -1;
        watchStart(v, function (t) { var i = -1; for (var k = 0; k < LINES.length; k++) if (t >= LINES[k][0] && t < LINES[k][1]) i = k; if (i !== shown) { shown = i; if (i < 0) cap.classList.remove('on'); else { cap.textContent = LINES[i][2]; cap.classList.add('on'); note('line-' + (i + 1)); } } });
      }, F.f4, null);
      watchStop(); if (cap) cap.remove();
    }
    async function forced() {
      note('forced'); await sleep(calm ? 0 : 250);
      var k = await deal({ sub: 'Wear it. Walk in like you belong.', instant: true, keep: true,
        cards: [{ k: 'hall', label: ON_CARD.label, src: IMG + 'follow-3-last.jpg', pos: '47% 50%', size: '210%' }],
        onPick: function (b, k, st) {
          snd.stamp(); shake(.5);
          if (calm) { st.style.opacity = 0; return; }
          try { st.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-30%)', opacity: 0 }], { duration: 380, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' }); } catch (e) { st.style.opacity = 0; }
        } });
      return k;
    }
    async function inside() {
      note('follow-4');
      await env.playRoom(F.f4, function () { if (host) { host.classList.remove('ahd-on'); host.querySelectorAll('.ahd-stack').forEach(function (n) { n.remove(); }); } }, null, null);
      try { env.wrapHall && env.wrapHall(); } catch (e) { }
      window.ahDoor.hallWorn = true;      /* she has put the mask on and walked in: the hall must not raise a second one */
    }

    /* ---- the whole road */
    return (async function () {
      note('start'); window.ahDoor.hallWorn = false;
      try { env.wrapHall && env.wrapHall(); } catch (e) { }
      [IMG + 'bolt.webp', IMG + 'knock-first.jpg', IMG + 'knock-last.jpg', CIMG + 'door.jpg', CIMG + 'ladder.jpg', IMG + 'follow-3-last.jpg'].forEach(img);
      try {
        note('follow-1'); mount();
        await env.playRoom(F.f1, function () { if (env.drop) env.drop(); }, F.f2, null);
        var b = await bolt();
        note('follow-2');
        await env.playRoom(F.f2, function () { b.classList.add('ahd-out'); setTimeout(function () { b.remove(); }, calm ? 0 : 450); }, F.knock, null);
        await knockCard(); await knockFilm();
        for (var guard = 0; guard < 30; guard++) {
          var k = await nobody(false);
          if (k === 'again') break;
          await climb(); break;          /* "Back to the rear door" goes straight to her second knock (spec 7d); it does not return to the choice */
        }
        await lucFilm(); await forced(); await inside();
        note('road-end');
      } finally {
        watchStop(); if (csnd) { try { csnd.end(); } catch (e) { } csnd = null; }
        window.removeEventListener('resize', onResize);
        env.dim().style.opacity = 0; film.classList.remove('ahc-drained', 'ahc-black', 'ahc-calm', 'ahc-lift', 'ahc-x');
        if (tint) { tint.remove(); veil.remove(); tint = veil = null; } if (cm) { cm.remove(); cm = null; } if (host) { host.remove(); host = null; }
      }
    })();
  }

  /* ---------------------------------------------------------------- the Stay road: the mask, nine rendered views */
  var LIFT = []; for (var i = 0; i < 9; i++) LIFT.push(IMG + 'lift/lift-0' + i + '.webp');
  var warmed = null;
  function warm() { if (warmed) return warmed; warmed = LIFT.map(function (u) { var im = new Image(); im.decoding = 'async'; im.src = u; return im; }); [IMG + 'bolt.webp'].forEach(function (u) { new Image().src = u; }); return warmed; }

  async function lift(env) {
    var ui = env.ui, el = env.el, snd = Snd(env), dim = env.dim(), box = env.box();
    note('lift');
    var views = warm(), ready = false, imgs = [], cur = -1, p = 0, done = false, busy = false;
    var w = el('<div class="ahd-lift" data-score="none" style="' + box + '"><div class="ahd-lift-dark"></div><div class="ahd-lift-m"></div></div>');
    var m = w.querySelector('.ahd-lift-m'), dark = w.querySelector('.ahd-lift-dark'), calm = !!env.calm;
    views.forEach(function (v, i) { var im = new Image(); im.src = LIFT[i]; im.alt = ''; im.draggable = false; im.className = 'ahd-lift-v'; im.setAttribute('aria-hidden', 'true'); m.append(im); imgs.push(im); });
    imgs[0].classList.add('on'); imgs[0].style.position = 'relative'; cur = 0;   /* the first view is the placeholder, so the mask never changes design while the rest decode */
    ui.append(w); dim.style.opacity = .55;
    var all = Promise.all(imgs.map(function (im) { return (im.decode ? im.decode() : Promise.resolve()).then(function () { return true; }, function () { return false; }); })).then(function (r) { ready = r.every(Boolean); if (ready && !done) { imgs[0].style.position = ''; show(Math.round(8 * p)); } });
    function show(i) { if (!ready) return; i = clamp(i, 0, 8); if (i === cur) return; if (cur >= 0) imgs[cur].classList.remove('on'); imgs[i].classList.add('on'); cur = i; }
    var H = parseFloat(w.style.height) || 700;
    function draw(q) {
      p = q; m.style.transform = 'translateY(' + (-0.16 * H * q).toFixed(1) + 'px) scale(' + (1 + 1.6 * q).toFixed(3) + ')'; show(Math.round(8 * q));
      var d = clamp((q - .65) / .35, 0, 1); dark.style.opacity = d ? 1 : 0; dark.style.background = 'radial-gradient(ellipse 60% 52% at 50% 46%,rgba(8,9,11,0) ' + Math.round((1 - d) * 100) + '%,#08090b ' + Math.round(Math.min(100, (1 - d) * 100 + 38)) + '%)';
      m.style.opacity = d > .8 ? (1 - (d - .8) / .2).toFixed(3) : 1;
    }
    draw(0);
    var ask = env.ask('', ['Raise the mask'], { sub: calm ? 'Touch it.' : 'Slide it up, or touch it.', floor: '18%' }), node = ui.lastElementChild;
    var go = new Promise(function (resolve) {
      function finishRaise() {
        if (busy) return; busy = true; snd.silk(); if (calm) { resolve(); return; } var t0 = performance.now(), q0 = p, D = 440;
        (function step(now) { var q = clamp((now - t0) / D, 0, 1), e = 1 - Math.pow(1 - q, 3); draw(q0 + (1 - q0) * e); if (q < 1) requestAnimationFrame(step); else resolve(); })(t0);
      }
      ask.then(finishRaise);
      var y0 = null, moved = 0, dragging = false;
      w.style.pointerEvents = 'auto'; w.style.touchAction = 'none';
      w.addEventListener('pointerdown', function (e) { if (busy) return; dragging = true; y0 = e.clientY; moved = 0; try { w.setPointerCapture(e.pointerId); } catch (_) { } });
      w.addEventListener('pointermove', function (e) { if (!dragging || busy) return; var dy = y0 - e.clientY; moved = Math.max(moved, Math.abs(dy)); if (!calm) draw(clamp(dy / 230, 0, .65)); });
      var up = function (e) { if (!dragging || busy) return; dragging = false; var dy = y0 - e.clientY; if (dy > 44 || moved < 8) finishRaise(); else { var q0 = p, t0 = performance.now(); (function back(now) { var q = clamp((now - t0) / 260, 0, 1); draw(q0 * (1 - q)); if (q < 1 && !busy) requestAnimationFrame(back); })(t0); } };
      w.addEventListener('pointerup', up); w.addEventListener('pointercancel', function () { if (dragging && !busy) { dragging = false; draw(0); } });
      document.addEventListener('keydown', function kd(e) { if (busy || done) { document.removeEventListener('keydown', kd); return; } if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); finishRaise(); } if (e.key === 'ArrowUp') { e.preventDefault(); finishRaise(); } });
    });
    await go; done = true;
    try { if (node && node.classList.contains('ask')) node.remove(); } catch (e) { } env.shade.style.opacity = 0; dim.style.opacity = 0;
    note('lift-done');
    return function () {
      if (calm) { w.remove(); return; }
      w.style.transition = 'opacity .35s'; w.style.opacity = 0; setTimeout(function () { w.remove(); }, 380);
      if (!env.calm) {
        var t = el('<p class="ahd-tonight" data-score="none" style="' + box + '"><span>Tonight, you\u2019re Gold.</span></p>'); ui.append(t);
        t.animate([{ opacity: 0 }, { opacity: 0, offset: .15 }, { opacity: 1, offset: .3 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: 2000, fill: 'forwards' }).onfinish = function () { t.remove(); };
      }
    };
  }

  window.ahDoor = { road: road, lift: lift, warm: warm, note: note, log: LOG, hallWorn: false, version: 1, lines: LINES, knocks: KN };
  window.ahRoad = { log: LOG, beats: function () { return LOG.map(function (e) { return e.beat; }); } };
})();
