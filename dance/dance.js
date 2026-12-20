/*ah-guard*/if(window.AHB&&AHB.id!=="202612200645-romance")throw AHB.stale("dance/dance.js");
/*ah-fresh*/
/* THE FIRST DANCE, Gold's phone. The next point after the address: window.ahDance.run(host, opts) -> Promise<{danced, talked, still}>
   opts: {base: folder holding dance.css and media/ (default: this script's folder), hallBase: the hall's folder ('hall/'), calm,
          road: 'follow'|'stay', ask(title, labels[, {sub}]) -> Promise<index> (the page's own card dealer; a plain one is used if absent),
          sound:{on(), ctx()}, muted(): true when the page's sound is off, spice: window.ahSpice or null,
          (no end option: dance.mp4 itself ends on her smile at 17.458 s),
          handoff(src): async, called with the held last frame's url while this module's picture is still on screen (the page lays it behind its end card)}
   Flow: a short beat in the hall (the first bars of the band) -> ask.mp4 (Luc: "May I have this dance?"; ask-desk.mp4 on the desk road) -> the film holds on its last frame
   and the choice goes up: "Dance" / "Talk first". Talk first: three lines of her making him wait, he offers his hand again (ask-desk.mp4), "Dance" / "Make him ask once more" (once),
   then she is on the floor either way. dance.mp4 plays with "Find Me" under it (the film's own baked waltz is muted); the last frame holds while the line ends and the song fades.
   The element that holds it all carries data-score="none" (the game's score stays silent: "Find Me" is played here, from the game, never from a film), and a hidden marker
   with data-score="none" stays on the page until the night restarts, so no second song comes in under the closing card.
   Desk road (road 'stay'): no Luc. Her held frame in the hall (desk-hall.jpg) and the card choice ("Let the card fall" / "Keep it in your hand"), the silver mask crosses to her, m01 (desk-meet.mp4) plays whole,
   then the first words over its last frame (desk-meet-last.jpg), then the same hand-off as the dance. The song starts once under the card and plays straight on (song.steady).
   Songs: media/find-me.mp3?v=4b280962 (155.84 s, 98 BPM, downbeats at 0.135 + n x 2.449 s; the voice enters at 10.23 s). Under the ask and its choice: the intro bars 0.135 to 5.033 s, looped.
   Under the dance: song second = film second - 0.069, so hook 1's downbeat (9.931) lands on the cut at film 10.000 and the next bar on the cut at 12.458. */
