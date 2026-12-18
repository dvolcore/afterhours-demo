/* After Hours: the score. It plays from the game, never from the films, so it can run under a film, drop for a line of
   dialogue and land on a cut. Each place names its song; each film has a cue sheet in film seconds.
   A part of the page can take over with data-score="<place>" or data-score="none". */
window.ahScore = (function () {
  var base = 'score/';
  var songs = {
    gates: { file: 'gates.mp3', name: 'The Gates Open' },
    invitation: { file: 'invitation.mp3', name: 'The Invitation' },
    secret: { file: 'secret.mp3', name: 'Hold Me Like a Secret' },
    silk: { file: 'silk.mp3', name: 'Pull Up in Silk' },
    gold: { file: 'gold.mp3', name: 'The Guest Without a Face' },
  };
  /* places you touch: song, level, seconds to arrive, where the song starts the first time */
  var places = {
    title: ['gates', 1.25, 1.2, 5.3],        /* the orchestra enters on the first lightning (6.1); the front door's reel is cut to this song from about 8.2 */
    pair: ['gates', .42, 1.6],              /* who is coming with you, the invitation to your partner */
    office: ['invitation', .42, 1.4], phone: ['invitation', .2, 1.0], seal: ['invitation', .46, 1.0],
    wish: ['secret', .42, 1.8, 0], sealed: ['secret', .3, 1.2],
    reception: ['gold', .46, 1.4],
  };
  /* films: [film second, song or null, level, seconds to arrive, song second at that film second (pins the song to the picture)] */
  var films = {
    '1-intro': [[0, null, 0, 2.6],
      [14.9, 'invitation', .2, 1.6, 0],       /* slips in under "shred the loose papers... and the envelope" */
      [33.25, 'invitation', .4, .6]],         /* she is alone with it: up as "so much" ends (33.2), so the beat lands full on the cut at 33.9 */
    '2-seal': [[0, 'invitation', .36, .5]], '3-decides': [[0, 'invitation', .26, .5]], '4-phone': [[0, 'invitation', .36, .5]],
    'g-car': [[0, 'silk', .5, .9, .95],       /* "Dress code said formal" over her walk in the gown, "I said say less" on the car */
      [15.4, 'silk', .22, .8],                /* "Ms. Langford." "Good evening." */
      [21.4, 'silk', .52, 1.0],               /* the beat lands as she settles into the seat, 24.7 */
      [36.9, 'silk', .3, .6],                 /* the outgoing vocal is already low before the bridge comes in */
      [37.4, 'gates', .62, 1.3, 96.0],        /* the bridge from the air: the orchestra's biggest entrance on the cut, 38.7 */
      [63.6, null, 0, 2.8]],                  /* the gates. Silence for "You can look now." */
    'g-castle': [[0, 'gates', .2, 1.2, 20.8], /* the film's own cue has the first seconds; the orchestra waits under it */
      [7.9, 'gates', .52, .7],                /* and swells into the hit at 29.4, the castle clearing the trees, 8.6 */
      [30.5, 'gates', .3, 1.0],               /* steps back so the film's soft cue is heard */
      [39.4, 'gold', .44, 1.8, 0]],           /* the masked crowd */
  };
  var o = null, decks = [], live = null, at = {}, unlocked = false, log = [], titled = false, inside = false, last = '', quiet = 0;
  function q(s) { return document.querySelector(s); }
  function place() {
    var ask = document.querySelectorAll('[data-score]');
    if (ask.length) { var a = ask[ask.length - 1].dataset.score; return places[a] ? a : null; }
    if (q('#front')) {
      if (inside) { inside = false; at = {}; decks.forEach(function (d) { d.forget = true; }); }   /* a new night: every song from its top */
      var v = q('#front video'); if (v && !v.paused && !v.ended && !v.loop) return null;
      if (q('.fd-slogan')) { titled = true; return 'title'; }
      return titled ? 'pair' : null;
    }
    titled = false;
    if (q('#phone')) return 'phone';
    if (q('#silk')) return null;
    if (q('#wax') || q('.ah-inv') || q('#read')) return 'seal';
    if (q('.wished')) return 'sealed';
    if (q('.ah-hand')) return 'wish';
    if (q('#ui .ask')) { if (o.inside()) { inside = true; return 'reception'; } return 'office'; }
    return undefined;                      /* between two things: leave the music as it is for a moment */
  }
  /* what should be sounding right now */
  function aim() {
    if (o.muted() || document.hidden) return { song: null, fade: o.muted() ? .05 : .25, why: 'off' };   /* the sound button: silent inside 0.1 s */
    var f = o.film();
    if (f && films[f.n]) {
      var sheet = films[f.n], e = sheet[0], i, pin = null;
      for (i = 0; i < sheet.length; i++) if (sheet[i][0] <= f.t) e = sheet[i];
      for (i = sheet.indexOf(e); i >= 0; i--) { if (sheet[i][1] !== e[1]) break; if (sheet[i][4] != null) { pin = sheet[i][4] + (f.t - sheet[i][0]); break; } }
      return { song: e[1], level: e[2], fade: e[3], pos: pin, held: f.held, why: f.n + '@' + e[0], sheet: sheet, t: f.t };
    }
    var p = place(); if (p === undefined) return null;
    if (!p) return { song: null, fade: .6, why: 'still' };
    var c = places[p]; return { song: c[0], level: c[1], fade: c[2], start: c[3], why: p };
  }
  function deck(c) { var a = new Audio(), g = c.createGain(); a.preload = 'auto'; a.loop = true; g.gain.value = 0; c.createMediaElementSource(a).connect(g).connect(c.destination); return { a: a, g: g, song: null, off: 0, level: 0, seekAt: 0 }; }
  function fade(d, to, s) { var c = d.g.context, p = d.g.gain, n = c.currentTime; p.cancelScheduledValues(n); p.setValueAtTime(p.value, n); p.linearRampToValueAtTime(to, n + Math.max(.03, s)); d.level = to; }
  function seek(d, t) { d.seekAt = performance.now(); var a = d.a; if (a.readyState > 0) { try { a.currentTime = t; } catch (e) {} } else a.addEventListener('loadedmetadata', function () { try { a.currentTime = t; } catch (e) {} }, { once: true }); }
  function put(d, song) { if (d.song === song) return; if (d.song && !d.forget && d.a.currentTime > 0) at[d.song] = d.a.currentTime; d.forget = false; d.song = song; d.a.src = base + songs[song].file; }
  function rest(d, s) { fade(d, 0, s); clearTimeout(d.off); d.off = setTimeout(function () { if (d.song && !d.forget) at[d.song] = d.a.currentTime; d.a.pause(); d.off = 0; }, s * 1000 + 80); }
  function note(t) { var k = t.why + '|' + t.song + '|' + t.level; if (k !== last) { last = k; log.push([Math.round(performance.now()), t.why, t.song, t.level, t.pos == null ? null : +t.pos.toFixed(2)]); } }
  function tick() {
    var c = o.ctx(); if (!c || c.state !== 'running') return;
    if (!decks.length) decks = [deck(c), deck(c)];
    var t = aim(); if (!t) { if (++quiet < 12) return; t = { song: null, fade: .7, why: 'still' }; } else quiet = 0;
    note(t);
    /* have the next song of this film waiting at its place, also through a silent stretch */
    if (t.sheet) { var idle = decks.filter(function (x) { return x !== live; })[0], nx = t.sheet.filter(function (e) { return e[0] > t.t && e[1] && e[1] !== t.song && e[4] != null; })[0];
      if (nx && !idle.off && idle.a.paused && (idle.song !== nx[1] || Math.abs(idle.a.currentTime - nx[4]) > 2)) { put(idle, nx[1]); seek(idle, nx[4]); } }
    if (!t.song) { if (live) { rest(live, t.fade); live = null; } return; }
    if (t.held) { if (live && !live.a.paused && !live.off) rest(live, .18); return; }
    if (!live || live.song !== t.song) {
      var d = decks.filter(function (x) { return x !== live && x.song === t.song; })[0] || decks.filter(function (x) { return x !== live; })[0];
      if (live) rest(live, t.fade * 1.15);
      clearTimeout(d.off); d.off = 0; put(d, t.song); d.forget = false; live = d;
      seek(d, t.pos != null ? t.pos : at[t.song] != null ? at[t.song] : (t.start || 0));
      d.g.gain.cancelScheduledValues(c.currentTime); d.g.gain.setValueAtTime(0, c.currentTime); d.level = 0;
    }
    if (live.off) { clearTimeout(live.off); live.off = 0; }
    if (live.a.paused) { var p = live.a.play(), was = live; if (p) p.catch(function () { if (live === was) live = null; }); }
    /* pinned to the picture: put it back if it has wandered */
    if (t.pos != null && live.a.readyState > 2 && !live.a.seeking && performance.now() - live.seekAt > 1200 && Math.abs(live.a.currentTime - t.pos) > .3) seek(live, t.pos);
    if (live.level !== t.level) fade(live, t.level, t.fade);
  }
  /* phones only let a page play what a finger has started once */
  function unlock() {
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}
    var c = o && o.ctx(); if (!c) return; if (c.state !== 'running' && c.resume) c.resume();
    if (unlocked) return; if (!decks.length) decks = [deck(c), deck(c)]; unlocked = true;
    decks.forEach(function (d, i) { if (!d.a.paused) return; put(d, i ? 'invitation' : 'gates'); var p = d.a.play(); if (p) p.then(function () { if (d !== live) d.a.pause(); }, function () { unlocked = false; }); });
  }
  return {
    songs: songs, places: places, films: films, log: log,
    get state() { return live ? { song: live.song, at: +live.a.currentTime.toFixed(2), level: +live.g.gain.value.toFixed(3), playing: decks.filter(function (d) { return !d.a.paused; }).length } : { song: null, level: 0, playing: decks.filter(function (d) { return !d.a.paused; }).length }; },
    start: function (opts) { o = opts; base = opts.base || base; ['click', 'touchend', 'keydown'].forEach(function (e) { document.addEventListener(e, unlock, true); }); setInterval(tick, 60); document.addEventListener('visibilitychange', tick); document.addEventListener('click', function () { setTimeout(tick, 0); }, true); },   /* a tap on the sound button is heard at once, not on the next beat of the clock */
  };
})();
