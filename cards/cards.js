// The card family: one paper, one turn, one set of sounds, five pieces.
// Plain TypeScript, no framework. Each piece takes a host element, its data and callbacks (plus options),
// and returns a function that takes everything away again: elements, listeners, frames, timers, observers.
// Direction means the same everywhere: right keep or yes, left leave or no, up ask.
/* ------------------------------------------------------------------ the shared kernel */
class Life {
    constructor() {
        this.ac = new AbortController();
        this.frames = new Set();
        this.timers = new Set();
        this.watchers = [];
        this.dead = false;
    }
    on(t, type, fn, o = {}) {
        t.addEventListener(type, fn, { ...o, signal: this.ac.signal });
    }
    frame(fn) {
        if (this.dead)
            return 0;
        const id = requestAnimationFrame(t => { this.frames.delete(id); if (!this.dead)
            fn(t); });
        this.frames.add(id);
        return id;
    }
    later(fn, ms) {
        if (this.dead)
            return 0;
        const id = window.setTimeout(() => { this.timers.delete(id); if (!this.dead)
            fn(); }, ms);
        this.timers.add(id);
        return id;
    }
    watch(el, fn) {
        const r = new ResizeObserver(() => { if (!this.dead)
            fn(); });
        r.observe(el);
        this.watchers.push(r);
    }
    end() {
        this.dead = true;
        this.ac.abort();
        this.frames.forEach(id => cancelAnimationFrame(id));
        this.timers.forEach(id => clearTimeout(id));
        this.watchers.forEach(r => r.disconnect());
        this.frames.clear();
        this.timers.clear();
        this.watchers = [];
    }
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const isCalm = (o) => o.calm ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
let uidN = 0;
const uid = (p) => `${p}${++uidN}`;
function h(tag, cls = '', attrs = {}, html = '') {
    const el = document.createElement(tag);
    if (cls)
        el.className = cls;
    for (const [k, v] of Object.entries(attrs))
        el.setAttribute(k, v);
    if (html)
        el.innerHTML = html;
    return el;
}
function button(label, cls = 'ah-btn', aria) {
    const b = h('button', cls, { type: 'button' });
    b.textContent = label;
    if (aria)
        b.setAttribute('aria-label', aria);
    return b;
}
const esc = (s) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const chan = () => ({ n: 0 });
const stop = (c) => { c.n++; };
/** A spring in any number of dimensions. Velocities in units per second. Calm settles with a short ease instead. */
function spring(life, from, to, apply, { v = [], k = 320, c = 30, calm = false, ch = chan() } = {}) {
    const my = ++ch.n;
    return new Promise(res => {
        if (calm) {
            const t0 = performance.now(), d = 180;
            const step = (t) => {
                if (ch.n !== my)
                    return res(false);
                const p = clamp((t - t0) / d, 0, 1), e = 1 - (1 - p) ** 3;
                apply(from.map((f, i) => f + (to[i] - f) * e));
                if (p < 1)
                    life.frame(step);
                else
                    res(true);
            };
            life.frame(step);
            return;
        }
        const x = from.slice(), vel = from.map((_, i) => v[i] ?? 0);
        let last = performance.now();
        const step = (t) => {
            if (ch.n !== my)
                return res(false);
            let dt = Math.min((t - last) / 1000, 1 / 30);
            last = t;
            const n = 4;
            dt /= n;
            for (let s = 0; s < n; s++)
                for (let i = 0; i < x.length; i++) {
                    const a = -k * (x[i] - to[i]) - c * vel[i];
                    vel[i] += a * dt;
                    x[i] += vel[i] * dt;
                }
            const still = x.every((xi, i) => Math.abs(xi - to[i]) < 0.25 && Math.abs(vel[i]) < 8);
            if (still) {
                apply(to);
                res(true);
            }
            else {
                apply(x);
                life.frame(step);
            }
        };
        life.frame(step);
    });
}
function tween(life, ms, fn, ease = (p) => 1 - (1 - p) ** 3, ch = chan()) {
    const my = ++ch.n;
    return new Promise(res => {
        const t0 = performance.now();
        const step = (t) => {
            if (ch.n !== my)
                return res(false);
            const p = clamp((t - t0) / ms, 0, 1);
            fn(ease(p));
            if (p < 1)
                life.frame(step);
            else
                res(true);
        };
        if (ms <= 0) {
            fn(1);
            res(true);
        }
        else
            life.frame(step);
    });
}
/** One finger at a time; others are ignored. Moves land once per frame; the card is where the finger is. */
function draggable(life, el, spec) {
    let id = null, sx = 0, sy = 0, t0 = 0, moved = false, queued = false;
    let last = { x: 0, y: 0, target: null };
    let samples = [];
    const slop = spec.slop ?? 5;
    const info = (x, y, target) => {
        // Speed over the last 100 ms of movement; a finger that has rested 60 ms before lifting has none.
        const now = performance.now(), b = samples[samples.length - 1];
        let vx = 0, vy = 0;
        if (b && now - b.t < 60) {
            const a = samples.find(s => b.t - s.t <= 100) ?? b, dt = Math.max(b.t - a.t, 8);
            if (a !== b) {
                vx = (b.x - a.x) / dt;
                vy = (b.y - a.y) / dt;
            }
        }
        return { dx: x - sx, dy: y - sy, x, y, vx, vy, ms: now - t0, target };
    };
    life.on(el, 'pointerdown', (e) => {
        if (id !== null || (e.pointerType === 'mouse' && e.button !== 0))
            return;
        sx = e.clientX;
        sy = e.clientY;
        t0 = performance.now();
        moved = false;
        samples = [{ t: t0, x: sx, y: sy }];
        last = { x: sx, y: sy, target: e.target };
        if (spec.start && spec.start(info(sx, sy, e.target)) === false)
            return;
        id = e.pointerId;
        try {
            el.setPointerCapture(id);
        }
        catch { /* the pointer is already gone */ }
        e.preventDefault();
    });
    life.on(el, 'pointermove', (e) => {
        if (e.pointerId !== id)
            return;
        const list = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
        for (const c of list.length ? list : [e])
            samples.push({ t: performance.now(), x: c.clientX, y: c.clientY });
        if (samples.length > 40)
            samples = samples.slice(-40);
        last = { x: e.clientX, y: e.clientY, target: e.target };
        if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) > slop)
            moved = true;
        if ((moved || spec.follow) && !queued) {
            queued = true;
            life.frame(() => { queued = false; if (id !== null)
                spec.move(info(last.x, last.y, last.target)); });
        }
    });
    const finish = (e, cancelled) => {
        if (e.pointerId !== id)
            return;
        id = null;
        try {
            if (el.hasPointerCapture(e.pointerId))
                el.releasePointerCapture(e.pointerId);
        }
        catch { /* gone */ }
        const x = cancelled ? last.x : e.clientX, y = cancelled ? last.y : e.clientY;
        const p = info(x, y, e.target);
        if (!moved && !cancelled && spec.tap)
            spec.tap(p);
        else
            spec.end({ ...p, cancelled });
    };
    life.on(el, 'pointerup', (e) => finish(e, false));
    life.on(el, 'pointercancel', (e) => finish(e, true));
    life.on(el, 'lostpointercapture', (e) => finish(e, true));
    return { get active() { return id !== null; } };
}
/** Wax, drawn in code: a poured blob with a crowned bell pressed into it. `half` cuts it along one crack. */
function waxSvg(half) {
    const id = uid('w');
    const pts = [];
    for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2, r = 46 + Math.sin(i * 2.7) * 1.6 + Math.cos(i * 5.1) * 1.2;
        pts.push(`${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`);
    }
    const crack = [[52, 0], [47, 14], [54, 27], [46, 41], [55, 55], [47, 68], [53, 81], [48, 100]];
    const cs = crack.map(p => p.join(',')).join(' ');
    const clip = half === 'l' ? `0,0 ${cs} 0,100` : `100,0 ${cs} 100,100`;
    return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs>
