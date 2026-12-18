/* After Hours: the stakes checkpoint.
   window.ahStakesRun(api) runs between the sample sign in and "Who's coming with you?".
   window.ahStakesLine() and window.ahStakesTheirs() return the small lines the later screens carry.
   Result is kept at window.ahNight = {stakes: 1..4, favor: {text, level} | null}. Nothing is sent anywhere. */
(function () {
  'use strict';
  /* the pictures sit in first/media/ beside this file (apply.py installs them) */
  var BASE = ((document.currentScript && document.currentScript.src) || 'first/stakes.js').replace(/stakes\.js.*$/, '') + 'media/';
  /* fy = where the picture is held when a short, wide screen has to crop it (faces stay in) */
  var HERO = { img: 'hero.webp', fy: '86%', fyWide: '56%' };
  /* the owner's lists (OWNER.md 2b), in his words. Examples, never a menu. Each level includes every level below it. */
  var LEVELS = [
    { n: 1, name: 'Hands and time', img: 'x.webp', fy: '46%', ex: [
      'A back rub, twenty minutes, no rushing', 'A foot massage', 'A scalp and neck massage', 'A full-body massage with oil', 'Run me a bath and wash my hair',
      'An hour spent exactly my way, your phone away', 'Breakfast in bed', 'A slow dance in the kitchen', 'Hold me until I fall asleep'] },
    { n: 2, name: 'Nights out', img: 'xx.webp', fy: '52%', ex: [
      'Dinner somewhere nice, my pick', 'A movie, my choice', 'Tickets to a show, a game or an event', 'Drinks somewhere with a view', 'A night of dancing',
      'A spa day', 'A hotel night in our own city', 'You plan the whole date and I just show up'] },
    { n: 3, name: 'In bed', img: 'xxx.webp', fy: '20%', ex: [
      'Oral sex: go down on me until I finish', 'A hand job', 'Fingers, slow, until I say stop', 'A massage with a happy ending', 'A slow strip, just for me',
      'Sex the way I ask for it tonight: my position, my pace', 'A toy of my choosing, used on me or on you', 'Wake me up with your mouth', 'Let me watch you touch yourself',
      'A shower together, your hands doing the washing', 'An hour in bed where you do what I say'] },
    { n: 4, name: 'Out in the open', img: 'xxxx.webp', fy: '34%', ex: [
      'A hand up my thigh under the table at dinner', 'Go out with nothing on underneath', 'Dressed the way I choose for the night', 'A kiss that goes on too long for the room',
      'Tell me, out loud and in public, what you will do to me later', 'A remote toy worn out to dinner, the remote in my hand', 'A photo sent to me from the restroom',
      'Dance for me where people can see', 'Curtains left open tonight'] }
  ];
  var SHOWN = 3; /* lines a card shows before "All of it" */
  function art(img, lazy, fy) {
    return '<span class="sk-art"><img src="' + BASE + img + '" alt="" decoding="async"' + (lazy ? ' loading="lazy"' : '') + ' style="object-position:50% ' + (fy || '50%') + '"></span>';
  }
  function list(L) { return '<ul>' + L.ex.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; }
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
  /* the same four lists, in full, for the partner: "what you would both be negotiating with" */
  function offerHTML() {
    var h = '<div class="sk-sheet-in"><div class="sk-sheet-head"><div class="fd-eyebrow">Stakes</div><h2 class="fd-h" tabindex="-1" data-sk-focus>What is on offer</h2>' +
      '<p class="fd-p">Examples, not a menu. Each level includes every level below it. You both see the same lists.</p></div><div class="sk-sheet-body" tabindex="0" role="region" aria-label="Every level in full">';
    LEVELS.forEach(function (L) {
      h += '<div class="sk-grp sk-low"><span class="sk-th">' + art(L.img, true, '50%') + '</span><div class="sk-gt"><h3>' + glyphs(L.n, true) + '<span>' + marks(L.n) + ' · ' + L.name + '</span></h3>' + list(L) + '</div></div>';
    });
    return h + '</div><div class="sk-sheet-foot"><button class="fd-btn" data-sk-close>Close</button></div></div>';
  }
  window.ahStakesTheirs = function () {
    return '<button class="fd-small sk-theirs sk-offer fd-in fd-d2" data-sk-offer type="button">They set their own stakes. The night plays at the lower of the two.<b>See what is on offer</b></button>';
  };
  /* one listener for the whole page: opens and closes the sheet wherever the button lands */
  if (!window.__skOffer) {
    window.__skOffer = 1;
    document.addEventListener('click', function (e) {
      var o = e.target.closest && e.target.closest('[data-sk-offer]');
      if (o) {
        var host = o.closest('.fd') || document.body, sh = document.createElement('div');
        sh.className = 'sk-sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', 'What is on offer');
        sh.innerHTML = offerHTML(); sh._from = o; host.appendChild(sh);
        var f = sh.querySelector('[data-sk-focus]'); try { f.focus({ preventScroll: true }); } catch (x) {}
        return;
      }
      var c = e.target.closest && e.target.closest('[data-sk-close]');
      if (c) { var s2 = c.closest('.sk-sheet'); if (s2) { var fr = s2._from; s2.remove(); if (fr && fr.isConnected) try { fr.focus({ preventScroll: true }); } catch (x) {} } }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return; var s2 = document.querySelector('.sk-sheet'); if (!s2) return;
      var fr = s2._from; s2.remove(); if (fr && fr.isConnected) try { fr.focus({ preventScroll: true }); } catch (x) {}
    });
  }

  window.ahStakesRun = async function (api) {
    var calm = !!api.calm, box = api.box, fx = api.fx, wait = api.wait, on = api.on;
    var picked = 0, favorLevel = 0, here = 'intro', alive = true;

    var s = api.show(
      '<div class="fd-slot" style="width:min(15cqw,8cqh,58px);align-self:center;flex:none"></div>' +
      '<div class="sk-sr" role="status" aria-live="polite" data-live></div>' +
      /* 0. what favors are */
      '<section class="sk-panel" data-p="intro" aria-label="What are favors?">' +
        '<div class="sk-head"><div class="fd-eyebrow fd-in" style="margin-top:12px">Stakes</div>' +
        '<h2 class="fd-h fd-in fd-d1" tabindex="-1" data-focus>What are favors?</h2></div>' +
        '<div class="sk-hero fd-in fd-d2" style="--fy:' + HERO.fyWide + '">' + art(HERO.img, false, HERO.fy) + '<span class="sk-fall"></span>' +
          '<div class="sk-copy"><p><b>A favor is something real.</b> Win it in tonight’s games and your partner owes it to you. Lose, and you owe one. Collect it tonight, or any night after.</p>' +
          '<p class="sk-gild">You each choose how far favors can go.</p></div></div>' +
        '<div class="sk-foot fd-in fd-d3"><button class="fd-btn" data-go>Choose how far</button></div>' +
      '</section>' +
      /* 1. the four cards */
      '<section class="sk-panel" data-p="ladder" hidden aria-label="Choose your stakes">' +
        '<div class="sk-body sk-lbody"><div class="sk-list">' +
        '<div class="sk-head"><div class="fd-eyebrow" style="margin-top:6px">Stakes</div>' +
        '<h2 class="fd-h" tabindex="-1" data-focus>How far will you go?</h2>' +
        '<p class="fd-p">Each level includes every one before it. Choose one.</p></div>' +
        '<div class="sk-idx" aria-hidden="true">' + LEVELS.map(function (L) { return '<button type="button" tabindex="-1" data-jump="' + L.n + '">' + marks(L.n) + '</button>'; }).join('') + '</div>' +
        '<div class="sk-ladder" role="group" aria-label="Four levels, X to XXXX">' +
          LEVELS.map(function (L) {
            var inc = L.n > 1 ? 'Includes ' + (L.n === 2 ? 'X' : L.n === 3 ? 'X and XX' : 'X, XX and XXX') : 'The first level';
            return '<div class="sk-rung" data-n="' + L.n + '" style="--fy:' + L.fy + '">' +
              art(L.img, L.n > 1, L.fy) + '<span class="sk-fall"></span>' +
              '<button class="sk-pick" type="button" aria-label="' + marks(L.n) + '. ' + L.name + '. ' + (L.n > 1 ? 'Includes every level below it. ' : '') + 'Choose this level."></button>' +
              '<div class="sk-info"><div class="sk-marks">' + glyphs(L.n, false, true) + '<small>' + inc + '</small></div><b class="sk-name">' + L.name + '</b>' +
              '<ul class="sk-ex" id="sk-ex' + L.n + '">' + L.ex.map(function (t, i) { return '<li' + (i >= SHOWN ? ' class="sk-more"' : '') + '>' + esc(t) + '</li>'; }).join('') + '</ul>' +
              '<div class="sk-meta"><button class="sk-all" type="button" aria-expanded="false" aria-controls="sk-ex' + L.n + '" data-all><span data-t>All of it</span> <i>' + L.ex.length + '</i></button>' +
              '<em class="sk-go">Choose ' + marks(L.n) + '</em></div></div></div>';
          }).join('') +
        '</div></div></div>' +
      '</section>' +
      /* 2. the confirm step */
      '<section class="sk-panel" data-p="card" hidden aria-label="What you are agreeing to"></section>' +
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
      var f = s.querySelector('.sk-input:focus'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest' });
    }
    on(window, 'resize', fit);
    if (window.visualViewport) { on(window.visualViewport, 'resize', fit); on(window.visualViewport, 'scroll', fit); }
    on(s, 'focusin', function () { setTimeout(fit, 60); setTimeout(fit, 350); });
    on(s, 'focusout', function () { setTimeout(fit, 60); setTimeout(fit, 350); });

    await api.frame();
    fit();
    if (!s.classList.contains('sk-tight')) await api.waxTo(slot, { ms: 700 });

    /* sounds: weight and a small strike, nothing when sound is off (api.tone is silent then) */
    function thud(n) { api.tone(74 + n * 16, .24, .1, 'sine', 44); api.noise(.08, .04, 260 + n * 110, 'lowpass'); }
    function struck(i) { api.tone(520 + i * 150, .38, .028, 'triangle'); api.noise(.05, .03, 3600 + i * 400, 'bandpass'); }
    function locked() { api.tone(96, .18, .07, 'sine', 66); }

    function setLit(n) {
      s.querySelectorAll('.sk-idx button').forEach(function (b) { b.classList.toggle('sk-lit', +b.dataset.jump <= n); });
      s.querySelectorAll('.sk-rung').forEach(function (r) {
        var k = +r.dataset.n, on_ = k <= n;
        r.classList.toggle('sk-lit', on_);
        r.querySelectorAll('.sk-x').forEach(function (x) { x.classList.toggle('sk-lit', on_); });
        var g = r.querySelector('.sk-go'); if (g) g.textContent = on_ ? (k === n ? 'Chosen' : 'Included') : 'Choose ' + marks(k);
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
    function focusIn(panel) { var f = panel.querySelector('[data-focus]'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } } }

    /* ---- the confirm step: the chosen level in full, then every level under it in full ---- */
    function group(k, big) {
      var L = LEVELS[k - 1];
      return '<div class="sk-grp ' + (big ? 'sk-new' : 'sk-low') + '"><span class="sk-th">' + art(L.img, true, '50%') + '</span>' +
        '<div class="sk-gt"><h3>' + glyphs(k, true) + '<span>' + L.name + '</span></h3>' + list(L) + '</div></div>';
    }
    function cardHTML(n) {
      var L = LEVELS[n - 1], low = '';
      for (var k = n - 1; k >= 1; k--) low += group(k, false);
      return '<div class="sk-head"><div class="fd-eyebrow" style="margin-top:12px">' + glyphs(n, true, true) + '<span class="sk-sr">' + marks(n) + '</span></div>' +
        '<h2 class="fd-h" tabindex="-1" data-focus>' + L.name + '</h2></div>' +
        '<div class="sk-body sk-vis" tabindex="0" role="region" aria-label="Everything you agree to at ' + marks(n) + '">' +
          '<div class="sk-card">' +
            '<p class="sk-lead">At <b>' + marks(n) + '</b>, your partner can ask for things like:</p>' +
            '<div class="sk-rules"><p class="sk-rule"><em>Examples, not a menu.</em> They can ask for anything that fits.</p>' +
            '<p class="sk-rule">You play at the lower of your two levels.</p></div>' +
            group(n, true) +
            (low ? '<p class="sk-lead sk-also">And everything below it:</p>' + low : '') +
          '</div></div>' +
        '<div class="sk-foot sk-actions"><button class="fd-btn" data-agree data-agree-label="I agree to ' + marks(n) + '">Keep reading</button><button class="fd-quiet" data-again>Choose again</button></div>';
    }

    /* ---- screen 1 + 2: choose a mark, read what it holds, agree or go back ---- */
    /* slow drift is in the CSS; this adds a touch parallax (none when calm): scrolling slides each picture, a finger or pointer tilts the hero */
    if (!calm) {
      var lb = s.querySelector('.sk-lbody'), hero = s.querySelector('.sk-hero'), raf = 0;
      var par = function () {
        raf = 0; if (!s.isConnected || P('ladder').hidden) return;
        var br = lb.getBoundingClientRect(), mid = br.top + br.height / 2;
        s.querySelectorAll('.sk-rung').forEach(function (c) {
          var r = c.getBoundingClientRect(); if (r.bottom < br.top - 40 || r.top > br.bottom + 40) return;
          var v = ((r.top + r.height / 2) - mid) / (br.height * .8); c.style.setProperty('--py', Math.max(-1, Math.min(1, v)).toFixed(3));
        });
      };
      on(lb, 'scroll', function () { if (!raf) raf = requestAnimationFrame(par); }, { passive: true });
      var tilt = function (e) {
        var pt = (e.touches && e.touches[0]) || e, r = hero.getBoundingClientRect(); if (!r.width) return;
        hero.style.setProperty('--px', Math.max(-1, Math.min(1, (pt.clientX - r.left) / r.width * 2 - 1)).toFixed(3));
        hero.style.setProperty('--py', Math.max(-1, Math.min(1, (pt.clientY - r.top) / r.height * 2 - 1)).toFixed(3));
      };
      on(hero, 'pointermove', tilt); on(hero, 'touchmove', tilt, { passive: true });
      on(lb, 'transitionend', par); par();
    }

    function nudge() { var q = s.querySelector('.sk-lbody'); if (q) q.dispatchEvent(new Event('scroll')); }

    /* "All of it": the card grows and shows every line. The first three stay as they were. */
    s.querySelectorAll('[data-all]').forEach(function (b) {
      on(b, 'click', function () {
        var r = b.closest('.sk-rung'), open = !r.classList.contains('sk-open');
        r.classList.toggle('sk-open', open); b.setAttribute('aria-expanded', String(open));
        b.querySelector('[data-t]').textContent = open ? 'Fewer' : 'All of it';
        api.tone(open ? 330 : 250, .16, .02, 'triangle');
        if (open) setTimeout(function () { try { r.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); } catch (e) {} }, 30);
        say(open ? 'All of it. ' + LEVELS[+r.dataset.n - 1].ex.length + ' lines shown.' : 'Showing the first three.');
      });
    });
    /* the index strip: jump to a level */
    s.querySelectorAll('[data-jump]').forEach(function (b) {
      on(b, 'click', function () {
        var r = s.querySelector('.sk-rung[data-n="' + b.dataset.jump + '"]'), lb = s.querySelector('.sk-lbody'), ix = s.querySelector('.sk-idx');
        lb.scrollTo({ top: Math.max(0, lb.scrollTop + r.getBoundingClientRect().top - lb.getBoundingClientRect().top - ix.offsetHeight - 6), behavior: calm ? 'auto' : 'smooth' });
      });
    });
    /* the slow drift runs only on the cards you can see */
    if (window.IntersectionObserver && !calm) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('sk-off', !e.isIntersecting); }); }, { root: s.querySelector('.sk-lbody'), rootMargin: '60px' });
      s.querySelectorAll('.sk-rung').forEach(function (r) { io.observe(r); });
    }

    /* ---- what favors are, before any choosing ---- */
    var ip = P('intro');
    focusIn(ip);
    say('What are favors? A favor is something real. Win it in tonight’s games and your partner owes it to you. Lose, and you owe one. You each choose how far favors can go.');
    await new Promise(function (res) { on(ip.querySelector('[data-go]'), 'click', function () { res(); }, { once: true }); });
    fx.card(); api.tone(210, .45, .02, 'sine', 170);
    await flipTo('ladder');
    focusIn(P('ladder')); nudge();
    say('Four levels. Each one includes every level before it. Choose one.');

    var stakes = 0, lastBtn = null;
    while (!stakes) {
      var n = await new Promise(function (res) {
        var hs = [];
        function done() { hs.forEach(function (x) { x[0].removeEventListener('click', x[1]); }); }
        s.querySelectorAll('.sk-rung').forEach(function (b) {
          var h = function (e) { if (e.target.closest('[data-all]')) return; done(); lastBtn = b; res(+b.dataset.n); };
          b.addEventListener('click', h); hs.push([b, h]);
        });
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
          var ib = s.querySelector('.sk-idx [data-jump="' + i + '"]'); if (ib) ib.classList.add('sk-lit');
          r.querySelector('.sk-go').textContent = i === n ? 'Chosen' : 'Included';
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
      /* she cannot agree to a list she has not been shown: the button says "Keep reading" and scrolls, until the end of the list is on screen */
      var vis = cp.querySelector('.sk-vis'), agreeBtn = cp.querySelector('[data-agree]'), readAll = false;
      function readCheck() {
        if (!vis.isConnected || cp.hidden) return;
        var end = vis.scrollHeight - (vis.scrollTop + vis.clientHeight) <= 6;
        vis.classList.toggle('sk-below', !end); vis.classList.toggle('sk-above', vis.scrollTop > 4);
        if (end && !readAll) { readAll = true; agreeBtn.textContent = agreeBtn.dataset.agreeLabel; agreeBtn.classList.add('sk-ready'); say('That is the whole list. You can agree to ' + marks(n) + '.'); }
        else if (!end && readAll) { readAll = false; agreeBtn.textContent = 'Keep reading'; agreeBtn.classList.remove('sk-ready'); }
      }
      on(vis, 'scroll', readCheck, { passive: true }); on(window, 'resize', function () { setTimeout(readCheck, 80); });
      setTimeout(readCheck, 60); setTimeout(readCheck, 400);
      var ans = await new Promise(function (res) {
        on(agreeBtn, 'click', function () {
          if (!readAll) { vis.scrollBy({ top: Math.max(120, Math.round(vis.clientHeight * .8)), behavior: calm ? 'auto' : 'smooth' }); setTimeout(readCheck, calm ? 30 : 450); return; }
          res('agree');
        });
        on(cp.querySelector('[data-again]'), 'click', function () { res('again'); }, { once: true });
        on(cp, 'keydown', function (e) { if (e.key === 'Escape') res('again'); }, { once: true });
      });
      if (ans === 'agree') { stakes = n; picked = n; break; }
      /* choose again: the marks go dark, the ladder comes back */
      fx.card(); api.tone(130, .3, .03, 'sine', 90);
      await flipTo('ladder');
      setLit(0);
      s.querySelectorAll('.sk-x').forEach(function (x) { x.classList.remove('sk-lit'); });
      s.querySelectorAll('.sk-rung .sk-go').forEach(function (g, i) { g.textContent = 'Choose ' + marks(i + 1); });
      say('Choose again. Four levels.');
      if (lastBtn && lastBtn.scrollIntoView) { try { lastBtn.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
      if (lastBtn) { try { lastBtn.querySelector('.sk-pick').focus({ preventScroll: true }); } catch (e) {} }
    }

    /* agreed: kept, struck in, and the storm answers */
    window.ahNight = { stakes: stakes, favor: null };
    fx.stamp(); fx.chime(); thud(stakes);
    if (api.cast && api.cast.strike) api.cast.strike(.5, .35 + stakes * .1, true);
    api.once('fd-pulse');
    say('Agreed to ' + marks(stakes) + '.');

    /* ---- screen 3: one favor, optional ---- */
    favorLevel = stakes === 1 ? 1 : 0;
    var fp = P('favor');
    fp.innerHTML =
      '<span class="sk-wash" aria-hidden="true">' + art(LEVELS[stakes - 1].img, false, LEVELS[stakes - 1].fy) + '</span>' +
      '<div class="sk-head"><div class="fd-eyebrow" style="margin-top:12px">' + glyphs(stakes, true) + '<span style="margin-left:8px">Stakes ' + marks(stakes) + '</span></div>' +
      '<h2 class="fd-h" tabindex="-1" data-focus>Name one favor you’d play for.</h2>' +
      '<p class="fd-p">Optional. It has to fit inside your stakes.</p></div>' +
      '<div class="sk-body"><label class="sk-field"><span>Your favor</span>' +
        '<input class="sk-input" type="text" maxlength="90" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="In your own words" data-text></label>' +
        '<div class="sk-chips" role="group" aria-label="How far does it go">' +
        LEVELS.map(function (L) {
          var lk = L.n > stakes;
          return '<button class="sk-chip' + (lk ? ' sk-locked' : '') + '" data-lv="' + L.n + '" aria-pressed="' + (L.n === 1 && stakes === 1 ? 'true' : 'false') + '"' + (lk ? ' aria-disabled="true" aria-label="' + marks(L.n) + ', locked, above your stakes"' : ' aria-label="' + marks(L.n) + '"') + '>' + (lk ? LOCK : '') + marks(L.n) + '</button>';
        }).join('') + '</div>' +
        '<p class="sk-note" data-fnote style="min-height:34px">' + (stakes === 1 ? 'Marked X.' : 'Pick its mark: ' + (stakes === 4 ? 'any of these' : 'no higher than ' + marks(stakes)) + '.') + '</p></div>' +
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
