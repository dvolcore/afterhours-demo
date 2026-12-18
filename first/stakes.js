/* After Hours: the stakes checkpoint, one screen, no scrolling.
   window.ahStakesRun(api) runs between the sample sign in and "Who's coming with you?".
   window.ahStakesLine() and window.ahStakesTheirs() return the small lines the later screens carry.
   Result is kept at window.ahNight = {stakes: 1..4, favor: {text, level} | null}. Nothing is sent anywhere.
   Two screens, each of which fits the phone as it is: (1) what favors are + the four levels in one row + the chosen level's examples + agree;
   (2) name one favor. Every level is one tap away; nothing scrolls, nothing is cut off. */
(function () {
  'use strict';
  /* the pictures sit in first/media/ beside this file */
  var BASE = ((document.currentScript && document.currentScript.src) || 'first/stakes.js').replace(/stakes\.js.*$/, '') + 'media/';
  var HERO = { img: 'hero.webp', fy: '62%' };
  /* The owner's lists are in OWNER.md 2b. The card shows the strongest examples of each level, his words verbatim, strongest first.
     When a phone is too short for all four, the last lines drop out (never the type size). Examples, never a menu. */
  var LEVELS = [
    { n: 1, name: 'Hands and time', img: 'x.webp', fy: '40%', ex: [
      'A full-body massage with oil', 'A foot massage', 'Run me a bath and wash my hair', 'A back rub, twenty minutes, no rushing'] },
    { n: 2, name: 'Nights out', img: 'xx.webp', fy: '52%', ex: [
      'A hotel night in our own city', 'A spa day', 'Dinner somewhere nice, my pick', 'A night of dancing'] },
    { n: 3, name: 'In bed', img: 'xxx.webp', fy: '24%', ex: [
      'Oral sex: go down on me until I finish', 'A hand job', 'Fingers, slow, until I say stop', 'A slow strip, just for me'] },
    { n: 4, name: 'Out in the open', img: 'xxxx.webp', fy: '50%', ex: [
      'Go out with nothing on underneath', 'Dance for me where people can see', 'A photo sent to me from the restroom',
      'A hand up my thigh under the table at dinner'] }
  ];
  var NOTE = 'Examples, not a menu. You play at the lower of your two levels.';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function marks(n) { return new Array(n + 1).join('X'); }
  function below(n) { return n === 2 ? 'X' : n === 3 ? 'X and XX' : 'X, XX and XXX'; }
  function art(img, fy) {
    return '<span class="sk-art"><img src="' + BASE + img + '" alt="" decoding="async" style="object-position:50% ' + (fy || '50%') + '"></span><span class="sk-fall"></span>';
  }
  function glyphs(n, lit, big) {
    var h = '<span class="sk-xs' + (big ? ' sk-big' : '') + '" aria-hidden="true">';
    for (var i = 0; i < n; i++) h += '<svg class="sk-x' + (lit ? ' sk-lit' : '') + '" viewBox="0 0 20 20"><path pathLength="1" d="M3 3L17 17"/><path pathLength="1" d="M17 3L3 17"/></svg>';
    return h + '</span>';
  }
  var LOCK = '<svg viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="5.2" width="8" height="5.6" rx="1.2"/><path d="M4 5.2V3.8a2 2 0 0 1 4 0v1.4"/></svg>';
  /* the pictures are warm before they are needed */
  try { [HERO.img].concat(LEVELS.map(function (L) { return L.img; })).forEach(function (f) { var i = new Image(); i.src = BASE + f; }); } catch (e) {}

  /* ---- the card: either what favors are, or one level ---- */
  function introHTML() {
    return art(HERO.img, HERO.fy) +
      '<div class="sk-info"><b class="sk-ct">What are favors?</b>' +
      '<p class="sk-p"><b>A favor is something real.</b> Win it in tonight’s games and your partner owes it to you. Lose, and you owe one. ' +
      '<span data-opt="2">Collect it tonight, or any night after.</span></p>' +
      '<p class="sk-p sk-gild" data-opt="1">You each choose how far favors can go.</p></div>';
  }
  function levelHTML(n) {
    var L = LEVELS[n - 1];
    return art(L.img, L.fy) +
      '<div class="sk-info"><div class="sk-ttl">' + glyphs(n, true, true) + '<b class="sk-name">' + L.name + '</b></div>' +
      '<p class="sk-sub">' + (n > 1 ? '<span class="sk-sl">Everything in ' + below(n) + ', plus:</span><span class="sk-ss">All of ' + (n === 2 ? 'X' : n === 3 ? 'X, XX' : 'X to XXX') + ', plus:</span>' : '<span class="sk-sl">Your partner can ask for things like:</span><span class="sk-ss">Your partner can ask for:</span>') + '</p>' +
      '<ul class="sk-ex">' + L.ex.map(function (t, i) { return '<li' + (i >= 2 ? ' data-opt="' + (i + 1) + '"' : '') + '>' + esc(t) + '</li>'; }).join('') + '</ul></div>';
  }
  /* the card never overflows: the least important lines step out until it fits. The type stays the same size. */
  function fitCard(card) {
    var info = card && card.querySelector('.sk-info'); if (!info || !card.clientHeight) return;
    var opts = [].slice.call(info.querySelectorAll('[data-opt]')).sort(function (a, b) { return +b.dataset.opt - +a.dataset.opt; });
    /* the picture keeps a strip of its own above the words: the words never take the whole card */
    var tiny = card.clientHeight < 260, strip = tiny ? 52 : card.clientHeight < 340 ? 44 : 60, room = card.clientHeight - strip;
    card.classList.toggle('sk-tiny', tiny); card.classList.toggle('sk-compact', card.clientHeight < 340);
    opts.forEach(function (o) { o.classList.remove('sk-off'); }); info.classList.remove('sk-short');
    if (info.getBoundingClientRect().height > room) info.classList.add('sk-short');
    for (var i = 0; i < opts.length && info.getBoundingClientRect().height > room; i++) opts[i].classList.add('sk-off');
  }
  function rowHTML(sel) {
    return '<div class="sk-row" role="group" aria-label="Four levels, X to XXXX">' + LEVELS.map(function (L) {
      return '<button class="sk-rung' + (L.n <= sel ? ' sk-lit' : '') + '" type="button" data-n="' + L.n + '" aria-pressed="' + (L.n === sel ? 'true' : 'false') + '" aria-label="' + marks(L.n) + '. ' + L.name + '. ' +
        (L.n > 1 ? 'Includes every level below it.' : 'The first level.') + '"><span aria-hidden="true">' + marks(L.n) + '</span></button>';
    }).join('') + '</div>';
  }
  function swapCard(card, html, sel, calm) {
    card.innerHTML = html; card.dataset.lv = sel || '';
    if (!calm) { card.classList.remove('sk-swap'); void card.offsetWidth; card.classList.add('sk-swap'); }
    fitCard(card);
  }

  /* what the pairing screen and the partner's view carry */
  window.ahStakesLine = function () {
    var a = window.ahNight; if (!a || !a.stakes) return '';
    var L = LEVELS[a.stakes - 1];
    return '<div class="sk-mine fd-in fd-d2" role="status">' + glyphs(a.stakes, true) + '<span>Your stakes: ' + marks(a.stakes) + ' · ' + L.name + '</span></div>';
  };
  /* the partner's sheet: the same row and the same cards, so each knows what they are negotiating with. One screen, nothing scrolls. */
  function offerHTML(n) {
    return '<div class="sk-sheet-in"><div class="sk-head"><h2 class="fd-h" tabindex="-1" data-sk-focus>What is on offer</h2></div>' +
      '<div class="sk-card" data-lv="' + n + '">' + levelHTML(n) + '</div>' + rowHTML(n) +
      '<p class="sk-note">' + NOTE + '</p>' +
      '<div class="sk-foot"><button class="fd-btn" data-sk-close type="button">Close</button></div></div>';
  }
  window.ahStakesTheirs = function () {
    return '<button class="fd-small sk-theirs sk-offer fd-in fd-d2" data-sk-offer type="button">They set their own stakes. The night plays at the lower of the two.<b>See what is on offer</b></button>';
  };
  /* one listener for the whole page: opens and closes the sheet wherever the button lands */
  if (!window.__skOffer) {
    window.__skOffer = 1;
    var closeSheet = function (s2) { var fr = s2._from; s2.remove(); if (fr && fr.isConnected) try { fr.focus({ preventScroll: true }); } catch (x) {} };
    document.addEventListener('click', function (e) {
      var t = e.target, o = t.closest && t.closest('[data-sk-offer]');
      if (o) {
        var a = window.ahNight, n = a && a.stakes >= 1 && a.stakes <= 4 ? a.stakes : 3;
        var host = o.closest('.fd') || document.body, sh = document.createElement('div');
        sh.className = 'sk-sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', 'What is on offer');
        sh.innerHTML = offerHTML(n); sh._from = o; host.appendChild(sh);
        var f = sh.querySelector('[data-sk-focus]'); try { f.focus({ preventScroll: true }); } catch (x) {}
        fitCard(sh.querySelector('.sk-card'));
        return;
      }
      var r = t.closest && t.closest('.sk-sheet .sk-rung');
      if (r) {
        var sh2 = r.closest('.sk-sheet'), k = +r.dataset.n;
        sh2.querySelectorAll('.sk-rung').forEach(function (b) { b.classList.toggle('sk-lit', +b.dataset.n <= k); b.setAttribute('aria-pressed', String(+b.dataset.n === k)); });
        var cd = sh2.querySelector('.sk-card'); cd.innerHTML = levelHTML(k); cd.dataset.lv = k; fitCard(cd);
        return;
      }
      var c = t.closest && t.closest('[data-sk-close]');
      if (c) { var s2 = c.closest('.sk-sheet'); if (s2) closeSheet(s2); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return; var s2 = document.querySelector('.sk-sheet'); if (s2) closeSheet(s2);
    });
    window.addEventListener('resize', function () { var cd = document.querySelector('.sk-sheet .sk-card'); if (cd) fitCard(cd); });
  }

  window.ahStakesRun = async function (api) {
    var calm = !!api.calm, box = api.box, fx = api.fx, wait = api.wait, on = api.on;
    var favorLevel = 0, here = 'main', alive = true, sel = 0;

    var s = api.show(
      '<div class="fd-slot" style="width:min(15cqw,8cqh,58px);align-self:center;flex:none"></div>' +
      '<div class="sk-sr" role="status" aria-live="polite" data-live></div>' +
      /* one screen: what favors are, the four levels, what the chosen one holds, agree */
      '<section class="sk-panel" data-p="main" aria-label="Choose your stakes">' +
        '<div class="sk-head"><h2 class="fd-h fd-in" tabindex="-1" data-focus>How far will you go?</h2></div>' +
        '<div class="sk-card fd-in fd-d1" data-card>' + introHTML() + '</div>' +
        rowHTML(0).replace('class="sk-row"', 'class="sk-row fd-in fd-d2"') +
        '<p class="sk-note fd-in fd-d2">' + NOTE + '</p>' +
        '<div class="sk-foot fd-in fd-d3"><button class="fd-btn" data-agree type="button" disabled>Choose a level</button></div>' +
      '</section>' +
      /* the favor */
      '<section class="sk-panel" data-p="favor" hidden aria-label="Name a favor"></section>');
    s.classList.add('sk-scene');
    var live = s.querySelector('[data-live]'), slot = s.querySelector('.fd-slot');
    var card = s.querySelector('[data-card]'), agreeBtn = s.querySelector('[data-agree]');
    var rungs = [].slice.call(s.querySelectorAll('.sk-rung'));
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
      s.classList.toggle('sk-tight', covered > 0 || h < 620);
      /* the seal sits only where there is room for it */
      if (s.classList.contains('sk-tight')) api.wax.style.opacity = '0';
      else if (!calm || api.wax.style.opacity === '0') { api.waxTo(slot, { snap: true }); }
      var f = s.querySelector('.sk-input:focus'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest' });
      fitCard(card);
    }
    on(window, 'resize', fit);
    if (window.visualViewport) { on(window.visualViewport, 'resize', fit); on(window.visualViewport, 'scroll', fit); }
    on(s, 'focusin', function () { setTimeout(fit, 60); setTimeout(fit, 350); });
    on(s, 'focusout', function () { setTimeout(fit, 60); setTimeout(fit, 350); });

    await api.frame();
    fit();
    if (!s.classList.contains('sk-tight')) await api.waxTo(slot, { ms: 700 });
    fit();

    /* sounds: weight and a small strike, nothing when sound is off (api.tone is silent then) */
    function thud(n) { api.tone(74 + n * 16, .24, .1, 'sine', 44); api.noise(.08, .04, 260 + n * 110, 'lowpass'); }
    function struck(i) { api.tone(520 + i * 150, .38, .028, 'triangle'); api.noise(.05, .03, 3600 + i * 400, 'bandpass'); }
    function locked() { api.tone(96, .18, .07, 'sine', 66); }

    function setLit(n) {
      rungs.forEach(function (b) { var k = +b.dataset.n; b.classList.toggle('sk-lit', k <= n); b.setAttribute('aria-pressed', String(k === n)); });
    }
    /* tap a level: its card opens. Any level, the spiciest included, is one tap. */
    function pick(n) {
      sel = n; setLit(n);
      swapCard(card, n ? levelHTML(n) : introHTML(), n, calm);
      agreeBtn.disabled = !n; agreeBtn.textContent = n ? 'I agree to ' + marks(n) : 'Choose a level';
      if (n) {
        thud(n);
        if (api.cast && api.cast.strike && n === 4) api.cast.strike(.5, .5, true);
        say(marks(n) + ', ' + LEVELS[n - 1].name + '. ' + (n > 1 ? 'Everything in ' + below(n) + ', plus: ' : 'Your partner can ask for things like: ') +
          LEVELS[n - 1].ex.join('. ') + '. Examples, not a menu. Agree, or tap another level.');
      } else say('Choose how far. Four levels.');
    }
    rungs.forEach(function (b) { on(b, 'click', function () { if (+b.dataset.n === sel) return; pick(+b.dataset.n); }); });
    /* Escape: back to what favors are */
    on(s.querySelector('[data-p="main"]'), 'keydown', function (e) { if (e.key === 'Escape' && sel) { e.preventDefault(); pick(0); } });

    function flipTo(name) {
      var from = P(here), to = P(name);
      return (async function () {
        if (!calm) { from.classList.add('sk-away'); await wait(260); }
        from.hidden = true; from.classList.remove('sk-away', 'sk-turn');
        to.hidden = false; to.classList.remove('sk-away'); void to.offsetWidth;
        if (!calm) to.classList.add('sk-turn');
        here = name; fit();
      })();
    }
    function focusIn(panel) { var f = panel.querySelector('[data-focus]'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } } }

    /* ---- what favors are, and the four levels, on one screen ---- */
    var mp = P('main');
    focusIn(mp);
    say('How far will you go? What are favors? A favor is something real. Win it in tonight’s games and your partner owes it to you. Lose, and you owe one. You each choose how far favors can go. Four levels, X to XXXX. Tap one to see what it holds.');
    var stakes = await new Promise(function (res) { on(agreeBtn, 'click', function () { if (sel) res(sel); }); });

    /* she climbs: every mark up to hers is struck, one at a time, each with its weight */
    var rowEl = s.querySelector('.sk-row');
    thud(stakes);
    if (!calm) { rowEl.classList.remove('sk-shake'); void rowEl.offsetWidth; rowEl.classList.add('sk-shake'); }
    setLit(0); rungs[stakes - 1].setAttribute('aria-pressed', 'true');
    for (var i = 1; i <= stakes; i++) {
      rungs[i - 1].classList.add('sk-lit'); struck(i);
      if (!calm) await wait(120);
    }
    fx.card(); await wait(calm ? 0 : 200);

    /* agreed: kept, struck in, and the storm answers */
    window.ahNight = { stakes: stakes, favor: null };
    fx.stamp(); fx.chime(); thud(stakes);
    if (api.cast && api.cast.strike) api.cast.strike(.5, .35 + stakes * .1, true);
    api.once('fd-pulse');
    say('Agreed to ' + marks(stakes) + '.');

    /* ---- screen 2: one favor, optional ---- */
    favorLevel = stakes === 1 ? 1 : 0;
    var fp = P('favor');
    fp.innerHTML =
      '<span class="sk-wash" aria-hidden="true">' + art(LEVELS[stakes - 1].img, LEVELS[stakes - 1].fy).replace('<span class="sk-fall"></span>', '') + '</span>' +
      '<div class="sk-head"><div class="sk-eb">' + glyphs(stakes, true) + '<span>Your stakes</span></div>' +
      '<h2 class="fd-h" tabindex="-1" data-focus>Name one favor you’d play for.</h2>' +
      '<p class="fd-p sk-opt">Optional. It has to fit inside your stakes.</p></div>' +
      '<div class="sk-body"><label class="sk-field"><span>Your favor</span>' +
        '<input class="sk-input" type="text" maxlength="90" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="In your own words" data-text></label>' +
        '<div class="sk-chips" role="group" aria-label="How far does it go">' +
        LEVELS.map(function (L) {
          var lk = L.n > stakes;
          return '<button class="sk-chip' + (lk ? ' sk-locked' : '') + '" type="button" data-lv="' + L.n + '" aria-pressed="' + (L.n === 1 && stakes === 1 ? 'true' : 'false') + '"' + (lk ? ' aria-disabled="true" aria-label="' + marks(L.n) + ', locked, above your stakes"' : ' aria-label="' + marks(L.n) + '"') + '>' + (lk ? LOCK : '') + marks(L.n) + '</button>';
        }).join('') + '</div>' +
        '<p class="sk-note sk-fnote" data-fnote>' + (stakes === 1 ? 'Marked X.' : 'Pick its mark: ' + (stakes === 4 ? 'any of these' : 'no higher than ' + marks(stakes)) + '.') + '</p></div>' +
      '<div class="sk-foot"><button class="fd-btn" data-seal type="button" disabled>Seal it</button><button class="fd-quiet" data-later type="button">Later</button><p class="sk-honest">Sample. Nothing is sent.</p></div>';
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
      function trySeal() {
        if (!input.value.trim()) return;
        if (!favorLevel) { /* a favor needs a mark: ask, do not guess one */
          fnote.textContent = 'Pick its mark first.'; say('Pick its mark first.'); locked();
          var cs = fp.querySelector('.sk-chips'); cs.classList.remove('sk-nope'); void cs.offsetWidth; cs.classList.add('sk-nope');
          var c1 = fp.querySelector('.sk-chip:not(.sk-locked)'); if (c1) try { c1.focus({ preventScroll: true }); } catch (e) {}
          return;
        }
        res('seal');
      }
      on(sealBtn, 'click', trySeal);
      on(input, 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (input.value.trim()) trySeal(); else input.blur(); } });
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