<radialGradient id="${id}g" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#b3344a"/><stop offset=".55" stop-color="#7d1a2c"/><stop offset="1" stop-color="#4a0c18"/></radialGradient>
${half ? `<clipPath id="${id}c"><polygon points="${clip}"/></clipPath>` : ''}</defs>
<g ${half ? `clip-path="url(#${id}c)"` : ''}>
<polygon points="${pts.join(' ')}" fill="url(#${id}g)"/>
<circle cx="50" cy="50" r="33" fill="none" stroke="#3a0812" stroke-opacity=".55" stroke-width="2.2"/>
<circle cx="50.6" cy="50.8" r="33" fill="none" stroke="#e08a95" stroke-opacity=".28" stroke-width="1"/>
<path d="M50 30 l3 5 l4-4 l-1 6 h-12 l-1-6 l4 4z" fill="#3a0812" fill-opacity=".6"/>
<path d="M41 62 c1-10 3-17 9-17 s8 7 9 17 c2 1 3 2 3 3 h-24 c0-1 1-2 3-3z" fill="#3a0812" fill-opacity=".55"/>
<circle cx="50" cy="68" r="2.4" fill="#3a0812" fill-opacity=".6"/>
<ellipse cx="38" cy="30" rx="12" ry="6" fill="#fff" fill-opacity=".14" transform="rotate(-30 38 30)"/>
</g></svg>`;
}
/* ------------------------------------------------------------------ 1. the invitation */
const BACK = {
    gold: `<p class="h">You are wanted<br>at the Blind Court.</p><p class="w">Nobody will ask what you do.<br>Somebody will ask what you want.</p><p>Wear the mask you’re given.<br>Keep your name to yourself.<br>Bring one thing<br>you’ve never dared to ask for.</p><p>This seal admits two. Write the second name before the first waltz.</p><p>Keep the wax. It opens the last door in the house, and whoever opens it is owed a favor.</p><p>Be inside before the ninth bell.</p><p class="s">Belladonna</p><p class="n">Second name<i class="ah-line"></i></p>`,
    silver: `<p class="h">You are wanted<br>at the Blind Court.</p><p class="w">Nobody will ask what you do.<br>Somebody will ask what you want.</p><p>Wear the mask you’re given.<br>Keep your name to yourself.</p><p>Somebody tonight has brought the one thing they’ve never dared to ask for. Find out what it is.</p><p>This seal admits one. Be on somebody’s card before the first waltz, or we’ll choose for you.</p><p>Be inside before the ninth bell.</p><p class="s">Belladonna</p>`,
};
const FRONT_WORDS = 'A crowned bell. The Ninth Bell. Once every five years. Destroy if unused.';
export function mountInvitation(host, data, cb = {}, opts = {}) {
    const life = new Life(), calm = isCalm(opts), snd = opts.sound;
    const root = h('div', 'ah ah-inv' + (calm ? ' ah-calm' : ''), { role: 'group', 'aria-label': 'The invitation' });
    const stage = h('div', 'ah-inv-stage');
    const card = h('div', 'ah-inv-card', { tabindex: '0', role: 'img' });
    const front = h('div', 'ah-face ah-front', {}, `<img src="${esc(data.front)}" alt="" draggable="false"><div class="ah-shade"></div><div class="ah-sheen"></div>`);
    const back = h('div', 'ah-face ah-back', {}, `<img src="${esc(data.back)}" alt="" draggable="false"><div class="ah-t">${BACK[data.side]}</div><div class="ah-shade"></div><div class="ah-sheen"></div>`);
    const shadow = h('div', 'ah-inv-shadow');
    card.append(front, back);
    stage.append(shadow, card);
    const row = h('div', 'ah-row');
    const turnBtn = button('Turn it over');
    row.append(turnBtn);
    let inkBtn = null;
    root.append(stage, row);
    host.append(root);
    // The ink: outer slides right-to-left, inner the other way, so the name appears from its first letter on.
    const line = back.querySelector('.ah-line');
    let inkOuter = null, inkInner = null, nib = null;
    let inked = 0, written = false;
    if (line && data.secondName) {
        line.insertAdjacentHTML('beforeend', `<span class="ah-ink"><span class="ah-ink-in">${esc(data.secondName)}</span></span><span class="ah-nib"></span>`);
        inkOuter = line.querySelector('.ah-ink');
        inkInner = line.querySelector('.ah-ink-in');
        nib = line.querySelector('.ah-nib');
        inkBtn = button(data.inkLabel ?? 'Write the second name');
        inkBtn.hidden = true;
        row.append(inkBtn);
    }
    const paintInk = (p) => {
        if (!inkOuter || !inkInner || !nib)
            return;
        inked = p;
        const w = inkInner.offsetWidth || 1;
        inkOuter.style.transform = `translateX(${(-(1 - p) * w).toFixed(1)}px)`;
        inkInner.style.transform = `translateX(${((1 - p) * w).toFixed(1)}px)`;
        nib.style.transform = `translateX(${(p * w).toFixed(1)}px) scale(${p > 0 && p < 1 ? 1 : 0})`;
    };
    paintInk(0);
    let W = 300, angle = 0, from = 0, lightX = 0.5, shown = 'front';
    const ch = chan();
    const size = () => {
        const aw = host.clientWidth - 32, ah = host.clientHeight - 96;
        W = Math.max(120, Math.min(aw, ah * 844 / 1183, 470));
        root.style.setProperty('--w', W + 'px');
        paintInk(inked);
    };
    const face = () => (Math.round(angle / 180) % 2 === 0 ? 'front' : 'back');
    const paint = () => {
        const turned = ((angle % 360) + 360) % 360;
        const edge = Math.abs(Math.sin(angle * Math.PI / 180));
        if (calm) {
            const p = clamp(Math.abs(angle - Math.round(angle / 360) * 360) / 180, 0, 1);
            front.style.opacity = String(1 - p);
            back.style.opacity = String(p);
            card.style.transform = '';
        }
        else {
            card.style.transform = `rotateY(${angle.toFixed(2)}deg)`;
            shadow.style.transform = `scaleX(${Math.max(0.06, Math.abs(Math.cos(angle * Math.PI / 180))).toFixed(3)})`;
            // The light crosses the paper as it turns, and follows the finger a little.
            const sweep = ((turned % 180) / 180) * 220 - 110 + (lightX - 0.5) * 30;
            for (const f of [front, back]) {
                f.querySelector('.ah-sheen').style.transform = `translateX(${sweep.toFixed(1)}%)`;
                f.querySelector('.ah-shade').style.opacity = (edge * 0.55).toFixed(3);
            }
        }
        const f = face();
        front.setAttribute('aria-hidden', String(f !== 'front'));
        back.setAttribute('aria-hidden', String(f !== 'back'));
    };
    const settle = async (target, v = 0) => {
        if (!(await spring(life, [angle], [target], x => { angle = x[0]; paint(); }, { v: [v], k: 180, c: 22, calm, ch })))
            return;
        const was = shown, now = face();
        shown = now;
        card.setAttribute('aria-label', now === 'front' ? FRONT_WORDS : 'The back of the invitation');
        turnBtn.textContent = now === 'front' ? 'Turn it over' : 'Turn it back';
        if (inkBtn)
            inkBtn.hidden = now !== 'back' || written;
        if (now !== was) {
            snd?.play('paper', 0.6);
            cb.onTurn?.(now);
        }
    };
    const turn = (dir) => { snd?.play('turn'); return settle(Math.round(angle / 180) * 180 + dir * 180, dir * 260); };
    draggable(life, card, {
        follow: true,
        start: p => {
            if (data.secondName && !written && p.target instanceof Element && p.target.closest('.n'))
                return false;
            stop(ch);
            from = angle; // caught mid-turn, it turns on from where it is
        },
        move: p => {
            lightX = clamp((p.x - card.getBoundingClientRect().left) / W, 0, 1);
            angle = from + clamp(p.dx / W * 180, -200, 200);
            paint();
        },
        end: p => {
            const faceAt = Math.round(from / 180) * 180;
            if (p.cancelled)
                return void settle(Math.round(angle / 180) * 180);
            let target = clamp(Math.round(angle / 180) * 180, faceAt - 180, faceAt + 180);
            if (Math.abs(p.vx) > 0.4)
                target = faceAt + Math.sign(p.vx) * 180;
            if (target !== faceAt)
                snd?.play('turn', 0.7);
            settle(target, (p.vx * 1000) / W * 180);
        },
        tap: () => { },
    });
    life.on(turnBtn, 'click', () => turn(face() === 'front' ? 1 : -1));
    life.on(card, 'keydown', (e) => {
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            turn(1);
        }
        else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            turn(-1);
        }
        else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            turn(face() === 'front' ? 1 : -1);
        }
    });
    // Writing: a finger drawn along the line lays the ink as far as it has gone. The button writes it all.
    const finishInk = () => {
        if (written || !data.secondName)
            return;
        snd?.play('ink');
        const from = inked;
        tween(life, calm ? 200 : 900 * (1 - from) + 100, p => paintInk(from + (1 - from) * p), p => p).then(() => {
            written = true;
            if (inkBtn)
                inkBtn.hidden = true;
            line?.setAttribute('aria-label', 'Second name: ' + data.secondName);
            cb.onWritten?.(data.secondName);
        });
    };
    const lineRow = back.querySelector('.n');
    if (lineRow && line && data.secondName) {
        let scratch = 0;
        draggable(life, lineRow, {
            slop: 2,
            start: () => { if (written || face() !== 'back')
                return false; },
            move: p => {
                const r = line.getBoundingClientRect();
                // The card is mirrored in its turned frame only by rotation, so screen x maps straight onto the line.
                const q = clamp((p.x - r.left) / Math.max(r.width * 0.75, 1), 0, 1);
                if (q > inked) {
                    paintInk(q);
                    if (performance.now() - scratch > 90) {
                        snd?.play('ink', 0.35);
                        scratch = performance.now();
                    }
                }
            },
            end: () => { if (inked > 0.55)
                finishInk(); },
            tap: () => { },
        });
    }
    if (inkBtn)
        life.on(inkBtn, 'click', finishInk);
    size();
    paint();
    card.setAttribute('aria-label', FRONT_WORDS);
    life.watch(host, size);
    return () => { life.end(); root.remove(); };
}
export function mountHand(host, data, cb = {}, opts = {}) {
    const life = new Life(), calm = isCalm(opts), snd = opts.sound, wishes = data.wishes, holdMs = data.holdMs ?? 1100;
    const root = h('div', 'ah ah-hand' + (calm ? ' ah-calm' : ''), { role: 'group', 'aria-label': 'Your hand of cards' });
    const table = h('div', 'ah-hand-table', { tabindex: '0', role: 'listbox', 'aria-label': 'Wishes. Left and right to look, up to lift.' });
    const said = h('p', 'ah-said', { 'aria-live': 'polite' });
    const row = h('div', 'ah-row');
    const prev = button('‹', 'ah-btn ah-icon', 'The one before');
    const lift = button('Lift this one');
    const next = button('›', 'ah-btn ah-icon', 'The one after');
    const seal = button('Seal it');
    const putBack = button('Put it back', 'ah-btn ah-quiet');
    row.append(prev, lift, next, putBack, seal);
    root.append(table, said, row);
    host.append(root);
    const cards = wishes.map((w, i) => {
        const c = h('div', 'ah-paper ah-wish', { role: 'option', id: uid('wish'), 'aria-label': `${w.text}. Warmth ${w.heat} of 4.` });
        c.innerHTML = `<div class="ah-wish-in"><p class="ah-wish-t">${esc(w.text)}</p><p class="ah-heat" aria-hidden="true">${'<i></i>'.repeat(w.heat)}${'<i class="off"></i>'.repeat(4 - w.heat)}</p></div><div class="ah-wax-press">${waxSvg()}</div>`;
        c.style.zIndex = String(10 + i);
        table.append(c);
        return c;
    });
    let at = Math.floor(wishes.length / 2), pos = at; // pos is fractional while a finger is on the fan
    let mode = 'fan';
    let CW = 200, CH = 280, TW = 300, TH = 400;
    let liftY = 0, liftX = 0, hold = 0, holding = false, holdPt = { x: 0.5, y: 0.6 };
    const chPos = chan(), chLift = chan(), chHold = chan();
    const size = () => {
        TW = table.clientWidth;
        TH = table.clientHeight;
        CH = Math.min(TH * 0.72, (TW * 0.62) * 1183 / 844, 420);
        CW = CH * 844 / 1183;
        root.style.setProperty('--cw', CW + 'px');
        root.style.setProperty('--ch', CH + 'px');
        paint();
    };
    const paint = () => {
        cards.forEach((c, i) => {
            const d = i - pos;
            let x, y, r, s = 1, o = 1;
            if (mode === 'fan') {
                x = d * CW * (calm ? 0.42 : 0.34);
                y = Math.abs(d) ** 1.4 * 10 + TH * 0.06;
                r = calm ? 0 : d * 9;
                if (Math.abs(d) < 0.5) {
                    x += liftX;
                    y += liftY;
                    s = 1.04;
                }
            }
            else {
                const lifted = i === at;
                if (lifted) {
                    x = liftX;
                    y = liftY - TH * 0.02;
                    r = 0;
                    s = 1.08;
                }
                else {
                    x = Math.sign(d) * (TW * 0.5 + CW * 0.7);
                    y = TH * 0.3;
                    r = calm ? 0 : Math.sign(d) * 24;
                    o = calm ? 0 : 1;
                }
            }
            c.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${s})`;
            c.style.opacity = String(o);
            c.style.zIndex = String(mode === 'fan' ? 50 - Math.round(Math.abs(d) * 4) : i === at ? 60 : 10);
            c.setAttribute('aria-selected', String(i === at));
        });
        table.setAttribute('aria-activedescendant', cards[at].id);
        const showFan = mode === 'fan';
        prev.hidden = !showFan;
        next.hidden = !showFan;
        lift.hidden = !showFan;
        seal.hidden = mode !== 'lifted';
        putBack.hidden = mode !== 'lifted';
        prev.disabled = at === 0;
        next.disabled = at === wishes.length - 1;
        const press = cards[at].querySelector('.ah-wax-press');
        if (mode !== 'sealed') {
            press.style.transform = `translate(${(holdPt.x * CW).toFixed(1)}px,${(holdPt.y * CH).toFixed(1)}px) translate(-50%,-50%) scale(${(0.15 + 0.85 * hold).toFixed(3)}) rotate(${((1 - hold) * -40).toFixed(1)}deg)`;
            press.style.opacity = String(hold > 0 ? Math.min(1, hold * 3) : 0);
            press.classList.toggle('ah-closing', hold > 0 && hold < 1);
        }
    };
    const go = (i, v = 0) => {
        const to = clamp(i, 0, wishes.length - 1);
        if (to !== at) {
            at = to;
            snd?.play('tick');
            cb.onLook?.(wishes[at]);
        }
        spring(life, [pos], [at], x => { pos = x[0]; paint(); }, { v: [v], k: 260, c: 26, calm, ch: chPos });
    };
    const liftTo = (x, y) => spring(life, [liftX, liftY], [x, y], v => { liftX = v[0]; liftY = v[1]; paint(); }, { calm, ch: chLift });
    const doLift = async () => {
        if (mode !== 'fan')
            return;
        mode = 'lifted';
        snd?.play('lift');
        said.textContent = 'Press and hold to seal it.';
        cb.onLift?.(wishes[at]);
        if (!root.contains(document.activeElement) || document.activeElement === lift)
            table.focus({ preventScroll: true });
        await liftTo(0, 0);
    };
    const doPutBack = async () => {
        if (mode !== 'lifted')
            return;
        stopHold(true);
        mode = 'fan';
        snd?.play('paper', 0.5);
        said.textContent = '';
        cb.onPutBack?.(wishes[at]);
        if (!root.contains(document.activeElement) || document.activeElement === putBack)
            table.focus({ preventScroll: true });
        await liftTo(0, 0);
    };
    // The hold: wax pools under the finger and closes. Let go early and it draws back.
    let holdT = 0;
    const startHold = (x = 0.5, y = 0.62) => {
        if (mode !== 'lifted' || holding)
            return;
        holding = true;
        holdPt = { x, y };
        holdT = performance.now() - hold * holdMs;
        stop(chHold);
        snd?.play('wax', 0.5);
        const step = (t) => {
            if (!holding)
                return;
            hold = clamp((t - holdT) / holdMs, 0, 1);
            paint();
            if (hold >= 1)
                return void sealIt();
            life.frame(step);
        };
        life.frame(step);
    };
    const stopHold = (instant = false) => {
        if (!holding && hold === 0)
            return;
        holding = false;
        if (mode === 'sealed')
            return;
        const from = hold;
        if (instant) {
            hold = 0;
            paint();
            return;
        }
        tween(life, 220 * from, p => { hold = from * (1 - p); paint(); }, undefined, chHold);
    };
    const sealIt = async () => {
        holding = false;
        hold = 1;
        mode = 'sealed';
        paint();
        snd?.play('seal');
        const press = cards[at].querySelector('.ah-wax-press');
        press.classList.remove('ah-closing');
        cards[at].classList.add('ah-sealed');
        const bx = holdPt.x * CW, by = holdPt.y * CH;
        await tween(life, calm ? 120 : 260, p => {
            const s = 1 + Math.sin(p * Math.PI) * 0.08;
            press.style.transform = `translate(${bx}px,${by}px) translate(-50%,-50%) scale(${s.toFixed(3)})`;
        });
        said.textContent = 'Sealed.';
        cards[at].setAttribute('aria-label', 'Your wish, sealed.');
        table.setAttribute('aria-label', 'Your sealed wish');
        cb.onSealed?.(wishes[at]);
    };
    const runSeal = () => {
        if (mode !== 'lifted')
            return;
        startHold();
    };
    // The fan: sideways looks through, upward lifts, a tap brings a card to the front or lifts the front one.
    let axis = null, pos0 = 0, lx0 = 0, ly0 = 0, holdArmed = false, holdTimer = 0;
    const cardAt = (t) => (t instanceof Element ? cards.indexOf(t.closest('.ah-wish')) : -1);
    draggable(life, table, {
        start: p => {
            if (mode === 'sealed')
                return false;
            stop(chPos);
            stop(chLift);
            axis = null;
            pos0 = pos;
            lx0 = liftX;
            ly0 = liftY;
            if (mode === 'lifted') {
                const i = cardAt(p.target);
                if (i !== at)
                    return false;
                const r = cards[at].getBoundingClientRect();
                holdArmed = true;
                const x = clamp((p.x - r.left) / r.width, 0.18, 0.82), y = clamp((p.y - r.top) / r.height, 0.18, 0.82);
                holdTimer = life.later(() => { if (holdArmed)
                    startHold(x, y); }, 120);
            }
        },
        move: p => {
            if (mode === 'lifted') {
                if (Math.hypot(p.dx, p.dy) > 12) {
                    holdArmed = false;
                    clearTimeout(holdTimer);
                    stopHold();
                }
                if (!holdArmed && !holding) {
                    liftX = lx0 + p.dx;
                    liftY = Math.max(ly0 + p.dy, -40);
                    paint();
                }
                return;
            }
            if (!axis)
                axis = Math.abs(p.dx) >= Math.abs(p.dy) ? 'x' : 'y';
            if (axis === 'x') {
                const was = Math.round(pos);
                pos = clamp(pos0 - p.dx / (CW * (calm ? 0.42 : 0.34)), -0.4, wishes.length - 0.6);
                if (Math.round(pos) !== was)
                    snd?.play('tick', 0.4);
            }
            else {
                liftY = Math.min(ly0 + p.dy, 20);
                liftX = lx0 + p.dx * 0.35;
            }
            paint();
        },
        end: p => {
            if (mode === 'lifted') {
                holdArmed = false;
                clearTimeout(holdTimer);
                if (holding)
                    return void stopHold();
                if (p.dy > CH * 0.28 || p.vy > 0.6)
                    return void doPutBack();
                return void liftTo(0, 0);
            }
            if (p.cancelled) {
                liftTo(0, 0);
                return go(at);
            }
            if (axis === 'y') {
                if (!p.cancelled && (p.dy < -CH * 0.22 || p.vy < -0.5))
                    return void doLift();
                return void liftTo(0, 0);
            }
            const flick = Math.abs(p.vx) > 0.4 ? -Math.sign(p.vx) : 0;
            const target = Math.round(pos) + (Math.round(pos) === Math.round(pos0) ? flick : 0);
            go(target, -p.vx * 1000 / (CW * 0.34));
        },
        tap: p => {
            const i = cardAt(p.target);
            if (mode === 'lifted') {
                holdArmed = false;
                clearTimeout(holdTimer);
                stopHold();
                return;
            }
            if (i < 0)
                return;
            if (i === at)
                doLift();
            else
                go(i);
        },
    });
    life.on(prev, 'click', () => go(at - 1));
    life.on(next, 'click', () => go(at + 1));
    life.on(lift, 'click', doLift);
    life.on(putBack, 'click', doPutBack);
    life.on(seal, 'click', runSeal);
    // Keyboard: arrows look, up lifts, hold Space to seal (Enter seals at once), down or Escape puts back.
    life.on(root, 'keydown', (e) => {
        if (mode === 'fan') {
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                go(at - 1);
            }
            else if (e.key === 'ArrowRight') {
                e.preventDefault();
                go(at + 1);
            }
            else if ((e.key === 'ArrowUp' || e.key === 'Enter') && e.target === table) {
                e.preventDefault();
                doLift();
            }
        }
        else if (mode === 'lifted') {
            if (e.key === 'ArrowDown' || e.key === 'Escape') {
                e.preventDefault();
                doPutBack();
            }
            else if (e.key === ' ' && !e.repeat && e.target === table) {
                e.preventDefault();
                startHold();
            }
        }
    });
    life.on(root, 'keyup', (e) => { if (e.key === ' ' && holding && e.target === table)
        stopHold(); });
    size();
    life.watch(table, size);
    return () => { life.end(); root.remove(); };
}
export function mountFind(host, data, cb = {}, opts = {}) {
    const life = new Life(), calm = isCalm(opts), snd = opts.sound;
    const places = data.places ?? 3;
    const word = { keep: 'Keep', leave: 'Leave', ask: 'Ask him', ...data.edge };
    const clutch = (data.clutch ?? []).slice(0, places);
    const left = [];
    let i = 0;
    const root = h('div', 'ah ah-find' + (calm ? ' ah-calm' : ''), { role: 'group', 'aria-label': 'What turns up' });
    const deck = h('div', 'ah-deck');
    const edges = {
        keep: h('span', 'ah-edge ah-edge-r', { 'aria-hidden': 'true' }), leave: h('span', 'ah-edge ah-edge-l', { 'aria-hidden': 'true' }),
        ask: h('span', 'ah-edge ah-edge-u', { 'aria-hidden': 'true' }),
    };
    edges.keep.textContent = word.keep;
    edges.leave.textContent = word.leave;
    edges.ask.textContent = word.ask;
    const said = h('p', 'ah-said', { 'aria-live': 'polite' });
    const strip = h('div', 'ah-clutch', { role: 'list', 'aria-label': `Your clutch, ${places} places` });
    const row = h('div', 'ah-row');
    const bLeave = button(word.leave, 'ah-btn ah-quiet'), bAsk = button(word.ask, 'ah-btn ah-quiet'), bKeep = button(word.keep);
    row.append(bLeave, bAsk, bKeep);
    deck.append(edges.leave, edges.keep, edges.ask);
    root.append(deck, said, strip, row);
    host.append(root);
    const slots = Array.from({ length: places }, () => {
        const s = h('div', 'ah-slot', { role: 'listitem' });
        strip.append(s);
        return s;
    });
    let full = null; // a find waiting for a place
    const giveUpBtns = [];
    const paintClutch = () => {
        giveUpBtns.length = 0;
        slots.forEach((s, k) => {
            const it = clutch[k];
            s.innerHTML = it ? `<div class="ah-plain ah-tab" data-k="${k}"><span>${esc(it.title)}</span></div>` : '<span class="ah-empty" aria-hidden="true"></span>';
            if (it && full) {
                const b = button('Take out', 'ah-btn ah-quiet ah-takeout', 'Take out ' + it.title.charAt(0).toLowerCase() + it.title.slice(1));
                life.on(b, 'click', () => giveUp(k));
                s.append(b);
                giveUpBtns.push(b);
            }
            s.setAttribute('aria-label', it ? it.title : 'Empty');
        });
        strip.classList.toggle('ah-full-ask', !!full);
    };
    let CW = 220, CH = 300, cur = null, under = null;
    let x = 0, y = 0, x0 = 0, y0 = 0, busy = false;
    const chCard = chan();
    const home = (v = []) => spring(life, [x, y], [0, 0], q => { x = q[0]; y = q[1]; place(); }, { v, k: 280, c: 22, calm, ch: chCard });
    const make = (f) => {
        const c = h('div', 'ah-paper ah-findcard', { role: 'img', 'aria-label': f.title + (f.line ? '. ' + f.line : '') });
        c.innerHTML = `<div class="ah-find-in"><p class="ah-find-t">${esc(f.title)}</p>${f.line ? `<p class="ah-find-l">${esc(f.line)}</p>` : ''}</div>`;
        return c;
    };
    const size = () => {
        const dw = deck.clientWidth, dh = deck.clientHeight;
        CH = Math.min(dh - 56, (dw - 72) * 1183 / 844, 380);
        CW = CH * 844 / 1183;
        root.style.setProperty('--cw', CW + 'px');
        root.style.setProperty('--ch', CH + 'px');
        place();
    };
    const place = () => {
        if (!cur)
            return;
        const r = calm ? 0 : clamp(x / CW, -1.5, 1.5) * 13 * lean;
        cur.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg)`;
        const dir = heading(x, y);
        const k = clamp(Math.hypot(x, y) / (CW * 0.45), 0, 1);
        edges.keep.style.opacity = dir === 'keep' ? String(k) : '0';
        edges.leave.style.opacity = dir === 'leave' ? String(k) : '0';
        edges.ask.style.opacity = dir === 'ask' ? String(k) : '0';
        edges.keep.style.transform = `translateY(-50%) translateX(${((1 - (dir === 'keep' ? k : 0)) * 14).toFixed(1)}px)`;
        edges.leave.style.transform = `translateY(-50%) translateX(${(-(1 - (dir === 'leave' ? k : 0)) * 14).toFixed(1)}px)`;
        edges.ask.style.transform = `translateX(-50%) translateY(${(-(1 - (dir === 'ask' ? k : 0)) * 14).toFixed(1)}px)`;
        if (under) {
            const s = 0.94 + 0.06 * k;
            under.style.transform = `translate(-50%,-50%) translate(0px,${(8 * (1 - k)).toFixed(1)}px) scale(${s.toFixed(3)})`;
        }
    };
    let lean = 1;
    const heading = (dx, dy) => {
        if (Math.hypot(dx, dy) < 6)
            return null;
        if (-dy > Math.abs(dx))
            return 'ask';
        if (dy > Math.abs(dx))
            return null;
        return dx > 0 ? 'keep' : 'leave';
    };
    const deal = () => {
        under?.remove();
        cur?.remove();
        cur = under = null;
        x = 0;
        y = 0;
        const f = data.finds[i];
        if (!f) {
            said.textContent = 'Nothing else turns up.';
            row.hidden = true;
            for (const e of Object.values(edges))
                e.style.opacity = '0';
            cb.onDone?.(clutch.slice(), left.slice());
            return;
        }
        if (data.finds[i + 1]) {
            under = make(data.finds[i + 1]);
            under.classList.add('ah-under');
            under.setAttribute('aria-hidden', 'true');
            deck.append(under);
        }
        cur = make(f);
        deck.append(cur);
        place();
        if (!calm)
            spring(life, [0, 30], [0, 0], v => { cur.style.opacity = String(1 - v[1] / 30); }, { k: 400, c: 34 });
    };
    const throwOff = async (vx, vy) => {
        const card = cur;
        if (calm) {
            await tween(life, 160, p => { card.style.opacity = String(1 - p); });
            return;
        }
        const sp = Math.max(Math.hypot(vx, vy), 1.4), ux = vx / (Math.hypot(vx, vy) || 1), uy = vy / (Math.hypot(vx, vy) || 1);
        const t0 = performance.now(), dist = Math.max(deck.clientWidth, deck.clientHeight) * 1.2;
        await new Promise(res => {
            const step = (t) => {
                const d = (t - t0) * sp;
                x += ux * sp * 16;
                y += uy * sp * 16;
                place();
                if (d < dist && Math.abs(x) < dist && Math.abs(y) < dist)
                    life.frame(step);
                else
                    res();
            };
            life.frame(step);
        });
    };
    const flyTo = async (card, slot) => {
        const a = card.getBoundingClientRect(), b = slot.getBoundingClientRect();
        const tx = b.left + b.width / 2 - (a.left + a.width / 2), ty = b.top + b.height / 2 - (a.top + a.height / 2);
        const s = Math.min(b.width / a.width, b.height / a.height);
        const x0 = x, y0 = y;
        if (calm) {
            await tween(life, 160, p => { card.style.opacity = String(1 - p); });
            return;
        }
        await tween(life, 380, p => {
            const arc = Math.sin(p * Math.PI) * -40;
            card.style.transform = `translate(-50%,-50%) translate(${(x0 + tx * p).toFixed(1)}px,${(y0 + ty * p + arc).toFixed(1)}px) rotate(${((1 - p) * clamp(x0 / CW, -1, 1) * 13).toFixed(2)}deg) scale(${(1 - (1 - s) * p).toFixed(3)})`;
        }, p => p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
    };
    const decide = async (dir, vx = 0, vy = 0) => {
        if (busy || !cur || full)
            return;
        const f = data.finds[i];
        busy = true;
        if (dir === 'ask') {
            snd?.play('ask');
            if (!calm)
                await spring(life, [x, y], [0, -CH * 0.18], v => { x = v[0]; y = v[1]; place(); }, { k: 500, c: 30 });
            const answer = cb.onAsk?.(f);
            said.textContent = answer || '';
            await spring(life, [x, y], [0, 0], v => { x = v[0]; y = v[1]; place(); }, { k: 220, c: 20, calm });
            busy = false;
            return;
        }
        said.textContent = '';
        if (dir === 'leave') {
            snd?.play('leave');
            await throwOff(Math.min(vx, -1.2), vy);
            left.push(f);
            cb.onLeave?.(f);
            i++;
            busy = false;
            deal();
            return;
        }
        if (clutch.length >= places) {
            // Full: the find waits above the clutch, and the clutch asks which one to give up.
            full = f;
            snd?.play('thud', 0.5);
            await spring(life, [x, y], [0, -CH * 0.05], v => { x = v[0]; y = v[1]; place(); }, { calm });
            said.textContent = `It shuts on ${places} things and not one more. Take one out, or leave this.`;
            paintClutch();
            paintButtons();
            busy = false;
            return;
        }
        snd?.play('keep');
        await flyTo(cur, slots[clutch.length]);
        clutch.push({ id: f.id, title: f.title });
        paintClutch();
        cb.onKeep?.(f);
        i++;
        busy = false;
        deal();
    };
    const giveUp = async (k, vx = 0, vy = -1.2) => {
        if (!full || busy)
            return;
        busy = true;
        const tab = slots[k].querySelector('.ah-tab');
        if (tab && !calm) {
            const t0 = performance.now();
            let tx = tabDX, ty = tabDY;
            await new Promise(res => {
                const step = (t) => {
                    tx += vx * 16;
                    ty += Math.min(vy, -1) * 16;
                    tab.style.transform = `translate(${tx}px,${ty}px) rotate(${(tx * 0.1).toFixed(1)}deg)`;
                    tab.style.opacity = String(1 - (t - t0) / 260);
                    if (t - t0 < 260)
                        life.frame(step);
                    else
                        res();
                };
                life.frame(step);
            });
        }
        tabDX = tabDY = 0;
        const gone = clutch.splice(k, 1)[0];
        snd?.play('leave', 0.6);
        const f = full;
        full = null;
        cb.onGiveUp?.(gone, f);
        paintClutch();
        paintButtons();
        said.textContent = '';
        busy = false;
        await decide('keep');
    };
    const leaveWaiting = async () => {
        if (!full)
            return;
        full = null;
        paintClutch();
        paintButtons();
        said.textContent = '';
        await decide('leave');
    };
    const paintButtons = () => {
        const waiting = !!full;
        bKeep.hidden = bAsk.hidden = waiting;
        bLeave.textContent = waiting ? 'Leave this one' : word.leave;
        if (waiting)
            (giveUpBtns[0] ?? bLeave).focus({ preventScroll: true });
    };
    // Dragging the card: 1:1, leaning the way it goes; the word for that edge comes up as it nears.
    draggable(life, deck, {
        follow: true,
        start: p => {
            if (busy || full || !cur || !(p.target instanceof Element) || !cur.contains(p.target))
                return false;
            stop(chCard);
            x0 = x;
            y0 = y;
            const r = cur.getBoundingClientRect();
            lean = p.y < r.top + r.height / 2 ? 1 : -1; // held low, it leans the other way, as paper does
        },
        move: p => { x = x0 + p.dx; y = y0 + p.dy; place(); },
        end: p => {
            if (p.cancelled)
                return void home();
            const dir = heading(x, y);
            const along = dir === 'ask' ? -p.vy : dir === 'keep' ? p.vx : dir === 'leave' ? -p.vx : 0;
            const far = dir === 'ask' ? -y > CH * 0.32 : Math.abs(x) > CW * 0.42;
            if (dir && (far || along > 0.45))
                return void decide(dir, p.vx, p.vy);
            home([p.vx * 1000, p.vy * 1000]);
        },
    });
    // Dragging a thing out of a full clutch gives it up.
    let tabDX = 0, tabDY = 0;
    draggable(life, strip, {
        start: p => { if (!full || busy || !(p.target instanceof Element) || !p.target.closest('.ah-tab'))
            return false; },
        move: p => {
            const el = slots[dragK]?.querySelector('.ah-tab');
            if (!el)
                return;
            tabDX = p.dx;
            tabDY = p.dy;
            el.style.transform = `translate(${p.dx}px,${p.dy}px) rotate(${(p.dx * 0.1).toFixed(1)}deg)`;
        },
        end: p => {
            const k = dragK;
            const el = slots[k]?.querySelector('.ah-tab');
            if (!el)
                return;
            const out = !p.cancelled && (tabDY < -46 || p.vy < -0.5 || Math.abs(tabDX) > slots[k].clientWidth);
            if (out)
                return void giveUp(k, p.vx, p.vy);
            const fx = tabDX, fy = tabDY;
            tabDX = tabDY = 0;
            spring(life, [fx, fy], [0, 0], v => { el.style.transform = `translate(${v[0]}px,${v[1]}px) rotate(${(v[0] * 0.1).toFixed(1)}deg)`; }, { calm });
        },
    });
    let dragK = 0;
    life.on(strip, 'pointerdown', (e) => {
        const t = e.target instanceof Element ? e.target.closest('.ah-tab') : null;
        if (t)
            dragK = Number(t.dataset.k);
    }, { capture: true });
    life.on(bKeep, 'click', () => decide('keep', 1.4, 0));
    life.on(bAsk, 'click', () => decide('ask'));
    life.on(bLeave, 'click', () => (full ? leaveWaiting() : decide('leave', -1.4, 0)));
    life.on(root, 'keydown', (e) => {
        if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' '))
            return;
        if (full) {
            const n = Number(e.key);
            if (n >= 1 && n <= clutch.length) {
                e.preventDefault();
                giveUp(n - 1);
            }
            else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                leaveWaiting();
            }
            return;
        }
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            decide('keep', 1.4, 0);
        }
        else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            decide('leave', -1.4, 0);
        }
        else if (e.key === 'ArrowUp') {
            e.preventDefault();
            decide('ask');
        }
    });
    deck.setAttribute('tabindex', '0');
    deck.setAttribute('aria-label', `What you found. Right arrow: ${word.keep.toLowerCase()}. Left: ${word.leave.toLowerCase()}. Up: ${word.ask.toLowerCase()}.`);
    paintClutch();
    paintButtons();
    deal();
    size();
    life.watch(deck, size);
    return () => { life.end(); root.remove(); };
}
export function mountLineup(host, data, cb = {}, opts = {}) {
    const life = new Life(), calm = isCalm(opts), snd = opts.sound, people = data.people;
    const held = data.held ? [...data.held] : ['', ''];
    const byId = (id) => people.find(p => p.id === id);
    const root = h('div', 'ah ah-line' + (calm ? ' ah-calm' : ''), { role: 'group', 'aria-label': data.heading ?? 'The people who were near' });
    const track = h('div', 'ah-track', { tabindex: '0', role: 'listbox', 'aria-label': 'Portraits. Left and right to look; Shift with an arrow puts the one in front at that side.' });
    const said = h('p', 'ah-said', { 'aria-live': 'polite' });
    const row = h('div', 'ah-row');
    const prev = button('‹', 'ah-btn ah-icon ah-quiet ah-nav ah-nav-l', 'The one before');
    const toL = button('To the left', 'ah-btn ah-quiet', 'Put them at the left');
    const toR = button('To the right', 'ah-btn ah-quiet', 'Put them at the right');
    const next = button('›', 'ah-btn ah-icon ah-quiet ah-nav ah-nav-r', 'The one after');
    row.append(toL, toR);
    const sides = [0, 1].map(k => {
        const s = button('', 'ah-side ah-side-' + (k ? 'r' : 'l'));
        return s;
    });
    const reader = h('div', 'ah-reader', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'A portrait, close' });
    reader.hidden = true;
    root.append(track, said, row, prev, next, sides[0], sides[1], reader);
    const behind = [track, row, prev, next, sides[0], sides[1]];
    host.append(root);
    const cards = people.map(p => {
        const c = h('div', 'ah-plain ah-portrait', { role: 'option', id: uid('p'), 'aria-label': p.name });
        c.innerHTML = `<div class="ah-frame"><img src="${esc(p.portrait)}" alt="" draggable="false"></div><p class="ah-name">${esc(p.name.replace(/^The /, ''))}</p><span class="ah-yours">Beside you</span>`;
        track.append(c);
        return c;
    });
    let at = 0, pos = 0, CW = 180, step = 200, lifted = -1, lx = 0, ly = 0, hot = -1;
    const chPos = chan(), chLift = chan(), chSide = [chan(), chan()];
    const small = () => host.clientWidth < 360;
    const size = () => {
        const tw = track.clientWidth, th = track.clientHeight;
        CW = Math.min(tw * 0.62, th * 0.8, 300);
        step = CW * 0.82;
        root.style.setProperty('--pw', CW + 'px');
        root.style.setProperty('--mid', (track.offsetTop + th / 2) + 'px');
        root.classList.toggle('ah-small', small());
        paint();
    };
    const paint = () => {
        cards.forEach((c, i) => {
            const d = i - pos;
            let tx = d * step, ty = 0, s = 1 - Math.min(Math.abs(d), 1.5) * 0.12, r = calm ? 0 : d * 3, o = Math.abs(d) > 2.6 ? 0 : 1;
            if (i === lifted) {
                tx = lx;
                ty = ly;
                s = 0.86;
                r = calm ? 0 : clamp(lx / 30, -8, 8);
                o = 1;
            }
            c.style.transform = `translate(-50%,-50%) translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`;
            c.style.opacity = String(o);
            c.style.zIndex = String(i === lifted ? 80 : 40 - Math.round(Math.abs(d) * 4));
            c.classList.toggle('ah-is-yours', held.includes(people[i].id));
            c.setAttribute('aria-selected', String(i === at));
        });
        track.setAttribute('aria-activedescendant', cards[at].id);
        prev.disabled = at === 0;
        next.disabled = at === people.length - 1;
        sides.forEach((s, k) => s.classList.toggle('ah-hot', hot === k));
    };
    let driftT0 = performance.now();
    const paintSides = () => {
        sides.forEach((s, k) => {
            const p = byId(held[k]);
            s.innerHTML = p
                ? `<span class="ah-sidecard"><img src="${esc(p.portrait)}" alt="" draggable="false"><span class="ah-cap">${esc(p.name.replace(/^The /, ''))}</span></span>`
                : `<span class="ah-sidecard ah-none"><span class="ah-plus" aria-hidden="true">+</span><span class="ah-cap">Nobody</span></span>`;
            s.setAttribute('aria-label', p ? `Beside you, ${k ? 'right' : 'left'}: ${p.name}. Open to read; drag away to let go.` : `${k ? 'Right' : 'Left'} side. Nobody yet.`);
        });
    };
    // The cards at the sides keep a little draught, at different times, so they never move as one.
    const drift = (t) => {
        if (!calm)
            sides.forEach((s, k) => {
                if (dragging === k)
                    return;
                const c = s.firstElementChild;
                if (!c)
                    return;
                const ph = (t - driftT0) / (k ? 4700 : 3900) * Math.PI * 2 + k * 2;
                c.style.transform = `translateY(${(Math.sin(ph) * 2.5).toFixed(2)}px) rotate(${((k ? 3 : -2.4) + Math.sin(ph) * 0.8).toFixed(2)}deg)`;
            });
        life.frame(drift);
    };
    const go = (i, v = 0) => {
        const to = clamp(i, 0, people.length - 1);
        if (to !== at) {
            at = to;
            snd?.play('tick');
        }
        spring(life, [pos], [at], x => { pos = x[0]; paint(); }, { v: [v], k: 240, c: 26, calm, ch: chPos });
    };
    const sideRect = (k) => sides[k].getBoundingClientRect();
    const putAt = async (k, i = at, fromLift = false) => {
        const p = people[i];
        if (held.includes(p.id)) {
            said.textContent = held[k] === p.id ? `${p.name} is already there.` : `${p.name} is already beside you.`;
            hot = -1;
            if (fromLift)
                spring(life, [lx, ly], [(i - pos) * step, 0], v => { lx = v[0]; ly = v[1]; paint(); }, { calm, ch: chLift }).then(ok => { if (ok) {
                    lifted = -1;
                    paint();
                } });
            else
                paint();
            return;
        }
        const c = cards[i];
        if (!calm) {
            const a = c.getBoundingClientRect(), b = sideRect(k);
            const tx = b.left + b.width / 2 - (a.left + a.width / 2), ty = b.top + b.height / 2 - (a.top + a.height / 2);
            const s0 = i === lifted ? 0.86 : 1, s1 = s0 * (b.width / a.width);
            const x0 = i === lifted ? lx : (i - pos) * step, y0 = i === lifted ? ly : 0;
            lifted = -1;
            await tween(life, 360, p => {
                c.style.transform = `translate(-50%,-50%) translate(${(x0 + tx * p).toFixed(1)}px,${(y0 + ty * p).toFixed(1)}px) rotate(${((k ? 34 : -34) * Math.sin(p * Math.PI) * 0.3).toFixed(1)}deg) scale(${(s0 + (s1 - s0) * p).toFixed(3)})`;
            });
        }
        lifted = -1;
        hot = -1;
        held[k] = p.id;
        snd?.play('click', 0.6);
        paintSides();
        paint();
        said.textContent = p.line ?? '';
        cb.onPlace?.(k, p);
    };
    const letGo = async (k, vx = 0, vy = 0) => {
        const p = byId(held[k]);
        if (!p)
            return;
        const c = sides[k].firstElementChild;
        dragging = k;
        if (c && !calm) {
            let x = dragDX, y = dragDY;
            const dir = k ? 1 : -1;
            const sp = Math.max(Math.abs(vx), 1.3);
            await tween(life, 260, q => {
                x += dir * sp * 16 * (vx ? Math.sign(vx) * dir : 1);
                y += vy * 16;
                c.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(x * 0.2).toFixed(1)}deg)`;
                c.style.opacity = String(1 - q);
            }, q => q);
        }
        dragDX = dragDY = 0;
        dragging = -1;
        held[k] = '';
        snd?.play('leave', 0.5);
        paintSides();
        paint();
        closeReader();
        said.textContent = '';
        cb.onRelease?.(k, p);
    };
    // Reading one: the portrait close, the house's one line, and two ways out.
    let readK = 0;
    const openReader = (k) => {
        const p = byId(held[k]);
        if (!p) {
            track.focus({ preventScroll: true });
            said.textContent = 'Find the one you mean, then bring them down to this side.';
            return;
        }
        readK = k;
        reader.innerHTML = `<div class="ah-plain ah-read"><div class="ah-frame"><img src="${esc(p.portrait)}" alt="Portrait of ${esc(p.name)}"></div><h3>${esc(p.name)}</h3>${p.line ? `<p>${esc(p.line)}</p>` : ''}</div><div class="ah-row"><button type="button" class="ah-btn ah-quiet" data-a="go">Let them go</button><button type="button" class="ah-btn" data-a="back">Put the card back</button></div>`;
        reader.hidden = false;
        behind.forEach(e => { e.inert = true; });
        snd?.play('lift', 0.6);
        cb.onRead?.(p);
        if (!calm)
            tween(life, 260, q => { reader.firstElementChild.style.transform = `translateY(${((1 - q) * 120).toFixed(1)}px) scale(${(0.6 + 0.4 * q).toFixed(3)})`; });
        reader.querySelector('[data-a="back"]').focus({ preventScroll: true });
    };
    const closeReader = () => {
        if (reader.hidden)
            return;
        reader.hidden = true;
        reader.innerHTML = '';
        behind.forEach(e => { e.inert = false; });
        sides[readK].focus({ preventScroll: true });
    };
    life.on(reader, 'click', (e) => {
        const a = e.target instanceof Element ? e.target.closest('[data-a]')?.dataset.a : undefined;
        if (a === 'go')
            letGo(readK);
        else if (a === 'back')
            closeReader();
    });
    // The track: sideways looks through; a downward drag lifts the one in front and it goes where the finger takes it.
    let axis = null, pos0 = 0;
    draggable(life, track, {
        start: () => { stop(chPos); if (lifted >= 0) {
            stop(chLift);
            lifted = -1;
        } axis = null; pos0 = pos; },
        move: p => {
            if (!axis)
                axis = Math.abs(p.dx) >= Math.abs(p.dy) ? 'x' : 'y';
            if (axis === 'x') {
                const was = Math.round(pos);
                pos = clamp(pos0 - p.dx / step, -0.4, people.length - 0.6);
                if (Math.round(pos) !== was)
                    snd?.play('tick', 0.4);
            }
            else {
                if (lifted < 0) {
                    lifted = at;
                    snd?.play('lift', 0.5);
                }
                lx = p.dx;
                ly = p.dy;
                const near = [0, 1].map(k => { const r = sideRect(k); return Math.hypot(p.x - (r.left + r.width / 2), p.y - (r.top + r.height / 2)); });
                const reach = Math.max(90, host.clientWidth * 0.3);
                hot = near[0] < reach && near[0] <= near[1] ? 0 : near[1] < reach ? 1 : -1;
            }
            paint();
        },
        end: p => {
            if (axis === 'y' && lifted >= 0) {
                if (!p.cancelled && hot >= 0)
                    return void putAt(hot, lifted, true);
                const i = lifted;
                hot = -1;
                spring(life, [lx, ly], [(i - pos) * step, 0], v => { lx = v[0]; ly = v[1]; paint(); }, { calm, ch: chLift }).then(ok => { if (ok) {
                    lifted = -1;
                    paint();
                } });
                return;
            }
            const flick = Math.abs(p.vx) > 0.4 ? -Math.sign(p.vx) : 0;
            go(Math.round(pos) + (Math.round(pos) === Math.round(pos0) ? flick : 0), -p.vx * 1000 / step);
        },
        tap: p => {
            const i = p.target instanceof Element ? cards.indexOf(p.target.closest('.ah-portrait')) : -1;
            if (i >= 0 && i !== at)
                go(i);
        },
    });
    // A card at the side: tap to read it, drag it away from its edge to let go.
    let dragging = -1, dragDX = 0, dragDY = 0, dragEnded = 0;
    sides.forEach((s, k) => {
        draggable(life, s, {
            follow: true,
            start: () => { if (!held[k])
                return; stop(chSide[k]); dragging = k; },
            move: p => {
                if (!held[k])
                    return;
                dragDX = p.dx;
                dragDY = p.dy;
                const c = s.firstElementChild;
                if (c)
                    c.style.transform = `translate(${p.dx}px,${p.dy}px) rotate(${(p.dx * 0.2).toFixed(1)}deg)`;
            },
            end: p => {
                dragEnded = performance.now();
                if (!held[k]) {
                    dragging = -1;
                    return;
                }
                const away = k ? p.dx : -p.dx;
                const offScreen = p.x < 0 || p.x > innerWidth || p.y < 0 || p.y > innerHeight;
                if (!p.cancelled && (away > 60 || p.dy < -110 || offScreen || (k ? p.vx : -p.vx) > 0.6))
                    return void letGo(k, p.vx, p.vy);
                const c = s.firstElementChild, fx = dragDX, fy = dragDY;
                dragDX = dragDY = 0;
                spring(life, [fx, fy], [0, 0], v => { if (c)
                    c.style.transform = `translate(${v[0]}px,${v[1]}px)`; }, { calm, ch: chSide[k] }).then(ok => { if (ok)
                    dragging = -1; });
            },
            tap: () => { dragging = -1; },
        });
        life.on(s, 'click', () => { if (performance.now() - dragEnded > 350)
            openReader(k); });
        life.on(s, 'keydown', (e) => { if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            letGo(k);
        } });
    });
    life.on(prev, 'click', () => go(at - 1));
    life.on(next, 'click', () => go(at + 1));
    life.on(toL, 'click', () => putAt(0));
    life.on(toR, 'click', () => putAt(1));
    life.on(track, 'keydown', (e) => {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            e.shiftKey ? putAt(0) : go(at - 1);
        }
        else if (e.key === 'ArrowRight') {
            e.preventDefault();
            e.shiftKey ? putAt(1) : go(at + 1);
        }
    });
    life.on(reader, 'keydown', (e) => { if (e.key === 'Escape')
        closeReader(); });
    paintSides();
    size();
    life.watch(track, size);
    life.frame(drift);
    return () => { life.end(); root.remove(); };
}
export function mountSeal(host, data = {}, cb = {}, opts = {}) {
    const life = new Life(), calm = isCalm(opts), snd = opts.sound;
    const root = h('div', 'ah ah-seal' + (calm ? ' ah-calm' : ''), { role: 'group', 'aria-label': data.label ?? 'The two halves of the wax' });
    const field = h('div', 'ah-seal-field');
    const halves = ['l', 'r'].map(k => {
        const el = h('div', 'ah-half ah-half-' + k, { tabindex: '0', role: 'button', 'aria-label': (k === 'l' ? 'Left' : 'Right') + ' half of the wax. Arrow keys move it.' }, waxSvg(k));
        field.append(el);
        return el;
    });
    const glow = h('div', 'ah-seal-glow', { 'aria-hidden': 'true' });
    field.append(glow);
    const said = h('p', 'ah-said', { 'aria-live': 'polite' });
    const row = h('div', 'ah-row');
    const join = button('Press them together');
    row.append(join);
    root.append(field, said, row);
    host.append(root);
    let D = 140, FW = 300, FH = 300, done = false;
    // Each half's box sits at an offset from the joining point. Joined is both at zero.
    const at = [{ x: -90, y: 30, r: -14 }, { x: 90, y: -30, r: 11 }];
    const r0 = [-14, 11];
    const size = () => {
        FW = field.clientWidth;
        FH = field.clientHeight;
        D = Math.min(FW * 0.5, FH * 0.5, 200);
        root.style.setProperty('--d', D + 'px');
        if (!done && !moved) {
            const sx = Math.max(FW / 2 - D * 0.5 - 10, D * 0.3);
            at[0].x = -sx;
            at[0].y = D * 0.22;
            at[1].x = sx;
            at[1].y = -D * 0.22;
        }
        paint();
    };
    let moved = false;
    const paint = () => halves.forEach((el, k) => {
        const a = at[k], d = Math.hypot(at[0].x - at[1].x, at[0].y - at[1].y);
        const r = done ? 0 : calm ? 0 : r0[k] * clamp(d / (D * 1.2), 0, 1);
        el.style.transform = `translate(-50%,-50%) translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) rotate(${r.toFixed(2)}deg)`;
    });
    const keepIn = (k) => {
        at[k].x = clamp(at[k].x, -FW / 2 + D * 0.1, FW / 2 - D * 0.1);
        at[k].y = clamp(at[k].y, -FH / 2 + D * 0.3, FH / 2 - D * 0.3);
    };
    const close = () => Math.hypot(at[0].x - at[1].x, at[0].y - at[1].y) < Math.max(14, D * 0.09);
    const click = async () => {
        if (done)
            return;
        done = true;
        const mx = (at[0].x + at[1].x) / 2, my = (at[0].y + at[1].y) / 2;
        const s = at.map(a => ({ ...a }));
        await tween(life, calm ? 100 : 90, p => { at.forEach((a, k) => { a.x = s[k].x + (mx - s[k].x) * p; a.y = s[k].y + (my - s[k].y) * p; }); paint(); }, p => p * p);
        snd?.play('click');
        root.classList.add('ah-joined');
        glow.style.transform = `translate(-50%,-50%) translate(${mx}px,${my}px)`;
        if (!calm)
            tween(life, 500, p => { glow.style.opacity = String(Math.sin(p * Math.PI) * 0.9); glow.style.transform = `translate(-50%,-50%) translate(${mx}px,${my}px) scale(${0.8 + p * 0.5})`; });
        halves.forEach(el => { el.setAttribute('aria-label', 'The wax, whole'); el.setAttribute('tabindex', '-1'); });
        join.hidden = true;
        said.textContent = 'Whole.';
        cb.onJoined?.();
    };
    halves.forEach((el, k) => {
        let x0 = 0, y0 = 0;
        draggable(life, el, {
            follow: true,
            start: () => { if (done)
                return false; x0 = at[k].x; y0 = at[k].y; el.classList.add('ah-held'); snd?.play('lift', 0.4); },
            move: p => {
                if (done)
                    return;
                moved = true;
                at[k].x = x0 + p.dx;
                at[k].y = y0 + p.dy;
                keepIn(k);
                paint();
                if (close())
                    click();
            },
            end: () => { el.classList.remove('ah-held'); if (!done)
                snd?.play('thud', 0.3); },
            tap: () => el.classList.remove('ah-held'),
        });
        life.on(el, 'keydown', (e) => {
            const s = e.shiftKey ? 24 : 8;
            const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
            if (!d || done)
                return;
            e.preventDefault();
            moved = true;
            at[k].x += d[0];
            at[k].y += d[1];
            keepIn(k);
            paint();
            if (close())
                click();
        });
    });
    life.on(join, 'click', async () => {
        if (done)
            return;
        const s = at.map(a => ({ ...a }));
        const mx = (s[0].x + s[1].x) / 2, my = (s[0].y + s[1].y) / 2;
        await tween(life, calm ? 160 : 520, p => { at.forEach((a, k) => { a.x = s[k].x + (mx - s[k].x) * p; a.y = s[k].y + (my - s[k].y) * p; }); paint(); });
        click();
    });
    size();
    life.watch(field, size);
    return () => { life.end(); root.remove(); };
}
/* ------------------------------------------------------------------ the sounds, made in code */
/** Small sounds from noise and tone, no files. Starts silent until `on` is set and a touch has happened. */
export function makeSound() {
    let ctx = null;
    let noise = null;
    const api = {
        on: false,
        play(cue, strength = 1) {
            if (!api.on)
                return;
            try {
                ctx ??= new AudioContext();
                if (ctx.state === 'suspended')
                    void ctx.resume();
                if (!noise) {
                    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
                    const d = noise.getChannelData(0);
                    for (let i = 0; i < d.length; i++)
                        d[i] = Math.random() * 2 - 1;
                }
                const t = ctx.currentTime, g = strength * 0.5;
                const burst = (dur, f, q, vol, at = 0, type = 'bandpass') => {
                    const s = ctx.createBufferSource();
                    s.buffer = noise;
                    const b = ctx.createBiquadFilter();
                    b.type = type;
                    b.frequency.value = f;
                    b.Q.value = q;
                    const e = ctx.createGain();
                    e.gain.setValueAtTime(0, t + at);
                    e.gain.linearRampToValueAtTime(vol * g, t + at + Math.min(0.012, dur / 4));
                    e.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
                    s.connect(b).connect(e).connect(ctx.destination);
                    s.start(t + at);
                    s.stop(t + at + dur + 0.02);
                };
                const tone = (dur, f0, f1, vol, at = 0, type = 'sine') => {
                    const o = ctx.createOscillator();
                    o.type = type;
                    o.frequency.setValueAtTime(f0, t + at);
                    o.frequency.exponentialRampToValueAtTime(f1, t + at + dur);
                    const e = ctx.createGain();
                    e.gain.setValueAtTime(0, t + at);
                    e.gain.linearRampToValueAtTime(vol * g, t + at + 0.008);
                    e.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
                    o.connect(e).connect(ctx.destination);
                    o.start(t + at);
                    o.stop(t + at + dur + 0.02);
                };
                switch (cue) {
                    case 'paper':
                        burst(0.16, 2400, 0.7, 0.35);
                        break;
                    case 'turn':
                        burst(0.28, 1600, 0.5, 0.3);
                        burst(0.1, 4200, 1, 0.15, 0.12);
                        break;
                    case 'tick':
                        burst(0.03, 3800, 2, 0.35);
                        break;
                    case 'lift':
                        burst(0.12, 1800, 0.8, 0.22);
                        break;
                    case 'wax':
                        tone(0.5, 110, 80, 0.25);
                        burst(0.4, 600, 0.6, 0.12);
                        break;
                    case 'seal':
                        tone(0.18, 90, 50, 0.6);
                        burst(0.08, 900, 1, 0.3);
                        break;
                    case 'keep':
                        burst(0.06, 900, 1.2, 0.4);
                        tone(0.12, 180, 120, 0.25, 0.02);
                        break;
                    case 'leave':
                        burst(0.22, 1200, 0.4, 0.28);
                        break;
                    case 'ask':
                        tone(0.18, 440, 660, 0.12);
                        break;
                    case 'ink':
                        burst(0.09, 5200, 3, 0.18);
                        break;
                    case 'click':
                        burst(0.02, 3000, 4, 0.6);
                        tone(0.07, 1300, 900, 0.18, 0.01, 'triangle');
                        break;
                    case 'thud':
                        tone(0.12, 120, 70, 0.4);
                        break;
                }
            }
            catch { /* no sound on this device */ }
        },
    };
    return api;
}
