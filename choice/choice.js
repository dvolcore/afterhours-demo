/* After Hours: the choice system.  window.ahChoice

   ahChoice.ask({ line, cards:[{key,label,sub,pic,pos}], into })  ->  Promise<key>

     line   the words above the cards.  "\n" is a line break, *words* are set in gilt.
     cards  2 to 4.  key: what the promise returns.  label: the title on the card.  sub: one line in her voice.
            grade: 'night' lays a low-key warm grade over a daylight picture (inside the card and the frame it grows into).
            catch: 'x% y%' where the light catches at the held beat before the card flies (default 50% 40%);
            crack: true adds a thin hairline split of light there (the wax giving way).
            pic: a picture (url).  A whole 9:16 film frame is best: the card is a small 9:16 window on it, and when it is
            chosen the card grows into the frame and the next scene takes over from it.  Any other picture is used as a
            cover fill (pos = CSS object-position).  No pic: the gilt seal emblem on lacquer.
     into   optional.  An Element (where to mount; default #stage, else <body>) or an object
            { mount, bg, hold, dissolve, calm, sound, frame } (see below).  Everything except mount can also be passed
            on the top-level object.
     bg     a picture held behind the cards (a 9:16 film frame: it is placed like the page's own #film).
     sound  { on(): bool, ctx(): AudioContext|null }.  Default: the page's own `muted` and `ac` if it has them.
            No sound is made, and no AudioContext is created or resumed, while on() is false.
     calm   default: the page's own flag, matchMedia('(prefers-reduced-motion: reduce)').  Same cards, no movement.
     mark   optional Element (the page's #ui): an invisible .ask is kept in it while the choice is open, because the page's
            score reads '#ui .ask' as "a choice is on screen" and keeps the song of the place.
     hold   ms the finished transition stays opaque after the promise resolves (default 140); the caller starts its film
            in that window.  hold:true keeps it until ahChoice.release() is called (2.5 s at most).
     dissolve  ms of the fade-out that reveals what the caller started (default 560).

   The promise resolves at the moment the next thing should start: the chosen card has grown to fill the frame and the
   screen is covered.  After it resolves the overlay ignores touches, fades away by itself and removes itself.
   Another ask() while one is open ends the open one at once (its promise resolves null).

   ahChoice.register({ "<title>": { line?, cards:[...], bg? } })   and
   ahChoice.fromAsk(title, options, o, ctx)  ->  Promise<index>
       the bridge for a page whose own ask(title, ['A','B']) returns an index: a registered title gets its own pictures
       and lines, any other title gets the options as emblem cards.
   ahChoice.skin(root)   documented hook for the modules that draw their own .ahr-card* cards (see skin.css): returns
       nothing today, kept so a module can call it when it moves to ahChoice.ask().
   ahChoice.release(), ahChoice.cancel(), ahChoice.active (bool). */
