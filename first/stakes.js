/* After Hours: the stakes checkpoint.
   window.ahStakesRun(api) runs between the sample sign in and "Who's coming with you?".
   window.ahStakesLine() and window.ahStakesTheirs() return the small lines the later screens carry.
   Result is kept at window.ahNight = {stakes: 1..4, favor: {text, level} | null}. Nothing is sent anywhere. */
(function () {
  'use strict';
  var LEVELS = [
    { n: 1, name: 'Hands and time', ex: ['A back massage.', 'A foot massage.', 'An hour spent exactly my way.'] },
    { n: 2, name: 'Nights out', ex: ['Dinner somewhere nice.', 'A movie.', 'A night at an event.'] },
    { n: 3, name: 'In bed', ex: ['Oral.', 'A hand job.', 'Fingers.'] },
    { n: 4, name: 'Out in the open', ex: ['A hand under the table at dinner.', 'Going out dressed the way I choose.', 'A kiss that goes on too long for the room.'] }
  ];
  function marks(n) { return new Array(n + 1).join('X'); }
  function glyphs(n, lit, big) {
    var h = '<span class="sk-xs' + (big ? ' sk-big' : '') + '" aria-hidden="true">';
    for (var i = 0; i < n; i++) h += '<svg class="sk-x' + (lit ? ' sk-lit' : '') + '" viewBox="0 0 20 20"><path pathLength="1" d="M3 3L17 17"/><path pathLength="1" d="M17 3L3 17"/></svg>';
    return h + '</span>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var LOCK = '<svg viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="5.2" width="8" height="5.6" rx="1.2"/><path d="M4 5.2V3.8a2 2 0 0 1 4 0v1.4"/></svg>';

  /* what the pairing screen and the partner's view carry */
  window.ahStakesLine = function () {
    var a = window.ahNight; if (!a || !a.stakes) return '';
    var L = LEVELS[a.stakes - 1];
    return '<div class="sk-mine fd-in fd-d2" role="status">' + glyphs(a.stakes, true) + '<span>Your stakes: ' + marks(a.stakes) + ' · ' + L.name + '</span></div>';
  };
  window.ahStakesTheirs = function () {
    return '<p class="fd-small sk-theirs fd-in fd-d2">They set their own stakes. The night plays at the lower of the two.</p>';
  };

  window.ahStakesRun = async function (api) {
    var calm = !!api.calm, box = api.box, fx = api.fx, wait = api.wait, on = api.on;
    var picked = 0, favorLevel = 0, here = 'ladder', alive = true;

    var s = api.show(
      '<div class="fd-slot" style="width:min(15cqw,8cqh,58px);align-self:center;flex:none"></div>' +
      '<div class="sk-sr" role="status" aria-live="polite" data-live></div>' +
      /* 1. the ladder */
      '<section class="sk-panel" data-p="ladder" aria-label="Set your stakes">' +
        '<div class="sk-head"><div class="fd-eyebrow fd-in" style="margin-top:12px">Stakes</div>' +
        '<h2 class="fd-h fd-in fd-d1" tabindex="-1" data-focus>Set your stakes.</h2>' +
        '<p class="fd-p fd-in fd-d2">Tonight you play each other for favors. How high will you go?</p></div>' +
        '<div class="sk-ladder fd-in fd-d3" role="group" aria-label="Four marks, X at the foot, XXXX at the top">' +
          LEVELS.map(function (L) {
            return '<button class="sk-rung" data-n="' + L.n + '" aria-label="' + marks(L.n) + '. ' + L.name + '. See what it holds.">' + glyphs(L.n, false) + '<span><b>' + L.name + '</b><small>' + marks(L.n) + '</small></span></button>';
          }).join('') +
        '</div>' +
        '<p class="sk-note fd-in fd-d4">Tap a mark to see what it holds.</p>' +
      '</section>' +
      /* 2. the card */
      '<section class="sk-panel" data-p="card" hidden aria-label="What this mark holds"></section>' +
      /* 3. the favor */
      '<section class="sk-panel" data-p="favor" hidden aria-label="Name a favor"></section>');
    s.classList.add('sk-scene');
    var live = s.querySelector('[data-live]'), slot = s.querySelector('.fd-slot');
    function say(t) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); }
    function P(n) { return s.querySelector('[data-p="' + n + '"]'); }

    /* a short screen: sideways, or the phone keyboard up. visualViewport tells how much it covers. */
    function fit() {
      if (!alive || !s.isConnected) return;
      var vv = window.visualViewport, br = box.getBoundingClientRect(), covered = 0;
      if (vv) covered = Math.max(0, Math.round(br.bottom - (vv.offsetTop + vv.height)));
      if (covered < 60) covered = 0;
      s.style.setProperty('--sk-kb', covered + 'px');
      var h = box.clientHeight - covered;
      s.classList.toggle('sk-tight', covered > 0 || h < 500);
      /* the seal sits only where there is room for it */
      if (s.classList.contains('sk-tight')) api.wax.style.opacity = '0';
      else if (!calm || api.wax.style.opacity === '0') { api.waxTo(slot, { snap: true }); }
      more();
      var f = s.querySelector('.sk-input:focus'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest' });
    }
    on(window, 'resize', fit);
    if (window.visualViewport) { on(window.visualViewport, 'resize', fit); on(window.visualViewport, 'scroll', fit); }
    on(s, 'focusin', function () { setTimeout(fit, 60); setTimeout(fit, 350); });
    on(s, 'focusout', function () { setTimeout(fit, 60); setTimeout(fit, 350); });

    await api.frame();
    fit();
    s.addEventListener('scroll', more, true);
    if (!s.classList.contains('sk-tight')) await api.waxTo(slot, { ms: 700 });

    /* sounds: weight and a small strike, nothing when sound is off (api.tone is silent then) */
    function thud(n) { api.tone(74 + n * 16, .24, .1, 'sine', 44); api.noise(.08, .04, 260 + n * 110, 'lowpass'); }
    function struck(i) { api.tone(520 + i * 150, .38, .028, 'triangle'); api.noise(.05, .03, 3600 + i * 400, 'bandpass'); }
    function locked() { api.tone(96, .18, .07, 'sine', 66); }

    function setLit(n) {
      s.querySelectorAll('.sk-rung').forEach(function (r) {
        var k = +r.dataset.n, on_ = k <= n;
        r.classList.toggle('sk-lit', on_);
        r.querySelectorAll('.sk-x').forEach(function (x) { x.classList.toggle('sk-lit', on_); });
      });
    }
    function flipTo(name, cls) {
      var from = P(here), to = P(name);
      return (async function () {
        if (!calm) { from.classList.add('sk-away'); await wait(260); }
        from.hidden = true; from.classList.remove('sk-away', 'sk-turn');
        to.hidden = false; to.classList.remove('sk-away'); void to.offsetWidth;
        if (!calm) to.classList.add('sk-turn');
        here = name; fit();
      })();
    }
    function more() {
      s.querySelectorAll('.sk-body').forEach(function (b) { b.classList.toggle('sk-more', b.scrollHeight - b.scrollTop - b.clientHeight > 6); });
    }
    function focusIn(panel) { var f = panel.querySelector('[data-focus]'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } } }

    /* ---- the card for one mark ---- */
    function cardHTML(n) {
      var L = LEVELS[n - 1], low = '';
      for (var k = n - 1; k >= 1; k--) low += '<div class="sk-grp sk-low"><h3>' + glyphs(k, true) + '<span>' + LEVELS[k - 1].name + '</span></h3><p>' + LEVELS[k - 1].ex.join(' · ').replace(/\.( ·|$)/g, '$1') + '</p></div>';
      return '<div class="sk-head"><div class="fd-eyebrow" style="margin-top:12px">' + glyphs(n, true, true) + '<span class="sk-sr">' + marks(n) + '</span></div>' +
        '<h2 class="fd-h" tabindex="-1" data-focus>' + L.name + '</h2></div>' +
        '<div class="sk-body" tabindex="0" role="region" aria-label="Examples for ' + marks(n) + '">' +
          '<div class="sk-card">' +
            '<p class="sk-lead">At <b>' + marks(n) + '</b>, your partner can ask for things like:</p>' +
            '<div class="sk-grp sk-new"><ul>' + L.ex.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' +
            (low ? '<p class="sk-lead" style="margin:0 0 6px;font-size:12px;color:rgba(200,205,213,.55)">And everything below it:</p>' + low : '') +
            '<p class="sk-rule"><em>Examples, not a menu.</em> They can ask for anything that fits.</p>' +
            '<p class="sk-rule" style="margin-top:4px">You play at the lower of your two levels.</p>' +
          '</div></div>' +
        '<div class="sk-foot sk-actions"><button class="fd-btn" data-agree>I agree to ' + marks(n) + '</button><button class="fd-quiet" data-again>Choose again</button></div>';
    }

    /* ---- screen 1 + 2: choose a mark, read what it holds, agree or go back ---- */
    var stakes = 0, lastBtn = null;
    while (!stakes) {
      var n = await new Promise(function (res) {
        s.querySelectorAll('.sk-rung').forEach(function (b) { on(b, 'click', function () { res(+b.dataset.n); lastBtn = b; }, { once: true }); });
      });
      /* she climbs: every mark up to hers is struck, one at a time, each with its weight */
      var rung = s.querySelector('.sk-rung[data-n="' + n + '"]');
      var lad = s.querySelector('.sk-ladder');
      thud(n);
      if (!calm) { rung.classList.remove('sk-hit'); void rung.offsetWidth; rung.classList.add('sk-hit'); lad.classList.remove('sk-shake'); void lad.offsetWidth; lad.classList.add('sk-shake'); }
      for (var i = 1; i <= n; i++) {
        (function (i) {
          var r = s.querySelector('.sk-rung[data-n="' + i + '"]');
          r.classList.add('sk-lit'); r.querySelectorAll('.sk-x').forEach(function (x) { x.classList.add('sk-lit'); });
          struck(i);
        })(i);
        if (!calm) await wait(120);
      }
      if (api.cast && api.cast.strike && n === 4) api.cast.strike(.5, .5, true);
      say(marks(n) + ', ' + LEVELS[n - 1].name + '. Examples are shown. Read them, then agree or choose again.');
      await wait(calm ? 0 : 280);
      fx.card();
      var cp = P('card'); cp.innerHTML = cardHTML(n);
      await flipTo('card');
      api.tone(196, .5, .02, 'sine', 160);
      focusIn(cp);
      var ans = await new Promise(function (res) {
        on(cp.querySelector('[data-agree]'), 'click', function () { res('agree'); }, { once: true });
        on(cp.querySelector('[data-again]'), 'click', function () { res('again'); }, { once: true });
        on(cp, 'keydown', function (e) { if (e.key === 'Escape') res('again'); }, { once: true });
      });
      if (ans === 'agree') { stakes = n; picked = n; break; }
      /* choose again: the marks go dark, the ladder comes back */
      fx.card(); api.tone(130, .3, .03, 'sine', 90);
      await flipTo('ladder');
      setLit(0);
      s.querySelectorAll('.sk-x').forEach(function (x) { x.classList.remove('sk-lit'); });
      say('Choose again. Four marks.');
      if (lastBtn) { try { lastBtn.focus({ preventScroll: true }); } catch (e) {} }
    }

    /* agreed: kept, struck in, and the storm answers */
    window.ahNight = { stakes: stakes, favor: null };
    fx.stamp(); fx.chime(); thud(stakes);
    if (api.cast && api.cast.strike) api.cast.strike(.5, .35 + stakes * .1, true);
    api.once('fd-pulse');
    say('Agreed to ' + marks(stakes) + '.');

    /* ---- screen 3: one favor, optional ---- */
    favorLevel = stakes;
    var fp = P('favor');
    fp.innerHTML =
      '<div class="sk-head"><div class="fd-eyebrow" style="margin-top:12px">' + glyphs(stakes, true) + '<span style="margin-left:8px">Stakes ' + marks(stakes) + '</span></div>' +
      '<h2 class="fd-h" tabindex="-1" data-focus>Name one favor you’d play for.</h2>' +
      '<p class="fd-p">Optional. It has to fit inside your stakes.</p></div>' +
      '<div class="sk-body"><label class="sk-field"><span>Your favor</span>' +
        '<input class="sk-input" type="text" maxlength="90" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="In your own words" data-text></label>' +
        '<div class="sk-chips" role="group" aria-label="How far does it go">' +
        LEVELS.map(function (L) {
          var lk = L.n > stakes;
          return '<button class="sk-chip' + (lk ? ' sk-locked' : '') + '" data-lv="' + L.n + '" aria-pressed="' + (L.n === stakes ? 'true' : 'false') + '"' + (lk ? ' aria-disabled="true" aria-label="' + marks(L.n) + ', locked, above your stakes"' : ' aria-label="' + marks(L.n) + '"') + '>' + (lk ? LOCK : '') + marks(L.n) + '</button>';
        }).join('') + '</div>' +
        '<p class="sk-note" data-fnote style="min-height:34px">Its mark can be ' + (stakes === 4 ? 'any of these' : 'no higher than ' + marks(stakes)) + '.</p></div>' +
      '<div class="sk-foot"><button class="fd-btn" data-seal disabled>Seal it</button><button class="fd-quiet" data-later>Later</button><p class="sk-honest">Sample. Nothing is sent.</p></div>';
    fx.card();
    await flipTo('favor');
    focusIn(fp);

    var input = fp.querySelector('[data-text]'), sealBtn = fp.querySelector('[data-seal]'), fnote = fp.querySelector('[data-fnote]');
    function sync() { sealBtn.disabled = !input.value.trim(); }
    on(input, 'input', sync);
    fp.querySelectorAll('.sk-chip').forEach(function (c) {
      on(c, 'click', function () {
        var lv = +c.dataset.lv;
        if (lv > stakes) {
          locked(); c.classList.remove('sk-nope'); void c.offsetWidth; c.classList.add('sk-nope');
          fnote.textContent = marks(lv) + ' is above your stakes. It stays locked.'; say(marks(lv) + ' is locked. It is above your stakes.');
          return;
        }
        favorLevel = lv; api.tone(300 + lv * 90, .2, .025, 'triangle');
        fp.querySelectorAll('.sk-chip').forEach(function (o) { o.setAttribute('aria-pressed', String(+o.dataset.lv === lv)); });
        fnote.textContent = 'Marked ' + marks(lv) + '.';
      });
    });
    var result = await new Promise(function (res) {
      on(sealBtn, 'click', function () { if (!sealBtn.disabled) res('seal'); });
      on(input, 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (input.value.trim()) res('seal'); else input.blur(); } });
      on(fp.querySelector('[data-later]'), 'click', function () { res('later'); });
    });
    if (result === 'seal') {
      var text = input.value.trim().replace(/\s+/g, ' ');
      window.ahNight = { stakes: stakes, favor: { text: text, level: favorLevel } };
      try { input.blur(); } catch (e) {}
      fx.stamp(); fx.send(); api.once('fd-pulse');
      var d = document.createElement('div'); d.className = 'sk-sealed fd-in'; d.setAttribute('role', 'status');
      d.innerHTML = '“<span data-t></span>”<small>Sealed at ' + marks(favorLevel) + '</small>'; d.querySelector('[data-t]').textContent = text;
      fp.classList.add('sk-done'); fp.querySelector('.sk-body').appendChild(d); sealBtn.disabled = true; input.readOnly = true;
      say('Sealed at ' + marks(favorLevel) + '.');
      await api.pause(calm ? 300 : 1300);
    } else {
      try { input.blur(); } catch (e) {}
      fx.card(); await api.pause(calm ? 0 : 250);
    }
    alive = false;
  };
})();
