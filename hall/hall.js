/*ah-guard*/if(window.AHB&&AHB.id!=="202612200605-playback")throw AHB.stale("hall/hall.js");
/*ah-fresh*/
/* THE GREAT HALL: Belladonna's address, the next big point of the night.
   window.ahHall.run(host, opts) -> Promise<{eyes: 0|1|2}>   (eyes: 0 the man who came in alone, 1 the stranger from the side door, 2 Belladonna)
   opts: {base: folder holding hall.css and media/ (default: this script's folder), calm, sound:{on(), ctx()}, muted(): true when the page's sound is off,
          backdrop: the <img>/<video> last shown (blurred behind the mask), worn: true if she has just raised the mask in the reception
          (then the flat rise is used, not the 3D one a second time), three: url of three.ah.js for the 3D mask, video: a <video> already
          fetching media/address.mp4?v=d0f4dd57 (from ahHall.preload), spice: window.ahSpice or null}
   1. the gold sunburst rises to her eyes (window.ahMask if it is on the page, otherwise media/mask.webp?v=0347188b), and she looks through its two eye
      openings at the lit doors of the hall. One touch pushes the doors; the openings widen until the hall fills the screen.
   2. the address plays whole (86.9 s, its own sound, never cropped). Pause and Skip as on every film. At "Look at the seal on your invitation."
      her invitation rises at the foot of the screen, seal up; on "That's your key." the seal catches the light once; it lowers by itself.
      Both are read from the film's own clock, so a pause holds them too. Nothing else is laid over the speech.
   2b. At 40.95 s, on the cutaway to the listening couple, the film is held (dimmed) and the favors are explained in three beats built on one screen
       (a gilt seal turns over; two rows of struck marks, hers lit to window.ahNight.stakes or XXX, the other under wax; the marks above the lower
       row glow and a door in the dark opens a hand's width). FAVORS-READABLE: each beat moves on by itself at its reading floor (3 s + 0.3 s a word: 9, 9, 7.5 s); a tap, Enter, Space or Right
       moves it on sooner once it has been up 1.2 s. "Go on" shows after the last floor (or a quick tap) and alone resumes the film from the exact frame.
   3. on the held last picture: "And yours?" and three places her eyes can go. One line of story each, then the players lift their bows.
   The element that holds it carries data-score="none" from the doors until the film's final chord: the game's score stays silent under her.
   ahHall.log lists what happened and when (film seconds), for tests. */