(() => {
  if (window.ahChoice) return;
  const doc = document;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const REG = {};
  let cur = null;
  let lastInput = 'touch';
  addEventListener('keydown', () => lastInput = 'key', true);
  addEventListener('pointerdown', () => lastInput = 'pointer', true);

  const EMBLEM = (() => {
    try { const s = doc.currentScript && doc.currentScript.src; if (s) return new URL('media/emblem.svg', s).href; } catch (e) {}
    return 'choice/media/emblem.svg';
  })();

  const E = { out: 'cubic-bezier(.2,.8,.2,1)', io: 'cubic-bezier(.6,0,.25,1)', fly: 'cubic-bezier(.5,0,.1,1)' };
  const h = (tag, cls, attrs, kids) => {
    const e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) for (const k in attrs) { if (attrs[k] != null) e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(k => e.append(k));
    return e;
  };
  const txt = s => doc.createTextNode(s);

  /* "a *b c* d"  ->  nodes.  Words become spans so they can arrive one at a time. */
  function lineNodes(line) {
    const out = [], parts = String(line || '').split('\n');
    parts.forEach((p, li) => {
      if (li) out.push(h('br'));
      let em = false;
      p.split('*').forEach(seg => {
        seg.split(/\s+/).filter(Boolean).forEach((w, i, a) => {
          const sp = h('span', 'ahc-w' + (em ? ' ahc-em' : ''));
          sp.textContent = w.replace(/ /g, '\u00a0');
          out.push(sp, txt(' '));
        });
        em = !em;
      });
    });
    return out;
  }

  const defaultSound = () => {
    let own = null;
    return {
      on: () => !(typeof muted !== 'undefined' && muted === true),
      ctx: () => {
        try { if (typeof ac !== 'undefined' && ac) return ac; } catch (e) {}
        if (own) return own;
        if (lastInput === 'touch') return null;       /* never before a gesture */
        try { own = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
        return own;
      }
    };
  };

  function ask(o) {
    o = o || {};
    if (cur) cur.kill(null);
    const into = o.into;
    const io = (into && !(into instanceof Element)) ? into : {};
    const pick = k => o[k] !== undefined ? o[k] : io[k];
    const mount = (into instanceof Element ? into : io.mount) || o.mount || doc.querySelector('#stage') || doc.body;
    const calm = pick('calm') !== undefined ? !!pick('calm') : mq.matches;
    const snd = pick('sound') || defaultSound();
    const hold = pick('hold') === undefined ? 140 : pick('hold');
    const dissolve = pick('dissolve') === undefined ? 560 : pick('dissolve');
    const bg = pick('bg');
    const cards = (o.cards || []).slice(0, 4);
    if (!cards.length) return Promise.resolve(null);
    const n = cards.length, layout = n === 2 ? 'deal' : (n === 1 ? 'deal' : 'stack');

    const S = { done: false, busy: false, anims: [], timers: [], idle: [], key: null, hold: hold === true };
    const ctl = new AbortController(), sig = { signal: ctl.signal };
    let resolve;
    const promise = new Promise(r => resolve = r);

    /* ---------- sound: only while the flag is on ---------- */
    const ctx = () => { if (!snd.on()) return null; const c = snd.ctx && snd.ctx(); if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} } return c || null; };
    const tone = (f, t = .1, g = .05, type = 'sine', to = f, at = 0) => { const c = ctx(); if (!c) return; try {
      const os = c.createOscillator(), ga = c.createGain(), t0 = c.currentTime + at;
      os.type = type; os.frequency.setValueAtTime(f, t0); os.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + t);
      ga.gain.setValueAtTime(0, t0); ga.gain.linearRampToValueAtTime(g, t0 + .008); ga.gain.exponentialRampToValueAtTime(.0001, t0 + t);
      os.connect(ga).connect(c.destination); os.start(t0); os.stop(t0 + t + .02); } catch (e) {} };
    const hiss = (t = .2, g = .04, fc = 2400, type = 'bandpass', at = 0) => { const c = ctx(); if (!c) return; try {
      const t0 = c.currentTime + at, b = c.createBuffer(1, Math.ceil(c.sampleRate * t), c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
      const s = c.createBufferSource(), f = c.createBiquadFilter(), ga = c.createGain();
      s.buffer = b; f.type = type; f.frequency.value = fc; ga.gain.value = g; s.connect(f).connect(ga).connect(c.destination); s.start(t0); } catch (e) {} };
    const fx = {
      deal() { hiss(.2, .04, 2600, 'highpass'); },
      land() { tone(140, .18, .13, 'sine', 52); hiss(.05, .05, 1800); },
      press() { tone(880, .04, .02, 'triangle', 700); },
      pick() { tone(196, .26, .09, 'sine', 70); hiss(.34, .045, 1500); tone(1760, .5, .012, 'sine', 2300, .05); },
      fall() { hiss(.36, .035, 900, 'bandpass', .05); }
    };

    /* ---------- the DOM ---------- */
    const root = h('div', 'ahc' + (calm ? ' ahc-calm' : '') + ' ahc-' + layout, { role: 'group', 'aria-label': String(o.line || '').replace(/\*/g, '').replace(/\n/g, ' ') });
    root.dataset.n = n;
    const bgEl = bg ? h('div', 'ahc-frame ahc-bg', null, [Object.assign(h('img', null, { alt: '', draggable: 'false' }), { src: bg })]) : null;
    const shade = h('div', 'ahc-shade');
    const glow = h('div', 'ahc-glow');
    const line = h('h2', 'ahc-line'); lineNodes(o.line).forEach(x => line.append(x));
    const deck = h('div', 'ahc-deck');
    const fillImg = h('img', null, { alt: '', draggable: 'false' });
    const fillNight = h('span', 'ahc-night');
    const fill = h('div', 'ahc-frame ahc-fill', { 'aria-hidden': 'true' }, [fillImg, fillNight]);
    const ring = h('i', 'ahc-ring', { 'aria-hidden': 'true' });
    if (bgEl) root.append(bgEl);
    root.append(shade, glow, line, deck, fill, ring);

    const nodes = cards.map((c, i) => {
      const art = h('span', 'ahc-art');
      let src = c.pic;
      if (src) {
        const im = h('img', null, { alt: '', draggable: 'false' });
        im.src = src; if (c.pos) im.style.objectPosition = c.pos; art.append(im);
      } else {
        art.classList.add('ahc-nopic');
        const im = h('img', 'ahc-emb', { alt: '', draggable: 'false' }); im.src = EMBLEM; art.append(im);
      }
      if (c.grade === 'night') art.append(h('span', 'ahc-night'));
      const cp = String(c.catch || '50% 40%').split(/\s+/), cx0 = cp[0], cy0 = cp[1] || cp[0];
      const flash = h('span', 'ahc-flash'); flash.style.left = cx0; flash.style.top = cy0; art.append(flash);
      const crack = c.crack ? h('span', 'ahc-crack') : null; if (crack) { crack.style.left = cx0; crack.style.top = cy0; art.append(crack); }
      art.append(h('span', 'ahc-veil'), h('span', 'ahc-gloss'), h('span', 'ahc-glare'));
      const cap = h('span', 'ahc-cap', null, [Object.assign(h('b'), { textContent: c.label || '' }), h('u'), Object.assign(h('i'), { textContent: c.sub || '' })]);
      const body = h('span', 'ahc-body', null, [h('span', 'ahc-foil'), art, cap, h('span', 'ahc-sheen')]);
      const bob = h('span', 'ahc-bob', null, [body]);
      const btn = h('button', 'ahc-card', { type: 'button', 'data-key': c.key, 'aria-label': (c.aria || ((c.label || '') + (c.sub ? '. ' + c.sub : ''))) },
        [h('span', 'ahc-shadow'), bob]);
      const rot = layout === 'deal' && n === 2 ? (i ? 3 : -3) : 0;
      btn.style.setProperty('--r', rot + 'deg');
      deck.append(btn);
      return { c, i, btn, bob, body, art, cap, foil: body.firstChild, rot, sheen: body.lastChild, glare: art.lastChild, flash, crack, veil: art.querySelector('.ahc-veil'), shadow: btn.firstChild, img: art.querySelector('img') };
    });
    /* the picture the card turns into: the first card's, until a card is chosen */
    const setFill = nd => { fillImg.src = nd.c.pic || EMBLEM; fillImg.style.objectPosition = nd.c.pos || ''; fillImg.classList.toggle('ahc-emb', !nd.c.pic); fill.classList.toggle('ahc-graded', nd.c.grade === 'night'); };
    setFill(nodes[0]);
    mount.append(root);
    /* an invisible .ask in the mark element: the page's score reads '#ui .ask' as "a choice is on screen" (song of the place) */
    let marker = null; const mk = pick('mark');
    if (mk instanceof Element) { marker = h('div', 'ask', { hidden: '', 'aria-hidden': 'true' }); marker.style.display = 'none'; mk.append(marker); }
    /* if the page wipes the place the choice was asked in before an answer (a restart), the overlay goes with it */
    let wipe = null;
    if (marker) { wipe = new MutationObserver(() => { if (!S.done && !S.dead && !marker.isConnected) S.kill(null); }); wipe.observe(mk, { childList: true }); }
    /* a screen reader hears the question and the answers when they arrive */
    root.append(Object.assign(h('p', 'ahc-sr', { role: 'status' }), { textContent: String(o.line || '').replace(/\*/g, '').replace(/\n/g, ' ') + ' ' + cards.map(c => c.label).join(', or ') + '.' }));

    const A = (e, k, opt) => { const a = e.animate(k, Object.assign({ fill: 'both' }, opt)); S.anims.push(a); return a; };
    const later = (ms, fn) => { S.timers.push(setTimeout(fn, ms)); };

    /* ---------- finishing ---------- */
    function destroy() {
      if (S.dead) return; S.dead = true;
      ctl.abort(); if (wipe) wipe.disconnect();
      S.timers.forEach(clearTimeout); S.timers = [];
      S.anims.forEach(a => { try { a.cancel(); } catch (e) {} });
      S.anims = [];
      root.remove(); if (marker) marker.remove();
      if (cur === S) cur = null;
    }
    S.kill = v => { if (!S.done) { S.done = true; resolve(v); } destroy(); };
    S.release = () => { if (S.releaseFn) S.releaseFn(); };
    function handoff(key) {
      if (S.done) return;
      S.done = true;
      root.classList.add('ahc-through');
      resolve(key);
      const go = () => {
        if (S.dead) return;
        const a = A(root, [{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 240 : dissolve, easing: 'ease-out' });
        a.finished.then(destroy, destroy);
      };
      if (S.hold) { S.releaseFn = () => { S.releaseFn = null; go(); }; later(2500, () => S.releaseFn && S.releaseFn()); }
      else later(calm ? 0 : hold, go);
    }

    /* ---------- the entrance ---------- */
    function enter() {
      if (calm) {
        [bgEl, shade, glow, line, ...nodes.map(x => x.btn)].filter(Boolean).forEach((e, i) => A(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: i * 30 }));
        return;
      }
      if (bgEl) {
        A(bgEl, [{ opacity: 0 }, { opacity: 1 }], { duration: 520, easing: 'ease-out' });
        A(bgEl.firstChild, [{ transform: 'scale(1.02)' }, { transform: 'scale(1.07)' }], { duration: 24000, easing: 'linear' });
      }
      A(shade, [{ opacity: 0 }, { opacity: 1 }], { duration: 640, easing: 'ease-out' });
      A(glow, [{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 1500, delay: 500, easing: 'ease-out' });
      line.querySelectorAll('.ahc-w').forEach((w, i) => A(w, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 640, delay: 260 + i * 70, easing: E.out }));
      const H = root.clientHeight || 700;
      nodes.forEach((nd, i) => {
        const d0 = 900 + i * 260, dur = 880;
        if (layout === 'deal') {
          const sd = i ? 1 : -1, r = nd.rot;
          A(nd.btn, [
            { transform: `translate(${sd * -24}px,${H * .55}px) rotate(${sd * -17}deg) rotateX(32deg) scale(.84)`, opacity: 0, offset: 0, easing: 'cubic-bezier(.25,.7,.3,1)' },
            { opacity: 1, offset: .12 },
            { transform: `translate(0,9px) rotate(${r * .8}deg) rotateX(-4deg) scale(1.012)`, opacity: 1, offset: .62, easing: 'cubic-bezier(.3,.1,.4,1)' },
            { transform: `translate(0,-5px) rotate(${r * 1.04}deg) rotateX(1.5deg) scale(1)`, offset: .82, easing: 'ease-in-out' },
            { transform: `translate(0,0) rotate(${r}deg) rotateX(0) scale(1)`, opacity: 1, offset: 1 }], { duration: dur, delay: d0, fill: 'backwards' });
        } else {
          A(nd.btn, [
            { transform: `translateY(${H * .3}px) rotateX(24deg) scale(.94)`, opacity: 0, offset: 0, easing: 'cubic-bezier(.25,.7,.3,1)' },
            { opacity: 1, offset: .2 },
            { transform: 'translateY(-4px) rotateX(-2deg) scale(1.005)', opacity: 1, offset: .68, easing: 'ease-out' },
            { transform: 'none', opacity: 1, offset: 1 }], { duration: dur - 120, delay: d0 - 160, fill: 'backwards' });
        }
        A(nd.shadow, [{ opacity: 0, transform: 'translateY(36%) scale(.6)' }, { opacity: .4, transform: 'translateY(26%) scale(.74)', offset: .5 }, { opacity: 1, transform: 'translateY(6%) scale(1)', offset: .64 }, { opacity: 1, transform: 'translateY(6%) scale(1)' }], { duration: dur, delay: d0, fill: 'backwards' });
        A(nd.sheen, [{ transform: 'translateX(-140%) skewX(-18deg)', opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .8 }, { transform: 'translateX(330%) skewX(-18deg)', opacity: 0 }], { duration: 900, delay: d0 + dur * .6, easing: 'cubic-bezier(.4,.1,.3,1)' });
        later(d0 + 40, fx.deal); later(d0 + dur * .6, fx.land);
        /* then the card breathes, and now and then the light crosses it again */
        S.idle.push(A(nd.bob, [{ transform: 'translateY(0)' }, { transform: 'translateY(-3px)' }], { duration: 2700 + i * 340, delay: d0 + dur + 200, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }));
        S.idle.push(A(nd.sheen, [{ transform: 'translateX(-140%) skewX(-18deg)', opacity: 0 }, { opacity: .85, offset: .22 }, { opacity: .85, offset: .75 }, { transform: 'translateX(330%) skewX(-18deg)', opacity: 0 }], { duration: 1000, delay: d0 + dur + 4200 + i * 3000, iterations: Infinity, endDelay: 5200, easing: 'cubic-bezier(.4,.1,.3,1)', composite: 'replace' }));
      });
      if (lastInput === 'key') later(900 + n * 260 + 700, () => { if (!S.busy) nodes[0].btn.focus({ preventScroll: true }); });
    }

    /* ---------- touch: the card answers inside one frame, and a lift of the finger on it chooses ---------- */
    nodes.forEach(nd => {
      const { btn, body, glare, art } = nd;
      let down = false, raf = 0, tx = 0, ty = 0;
      const paint = () => { raf = 0; body.style.transform = `rotateX(${ty}deg) rotateY(${tx}deg) scale(.962)`; glare.style.transform = `translate(${tx * 3}px,${-ty * 3}px)`; if (nd.img) nd.img.style.transform = `translate(${-tx * .35}px,${ty * .35}px) scale(1.04)`; };
      const aim = e => {
        const r = btn.getBoundingClientRect();
        const nx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2)));
        const ny = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (r.height / 2)));
        tx = nx * 9; ty = -ny * 9; if (!raf) raf = requestAnimationFrame(paint);
      };
      const rest = () => { down = false; btn.classList.remove('ahc-down'); if (raf) { cancelAnimationFrame(raf); raf = 0; } body.style.transition = 'transform .42s cubic-bezier(.2,.9,.3,1)'; body.style.transform = ''; glare.style.transform = ''; if (nd.img) nd.img.style.transform = ''; };
      btn.addEventListener('pointerdown', e => {
        if (S.busy) return;
        down = true; body.style.transition = 'none'; btn.classList.add('ahc-down'); aim(e); paint(); fx.press();
      }, sig);
      btn.addEventListener('pointermove', e => { if (down && !S.busy && !calm) aim(e); }, sig);
      btn.addEventListener('pointerup', () => { if (!S.busy) rest(); }, sig);
      btn.addEventListener('pointercancel', rest, sig);
      btn.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') rest(); }, sig);
      btn.addEventListener('click', e => { e.preventDefault(); choose(nd); }, sig);
      btn.addEventListener('keydown', e => {
        const k = e.key; if (k !== 'ArrowLeft' && k !== 'ArrowRight' && k !== 'ArrowUp' && k !== 'ArrowDown') return;
        e.preventDefault(); const d = (k === 'ArrowLeft' || k === 'ArrowUp') ? -1 : 1; nodes[(nd.i + d + n) % n].btn.focus({ preventScroll: true });
      }, sig);
    });

    /* ---------- the choice ---------- */
    function choose(nd) {
      if (S.busy || S.done) return;
      S.busy = true; root.classList.add('ahc-busy');
      navigator.vibrate && navigator.vibrate(12);
      S.idle.forEach(a => { try { a.cancel(); } catch (e) {} }); S.idle = [];
      nodes.forEach(x => { x.body.style.transition = 'none'; x.body.style.transform = ''; if (x.img) x.img.style.transform = ''; x.glare.style.transform = ''; x.btn.classList.remove('ahc-down'); });
      setFill(nd);
      nd.btn.classList.add('ahc-chosen'); nd.btn.style.zIndex = 6;
      const others = nodes.filter(x => x !== nd);
      fx.pick();
      const RR = root.getBoundingClientRect(), C = nd.btn.getBoundingClientRect();
      const cw = nd.btn.offsetWidth, ch = nd.btn.offsetHeight;
      const cx = C.left + C.width / 2 - RR.left, cy = C.top + C.height / 2 - RR.top;
      ring.style.cssText = `left:${cx}px;top:${cy}px;width:${cw * 1.1}px;height:${cw * 1.1}px;margin:${-cw * .55}px 0 0 ${-cw * .55}px`;

      if (calm) {
        A(nd.btn, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.18)' }], { duration: 150 });
        others.forEach(x => A(x.btn, [{ opacity: 1 }, { opacity: 0 }], { duration: 160 }));
        A(line, [{ opacity: 1 }, { opacity: 0 }], { duration: 160 });
        const f = A(fill, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 120 });
        f.finished.then(() => handoff(nd.c.key), () => handoff(nd.c.key));
        return;
      }
      /* the others turn away and drop; her line lifts off */
      others.forEach((x, i) => {
        const sd = x.i < nd.i ? -1 : 1;
        A(x.btn, [{ transform: `translate(0,0) rotate(${x.rot}deg)`, opacity: 1, easing: 'cubic-bezier(.5,0,.9,.5)' }, { transform: `translate(${sd * -8}px,${ch * 1.05}px) rotate(${sd * -14}deg) rotateX(40deg)`, opacity: 0 }], { duration: 560, delay: 50 + i * 40 });
        A(x.shadow, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 });
      });
      fx.fall();
      A(line, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: 260, easing: 'ease-in' });
      A(glow, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, composite: 'replace' });
      A(ring, [{ transform: 'scale(.4)', opacity: .95 }, { transform: 'scale(2.6)', opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.2,.7,.2,1)' });
      A(nd.cap, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, delay: 60 });
      A(nd.foil, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: 160 });
      A(nd.shadow, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 });
      A(nd.veil, [{ opacity: 1 }, { opacity: 0 }], { duration: 460, delay: 80 });
      const D = 1000;                      /* a held beat (the light catches, the wax gives) and then the flight */
      let main;
      if (layout === 'deal') {
        const F = fill.getBoundingClientRect();
        const dx = F.left + F.width / 2 - C.left - C.width / 2, dy = F.top + F.height / 2 - C.top - C.height / 2;
        const s = Math.max(F.width / cw, F.height / ch);
        main = A(nd.btn, [
          { transform: `translate(0,0) rotate(${nd.rot}deg) scale(1)`, offset: 0, easing: 'cubic-bezier(.2,.9,.3,1)' },
          { transform: `translate(0,-18px) rotate(0deg) scale(1.08)`, offset: .1, easing: 'linear' },
          { transform: `translate(0,-20px) rotate(0deg) scale(1.1)`, offset: .27, easing: E.fly },
          { transform: `translate(${dx}px,${dy}px) rotate(0deg) scale(${s})`, offset: 1 }], { duration: D });
        /* the beat: light catches where she looked (the seal, her face), the wax gives */
        A(nd.flash, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.3)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: .4 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)' }], { duration: 420, delay: 70, easing: 'ease-out' });
        if (nd.crack) A(nd.crack, [{ opacity: 0, transform: 'translate(-50%,-50%) rotate(-38deg) scaleX(0)' }, { opacity: 1, transform: 'translate(-50%,-50%) rotate(-38deg) scaleX(1)', offset: .35 }, { opacity: 1, transform: 'translate(-50%,-50%) rotate(-38deg) scaleX(1.05)', offset: .7 }, { opacity: 0, transform: 'translate(-50%,-50%) rotate(-38deg) scaleX(1.1)' }], { duration: 520, delay: 90, easing: 'cubic-bezier(.2,.8,.2,1)' });
        later(90, () => { tone(2093, .35, .012, 'sine', 2637); hiss(.05, .03, 3400, 'highpass'); });
        /* the sharp frame comes up under the last of the growth, so the match is exact and not soft */
        A(fill, [{ opacity: 0 }, { opacity: 1 }], { duration: 170, delay: D - 190, easing: 'linear' });
        later(D * .6, () => tone(1320, .6, .01, 'sine', 1760));
      } else {
        const F = fill.getBoundingClientRect(), a = nd.art.getBoundingClientRect();
        const sc = Math.max(.05, a.height / F.height), dx = a.left + a.width / 2 - F.left - F.width / 2, dy = a.top + a.height / 2 - F.top - F.height / 2;
        A(nd.btn, [{ transform: 'scale(1)' }, { transform: 'scale(1.035)' }], { duration: 220, easing: E.out });
        A(nd.btn, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: 420, composite: 'replace' });
        main = A(fill, [
          { transform: `translate(${dx}px,${dy}px) scale(${sc})`, opacity: 0, offset: 0, easing: E.fly },
          { opacity: 1, offset: .12 },
          { transform: 'translate(0,0) scale(1)', opacity: 1, offset: 1 }], { duration: D - 60, delay: 120 });
      }
      main.finished.then(() => handoff(nd.c.key), () => handoff(nd.c.key));
    }

    doc.addEventListener('visibilitychange', () => {
      if (doc.hidden && S.busy && !S.dead) S.anims.forEach(a => { try { if (a.effect && a.effect.getComputedTiming().iterations !== Infinity) a.finish(); } catch (e) {} });
    }, sig);

    cur = S;
    enter();
    return promise;
  }

  /* the bridge for ask(title, ['A','B'], opts) callers: returns the index */
  function fromAsk(title, opts, o, ctx) {
    const r = REG[title] || {};
    const cards = opts.map((label, i) => Object.assign({ key: i, label }, (r.cards && r.cards[i]) || {}));
    const a = Object.assign({ line: r.line || title, cards, bg: r.bg }, ctx || {});
    /* an ask that was ended by another ask (or a restart) never answers, like the old buttons that were wiped from the page */
    return ask(a).then(k => k === null ? new Promise(() => {}) : k);
  }
  window.ahChoice = {
    ask, fromAsk,
    register(m) { Object.assign(REG, m || {}); },
    skin() {},
    release() { if (cur) cur.release(); },
    cancel() { if (cur) cur.kill(null); },
    get active() { return !!cur; },
    version: 1
  };
})();
