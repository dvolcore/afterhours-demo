/*ah-guard*/if(window.AHB&&AHB.id!=="202612182000-h26polish")throw AHB.stale("room/mask/mask.js");
/* THE MASK: the porter's gold sunburst, in your hands.
   window.ahMask(host, opts) -> {ready: Promise<boolean>, done: Promise<'raised'>, destroy()}
   opts: {base (folder of mask.bin/json, default: this script's folder), three (url of three.ah.js if AHTHREE is not loaded),
          calm, sound:{on(),ctx()}, backdrop: the <video>/<img> last shown, from:{x,y,w} where the film's mask sits (0..1 of the stage),
          autoRaise: ms before it raises itself (default 16000), label}
   ready resolves false (and nothing is left behind) when WebGL is missing, calm is set or loading takes over 2.5 s:
   the caller then shows ahMask.still (a picture of this same mask) and its own button.
   The raise ends on the eye openings, then black: the film (about 20.2 s) takes over from there. */
(function () {
  const SCRIPT = document.currentScript && document.currentScript.src;
  const BASE = SCRIPT ? SCRIPT.replace(/[^/]*$/, '') : 'mask/';
  const css = `
.ahm{position:absolute;inset:0;overflow:hidden;background:#08090b;touch-action:none;user-select:none;-webkit-user-select:none;z-index:5}
.ahm-back{position:absolute;inset:-30px;background-size:cover;background-position:50% 50%;transform:scale(1.04);opacity:0;transition:opacity .5s,filter 1.1s;filter:blur(0) brightness(1)}
.ahm.on .ahm-back{opacity:1;filter:blur(16px) brightness(.32) saturate(.85)}
.ahm canvas{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none}
.ahm-shade{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 70% 60% at 50% 45%,rgba(8,9,11,0) 40%,rgba(8,9,11,.65) 100%)}
.ahm-dark{position:absolute;inset:0;pointer-events:none;background:#000;opacity:0}
.ahm-row{position:absolute;left:0;right:0;bottom:max(22px,env(safe-area-inset-bottom));display:flex;justify-content:center;gap:12px;pointer-events:none;transition:opacity .4s}
.ahm-btn{pointer-events:auto;min-height:48px;min-width:44px;padding:0 26px;border:1px solid rgba(224,193,127,.75);border-radius:2px;
 background:linear-gradient(#141518,#08090b);color:#f5dfac;font:500 20px/1 'Cormorant Garamond',Georgia,serif;letter-spacing:.06em;
 box-shadow:0 10px 30px rgba(0,0,0,.6),inset 0 1px 0 rgba(245,223,172,.18);cursor:pointer}
.ahm-btn:focus-visible{outline:2px solid #f5dfac;outline-offset:3px}
.ahm-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}`;

  function addCss() {
    if (document.getElementById('ahm-css')) return;
    const s = document.createElement('style'); s.id = 'ahm-css'; s.textContent = css; document.head.appendChild(s);
  }
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function hasGL() {
    try { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); if (!g) return false; const l = g.getExtension('WEBGL_lose_context'); l && l.loseContext(); return true; } catch (e) { return false; }
  }

  /* ------------------------------------------------------------ sound, made on the moment */
  function makeSound(opt) {
    const on = () => { try { return !!(opt && opt.on && opt.on()); } catch (e) { return false; } };
    const ctx = () => { try { return opt && opt.ctx && opt.ctx(); } catch (e) { return null; } };
    let last = 0;
    function out(ac, gain) { const g = ac.createGain(); g.gain.value = gain; g.connect(ac.destination); return g; }
    function noise(ac, dur) { const b = ac.createBuffer(1, Math.max(1, ac.sampleRate * dur | 0), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s; }
    return {
      // struck metal: inharmonic partials with fast decay, a little pan
      chime(level = 1, pan = 0) {
        if (!on()) return; const ac = ctx(); if (!ac) return; const t = ac.currentTime;
        const o = out(ac, 0.11 * level); let node = o;
        if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; p.connect(o); node = p; }
        [[2093, 1], [3271, .55], [4410, .35], [5920, .22], [7890, .12]].forEach(([f, a], i) => {
          const os = ac.createOscillator(), g = ac.createGain(); os.type = 'sine'; os.frequency.value = f * (1 + (Math.random() - .5) * .006);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + .9 / (1 + i * .5));
          os.connect(g); g.connect(node); os.start(t); os.stop(t + 1.2);
        });
      },
      // pearls ticking against the gold
      tick(level = 1) {
        if (!on()) return; const ac = ctx(); if (!ac) return; const now = ac.currentTime; if (now - last < .07) return; last = now;
        const s = noise(ac, .03), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3800 + Math.random() * 1800; f.Q.value = 6;
        const g = ac.createGain(); g.gain.setValueAtTime(.16 * level, now); g.gain.exponentialRampToValueAtTime(.001, now + .04);
        s.connect(f); f.connect(g); g.connect(ac.destination); s.start(now);
      },
      // the lift: cloth-soft air rising, then a low close
      lift() {
        if (!on()) return; const ac = ctx(); if (!ac) return; const t = ac.currentTime;
        const s = noise(ac, 1.2), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .8;
        f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1600, t + .9);
        const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .45); g.gain.linearRampToValueAtTime(0, t + 1.1);
        s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t);
      },
      close() {
        if (!on()) return; const ac = ctx(); if (!ac) return; const t = ac.currentTime;
        const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(48, t + .5);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .7);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .8);
      }
    };
  }

  /* ------------------------------------------------------------ the room the gold reflects (made, not downloaded) */
  function makeEnv(T, renderer, tint) {
    const W = 256, H = 128, d = new Float32Array(W * H * 4);
    // three's equirect: +x at the centre, the camera side (+z) at u = .75, i.e. az = +pi/2
    const F = Math.PI / 2;
    const cand = [ // azimuth, elevation, size, strength: sconces and candles round a stone hall
      [F - .75, .32, .05, 60], [F + .7, .28, .045, 55], [F + .15, .62, .06, 30], [F - 2.2, .3, .05, 35], [F + 2.5, .26, .05, 30], [F + 3.1, .5, .05, 22], [F - 1.4, .05, .04, 25]];
    for (let y = 0; y < H; y++) {
      const el = (0.5 - (y + .5) / H) * Math.PI;
      for (let x = 0; x < W; x++) {
        const az = ((x + .5) / W - .5) * 2 * Math.PI;
        let da0 = az - F; da0 = Math.atan2(Math.sin(da0), Math.cos(da0));
        // stone: warm, dark, a bit brighter at eye level, floor darker
        let base = .11 + .09 * Math.exp(-Math.pow(el / .5, 2));
        if (el < -.25) base *= .5;
        // the warm room light falling on her from the front and above: a big soft wash behind the viewer
        base += .55 * Math.exp(-(Math.pow(da0 / 1.0, 2) + Math.pow((el - .3) / .55, 2)));
        base += 2.2 * Math.exp(-(Math.pow((da0 + .45) / .32, 2) + Math.pow((el - .42) / .22, 2)));
        base += .35 * Math.exp(-(Math.pow((da0 + .9) / .5, 2) + Math.pow((el - .1) / .3, 2)));
        // the floor in front catches some of it
        base += .12 * Math.exp(-(Math.pow(da0 / 1.2, 2) + Math.pow((el + .5) / .3, 2)));
        let r = base * tint[0], g = base * tint[1] * .9, b = base * tint[2] * .72;
        const cw = .15 * Math.exp(-(Math.pow((Math.abs(da0) - 2.9) / .35, 2) + Math.pow((el - .55) / .2, 2)));
        r += cw * .6; g += cw * .75; b += cw * 1.1;
        for (const [ca, ce, cs, cp] of cand) {
          let da = az - ca; da = Math.atan2(Math.sin(da), Math.cos(da));
          const k = Math.exp(-(da * da + Math.pow(el - ce, 2)) / (cs * cs)) * cp;
          r += k; g += k * .72; b += k * .38;
        }
        const i = (y * W + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 1;
      }
    }
    const tex = new T.DataTexture(d, W, H, 1023, 1015); tex.mapping = 303; tex.colorSpace = T.LinearSRGBColorSpace; tex.needsUpdate = true;
    const pm = new T.PMREMGenerator(renderer); const rt = pm.fromEquirectangular(tex); pm.dispose(); tex.dispose();
    return rt;
  }

  function tintOf(el) {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d');
      x.drawImage(el, 0, 0, 8, 8); const p = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0;
      for (let i = 0; i < p.length; i += 4) { r += p[i]; g += p[i + 1]; b += p[i + 2]; }
      const m = Math.max(r, g, b) || 1; return [Math.max(.6, r / m), Math.max(.55, g / m), Math.max(.45, b / m)];
    } catch (e) { return [1, .86, .68]; }
  }

  function snapshot(el) {
    try {
      if (!el) return '';
      if (el.tagName === 'IMG') return el.currentSrc || el.src;
      const w = el.videoWidth || el.width, h = el.videoHeight || el.height; if (!w) return '';
      const c = document.createElement('canvas'); const s = Math.min(1, 540 / w); c.width = w * s; c.height = h * s;
      c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8);
    } catch (e) { return ''; }
  }

  /* ------------------------------------------------------------ geometry: our own light binary from Blender */
  async function loadModel(base, signal) {
    const [hj, bin] = await Promise.all([
      fetch(base + 'mask.json', { signal }).then(r => { if (!r.ok) throw new Error('json'); return r.json(); }),
      fetch(base + 'mask.bin', { signal }).then(r => { if (!r.ok) throw new Error('bin'); return r.arrayBuffer(); })]);
    return { head: hj, bin };
  }
  function buildGeo(T, head, bin, g) {
    const n = g.n, mn = head.min, ex = head.ext;
    const q = new Uint16Array(bin, g.pos, n * 3), p = new Float32Array(n * 3);
    const pv = g.pivot || [0, 0, 0];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = mn[k] + q[i * 3 + k] / 65535 * ex[k] - pv[k];
    const nr = new Int8Array(bin, g.nrm, n * 3);
    const ao = new Uint8Array(bin, g.ao, n), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.pow(ao[i] / 255, 1.25); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = a; }
    const idx = g.u32 ? new Uint32Array(bin, g.idx, g.i) : new Uint16Array(bin, g.idx, g.i);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(p, 3));
    geo.setAttribute('normal', new T.BufferAttribute(new Int8Array(nr), 3, true));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.setIndex(new T.BufferAttribute(g.u32 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
    geo.computeBoundingSphere();
    return geo;
  }

  function goldMaterial(T, rough) {
    const m = new T.MeshPhysicalMaterial({ color: new T.Color(1.0, 0.85, 0.55), metalness: 1, roughness: rough, vertexColors: true, envMapIntensity: 1.0 });
    m.onBeforeCompile = sh => {
      // antique: crevices (baked occlusion) are darker, duller and browner; high points are worn bright;
      // a fine hammered grain (object space, so it stays on the metal as it turns) breaks every highlight
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vObj;
          float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          float gr = vn(vObj * 22.0) * 0.6 + vn(vObj * 61.0) * 0.4;
          roughnessFactor = clamp(roughnessFactor + (gr - 0.5) * 0.16, 0.05, 1.0);
          #ifdef USE_COLOR
          roughnessFactor = clamp(roughnessFactor + (1.0 - vColor.r) * 0.4, 0.0, 1.0);
          #endif`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float gc = vn(vObj * 9.0);
          diffuseColor.rgb *= 0.92 + 0.14 * gc;
          #ifdef USE_COLOR
          diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.44, 0.34, 0.19), diffuseColor.rgb * vec3(1.02, 1.0, 0.96), smoothstep(0.2, 0.97, vColor.r));
          #endif`);
    };
    return m;
  }

  /* ------------------------------------------------------------ the module */
  function ahMask(host, opts) {
    opts = opts || {};
    const base = opts.base || BASE;
    let killed = false, raf = 0, renderer = null, envRT = null, ro = null, timers = [];
    const disposables = [];
    let resolveReady, resolveDone;
    const ready = new Promise(r => resolveReady = r);
    const done = new Promise(r => resolveDone = r);
    const snd = makeSound(opts.sound);
    const abort = new AbortController();

    addCss();
    const root = document.createElement('div'); root.className = 'ahm';
    const back = document.createElement('div'); back.className = 'ahm-back';
    const shade = document.createElement('div'); shade.className = 'ahm-shade';
    const dark = document.createElement('div'); dark.className = 'ahm-dark';
    const row = document.createElement('div'); row.className = 'ahm-row';
    row.style.visibility = 'hidden'; row.style.opacity = 0; // the button waits until the mask has drawn its first frame
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ahm-btn'; btn.textContent = opts.label || 'Raise the mask';
    const live = document.createElement('p'); live.className = 'ahm-sr'; live.setAttribute('aria-live', 'polite');
    row.appendChild(btn);

    function fail() {
      if (killed) return; resolveReady(false); destroy();
    }
    if (opts.calm || !hasGL()) { Promise.resolve().then(fail); return { ready, done, destroy }; }
    const overTime = setTimeout(() => { if (!started) { abort.abort(); fail(); } }, 2500); timers.push(overTime);
    let started = false;

    (async () => {
      try {
        if (!window.AHTHREE) await loadScript(opts.three || (base + 'three.ah.js'));
        const model = await loadModel(base, abort.signal);
        if (killed) return;
        start(window.AHTHREE, model);
      } catch (e) { if (!killed) fail(); }
    })();

    function start(T, model) {
      started = true; clearTimeout(overTime);
      const snap = snapshot(opts.backdrop); if (snap) back.style.backgroundImage = `url("${snap}")`;
      const canvas = document.createElement('canvas'); canvas.tabIndex = 0;
      canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'The gold sunburst mask: amber stone, pearls, spikes. Drag to turn it, drag up to raise it.');
      root.append(back, canvas, shade, dark, row, live);
      host.appendChild(root);
      try {
        renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      } catch (e) { fail(); return; }
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = 4; renderer.toneMappingExposure = 1.0;
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); finish(true); });

      const scene = new T.Scene();
      envRT = makeEnv(T, renderer, opts.backdrop ? tintOf(opts.backdrop) : [1, .86, .68]);
      scene.environment = envRT.texture;
      const cam = new T.PerspectiveCamera(26, 1, .1, 200);

      const key = new T.DirectionalLight(0xffe4bd, 1.6); scene.add(key); scene.add(key.target);
      const candle = new T.PointLight(0xffc583, 30, 30, 2); scene.add(candle);

      const mask = new T.Group(); const turn = new T.Group(); turn.add(mask); scene.add(turn);
      const mGold = goldMaterial(T, .27), mSpike = goldMaterial(T, .2);
      const mPearl = new T.MeshPhysicalMaterial({ color: 0xcbbfa8, roughness: .3, metalness: 0, clearcoat: 1, clearcoatRoughness: .08, sheen: .5, sheenColor: new T.Color(0xffd9c4), sheenRoughness: .35, iridescence: .4, iridescenceIOR: 1.5, envMapIntensity: .75 });
      const mGem = new T.MeshPhysicalMaterial({ color: 0x1a0700, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, ior: 1.6, specularIntensity: 1, emissive: new T.Color(0x7a3000), emissiveIntensity: 1, flatShading: false, envMapIntensity: 1.2 });
      mGem.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float facing = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
          totalEmissiveRadiance = mix(vec3(0.02, 0.003, 0.0), vec3(0.42, 0.11, 0.004), pow(facing, 1.3)) + vec3(0.5, 0.2, 0.02) * pow(facing, 40.0);`);
      };
      disposables.push(mGold, mSpike, mPearl, mGem);
      const mats = { gold: mGold, spikes: mSpike, pearls: mPearl, gems: mGem };
      const drops = {};
      for (const g of model.head.groups) {
        const geo = buildGeo(T, model.head, model.bin, g); disposables.push(geo);
        const nm = g.name.split('_');
        const mat = mats[g.name] || (nm[1] === 'pearl' ? mPearl : mGold);
        const mesh = new T.Mesh(geo, mat);
        if (g.pivot) {
          let d = drops[nm[0]];
          if (!d) { d = drops[nm[0]] = { piv: new T.Group(), p: new T.Vector3(...g.pivot), bob: null, prev: null }; d.piv.position.copy(d.p); mask.add(d.piv); }
          d.piv.add(mesh);
        } else mask.add(mesh);
      }
      // the mask's own centre: between the eyes, a little up
      mask.position.set(0, -1.0, 0);

      /* -------------------------------------------- state */
      const st = {
        yaw: 0, pitch: 0, vy: 0, vp: 0, tyaw: 0, tpitch: 0,
        raise: 0, vr: 0, traise: 0, committed: false, entered: 0,
        drag: null, idleT: 0, t: 0, lightA: -.6, lightV: 0
      };
      let W = 1, H = 1, aspect = 1;
      function fit() {
        const r = root.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); aspect = W / H;
        const pr = Math.min(window.devicePixelRatio || 1, 2) * quality;
        renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
        cam.aspect = aspect; cam.updateProjectionMatrix();
      }
      let quality = 1;
      ro = new ResizeObserver(fit); ro.observe(root); fit();

      // the hero distance: the whole sunburst (about 10.4 wide, 7 tall) fills the stage's width
      function frameD() { // distance at which one eye opening is about 80% of the stage's width
        const vf = cam.fov * Math.PI / 180, w = 2 * Math.tan(vf / 2) * aspect; return 1.35 / (w * .8);
      }
      function heroDist() {
        const vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
        return Math.max(4.9 / Math.tan(hf / 2), 4.4 / Math.tan(vf / 2));
      }

      /* -------------------------------------------- input */
      const pos = e => ({ x: e.clientX, y: e.clientY });
      function down(e) {
        if (st.committed) return;
        if (e.target === btn) return;
        canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
        const p = pos(e); st.drag = { x0: p.x, y0: p.y, x: p.x, y: p.y, t0: performance.now(), yaw0: st.tyaw, pitch0: st.tpitch, moved: 0, up: 0, lastX: p.x, lastT: performance.now(), vx: 0 };
        st.idleT = 0;
      }
      function move(e) {
        const d = st.drag; if (!d) return; const p = pos(e);
        const dx = p.x - d.x0, dy = p.y - d.y0; d.moved = Math.max(d.moved, Math.hypot(dx, dy));
        const now = performance.now(); d.vx = (p.x - d.lastX) / Math.max(1, now - d.lastT); d.lastX = p.x; d.lastT = now;
        // sideways turns it; upward lifts it toward your face; small downward tips it
        st.tyaw = clamp(d.yaw0 + dx / W * 2.6, -1.05, 1.05);
        const upf = -dy / H;
        if (upf > .04) { st.traise = clamp((upf - .04) * 1.9, 0, .9); st.tpitch = d.pitch0 * (1 - st.traise); }
        else { st.traise = 0; st.tpitch = clamp(d.pitch0 + dy / H * 1.6, -.5, .55); }
        st.idleT = 0;
      }
      function up(e) {
        const d = st.drag; if (!d) return; st.drag = null;
        const dt = performance.now() - d.t0;
        if (d.moved < 8 && dt < 450) { raiseNow(); return; } // a tap always hurries
        if (st.traise > .45) { raiseNow(); return; }
        st.traise = 0; st.vy += d.vx * 2.2; // flick keeps turning with weight
      }
      function key_(e) {
        if (st.committed) return;
        const k = e.key;
        if (k === 'ArrowLeft') { st.tyaw = clamp(st.tyaw - .3, -1.05, 1.05); st.idleT = 0; e.preventDefault(); }
        else if (k === 'ArrowRight') { st.tyaw = clamp(st.tyaw + .3, -1.05, 1.05); st.idleT = 0; e.preventDefault(); }
        else if (k === 'ArrowDown') { st.tpitch = clamp(st.tpitch + .2, -.5, .55); st.idleT = 0; e.preventDefault(); }
        else if (k === 'ArrowUp' || k === 'Enter' || k === ' ') { if (e.target === btn && k !== 'ArrowUp') return; raiseNow(); e.preventDefault(); }
      }
      canvas.addEventListener('pointerdown', down);
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      root.addEventListener('keydown', key_);
      btn.addEventListener('click', raiseNow);

      function raiseNow() {
        if (st.committed) return; st.committed = true; st.drag = null; st.traise = 1;
        back.style.transition = 'opacity .5s'; row.style.opacity = 0; btn.disabled = true; btn.setAttribute('aria-hidden', 'true');
        live.textContent = 'You raise the mask.';
        snd.lift();
      }

      /* -------------------------------------------- pearls on chains: verlet pendulums in world space */
      const tmpV = new T.Vector3(), tmpQ = new T.Quaternion(), tmpM = new T.Matrix4(), DOWN = new T.Vector3(0, -1, 0);
      const CH = 1.05;
      function swing(dt) {
        for (const k in drops) {
          const d = drops[k];
          d.piv.parent.updateWorldMatrix(true, false);
          const pw = d.p.clone().applyMatrix4(d.piv.parent.matrixWorld);
          if (!d.bob) { d.bob = pw.clone().add(new T.Vector3(0, -CH, 0)); d.prev = d.bob.clone(); }
          const v = d.bob.clone().sub(d.prev).multiplyScalar(.965);
          d.prev.copy(d.bob);
          d.bob.add(v).add(new T.Vector3(0, -30 * dt * dt, 0));
          const dir = d.bob.clone().sub(pw); const len = dir.length() || 1; dir.multiplyScalar(1 / len);
          // a chain can't stretch, and it can't swing through the mask
          d.bob.copy(pw).addScaledVector(dir, CH);
          const speed = v.length() / Math.max(dt, .001);
          if (speed > 3.2 && Math.random() < .25) snd.tick(Math.min(1, speed / 9));
          // into the mask's local frame: rotate the pivot so its -Y looks along dir
          tmpQ.copy(d.piv.parent.getWorldQuaternion(new T.Quaternion())).invert();
          const local = dir.clone().applyQuaternion(tmpQ);
          d.piv.quaternion.setFromUnitVectors(DOWN, local.normalize());
        }
      }

      /* -------------------------------------------- the handover: from where the film's mask is to your hands */
      const from = opts.from || { x: .51, y: .52, w: .63 };
      let enterT = 0; const ENTER = opts.calm ? 0 : 1.25;
      requestAnimationFrame(() => root.classList.add('on'));
      snd.chime(.8, -.1);
      timers.push(setTimeout(() => { if (!st.committed) live.textContent = 'The mask is in your hands. Drag to turn it; drag up or use the button to raise it.'; }, 900));
      const autoRaise = opts.autoRaise == null ? 16000 : opts.autoRaise;

      let last = performance.now(), slow = 0, closing = 0, finished = false, shown = false;
      function frame(now) {
        if (killed) return;
        raf = requestAnimationFrame(frame);
        if (document.hidden) { last = now; return; }
        let dt = Math.min(.05, (now - last) / 1000); last = now;
        // drop resolution before frames
        if (dt > .024) { slow++; if (slow > 40 && quality > .6) { quality -= .15; slow = 0; fit(); } } else slow = Math.max(0, slow - 1);
        st.t += dt; st.idleT += dt; enterT += dt;
        if (!st.committed && autoRaise > 0 && st.idleT * 1000 > autoRaise) raiseNow();

        // idle: it drifts as a held thing does, and turns a little by itself so the light runs over it
        if (!st.drag && !st.committed) {
          const idle = Math.min(1, Math.max(0, st.idleT - 1.6) / 2);
          st.tyaw += ((Math.sin(st.t * .42) * .38) - st.tyaw) * dt * .6 * idle;
          st.tpitch += ((Math.sin(st.t * .31 + 1) * .08 - .02) - st.tpitch) * dt * .8 * idle;
          if (st.idleT > 8) st.traise = .12 + .08 * Math.sin((st.idleT - 8) * 2.2); // it wants to go up
          else if (st.idleT > 1) st.traise = 0;
        }
        // springs with weight: a little overshoot, then settle
        const k = 38, c = 9.5;
        st.vy += ((st.tyaw - st.yaw) * k - st.vy * c) * dt; st.yaw += st.vy * dt;
        if (!st.drag) st.tyaw += st.vy * dt * .15;
        st.vp += ((st.tpitch - st.pitch) * k - st.vp * c) * dt; st.pitch += st.vp * dt;
        const kr = st.committed ? 16 : 30, cr = st.committed ? 7.5 : 9;
        if (!st.committed) { st.vr += ((st.traise - st.raise) * kr - st.vr * cr) * dt; st.raise += st.vr * dt; }
        else {
          // the raise, timed: up to your face (.95 s), a breath on the eye opening (.4 s), then through (.35 s)
          if (st.cT == null) { st.cT = 0; st.r0 = clamp(st.raise, 0, .7); }
          st.cT += dt; const c = st.cT;
          st.raise = c < .95 ? lerp(st.r0, .8, smooth(0, .95, c)) : c < 1.35 ? lerp(.8, .83, (c - .95) / .4) : Math.min(1, lerp(.83, 1, Math.pow((c - 1.35) / .35, 2)));
        }

        // enter from the film's mask
        const e = ENTER ? easeOut(Math.min(1, enterT / ENTER)) : 1;
        const D = st.camD || heroDist();
        const vf = cam.fov * Math.PI / 180;
        const fromY = (0.5 - from.y) * 2 * Math.tan(vf / 2) * D;
        const fromX = (from.x - 0.5) * 2 * Math.tan(vf / 2) * D * aspect;
        const fromS = Math.max(.15, from.w * 2 * Math.tan(vf / 2) * D * aspect / 10.4);

        // the raise: turn it to show the inside, bring it to your face; eye openings pass you, then black
        const r = clamp(st.raise, 0, 1);
        const turnR = smooth(0, .42, r);            // 0..1 : face -> back toward you
        const nearR = smooth(.25, 1, r);            // 0..1 : comes to your face
        const yaw = st.yaw * (1 - turnR) + Math.PI * turnR;
        const pitch = st.pitch * (1 - turnR) + .05 * turnR;
        turn.rotation.set(pitch + (1 - e) * .55, yaw + (1 - e) * .4, (1 - e) * .28 + (st.roll || 0) + Math.sin(st.t * .7) * .012 * (1 - r) * (st.camD ? 0 : 1));
        const breathe = st.camD ? 0 : Math.sin(st.t * 1.1) * .06 * (1 - r);
        const camZ = D;
        // eye-openings frame: mask centre (between the eyes, design 0,0) right in front of the camera
        // end: one eye opening lines up with your eye and passes you
        const endZ = camZ - .2, EYE = opts.eyeX == null ? -1.1 : opts.eyeX;
        const al = smooth(.2, .75, nearR);
        turn.position.set(
          lerp(fromX, 0, e) * (1 - nearR) + al * EYE,
          lerp(fromY, .35 + breathe + r * .6, e) * (1 - al) + al * 1.0,
          // to where the opening frames your view (held a breath), then through it
          nearR < .82 ? lerp(0, camZ - frameD(), smooth(0, .82, nearR)) : lerp(camZ - frameD(), endZ, Math.pow((nearR - .82) / .18, 2)));
        const sc = lerp(fromS, 1, e); turn.scale.setScalar(sc);
        cam.position.set(0, st.camY || 0, camZ); cam.lookAt(0, st.camY || 0, 0);

        // light runs over it: the key swings with the turn, a candle breathes nearby
        st.lightA = -.7 + st.yaw * .9 + Math.sin(st.t * .23) * .25;
        key.position.set(Math.sin(st.lightA) * 10, 7 + Math.sin(st.t * .17) * 1.5, Math.cos(st.lightA) * 10);
        key.intensity = 1.5 * (1 - nearR * .85);
        candle.position.set(3.2 + Math.sin(st.t * .5) * .4, 2.2, 5.5);
        candle.intensity = (26 + Math.sin(st.t * 9.1) * 2 + Math.sin(st.t * 13.7) * 1.4) * (1 - nearR * .9);
        scene.environmentRotation && scene.environmentRotation.set(0, st.t * .05 + st.yaw * .4, 0);
        renderer.toneMappingExposure = 1.0 - nearR * .55;
        // looking out through it: the room behind comes up a little, the inside of the gold goes dark
        if (nearR > 0 && !st.camD) back.style.filter = `blur(${16 - 9 * al}px) brightness(${.32 + .3 * al}) saturate(.85)`;

        swing(dt);
        shade.style.opacity = String(1 - .3 * r);
        // darkness closes in from the sides as it reaches you; the end is black
        if (r > .55) {
          const s2 = smooth(.55, 1, r);
          shade.style.background = `radial-gradient(ellipse ${70 - 25 * s2}% ${60 - 20 * s2}% at 50% 45%,rgba(8,9,11,0) ${40 - 20 * s2}%,rgba(0,0,0,${.65 + .35 * s2}) 100%)`;
        }
        if (st.committed && r > .96) {
          closing += dt; dark.style.opacity = String(Math.min(1, Math.max(0, (closing - .28) / .32)));
          if (!finished && closing > .62) { finished = true; snd.close(); finish(false); }
        }
        renderer.render(scene, cam);
        if (!shown) { shown = true; requestAnimationFrame(() => { if (!st.committed && !killed) { row.style.visibility = ''; row.style.opacity = 1; } }); }
      }
      raf = requestAnimationFrame(frame);
      resolveReady(true);
      timers.push(setTimeout(() => { try { canvas.focus({ preventScroll: true }); } catch (e) { } }, 50));
      function finish(lost) {
        if (lost && !st.committed) { resolveDone('raised'); destroy(); return; }
        resolveDone('raised');
      }
      // expose a few things to the test page
      api._st = st; api._mats = mats; api._frame = (d, y, hide) => { st.camD = d; st.camY = y; if (hide) { root.style.background = 'transparent'; row.style.display = 'none'; shade.style.display = 'none'; back.style.display = 'none'; } }; api._render = () => renderer.render(scene, cam);
      api._pose = (yaw, pitch, raise, roll) => { st.roll = roll || 0; st.yaw = st.tyaw = yaw; st.pitch = st.tpitch = pitch; st.vy = st.vp = 0; if (raise != null) { st.raise = st.traise = raise; } enterT = 9; st.idleT = -1e9; };
    }

    function destroy() {
      if (killed) return; killed = true;
      cancelAnimationFrame(raf); timers.forEach(clearTimeout); abort.abort();
      try { ro && ro.disconnect(); } catch (e) { }
      disposables.forEach(d => { try { d.dispose(); } catch (e) { } });
      try { envRT && envRT.dispose(); } catch (e) { }
      if (renderer) { try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) { } renderer = null; }
      root.remove();
    }
    const api = { ready, done, destroy };
    return api;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * .06; }
  ahMask.still = BASE + 'still.webp';
  window.ahMask = ahMask;
})();