(function () {
  'use strict';
  if (window.ahDance) return;
  const SCRIPT = (document.currentScript && document.currentScript.src) || '';
  const BASE = SCRIPT ? SCRIPT.replace(/[^/]*$/, '') : 'dance/';
  const LOOP = [0.135, 5.033], OFFSET = 0.069;
  const nav = window.navigator || {};
  const ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  /* the dance film's own cuts (film seconds): her first steps, the wide waltz, the hook, the close turn, the stairs (the film ends on her smile at 17.458) */
  const CUTS = { step: 3.0, wide: 6.0, hook: 10.0, close: 12.458, stairs: 14.0 };
  /* what the music does at each: [film second, level, seconds to arrive] */
  const LEVELS = [[0, .26, .3], [2.85, .36, .3], [5.9, .4, .4], [9.75, .66, .3], [12.4, .62, .2], [13.9, .5, .5]];
  /* dance.mp4 ends on her smile (film 17.458 s, frame 419): nothing of Silver is on Gold's phone. Held to the end of "Mask on, lights low..." and gone before "Find me" at 20.0 */
  const ENDS = { smile: { stopAt: null, still: 'dance-stop-1746.jpg', holdUntil: 19.95, fadeFrom: 19.5 } };
  const TALK = ['“Not yet,” you tell him. “Talk to me first.”', 'He takes it well. One brow lifts behind the dark mask, and he does not move an inch.', '“Somewhere I can hear you,” you add, and let a whole bar of the waltz go by without you.'];
  const AGAIN = ['“Ask me like you mean it.”', 'The smile goes out of his face, and what is left is better. “Please.”'];
  const SETTLE = ['The Court turns toward the floor.'];
  /* the desk road (CHAPTER.md: D3, D4 and "Desk road, he asks for her card" / "he comes to her"); his name is never on screen, he is the silver mask */
  const ME = '<span class="ahd-note">You</span>', HE = '<span class="ahd-note">The silver mask</span>';
  const DESKTEXT = {
    card: ['The floor is full, and nobody has asked you anything yet.', 'You stand with the porter’s dance card, still blank in your hand.'],
    title: 'The card is still blank.', labels: ['Let the card fall', 'Keep it in your hand'],
    fell: ['Across the floor, a silver mask sees it fall.', 'He crosses the floor to you, bends, and picks the card up from beside your shoe.'],
    kept: ['Across the floor, a silver mask is watching you hold on to it.', 'He crosses the floor to you, and his eyes go to the card in your hand.'],
    asks: [HE + '“There’s no name on this.”', ME + '“There’s a pen at the desk.”', HE + '“I’d rather say it in your ear.”', ME + '“Then come closer. And don’t miss.”'],
    comes: [HE + '“Is this one taken?”', ME + '“It was waiting.”', HE + '“For me?”', ME + '“For someone brave enough to cross the floor. You’ll do.”']
  };
  const FALLBACK = { ask: ['“Now, about that rescue…”', '“May I have this dance?”'], desk: ['“May I have this dance?”'], dance: ['You give him your hand, and he closes his over it.', 'The floor takes you both.'],
    meet: ['He stops in front of you, close enough that the room goes quiet.', 'Behind the silver mask, he is smiling.'] };
  const log = [];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const el = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  const bars = { on: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.5h4v15H6zM14 4.5h4v15h-4z"/></svg>', off: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>' };
  const note = (e, x) => log.push(Object.assign({ e, at: Math.round(performance.now()) }, x || {}));

  function css(base) {
    if (document.querySelector('link[data-ahd]')) return Promise.resolve();
    return new Promise(r => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base + 'dance.css'; l.dataset.ahd = '1'; l.onload = l.onerror = () => r(); document.head.appendChild(l); setTimeout(r, 2500); });
  }

  /* ---------------------------------------------------------------- the films and the song, fetched ahead (shared across runs) */
  const W = { v: {}, imgs: {}, base: null };
  function preferMobileFilm() {
    const connection = navigator.connection;
    return matchMedia('(max-width: 800px)').matches || connection?.saveData
      || connection?.downlink < 4 || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
  }
  function film(key, base) {
    if (W.v[key]) return W.v[key];
    const mobile = preferMobileFilm();
    const f = { ask: 'ask.mp4', desk: 'ask-desk.mp4', dance: 'dance.mp4', meet: 'desk-meet.mp4' }[key], v = document.createElement('video');
    v.preload = 'auto'; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.muted = true;
    // Install before preloading so a missing lite file can recover before the scene is shown.
    if (mobile) v.addEventListener('error', event => {
      if (v.currentTime || !v.error) return;
      event.stopImmediatePropagation();
      v.src = base + 'media/' + f;
      v.load();
    }, { once: true });
    v.src = base + 'media/' + (mobile ? 'lite/' : '') + f;
    v.dataset.ahdKey = key; try { v.load(); } catch (e) {}
    return W.v[key] = v;
  }
  function pic(name, base) { if (!W.imgs[name]) { const i = new Image(); i.src = base + 'media/' + name; W.imgs[name] = i; } return W.imgs[name]; }
  /* phase 1 (as the address begins): the first ask, its last frame, the style. phase 2 (as the ask plays): the dance and the second ask */
  function warm(o = {}) {
    const base = o.base || BASE; W.base = base; css(base); if (o.phase !== 2) unlock(o);
    // Keep the touch unlock active, but give Belladonna the connection through her opening.
    const address = o.address;
    if (address && !address.ended && !address.error) {
      const prepare = () => {
        if (!address.ended && (!address.buffered.length ||
            address.buffered.end(0) < address.duration - .1)) return;
        address.removeEventListener('timeupdate', prepare);
        warm({ ...o, address: null });
      };
      address.addEventListener('timeupdate', prepare);
      return false;
    }
    const deskRoad = o.road === 'stay'; /*desk-road*/
    if (deskRoad) { film('meet', base); pic('desk-hall.jpg', base); pic('desk-meet-last.jpg', base); }
    if (!deskRoad && (!o.phase || o.phase === 1)) { film('ask', base); pic('ask-last.jpg', base); }
    if (!deskRoad && o.phase === 2) {
      const ask = film('ask', base);
      pic('ask-last.jpg', base);
      // The address may have been skipped. Give Luc's first line priority over both branches.
      if (preferMobileFilm() && !ask.ended && !ask.error &&
          (!ask.buffered.length || ask.buffered.end(0) < ask.duration - .05)) return false;
      film('dance', base);
      if (!preferMobileFilm()) film('desk', base);
      pic('dance-stop-1746.jpg', base);
    }
    return true;
  }

  /* ---------------------------------------------------------------- sound: the heel on the floor, made on the moment (silent when sound is off) */
  function makeSound(opt) {
    const on = () => { try { return !!(opt && opt.on && opt.on()); } catch (e) { return false; } };
    const ctx = () => { try { return opt && opt.ctx && opt.ctx(); } catch (e) { return null; } };
    const live = () => { const ac = on() && ctx(); return ac && ac.state !== 'closed' ? ac : null; };
    return {
      heel() {
        const ac = live(); if (!ac) return; try {
          const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(46, t + .24);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.34, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + .36);
          o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .4);
          const b = ac.createBuffer(1, ac.sampleRate * .05 | 0, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
          const s = ac.createBufferSource(), q = ac.createBiquadFilter(), h = ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = 1900; q.Q.value = .8; h.gain.value = .07; s.connect(q).connect(h).connect(ac.destination); s.start(t);
        } catch (e) {}
      }
    };
  }

  /* ---------------------------------------------------------------- "Find Me": one media element, kept for the page's life */
  const SONG = { a: null, g: null, node: false, failed: false, blocked: 0, unlocked: false, want: false, off: null };
  function songEl(base, ctx) {
    if (SONG.failed) return null;
    if (!SONG.a) {
      const a = new Audio(); a.preload = 'auto'; a.loop = false; a.src = (W.base || base) + 'media/find-me.mp3?v=4b280962';
      a.addEventListener('error', () => { SONG.failed = true; note('song-error'); });
      SONG.a = a;
    }
    if (!SONG.node) {
      const c = ctx && ctx(); if (c && c.state !== 'closed') { try { SONG.g = c.createGain(); SONG.g.gain.value = 0; c.createMediaElementSource(SONG.a).connect(SONG.g).connect(c.destination); SONG.node = true; } catch (e) { SONG.g = null; } }
      else SONG.a.volume = 0;
    }
    return SONG.a;
  }

  function makeSong(opts, base, mutedF) {
    const ctx = () => { try { return opts.sound && opts.sound.ctx && opts.sound.ctx(); } catch (e) { return null; } };
    const S = { mode: 'off', film: null, paused: false, level: 0, rate: 1, cur: 0, tgt: 0, cfg: null, seekAt: 0, tries: 0, playedAt: -1 };
    let a = null, timer = 0, lastTry = 0;
    const apply = () => { const c = ctx(); if (SONG.g && c) { try { SONG.g.gain.setTargetAtTime(S.cur, c.currentTime, .035); } catch (e) { SONG.g.gain.value = S.cur; } } else if (a) { try { a.volume = clamp(S.cur, 0, 1); } catch (e) {} } };
    const go = (mode, level, secs) => { SONG.want = true; S.mode = mode; S.level = level == null ? S.level : level; S.rate = secs ? 1 / Math.max(.02, secs) : 50; note('song', { mode, level: S.level }); if (!timer) timer = setInterval(tick, 30); };
    const ok = () => !!(a && !SONG.failed && !SONG.blocked);
    function seek(t) { try { a.currentTime = t; S.seekAt = performance.now(); } catch (e) {} }
    function tick() {
      const dt = .03, off = mutedF() || document.hidden || S.paused || S.mode === 'off';
      if (!off && !a) a = songEl(base, ctx);
      if (!a) return;
      if (S.mode !== 'track' && a.playbackRate !== 1) a.playbackRate = 1;
      let want = off ? 0 : S.tgt;
      /* levels */
      if (!off) {
        if (S.mode === 'loop' || S.mode === 'free' || S.mode === 'steady') want = S.level;
        else if (S.mode === 'track') {
          const ft = S.film ? S.film.currentTime : 0; let L = LEVELS[0];
          for (const e of LEVELS) if (e[0] <= ft) L = e; want = L[1]; S.rate = 1 / Math.max(.05, L[2]);
        } else if (S.mode === 'tail') {
          const c = S.cfg, t = a.currentTime;
          want = t >= c.fadeFrom ? 0 : S.level; S.rate = t >= c.fadeFrom ? 1 / Math.max(.2, c.holdUntil - c.fadeFrom - .05) : 2;
          if (t >= c.holdUntil) { a.pause(); S.mode = 'off'; S.cur = 0; apply(); note('song-end', { at: +t.toFixed(2) }); return; }
        } else if (S.mode === 'fade') { want = 0; }
      } else S.rate = mutedF() ? 20 : 8;
      S.tgt = want;
      const step = S.rate * dt; S.cur = S.cur < want ? Math.min(want, S.cur + step) : Math.max(want, S.cur - step); apply();
      if (off || S.mode === 'fade') {
        if (S.cur < .004 && !a.paused) { a.pause(); }
        if (S.mode === 'fade' && S.cur <= .0005) { S.mode = 'off'; }
        return;
      }
      /* play it, the way the mode says */
      const now = performance.now();
      const play = () => { if (SONG.blocked && now - lastTry < 1200) return; lastTry = now; const p = a.play(); if (p && p.catch) p.then(() => { SONG.blocked = 0; }, () => { SONG.blocked = 1; note('song-blocked'); }); };
      if (S.mode === 'loop') {
        /*song-plays-on*/ if (S.fresh) { S.fresh = false; if (a.currentTime > .2) seek(0); } if (a.ended) seek(0); if (a.paused) play();
      } else if (S.mode === 'track') {
        if (S.film && !S.film.ended && S.film.readyState < 3) { if (!a.paused) a.pause(); return; }
        const w = (S.film ? S.film.currentTime : 0) - OFFSET;
        if (w < 0) { if (!a.paused) a.pause(); a.playbackRate = 1; if (a.currentTime > .05) seek(0); return; }
        if (a.paused) {
          const reposition = now - S.seekAt > 150 && Math.abs(w - a.currentTime) > .12;
          if (reposition && !ios) seek(w);
          play();
          if (reposition && ios) seek(w);
        }
        else {
          const drift = w - a.currentTime;
          const threshold = (a.playbackRate - 1) * drift > 0 ? .06 : .2;
          const rate = !ios && Math.abs(drift) > threshold ? (drift > 0 ? 1.04 : .96) : 1;
          if (a.playbackRate !== rate) a.playbackRate = rate;
        }
      } else if (S.mode === 'steady') {
        /* the desk road's song: started once (from the top, while it is still paused), then never sought, never restarted: a pause (mute, hidden tab, Pause) carries on from where it stopped */
        if (S.first) { S.first = false; if (a.paused && a.currentTime > .2) seek(0); }
        if (a.paused && !a.ended) play();
      } else if (S.mode === 'free' || S.mode === 'tail') { if (S.fresh && S.mode === 'free') { S.fresh = false; seek(0); } if (a.paused) play(); }
    }
    return {
      get ok() { return ok(); }, S,
      loop(level, secs) { if (S.mode !== 'loop') { S.fresh = true; go('loop', level, secs); } else { S.level = level; S.rate = 1 / Math.max(.05, secs || 1); } },
      track(v) { S.film = v; S.cur = 0; if (a && !a.paused) { try { a.pause(); } catch (e) {} } go('track', .26, .3); },
      steady(level, secs) { if (S.mode !== 'steady') { S.first = true; go('steady', level, secs); } else { S.level = level; S.rate = 1 / Math.max(.05, secs || 1); } },
      free(level, secs) { S.fresh = true; go('free', level, secs); },
      tail(cfg) { S.cfg = cfg; S.film = null; go('tail', Math.max(S.tgt, .45), 2); },
      fade(secs) { S.rate = 1 / Math.max(.05, secs); go('fade', 0, secs); },
      pause(y) { S.paused = !!y; },
      time() { return a ? a.currentTime : 0; },
      state() { return { mode: S.mode, at: a ? +a.currentTime.toFixed(2) : null, playing: !!(a && !a.paused), level: +S.cur.toFixed(3), blocked: SONG.blocked, failed: SONG.failed }; },
      stop() { SONG.want = false; clearInterval(timer); timer = 0; S.mode = 'off'; S.cur = 0; if (a) { try { apply(); a.pause(); } catch (e) {} } }
    };
  }

  /* phones let a page play a media element that a finger has started once: do it quietly on the first touch after the address begins (the hook's tap is the first) */
  function unlock(opts) {
    if (SONG.off || SONG.unlocked) return;
    const f = () => {
      if (SONG.unlocked) return; let m = false; try { m = !!(opts.muted && opts.muted()); } catch (e) {} if (m) return;
      const a = songEl(W.base || BASE, opts.sound && opts.sound.ctx); if (!a) return; SONG.unlocked = true;
      try { const p = a.play(); if (p && p.then) p.then(() => { if (!SONG.want) a.pause(); }, () => { SONG.unlocked = false; }); } catch (e) { SONG.unlocked = false; }
      if (SONG.unlocked) { SONG.off(); }
    };
    const ev = ['pointerdown', 'touchend', 'keydown']; ev.forEach(e => document.addEventListener(e, f, { capture: true }));
    SONG.off = () => { ev.forEach(e => document.removeEventListener(e, f, { capture: true })); SONG.off = null; };
  }

  /* a marker the score reads (data-score="none") that stays until the night begins again, so no other song comes in under the closing card */
  function keepScore() {
    if (document.getElementById('ahd-hold')) return;
    const m = document.createElement('div'); m.id = 'ahd-hold'; m.hidden = true; m.setAttribute('data-score', 'none'); m.setAttribute('aria-hidden', 'true'); document.body.appendChild(m);
    const gone = () => { if (!document.querySelector('#front')) return; m.remove(); mo.disconnect(); };
    const mo = new MutationObserver(gone); mo.observe(document.body, { childList: true, subtree: true });
    addEventListener('pagehide', () => { m.remove(); mo.disconnect(); }, { once: true });
  }

  /* ---------------------------------------------------------------- one run */
  async function run(host, opts = {}) {
    const base = opts.base || BASE, hb = opts.hallBase || 'hall/', calm = !!opts.calm, road = opts.road === 'stay' ? 'stay' : 'follow', cfg = ENDS.smile;
    const muted = () => { try { return !!(opts.muted && opts.muted()); } catch (e) { return false; } };
    const snd = makeSound(opts.sound); W.base = base; log.length = 0;
    await css(base);
    const root = el(`<div class="ahd${calm ? ' calm' : ''}" data-score="none" role="region" aria-label="The first dance">
      <div class="ahd-box"><img class="ahd-hall" alt="The Great Hall" src="${hb}media/address-last.jpg"><img class="ahd-still ahd-fade" alt=""><button class="ahd-hit" aria-label="Pause the film" tabindex="-1" hidden></button><div class="ahd-held" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg></div></div>
      <div class="ahd-floor"></div><div class="ahd-words" aria-hidden="true"></div>
      <div class="ahd-bar" hidden><button class="ahd-pause" aria-label="Pause">${bars.on}</button><button class="ahd-skip">Skip</button></div>
      <button class="ahd-go" hidden>Go on</button>
      <div class="ahd-veil"></div><p class="ahd-sr" aria-live="polite"></p></div>`);
    const q = s => root.querySelector(s), box = q('.ahd-box'), hall = q('.ahd-hall'), still = q('.ahd-still'), hit = q('.ahd-hit'), held = q('.ahd-held'), floor = q('.ahd-floor'),
      wordsEl = q('.ahd-words'), bar = q('.ahd-bar'), pauseB = q('.ahd-pause'), skipB = q('.ahd-skip'), goB = q('.ahd-go'), veil = q('.ahd-veil'), sr = q('.ahd-sr');
    const offs = []; let dead = false;
    const on = (t, ev, f, o) => { t.addEventListener(ev, f, o); offs.push(() => t.removeEventListener(ev, f, o)); };
    host.appendChild(root);
    let keys = false; on(window, 'keydown', e => { if (/^(Tab|Enter| |Spacebar)$/.test(e.key)) keys = true; }, true); on(window, 'pointerdown', () => { keys = false; }, true);
    const say = t => { sr.textContent = t; };
    const song = makeSong(opts, base, muted); unlock(opts);
    /* follow road: the choices carry a bed from the score library (gold.mp3) through data-score; "Find Me" is not played until the waltz */
    const bed = place => { try { root.dataset.score = place; } catch (e) {} note('bed', { place }); };
    hall.classList.add('on'); try { await hall.decode(); } catch (e) {}
    const cleanup = () => { dead = true; offs.forEach(f => f()); song.stop(); Object.values(W.v).forEach(v => { try { v.pause(); } catch (e) {} }); root.remove(); };
    const spice = n => { try { const sp = opts.spice !== undefined ? opts.spice : window.ahSpice; if (sp && typeof sp.raise === 'function') { sp.raise(n); note('spice', { by: n }); } } catch (e) {} };
    const showStill = async (name) => { still.src = base + 'media/' + name; try { await still.decode(); still.classList.add('on'); return true; } catch (e) { still.classList.remove('on'); return false; } };

    /* ----- the film player: pause, Skip, the sound button, the tab going away; resolves 'ended' | 'skip' | 'error' | 'stalled' */
    let paused = false, playing = null; const heeled = { step: false };
    const hold = y => { paused = y; held.hidden = !y; pauseB.innerHTML = y ? bars.off : bars.on; pauseB.setAttribute('aria-label', y ? 'Play' : 'Pause'); hit.setAttribute('aria-label', y ? 'Play the film' : 'Pause the film'); song.pause(y);
      if (playing) { if (y) playing.pause(); else { playing.muted = playing._muteNow(); playing.play().catch(() => { playing.muted = true; playing.play().catch(() => { paused = true; held.hidden = false; }); }); } } note(y ? 'pause' : 'play', { t: playing ? +playing.currentTime.toFixed(2) : null }); };
    const flip = () => hold(!paused);
    on(pauseB, 'click', e => { if (e.detail) pauseB.blur(); flip(); }); on(hit, 'click', flip);
    on(window, 'keydown', e => { if (e.code === 'Space' && playing && e.target.tagName !== 'BUTTON') { e.preventDefault(); flip(); } });
    on(document, 'visibilitychange', () => { if (document.hidden && playing && !paused) hold(true); });
    let skipNow = null; on(skipB, 'click', () => skipNow && skipNow());

    function playFilm(key, o = {}) {
      return new Promise(async res => {
        const v = film(key, base); let over = false, started = false, refused = false, tm = 0;
        v.className = 'ahd-fade'; v.removeAttribute('style'); v.muted = true; v.setAttribute('aria-label', o.label || '');
        v._muteNow = () => muted() || !!(o.quiet && song.ok);
        box.insertBefore(v, still); try { v.pause(); if (v.currentTime > 0) v.currentTime = 0; } catch (e) {}
        const finish = why => { if (over) return; over = true; clearInterval(tm); skipNow = null; playing = null; try { v.pause(); } catch (e) {} bar.hidden = true; hit.hidden = true; held.hidden = true; paused = false; note('film-end', { key, why, t: +v.currentTime.toFixed(2) }); res(why); };
        if (v.error) return finish('error');
        on(v, 'error', () => finish('error')); on(v, 'ended', () => finish('ended'));
        /* the first frame, or a film that never comes */
        if (window.AHB) await AHB.firstFrame(v, root, () => over || dead); else for (let k = 0; k < 120 && !over && !v.error && v.readyState < 2; k++) await sleep(100);      /* up to 60 s for the first frame (a seek to 0 does not fire loadeddata again, so the state is read, not waited for) */
        if (over) return; if (v.error || v.readyState < 2) return finish(v.error ? 'error' : 'stalled');
        skipNow = () => finish('skip'); bar.hidden = false; hit.hidden = false; held.hidden = true; paused = false; hold(false); held.hidden = true; pauseB.innerHTML = bars.on;
        playing = v; if (v.currentTime > 0) v.currentTime = 0; v.muted = v._muteNow();
        try { await v.play(); } catch (e) { v.muted = true; refused = !muted(); try { await v.play(); } catch (_) { paused = true; held.hidden = false; pauseB.innerHTML = bars.off; if (window.AHB) AHB.tapPlay(v, () => { paused = false; held.hidden = true; pauseB.innerHTML = bars.on; v.muted = v._muteNow(); }); } }
        if (refused) on(root, 'pointerdown', () => { refused = false; v.muted = v._muteNow(); }, { once: true });
        v.classList.add('on'); if (o.onStart) o.onStart(v);
        tm = setInterval(() => {
          if (over || dead) return; const m = v._muteNow(); if (v.muted !== m && !refused) v.muted = m;
          if (o.cues && !paused && !v.paused) o.cues(v.currentTime);
          if (o.stopAt && v.currentTime >= o.stopAt) finish('stop');
        }, 40);
      });
    }
    /* what the person reads, one line at a time; a touch (or Enter) brings the next, and it goes on by itself */
    async function words(lines, o = {}) {
      floor.classList.add('on'); wordsEl.replaceChildren(); wordsEl.hidden = false; wordsEl.classList.toggle('go', lines.length > 1 || !!o.go);
      let hurry = null; const tap = el('<button class="ahd-tap" tabindex="-1" aria-hidden="true"></button>'); root.appendChild(tap);
      const nx = () => hurry && hurry(); tap.onclick = nx; goB.hidden = lines.length < 2 && !o.go; goB.onclick = nx;
      const kd = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.tagName !== 'BUTTON') { e.preventDefault(); nx(); } }; window.addEventListener('keydown', kd);
      for (let i = 0; i < lines.length; i++) {
        wordsEl.querySelectorAll('p').forEach(p => p.classList.add('old')); if (o.keep) { const ps = wordsEl.querySelectorAll('p'); for (let k = 0; k < ps.length - o.keep + 1; k++) ps[k].remove(); }
        const p = el(`<p class="${o.say ? 'say' : ''}">${lines[i]}</p>`); wordsEl.appendChild(p); say(lines[i]); note('line', { i });
        if (dead) break;
        const ms = (o.ms || clamp(1500 + lines[i].length * 42, 2300, 5200)) * (calm ? .9 : 1);
        await new Promise(r => { const t = setTimeout(r, ms); hurry = () => { clearTimeout(t); r(); }; });
      }
      window.removeEventListener('keydown', kd); tap.remove(); goB.hidden = true; goB.onclick = null; wordsEl.replaceChildren(); floor.classList.remove('on');
    }
    /* the choice: the page's own card dealer, or a plain one in the same style */
    async function choice(title, labels) {
      floor.classList.add('on'); note('choice', { labels });
      const focusSoon = () => { if (!keys) return; let n = 0; const t = setInterval(() => { const b = document.querySelector('.deal button, .ask button, .ahd-ch button'); if (b || ++n > 25) { clearInterval(t); b && b.focus({ preventScroll: true }); } }, 80); };
      focusSoon(); say(title + ' ' + labels.join(', or '));
      let i = -1;
      if (typeof opts.ask === 'function') { try { i = await opts.ask(title, labels); } catch (e) { i = -1; } }
      if (!(i >= 0 && i < labels.length)) i = await new Promise(r => {
        const c = el(`<div class="ahd-ch"><h2 class="ahd-in">${title}</h2>${labels.map((l, k) => `<button class="ahd-in" style="animation-delay:${.08 * (k + 1)}s">${l}</button>`).join('')}</div>`);
        c.querySelectorAll('button').forEach((b, k) => b.onclick = () => { c.remove(); r(k); }); root.appendChild(c); });
      floor.classList.remove('on'); note('chosen', { i, label: labels[i] }); return i;
    }
    const showFilmOrWords = async (key, still0, o = {}) => {
      /* plays the film, then holds its last frame; if the film does not come, the held picture and the words carry the beat */
      const why = await playFilm(key, Object.assign({ onStart: () => hall.classList.remove('on') }, o)); let got = await showStill(still0);
      if (got) { const v = film(key, base); v.classList.remove('on'); }
      if (why === 'error' || why === 'stalled') { note('film-lost', { key }); await words(FALLBACK[key] || [], { say: true }); }
      return why;
    };

    try {
      /* ---------------------------------------------------------- 0. a beat in the hall */
      veil.classList.add('off'); await sleep(calm ? 0 : 150);
      const prepared = warm({ base, road, phase: 2 });
      if (road !== 'stay') bed(calm ? 'floor-calm' : 'floor');   /* waltz-bed: the song itself waits for the waltz */
      await words(SETTLE, { ms: 1600 });
      if (dead) return null;
      /*desk-road*/
      /* ---------------------------------------------------------- the desk road: nobody asks her first. No Luc, no ask film, no waltz with Luc. The silver mask crosses to her (m01). */
      const desk = async () => {
        const D = DESKTEXT;
        /* D3: a held frame of her in the hall. The song comes in once, quietly, under her card, and plays straight on (never sought backwards on this road) */
        const hallOk = await showStill('desk-hall.jpg'); if (hallOk) hall.classList.remove('on');
        song.steady(.2, calm ? .5 : 2.4);
        await words(D.card);
        if (dead) return null;
        const fell = (await choice(D.title, D.labels)) === 0;
        if (fell) spice(.5);          /* CHAPTER.md 6c: "lets the card fall" +1/2; she keeps it: nothing */
        /* D4: his move is played for her. He crosses the floor, then m01 plays whole at normal speed, its footsteps audible, the song ducked a little under it */
        song.steady(.26, calm ? .3 : 1.2);
        await words(fell ? D.fell : D.kept);
        if (dead) return null;
        const why = await showFilmOrWords('meet', 'desk-meet-last.jpg', { label: 'A man in a silver mask crosses the floor to you and stops in front of you',
          onStart: () => { still.classList.remove('on'); hall.classList.remove('on'); song.steady(.1, calm ? .3 : .8); } });
        const lastOk = still.classList.contains('on') && /desk-meet-last/.test(still.src);
        if (dead) return null;
        song.steady(.28, calm ? .3 : 1.2);
        await words(fell ? D.asks : D.comes, { say: true, keep: (window.innerHeight < 500 ? 1 : 2) });
        /* the end, as the follow road's: the frame holds while the song fades, then the page lays it behind its closing card */
        song.fade(calm ? .15 : 1.6); await sleep(calm ? 200 : 1700);
        note('handoff', { still: lastOk ? 'desk-meet-last.jpg' : null });
        if (typeof opts.handoff === 'function' && lastOk) { try { await opts.handoff(base + 'media/desk-meet-last.jpg?v=ae248972'); } catch (e) {} }
        keepScore();
        return { danced: false, desk: true, fell, talked: 0, still: lastOk ? base + 'media/desk-meet-last.jpg?v=ae248972' : null, film: why };
      };
      if (road === 'stay') return await desk();
      /* ---------------------------------------------------------- 1. the ask */
      const askKey = road === 'stay' ? 'desk' : 'ask';
      await showFilmOrWords(askKey, 'ask-last.jpg', { label: 'Luc turns to you and holds out his hand' });
      hall.classList.remove('on'); if (!still.classList.contains('on')) await showStill('ask-last.jpg');
      if (!prepared) { film('dance', base); pic('dance-stop-1746.jpg', base); }
      let a1 = await choice('His hand is waiting.', ['Dance', 'Talk first']);
      let talked = 0;      /* no spice here: CHAPTER.md 6c, nothing else adds in this chapter */
      /* ---------------------------------------------------------- 1b. talk first: she makes him wait, he asks again, once */
      if (a1 === 1) {
        film('desk', base); talked = 1; await words(TALK);
        await showFilmOrWords('desk', 'ask-last.jpg', { label: 'Luc holds out his hand again' });
        const a2 = await choice('His hand is out again.', ['Dance', 'Make him ask once more']);
        if (a2 === 1) { talked = 2; await words(AGAIN); }
      }
      /* ---------------------------------------------------------- 2. the dance */
      const dance = film('dance', base); let dv = null, why = 'error';
      /* the bed keeps playing until the waltz film has its first frame (a slow load is not silence), then goes fully out, then the waltz and "Find Me" make their first entrance together */
      for (let k = 0; k < 600 && !dead && !dance.error && dance.readyState < 2; k++) await sleep(100);
      bed(calm ? 'floor-out-calm' : 'floor-out'); await sleep(calm ? 200 : 750);
      why = await playFilm('dance', { label: 'The waltz', quiet: true, stopAt: cfg.stopAt, onStart: v => { still.classList.remove('on'); hall.classList.remove('on'); bed('none'); song.track(v); },
        cues: t => { if (!heeled.step && t >= CUTS.step) { heeled.step = true; snd.heel(); } } });
      const ahead = why === 'ended' || why === 'stop';
      let got = await showStill(cfg.still); if (got) dance.classList.remove('on');
      if (why === 'error' || why === 'stalled') {
        note('film-lost', { key: 'dance' }); song.free(.5, 1.5); await words(FALLBACK.dance, { say: true }); song.fade(1.6); await sleep(calm ? 200 : 1700);
      } else if (!ahead) {          /* Skip: the song goes out quickly, the frame is held a moment */
        song.fade(1.1); await sleep(calm ? 400 : 1500);
      } else {                      /* the last frame holds while the line ends, and the song goes before the rap */
        const need = Math.max(1, cfg.holdUntil - ((dance.currentTime || 0) - OFFSET)); song.tail(cfg);
        const t0 = performance.now(); while (!dead && song.S.mode === 'tail' && performance.now() - t0 < (need + .8) * 1000) await sleep(60);
        if (song.S.mode === 'tail') song.fade(.3);
      }
      /* the page lays the last frame behind its closing card while this one is still on the screen, then this one goes */
      note('handoff', { still: got ? cfg.still : null });
      if (typeof opts.handoff === 'function' && got) { try { await opts.handoff(base + 'media/' + cfg.still); } catch (e) {} }
      keepScore();
      return { danced: true, talked, still: got ? base + 'media/' + cfg.still : null, film: why };
    } finally { cleanup(); }
  }

  window.ahDance = { run, warm, log, cuts: CUTS, ends: ENDS, talk: TALK, again: AGAIN, desk: DESKTEXT, settle: SETTLE, base: BASE, get song() { return { failed: SONG.failed, blocked: SONG.blocked, el: SONG.a }; } };
})();