(function () {
  const SCRIPT = document.currentScript && document.currentScript.src;
  const BASE = SCRIPT ? SCRIPT.replace(/[^/]*$/, '') : 'hall/';
  const CUE = { hold: 40.95, look: 65.70, insert: 68.92, insertEnd: 71.04, key: 70.40, down: 73.40, end: 86.875 };      /* film seconds: media/lines.json.
     hold: the cutaway to the listening couple runs 40.54 to 43.63 (cut list); "...a chance to earn one." ends at 40.85 and the next word starts at 41.55,
     so 40.95 is a quiet frame on the cutaway, never on Belladonna and never mid-word. insert: the film's own envelope close-up, 68.92 to 71.04. */
  const FAV = [
    ['A favor is something real.', 'Win it in the Court’s games, and you ask. They give it. Tonight, or after.'],
    ['You each set your stakes in private.', 'A favor can go no higher than the lower of your two marks.'],
    ['Match each other, and the house opens what it keeps shut.', 'Spicier. Kinkier. Further in.']];
  const LINES = ['The man who came in alone.', 'The stranger from the side door.', 'Belladonna.'];
  const ANSWERS = [
    'He came in alone, and he does not mean to leave that way. When his eyes find yours, they stay.',
    'The side door is still swinging. He is close enough now that you can feel the night air coming off him.',
    'She is already looking at you. And she does not look away first.'];
  const CLOSE = 'The players lift their bows. The floor begins to move.';
  /* C-hall F3: "And yours?" as the night's picture cards. Same three lines; each card carries a short line of its own, taken from its answer. */
  const SUBS = ['He does not mean to leave that way.', 'The side door is still swinging.', 'She does not look away first.'];
  const PICS = [['media/address-first.jpg?v=5a920836', '50% 80%'], ['../room/look/media/corridor.jpg?v=f5141bb8', '50% 46%'], ['media/address-last.jpg?v=fe7132be', '50% 92%']];
  const SPICE = [1.5, 1, .5];      /* C-hall F10: one owner for the raise, the hall. (The totals are what the two raises added up to before.) */
  const log = [], stat = { ticks: 0 };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t), out3 = t => 1 - (1 - t) ** 3;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  const frames = (n = 2) => new Promise(r => { const f = k => k ? requestAnimationFrame(() => f(k - 1)) : r(); f(n); });
  const bars = { on: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.5h4v15H6zM14 4.5h4v15h-4z"/></svg>', off: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>' };

  function css(base) {
    if (document.querySelector('link[data-ahh]')) return Promise.resolve();
    return new Promise(r => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base + 'hall.css'; l.dataset.ahh = '1'; l.onload = l.onerror = () => r(); document.head.appendChild(l); setTimeout(r, 2500); });
  }
  function preload(o = {}) {
    const base = o.base || BASE, v = document.createElement('video');
    v.preload = 'auto'; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.muted = true;
    const original = base + 'media/address.mp4?v=d0f4dd57';
    if (o.mobileSrc) v.addEventListener('error', e => {
      if (v.currentTime || !v.error) return;
      e.stopImmediatePropagation();
      v.src = original;
      v.load();
    }, { once: true });
    v.src = o.mobileSrc || original;
    try { v.load(); } catch (e) {}
    for (const f of ['address-first.jpg', 'address-last.jpg', 'card.webp', 'wax.webp', 'mask.webp']) { const i = new Image(); i.src = base + 'media/' + f; }
    css(base);
    return v;
  }

  /* ---------------------------------------------------------------- sound, made on the moment (silent when sound is off) */
  function makeSound(opt) {
    const on = () => { try { return !!(opt && opt.on && opt.on()); } catch (e) { return false; } };
    const ctx = () => { try { return opt && opt.ctx && opt.ctx(); } catch (e) { return null; } };
    const live = () => { const ac = on() && ctx(); return ac && ac.state !== 'closed' ? ac : null; };
    function noise(ac, t) { const b = ac.createBuffer(1, Math.max(1, ac.sampleRate * t | 0), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s; }
    function env(ac, g, at, a, hold, rel) { const n = ac.createGain(), t = ac.currentTime + at; n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(g, t + a); n.gain.setValueAtTime(g, t + a + hold); n.gain.exponentialRampToValueAtTime(.0001, t + a + hold + rel); n.connect(ac.destination); return n; }
    return {
      rise() { const ac = live(); if (!ac) return; const s = noise(ac, 1.1), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(380, ac.currentTime); f.frequency.exponentialRampToValueAtTime(1500, ac.currentTime + .95); s.connect(f).connect(env(ac, .045, 0, .35, .2, .5)); s.start(); s.stop(ac.currentTime + 1.1); },
      doors() { const ac = live(); if (!ac) return; const t = ac.currentTime;
        const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(82, t); o.frequency.exponentialRampToValueAtTime(46, t + .4); o.connect(env(ac, .16, 0, .008, .03, .45)); o.start(t); o.stop(t + .55);
        const k = noise(ac, .25), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; k.connect(lp).connect(env(ac, .07, 0, .004, .02, .2)); k.start(t);
        const c = ac.createOscillator(), bp = ac.createBiquadFilter(); c.type = 'sawtooth'; c.frequency.setValueAtTime(150, t + .12); c.frequency.linearRampToValueAtTime(118, t + .9); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 6; c.connect(bp).connect(env(ac, .018, .12, .15, .35, .35)); c.start(t + .12); c.stop(t + 1.1);
        const h = noise(ac, 1.6), hp = ac.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2400; hp.Q.value = .5; h.connect(hp).connect(env(ac, .02, .35, .5, .2, .6)); h.start(t + .35); },
      chime() { const ac = live(); if (!ac) return; for (const [f, g, at] of [[1760, .022, 0], [2637, .014, .03], [3520, .007, .06]]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(env(ac, g, at, .006, .02, 1.3)); o.start(ac.currentTime + at); o.stop(ac.currentTime + at + 1.5); } },
      seal() { const ac = live(); if (!ac) return; for (const [f, g, at] of [[1175, .03, 0], [1760, .018, .05]]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(env(ac, g, at, .004, .02, .55)); o.start(ac.currentTime + at); o.stop(ac.currentTime + at + .7); } },
      crack() { const ac = live(); if (!ac) return; const t = ac.currentTime, k = noise(ac, .18), hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800; k.connect(hp).connect(env(ac, .06, 0, .002, .02, .14)); k.start(t); const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(90, t + .2); o.connect(env(ac, .05, 0, .004, .02, .22)); o.start(t); o.stop(t + .3); },
      ajar() { const ac = live(); if (!ac) return; const t = ac.currentTime, c = ac.createOscillator(), bp = ac.createBiquadFilter(); c.type = 'sawtooth'; c.frequency.setValueAtTime(130, t); c.frequency.linearRampToValueAtTime(104, t + 1.1); bp.type = 'bandpass'; bp.frequency.value = 820; bp.Q.value = 6; c.connect(bp).connect(env(ac, .014, 0, .2, .5, .4)); c.start(t); c.stop(t + 1.3);
        const h = noise(ac, 1.4), hp = ac.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2600; hp.Q.value = .5; h.connect(hp).connect(env(ac, .014, .3, .5, .2, .5)); h.start(t + .3); },
      pick() { const ac = live(); if (!ac) return; const o = ac.createOscillator(), t = ac.currentTime; o.type = 'triangle'; o.frequency.setValueAtTime(392, t); o.connect(env(ac, .04, 0, .004, .01, .5)); o.start(t); o.stop(t + .6); }
    };
  }

  /* ---------------------------------------------------------------- the eye openings, drawn (viewBox 900 x 1600 = the film's own frame) */
  const EY = 860, EX = [238, 662], HY = 880;      /* HY: the dais in the film's first frame, at 55% of its height */
  const ALMOND = 'M-200,-16 C-150,-122 112,-124 198,4 C150,114 -118,120 -200,-16Z';
  function eyeSvg(base) {
    /* the hall itself (the film's own first frame, whole, in its own 9:16 frame) is seen through the two eye openings of the gold mask */
    const rim = (k) => `<g class="ahh-eye ahh-rim" data-k="${k}" transform="translate(${EX[k]},${EY})"><g${k ? ' transform="scale(-1,1)"' : ''}><path d="${ALMOND}" fill="none" stroke="#e0c17f" stroke-width="16" opacity=".35" filter="url(#ahh-glowf)"/><path d="${ALMOND}" fill="none" stroke="url(#ahh-gilt)" stroke-width="9"/><path d="${ALMOND}" fill="none" stroke="#2a1f12" stroke-width="2" opacity=".8"/></g></g>`;
    return `<svg viewBox="0 0 900 1600" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <radialGradient id="ahh-lit" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe2a8" stop-opacity=".5"/><stop offset="1" stop-color="#ffe2a8" stop-opacity="0"/></radialGradient>
        <linearGradient id="ahh-gilt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5dfac"/><stop offset=".45" stop-color="#caaa67"/><stop offset=".7" stop-color="#8a6a32"/><stop offset="1" stop-color="#e0c17f"/></linearGradient>
        <filter id="ahh-glowf" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>
        <clipPath id="ahh-cl0"><rect x="-2000" y="-2000" width="2450" height="5600"/></clipPath><clipPath id="ahh-cl1"><rect x="450" y="-2000" width="2450" height="5600"/></clipPath>
        <filter id="ahh-blur"><feGaussianBlur stdDeviation="2.4"/></filter>
        <mask id="ahh-holes" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="4900" height="5600">
          <rect x="-2000" y="-2000" width="4900" height="5600" fill="#fff"/>
          <g class="ahh-eye" data-k="0" transform="translate(${EX[0]},${EY})"><path d="${ALMOND}" fill="#000"/></g>
          <g class="ahh-eye" data-k="1" transform="translate(${EX[1]},${EY})"><path d="${ALMOND}" transform="scale(-1,1)" fill="#000"/></g>
        </mask>
      </defs>
      <g clip-path="url(#ahh-cl0)"><image class="ahh-hallimg" data-k="0" href="${base}media/address-first.jpg?v=5a920836" x="0" y="0" width="900" height="1600" preserveAspectRatio="xMidYMid slice"/></g>
      <g clip-path="url(#ahh-cl1)"><image class="ahh-hallimg" data-k="1" href="${base}media/address-first.jpg?v=5a920836" x="0" y="0" width="900" height="1600" preserveAspectRatio="xMidYMid slice"/></g>
      <g class="ahh-lit"><ellipse cx="${EX[0]}" cy="${EY}" rx="330" ry="230" fill="url(#ahh-lit)" style="mix-blend-mode:screen"/><ellipse cx="${EX[1]}" cy="${EY}" rx="330" ry="230" fill="url(#ahh-lit)" style="mix-blend-mode:screen"/></g>
      <g mask="url(#ahh-holes)">
        <rect x="-2000" y="-2000" width="4900" height="5600" fill="#050506"/>
        <image class="ahh-gold" href="${base}media/mask.webp?v=0347188b" x="-898" y="-778" width="2745" height="2172" opacity=".62" filter="url(#ahh-blur)"/>
      </g>
      ${rim(0)}${rim(1)}
    </svg>`;
  }

  /* ---------------------------------------------------------------- one run */
  async function run(host, opts = {}) {
    const base = opts.base || BASE, calm = !!opts.calm, snd = makeSound(opts.sound), muted = () => { try { return !!(opts.muted && opts.muted()); } catch (e) { return false; } };
    log.length = 0; const note = (e, x = {}) => log.push(Object.assign({ e, at: Math.round(performance.now()) }, x));
    await css(base);
    const root = el(`<div class="ahh${calm ? ' calm' : ''}${opts.worn ? ' worn' : ''}" data-score="none" role="region" aria-label="The Great Hall">
      <div class="ahh-veil"></div><img class="ahh-back" alt="">
      <div class="ahh-box"><img class="ahh-first" alt="The Great Hall, full of masked guests, Belladonna on the dais" src="${base}media/address-first.jpg?v=5a920836"><img class="ahh-last" alt="The whole Court, Belladonna on the dais" src="${base}media/address-last.jpg?v=fe7132be"><button class="ahh-hit" aria-label="Pause the film" tabindex="-1" hidden></button><div class="ahh-held" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg></div></div>
      <div class="ahh-inv" aria-hidden="true"><div class="ahh-card"><img src="${base}media/card.webp?v=e76c364a" alt="" draggable="false"><img class="ahh-wax" src="${base}media/wax.webp?v=d3ad06ca" alt="" draggable="false"><div class="ahh-sheen"></div><div class="ahh-star"></div></div></div>
      <div class="ahh-bar" hidden><button class="ahh-pause" aria-label="Pause">${bars.on}</button><button class="ahh-skip">Skip</button></div>
      <p class="ahh-sr" aria-live="polite"></p></div>`);
    const q = s => root.querySelector(s), box = q('.ahh-box'), veil = q('.ahh-veil'), first = q('.ahh-first'), last = q('.ahh-last'), hit = q('.ahh-hit'), held = q('.ahh-held'),
      inv = q('.ahh-inv'), card = q('.ahh-card'), sheen = q('.ahh-sheen'), star = q('.ahh-star'), wax = q('.ahh-wax'), bar = q('.ahh-bar'), pauseB = q('.ahh-pause'), skipB = q('.ahh-skip'), sr = q('.ahh-sr');
    let dead = false, raf = 0, owed = 0; const offs = [];
    /* polish4: the hall's one raise is paid after the closing screen (or when the hall is left early), never over the answer */
    const spend = by => { try { const sp = opts.spice !== undefined ? opts.spice : window.ahSpice; if (by > 0 && sp && typeof sp.raise === 'function') { sp.raise(by); note('spice', { by }); } } catch (e) {} };
    const payOwed = () => { const by = owed; owed = 0; spend(by); };
    /* polish5: the normal road pays after the dance chapter's opening caption (The Court turns toward the floor) has come and gone, so the level-up burst never sits on it; 7 s at most, then it is paid anyway */
    const payAfterCaption = () => { const by = owed; owed = 0; if (!(by > 0)) return; const t0 = performance.now(); let seen = false; const tick = () => { const w = document.querySelector('.ahd-words'), on = !!(w && /Court turns toward the floor/.test(w.textContent || '')); if (on) seen = true; if ((seen && !on) || performance.now() - t0 > 7000) { spend(by); return; } setTimeout(tick, 100); }; setTimeout(tick, 0); };
    const on = (t, ev, f, o) => { t.addEventListener(ev, f, o); offs.push(() => t.removeEventListener(ev, f, o)); };
    host.appendChild(root);
    let keys = false; on(window, 'keydown', e => { if (/^(Tab|Enter| |Spacebar)$/.test(e.key)) keys = true; }, true); on(window, 'pointerdown', () => { keys = false; }, true);
    const say = t => { sr.textContent = t; };
    const backdrop = opts.backdrop;
    try { const b = q('.ahh-back'); if (!opts.worn && backdrop && backdrop.tagName === 'IMG' && backdrop.src) { b.src = backdrop.src; b.classList.add('on'); }
      else if (backdrop && backdrop.tagName === 'VIDEO' && backdrop.videoWidth) { const c = document.createElement('canvas'); c.width = 180; c.height = 320; c.getContext('2d').drawImage(backdrop, 0, 0, 180, 320); c.className = 'ahh-back on'; b.replaceWith(c); } } catch (e) {}
    const v = (opts.video && opts.video.tagName === 'VIDEO') ? opts.video : preload({ base });
    v.className = ''; v.removeAttribute('style'); v.playsInline = true; v.preload = 'auto'; if (!/address\.mp4/.test(v.currentSrc || v.src)) { v.src = base + 'media/address.mp4?v=d0f4dd57'; v.load(); }
    v.setAttribute('aria-label', 'Belladonna’s address to the Blind Court'); box.insertBefore(v, hit);
    try { v.pause(); if (v.currentTime > 0) v.currentTime = 0; } catch (e) {}
    try { await first.decode(); } catch (e) {}
    const cleanup = () => { dead = true; cancelAnimationFrame(raf); offs.forEach(f => f()); try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} root.remove(); };

    try {
      /* ---------------------------------------------------------- 1. the mask, the eye openings, the doors */
      const worn = !!opts.worn, backEl = q('.ahh-back');
      const noBack = () => { if (backEl) { backEl.style.transition = 'none'; backEl.classList.remove('on'); } };
      if (worn) {
        /* her road's own film has just ended inside the hall with the mask on: no second mask, no doors. The last frame dissolves into the address. */
        note('worn');
        await frames(2); first.classList.add('on'); await sleep(calm ? 0 : 1000); if (dead) return null;
        veil.remove(); box.style.background = '#08090b';
      } else {
      const eyes = el(`<div class="ahh-eyes">${eyeSvg(base)}<button class="ahh-push" aria-label="Push the doors" style="pointer-events:none"></button></div>`); box.appendChild(eyes);
      const sayIt = el('<div class="ahh-say"><h2>Push the doors.</h2></div>');
      let armed = false; const pushB = eyes.querySelector('.ahh-push'), pushed = new Promise(r => { pushB.onclick = () => { if (armed) r(); }; });
      const G = [...eyes.querySelectorAll('.ahh-eye')], himg = [...eyes.querySelectorAll('.ahh-hallimg')], gold = eyes.querySelector('.ahh-gold'), lit = eyes.querySelector('.ahh-lit'), rims = [...eyes.querySelectorAll('.ahh-rim')], svg = eyes.querySelector('svg');
      const setEyes = (w, fade) => { for (const g of G) { const k = +g.dataset.k, x = EX[k] + (450 - EX[k]) * clamp(w * 1.4, 0, 1), s = 1 + w * w * 9; g.setAttribute('transform', `translate(${x},${EY}) scale(${s})`); }
        for (const im of himg) { const k = +im.dataset.k, u = ease(clamp(w / .2, 0, 1)), S = .86 + .14 * u, px = EX[k] + (450 - EX[k]) * u, py = EY + (HY - EY) * u; im.setAttribute('transform', `translate(${(px - S * 450).toFixed(2)},${(py - S * HY).toFixed(2)}) scale(${S.toFixed(4)})`); }   /* each eye sees the dais, straight ahead; the two pictures become the one film frame as the openings widen */
        lit.style.opacity = (1 - fade).toFixed(3); rims.forEach(r => r.style.opacity = 1 - clamp(fade * 1.6, 0, 1)); gold.setAttribute('opacity', (.62 * (1 - fade)).toFixed(3)); };
      box.classList.add('dark'); setEyes(0, 0);
      let off3 = null, h3 = null;
      if (!calm && typeof window.ahMask === 'function') {
        const h = el('<div style="position:absolute;inset:0;z-index:6;opacity:0;transition:opacity .2s"></div>'); root.appendChild(h); let m = null;
        try {
          m = window.ahMask(h, { backdrop, calm, sound: opts.sound, three: opts.three, autoRaise: 900, label: 'Raise the mask' });
          const ok = await Promise.race([m.ready, sleep(3500).then(() => false)]);
          if (ok) { await frames(3); h.style.opacity = 1; note('mask3d'); h3 = h; off3 = () => { try { m.destroy(); } catch (e) {} h.remove(); };
            /* the eye openings pass her and darkness closes in: the room behind her goes first, and the look-through comes up out of that darkness */
            const dk = h.querySelector('.ahm-dark'), bk = h.querySelector('.ahm-back'); let fin = false;
            const watch = () => { if (fin || dead) return; try { const st = m._st; if (st && st.raise >= .9 && bk) bk.style.display = 'none';
              if (dk && +dk.style.opacity >= .3) { fin = true; noBack(); eyes.classList.add('on'); h.style.transition = 'opacity .6s'; h.style.opacity = 0; note('look-through'); return; } } catch (e) {} requestAnimationFrame(watch); };
            watch();
            await Promise.race([m.done, sleep(16000)]); fin = true; }
          else { try { m.destroy(); } catch (e) {} h.remove(); }
        } catch (e) { try { m && m.destroy(); } catch (_) {} h.remove(); off3 = null; }
      }
      if (dead) return null;
      noBack();
      if (off3) {
        /* the 3D mask ends on its eye openings, then black: the eyes are already there under that black, and it lifts off them (no room backdrop, no gap) */
        if (!eyes.classList.contains('on')) { eyes.style.transition = 'none'; eyes.classList.add('on'); await frames(2); }
        h3.style.transition = 'opacity .5s'; h3.style.opacity = 0; await sleep(650); off3(); off3 = null; note('eyes', { via: '3d' });
      } else {
        /* the flat rise: the mask comes up from her hands to her eyes, then the eye openings pass her */
        const img = el(`<img class="ahh-rise" alt="The gold sunburst mask" src="${base}media/mask.webp?v=0347188b">`);
        const W = box.clientWidth, H = box.clientHeight, IW = W * 3.063;
        const at = (w, cx, cy) => { const k = w / IW; return `translate(${cx - 442 / 900 * w}px,${cy - 537 / 712 * w * 712 / 900}px) scale(${k})`; };
        img.style.width = IW + 'px'; img.style.opacity = '0'; img.style.transform = at(W * .86, W * .5, H * 1.02);   /* set before the first paint, so no piece of it shows at the edge */
        box.appendChild(img);
        try { await img.decode(); } catch (e) {}
        if (calm) { img.remove(); eyes.style.transition = 'none'; eyes.classList.add('on'); }
        else {
          snd.rise();
          const a = img.animate([{ transform: at(W * .86, W * .5, H * 1.02), opacity: 0 }, { transform: at(W * .92, W * .5, H * .52), opacity: 1, offset: .55 }, { transform: at(W * .96, W * .5, H * EY / 1600), opacity: 1 }],
            { duration: 1500, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
          await a.finished.catch(() => {}); if (dead) return null; await sleep(260);
          const b2 = img.animate([{ transform: at(W * .96, W * .5, H * EY / 1600) }, { transform: at(IW, W * .5, H * EY / 1600) }], { duration: 900, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
          setTimeout(() => eyes.classList.add('on'), 520);
          await b2.finished.catch(() => {}); img.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: 'forwards' }).finished.then(() => img.remove()).catch(() => img.remove());
        }
        note('eyes', { via: 'flat' });
      }
      await sleep(calm ? 0 : 350); if (dead) return null;
      box.appendChild(sayIt); say('Push the doors.');
      await sleep(calm ? 0 : 900); armed = true; pushB.style.pointerEvents = '';     /* a touch before the words are on the screen pushes nothing */
      if (pushB.isConnected) pushB.focus({ preventScroll: true });
      await pushed;
      note('push'); sayIt.classList.add('gone'); pushB.remove(); navigator.vibrate?.(14); snd.doors();
      /* the doors give: a press, then the openings widen until the hall fills the screen */
      v.muted = muted(); try { if (v.currentTime > 0) v.currentTime = 0; } catch (e) {}
      const T1 = calm ? 1 : 900, T2 = calm ? 260 : 1500, t0 = performance.now();
      await new Promise(r => { const f = () => { if (dead) return r(); const e = performance.now() - t0, a = clamp(e / T1, 0, 1), b = clamp((e - T1 * .7) / T2, 0, 1);
          if (!calm) svg.style.transform = `scale(${(1 + .035 * Math.sin(Math.PI * a)).toFixed(4)})`;
          calm ? (eyes.style.opacity = String(1 - b)) : setEyes(ease(b), ease(clamp(b * 1.25, 0, 1)));
          if (b < 1) raf = requestAnimationFrame(f); else r(); }; f(); });
      first.classList.add('on'); eyes.remove(); sayIt.remove(); box.classList.remove('dark'); veil.classList.add('off'); setTimeout(() => veil.remove(), 700);
      if (dead) return null;
      }

      /* ---------------------------------------------------------- 2. the address */
      let paused = false, ended = false, started = false, refused = false, risen = false, glinted = false, faving = false, favDone = false, favEl = null, favSkip = null;
      const showHeld = y => { held.hidden = !y; pauseB.innerHTML = y ? bars.off : bars.on; pauseB.setAttribute('aria-label', y ? 'Play' : 'Pause'); hit.setAttribute('aria-label', y ? 'Play the film' : 'Pause the film'); };
      const hold = (y) => { if (ended || faving) return; paused = y; showHeld(y); if (y) { v.pause(); cardAt(v.currentTime); } else { v.muted = muted(); v.play().catch(() => { v.muted = true; v.play().catch(() => { paused = true; showHeld(true); }); }); } note(y ? 'pause' : 'play', { t: +v.currentTime.toFixed(3) }); };
      const flip = () => hold(!paused);
      let finishFilm; const filmDone = new Promise(r => finishFilm = r);
      const stop = (why) => { if (ended) return; ended = true; faving = false; if (favEl) { favEl.remove(); favEl = null; } try { v.pause(); } catch (e) {} note('film-end', { why, t: +v.currentTime.toFixed(3) }); finishFilm(why); };
      on(pauseB, 'click', e => { if (e.detail) pauseB.blur(); flip(); }); on(hit, 'click', flip);
      on(skipB, 'click', () => { if (faving) { note('skip-favors'); if (favSkip) favSkip(); return; } note('skip', { t: +v.currentTime.toFixed(3) }); stop('skip'); });      /* C-hall F20: on the favors hold, Skip goes to Go on (the rule is still read, the film still resumes) */
      on(window, 'keydown', e => { if (e.code === 'Space' && !ended && started && !faving && e.target.tagName !== 'BUTTON') { e.preventDefault(); flip(); } });
      on(document, 'visibilitychange', () => { if (document.hidden && !ended && started && !faving) hold(true); });
      on(v, 'ended', () => stop('ended'));
      on(v, 'error', () => stop('error'));
      /* the invitation: read from the film's own clock every frame */
      let touching = false; const armed = new Set();
      const tilt = e => { const r = inv.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width - .5, -.5, .5), y = clamp((e.clientY - r.top) / r.height - .5, -.5, .5); card.style.setProperty('--ty', (x * 30).toFixed(1) + 'deg'); card.style.setProperty('--tx', (-y * 26).toFixed(1) + 'deg'); };
      on(inv, 'dragstart', e => e.preventDefault()); on(inv, 'pointerdown', e => { e.preventDefault(); touching = true; inv.classList.add('touch'); try { inv.setPointerCapture(e.pointerId); } catch (_) {} tilt(e); note('card-touch'); });
      on(inv, 'pointermove', e => { if (touching || e.pointerType === 'mouse') tilt(e); });
      const let_go = () => { touching = false; inv.classList.remove('touch'); card.style.setProperty('--tx', '0deg'); card.style.setProperty('--ty', '0deg'); };
      on(inv, 'pointerup', let_go); on(inv, 'pointercancel', let_go); on(inv, 'pointerleave', e => { if (e.pointerType === 'mouse' && !touching) let_go(); });
      const fit = () => { const rh = root.clientHeight, bh = box.clientHeight, band = rh - bh; root.classList.toggle('tight', rh <= 700);
        const vis = clamp(band + 56, 110, 230), H = vis / .88; inv.style.width = Math.round(H * 844 / 1183) + 'px'; };
      fit(); on(window, 'resize', fit);
      const cardAt = t => {
        if (ended || t < CUE.look - .05 || t > CUE.down + 1) { if (inv.classList.contains('on')) { inv.classList.remove('on'); let_go(); } return; }
        const up = calm ? (t >= CUE.look ? 1 : 0) : ease(clamp((t - CUE.look) / .9, 0, 1)), down = calm ? (t >= CUE.down + .5 ? 1 : 0) : ease(clamp((t - CUE.down) / .9, 0, 1)), s = up * (1 - down);
        const ins = t >= CUE.insert && t < CUE.insertEnd;      /* the film's own envelope close-up fills the screen: her card steps back while it is there */
        if (!inv.classList.contains('on') && s > 0) { inv.classList.add('on'); if (!risen) { risen = true; note('rise', { t: +t.toFixed(3), word: CUE.look }); say('Your invitation, seal up.'); } }
        inv.style.transform = `translateX(-50%) translateY(${((1 - s) * 112).toFixed(2)}%)`; inv.style.opacity = calm ? String(ins ? 0 : s) : (ins ? '0' : '1');
        const g = (t - CUE.insertEnd) / 1.0;     /* the light catches her seal as the film's own insert lets go of "That's your key." */
        if (g >= 0 && !glinted) { glinted = true; note('glint', { t: +t.toFixed(3), word: CUE.key, after: CUE.insertEnd }); snd.chime(); }
        if (g >= 0 && g <= 1) { const bump = Math.sin(Math.PI * clamp(g, 0, 1));
          sheen.style.opacity = calm ? '0' : '1'; sheen.style.backgroundPosition = `${(150 - 200 * g).toFixed(1)}% 0`;
          wax.style.filter = `brightness(${(1 + .75 * bump).toFixed(3)}) drop-shadow(0 0 ${(10 * bump).toFixed(1)}px rgba(255,214,150,${(.8 * bump).toFixed(2)}))`;
          star.style.opacity = (calm ? .6 * bump : bump).toFixed(3); star.style.transform = `scale(${calm ? 1 : (.3 + bump).toFixed(3)}) rotate(${calm ? 0 : (g * 40).toFixed(1)}deg)`; }
        else { sheen.style.opacity = '0'; wax.style.filter = ''; star.style.opacity = '0'; }
      };
      /* THE FAVORS, EXPLAINED: the one place the speech is held. On the cutaway to the listening couple the film stops (dimmed) and three beats build on one screen. */
      const stakeN = (() => { const n = window.ahNight && Math.round(+window.ahNight.stakes); return n >= 1 && n <= 4 ? n : 3; })();
      const mark = (lit, i) => `<svg class="ahh-x${lit ? ' lit' : ''}" style="--i:${i}" viewBox="0 0 20 20" aria-hidden="true"><path pathLength="1" d="M3 3L17 17"/><path pathLength="1" d="M17 3L3 17"/></svg>`;
      const row = (cls, name, lit, cover) => `<div class="ahh-frow ${cls}"><span class="ahh-rl">${name}</span><span class="ahh-xs">${[0, 1, 2, 3].map(i => mark(i < lit, i)).join('')}</span>${cover ? `<span class="ahh-wcover"><img src="${base}media/wax.webp?v=d3ad06ca" alt="" draggable="false"></span>` : ''}</div>`;
      const coinFace = (inner) => `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="ahh-cg" cx="38%" cy="32%" r="80%"><stop offset="0" stop-color="#f5dfac"/><stop offset=".5" stop-color="#caaa67"/><stop offset="1" stop-color="#7a5a28"/></radialGradient></defs><circle cx="50" cy="50" r="47" fill="url(#ahh-cg)"/><circle cx="50" cy="50" r="40" fill="none" stroke="#2a1f12" stroke-opacity=".55" stroke-width="1.6"/><circle cx="50" cy="50" r="43.5" fill="none" stroke="#fff3d0" stroke-opacity=".5" stroke-width="1"/>${inner}</svg>`;
      const startFav = async (mt) => {
        if (favDone || faving || ended || dead) return; faving = true; favDone = true;
        try { v.pause(); } catch (e) {}
        const frozen = v.currentTime; note('favors', { t: +frozen.toFixed(3), mt: mt != null ? +(+mt).toFixed(3) : null });
        pauseB.hidden = true; hit.hidden = true; held.hidden = true;
        const fav = favEl = el(`<div class="ahh-fav" data-b="0" role="group" aria-label="How the favors work">
          <button class="ahh-ftap" aria-label="Next" tabindex="-1"></button>
          <div class="ahh-fin">
            <div class="ahh-art">
              <div class="ahh-doorwrap"><svg class="ahh-door" viewBox="0 0 80 100" aria-hidden="true"><defs><linearGradient id="ahh-dl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset=".6" stop-color="#ffd58a"/><stop offset="1" stop-color="#e0a24f"/></linearGradient></defs>
                <path class="ahh-dspill" d="M14 98 L66 98 L96 118 L-16 118Z" fill="#ffd58a" opacity=".0"/>
                <path d="M14 98V40Q14 10 40 8Q66 10 66 40V98Z" fill="url(#ahh-dl)"/>
                <g class="ahh-dleaf"><path d="M14 98V40Q14 10 40 8Q66 10 66 40V98Z" fill="#1a1210" stroke="#3a3029" stroke-width="1"/><path d="M24 90V44Q24 22 40 19Q56 22 56 44V90Z" fill="none" stroke="rgba(224,193,127,.35)" stroke-width="1.2"/><circle cx="58" cy="60" r="2.6" fill="none" stroke="#caaa67" stroke-width="1.4"/></g>
                <path d="M11 98V40Q11 6 40 4Q69 6 69 40V98" fill="none" stroke="#caaa67" stroke-width="2.2"/></svg></div>
              <div class="ahh-coinwrap"><div class="ahh-coin"><div class="ahh-cf">${coinFace('<path d="M50 30 L58 50 L50 70 L42 50Z" fill="none" stroke="#2a1f12" stroke-opacity=".6" stroke-width="2"/>')}</div><div class="ahh-cb">${coinFace('<path d="M32 32L68 68M68 32L32 68" stroke="#2a1f12" stroke-opacity=".7" stroke-width="7" stroke-linecap="round"/><path d="M32 32L68 68M68 32L32 68" stroke="#fff3d0" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>')}</div></div></div>
              <div class="ahh-frows">${row('ahh-fa', 'Yours', stakeN, false)}${row('ahh-fb', 'Theirs', stakeN, true)}</div>
            </div>
            <div class="ahh-ft">${FAV.map((l, i) => `<p class="ahh-fl" data-n="${i + 1}"><span>${l[0]}</span> <em>${l[1]}</em></p>`).join('')}</div>
            <div class="ahh-fdots" aria-hidden="true"><i></i><i></i><i></i></div>
            <button class="ahh-go" hidden>Go on</button>
          </div></div>`);
        root.appendChild(fav); void fav.offsetWidth; fav.classList.add('on');
        const tapB = fav.querySelector('.ahh-ftap'), goB = fav.querySelector('.ahh-go'), art = fav.querySelector('.ahh-art');
        let hurry = null; const wait = ms => new Promise(r => { const t = setTimeout(r, ms); hurry = () => { clearTimeout(t); r(); }; });
        tapB.onclick = () => hurry && hurry();
        let jump = false; favSkip = () => { if (!goB.hidden) { goB.click(); return; } jump = true; hurry && hurry(); };
        let at = Infinity; const GUARD = 1200;      /* FAVORS-READABLE: a beat can be moved on by touch or key only once it has been up GUARD ms (Skip, if present, goes through hurry itself) */
        on(window, 'keydown', e => { if (faving && goB.hidden && /^(Enter| |ArrowRight)$/.test(e.key) && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (performance.now() - at >= GUARD) hurry && hurry(); } });
        await sleep(calm ? 0 : 550);
        /* FAVORS-READABLE: the time each beat stays = its reading floor, 3 s + 0.3 s per word (both halves of the line); the timer is the only way a reader who never taps gets on */
        const FLOOR = FAV.map(l => 3 + .3 * l.join(' ').trim().split(/\s+/).length), beats = FLOOR.map(f => Math.round(f * 1000));
        tapB.onclick = () => { if (performance.now() - at >= GUARD) hurry && hurry(); };
        for (let b = 1; b <= 3; b++) {
          if (ended || dead) return;
          if (jump && b < 3) continue;
          fav.dataset.b = b; note('fav-beat', { b, t: +frozen.toFixed(3) }); say(FAV[b - 1].join(' '));
          at = performance.now(); note('fav-floor', { b, floor: +FLOOR[b - 1].toFixed(2) });
          if (b === 1) snd.seal();
          if (b === 2) setTimeout(() => { if (!ended) snd.pick(); }, 700);
          if (b === 3) { setTimeout(() => { if (!ended) snd.crack(); }, 100); setTimeout(() => { if (!ended) snd.ajar(); }, 900); }
          if (!jump) await wait(beats[b - 1]);
        }
        if (ended || dead) return;
        tapB.hidden = true; goB.hidden = false; fav.classList.add('ready'); note('fav-ready', { after: +((performance.now() - at) / 1000).toFixed(2) }); if (keys) goB.focus({ preventScroll: true });
        await Promise.race([new Promise(r => { goB.onclick = r; }), filmDone]);
        if (ended || dead) return;
        note('favors-go', { t: +v.currentTime.toFixed(3), held: +frozen.toFixed(3) }); snd.pick();
        fav.classList.remove('on'); await sleep(calm ? 0 : 480); if (ended || dead) return;
        fav.remove(); favEl = null; faving = false; pauseB.hidden = false; hit.hidden = false;
        hold(false);                                     /* the film goes on from the exact frame it was held on */
      };
      const watch = () => { if (!v.requestVideoFrameCallback) return; const f = (now, md) => { if (dead || ended || favDone) return; if (md.mediaTime > CUE.hold + 1.5) return;        /* the film was moved past it: nothing to hold */
        if (md.mediaTime >= CUE.hold) { try { v.pause(); } catch (e) {} startFav(md.mediaTime); } else v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f); };
      const tick = () => { if (dead) return; stat.ticks++; if (!ended) { const m = muted(); if (v.muted !== m && !refused) v.muted = m; if (!faving) cardAt(v.currentTime); if (!favDone && !v.paused && v.currentTime >= CUE.hold + .12 && v.currentTime < CUE.hold + 1.5) startFav(null); if (v.duration && v.currentTime >= v.duration - .04 && !v.paused) stop('ended');  /* a timer for each cue too, so a busy frame cannot make the word wait */ if (!v.paused) for (const c of [CUE.look, CUE.insertEnd, CUE.insert]) { const d = c - v.currentTime; if (d > 0 && d < .25 && !armed.has(c)) { armed.add(c); setTimeout(() => { if (!dead && !ended) cardAt(v.currentTime); }, d * 1000 + 5); } } } raf = requestAnimationFrame(tick); };
      /* start: as play() does it. Shown once a frame is drawn; refused with sound, it plays silent; refused again, it waits under the play sign */
      const drawn = new Promise(r => { let d = 0; const ok = () => { if (!d) { d = 1; r(true); } }; if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => requestAnimationFrame(ok)); else v.addEventListener('timeupdate', ok, { once: true }); window.AHB ? AHB.stall(v, root, r) : setTimeout(() => r(false), 9000); });
      v.muted = muted();
      try { const pp = v.play(); if (pp && pp.catch) pp.catch(() => {}); await Promise.race([pp, drawn.then(() => {})]); } catch (e) { v.muted = true; refused = !muted(); try { const p2 = v.play(); if (p2 && p2.catch) p2.catch(() => {}); await Promise.race([p2, drawn.then(() => {})]); } catch (_) { if (!(v.error || (_ && _.name === 'NotSupportedError'))) paused = true; } }
      bar.hidden = false; hit.hidden = false; started = true; showHeld(paused); tick(); watch();
      if (paused) { note('refused'); drawn.then(() => {}); if (window.AHB) AHB.tapPlay(v, () => { paused = false; showHeld(false); v.muted = muted(); }); }
      const ok = paused ? true : await Promise.race([drawn, filmDone.then(() => true)]);
      if (refused) { /* sound was refused by the phone: the first touch anywhere brings it back */ const back = () => { refused = false; v.muted = muted(); }; on(root, 'pointerdown', back, { once: true }); }
      if (!ok && !ended) stop('stalled');
      if (!ended) { v.classList.add('on'); first.classList.remove('on'); note('film', { t: +v.currentTime.toFixed(3) }); }
      const why = await filmDone;
      if (why === 'stalled' && window.AHB && AHB.hallWords) { bar.hidden = true; hit.hidden = true; held.hidden = true; inv.classList.remove('on'); note('words', { why }); try { await last.decode(); } catch (e) {} last.classList.add('on'); v.classList.remove('on'); first.classList.remove('on'); await AHB.hallWords(root); }
      /* ---------------------------------------------------------- 3. the hook, on the held last picture */
      bar.hidden = true; hit.hidden = true; held.hidden = true; inv.classList.remove('on');
      if (why !== 'ended' || v.currentTime < CUE.end - .3) { try { await last.decode(); } catch (e) {} }
      last.classList.add('on'); v.classList.remove('on'); first.classList.remove('on'); const warm = el('<div class="ahh-warm"></div>'); box.appendChild(warm);
      root.removeAttribute('data-score');                         /* the final chord: the score may come back for the first dance */
      if (why === 'ended' && !calm) await sleep(350);
      say('And yours?');
      const AC = window.ahChoice, mkHook = inner => { const hk = el(`<div class="ahh-hook"><button class="ahh-tap" tabindex="-1" aria-hidden="true"></button><h2 class="ahh-in">And yours?</h2>${inner}</div>`); root.appendChild(hk); return hk; };
      let i = -1, hook;
      if (AC && typeof AC.ask === 'function') {
        /* C-hall F3: the choice system's own picture cards, over the held last picture; the picked card grows into it */
        const k = await AC.ask({ line: 'And yours?', bg: base + 'media/address-last.jpg?v=fe7132be', cards: LINES.map((l, n) => ({ key: n, label: l, sub: SUBS[n], pic: base + PICS[n][0], pos: PICS[n][1] })), into: { mount: root, calm, sound: opts.sound } });
        i = typeof k === 'number' ? k : -1; if (i < 0 || dead) return null;
        for (let w = 0; AC.active && w < 40; w++) await sleep(50);
        hook = mkHook(`<p class="ahh-picked ahh-in">${LINES[i]}</p>`);
        /* polish5: the flame on the pick. heat.js lights the hall flame when a hall line gets class "pick"; the picture cards never made that class, so the flame was lost. The answer line now takes it (once, after layout), with its index in data-i. */
        { const pk = hook.querySelector(".ahh-picked"); if (pk) { pk.dataset.i = i; setTimeout(() => { if (!dead && pk.isConnected) pk.classList.add("pick"); }, 160); } }
      } else {
        hook = mkHook(`<div class="ahh-lines">${LINES.map((l, n) => `<button class="ahh-line ahh-in ahh-in${n + 2}">${l}</button>`).join('')}</div>`);
        const lines = [...hook.querySelectorAll('.ahh-line')]; if (keys) lines[0].focus({ preventScroll: true });
        i = await new Promise(r => lines.forEach((b, n) => b.onclick = () => r(n)));
        snd.pick(); navigator.vibrate?.(10); hook.querySelector('.ahh-lines').classList.add('done'); lines.forEach((b, n) => { b.classList.add(n === i ? 'picked' : 'drop'); b.setAttribute('aria-disabled', 'true'); b.tabIndex = -1; });
      }
      note('eyes-choice', { i });
      owed = SPICE[i] || 0;      /* polish4: the raise is paid when the closing screen has been read (payOwed, below), so the level-up burst does not sit on the answer */
      const tap = hook.querySelector('.ahh-tap'); let hurry = null; tap.onclick = () => hurry && hurry();
      const rest = ms => new Promise(r => { const t = setTimeout(r, ms); hurry = () => { clearTimeout(t); r(); }; });
      await sleep(calm ? 0 : 420);
      const ans = el(`<p class="ahh-ans ahh-in">${ANSWERS[i]}</p>`); hook.appendChild(ans); say(ANSWERS[i]);
      await rest(calm ? 3200 : 4600);
      const close = el(`<p class="ahh-close ahh-in">${CLOSE}</p>`); hook.appendChild(close); say(CLOSE); warm.classList.add('go');
      await rest(calm ? 2600 : 3600);
      payAfterCaption();
      note('done', { eyes: i });
      if (!calm) { root.style.transition = 'opacity .5s'; root.style.opacity = '0'; await sleep(520); }
      return { eyes: i };
    } finally { payOwed(); cleanup(); }
  }

  window.ahHall = { run, preload, log, stat, cues: CUE, lines: LINES, answers: ANSWERS, close: CLOSE, base: BASE };
})();
