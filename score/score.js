/* After Hours: the score. It plays from the game, never from the films, so it can run under a film, drop for a line of
   dialogue and land on a cut. Each place names its song; each film has a cue sheet in film seconds.
   A part of the page can take over with data-score="<place>" or data-score="none". */
window.ahScore = (function () {
  var base = 'score/';
  var songs = {
    gates: { file: 'gates.mp3', name: 'The Gates Open' },
    invitation: { file: 'invitation.mp3', name: 'The Invitation' },
    secret: { file: 'secret.mp3', name: 'Hold Me Like a Secret' },
    silk: { file: 'lite/silk.mp3', name: 'Pull Up in Silk' },
    gold: { file: 'gold.mp3', name: 'The Guest Without a Face' },
  };
  /* places you touch: song, level, seconds to arrive, where the song starts the first time */
  var places = {
    title: ['gates', 1.25, 1.2, 5.3],        /* the orchestra enters on the first lightning (6.1); the front door's reel is cut to this song from about 8.2 */
    pair: ['gates', .42, 1.6],              /* who is coming with you, the invitation to your partner */
    office: ['invitation', .42, 1.4], phone: ['invitation', .2, 1.0], seal: ['invitation', .46, 1.0],
    wish: ['secret', .42, 1.8, 0], sealed: ['secret', .3, 1.2],
    reception: ['gold', .46, 1.4],
    /* the first dance, follow road: the bed under the ask and its choices (dance.js sets data-score), then out before the waltz so "Find Me" enters on its own */
    floor: ['gold', .22, 1.6], 'floor-calm': ['gold', .22, .5], 'floor-out': ['gold', 0, .9], 'floor-out-calm': ['gold', 0, .12],
  };
  /* films: [film second, song or null, level, seconds to arrive, song second at that film second (pins the song to the picture)] */
  var films = {
    's-look': [[0, null, 0, .3]],   /* steps beat: his 2.0 s film carries its own music, the game score is off under it */
    '1-intro': [[0, null, 0, 2.6],
      [14.9, 'invitation', .2, 1.6, 0],       /* slips in under "shred the loose papers... and the envelope" */
      [33.25, 'invitation', .4, .6]],         /* she is alone with it: up as "so much" ends (33.2), so the beat lands full on the cut at 33.9 */
    '2-seal': [[0, 'invitation', .36, .5]], '3-decides': [[0, 'invitation', .26, .5]], '4-phone': [[0, 'invitation', .36, .5]],
    'g-car': [[0, 'silk', .5, 1.2, 4.077],     /* the firm's sundown exterior, then "Dress code said formal" over her walk in the gown; the song runs continuously from film 0 to the gates, song position = film time + 4.077 (the song's own sung words are at film 2.2 to 3.9 and 7.7 to 8.9, nothing sung after that until the seat cut); it rises out of silence over 1.2 s, inside the song's own intro, before the first word (film 2.23). 4.077 plus 0.000 s for the deck's start delay, measured in Chrome */
      [12.3, 'silk', .22, .8],                /* "Ms. Langford." (13.4) "Good evening." (17.1): level only, the song runs on under the line through its instrumental break (song 16.4 to 21.2) */
      [18.3, 'silk', .52, 1.0],               /* the beat lands as she settles into the seat, 21.58 (song 25.66) */
      [33.775, 'silk', .3, .6],               /* the outgoing vocal is already low before the bridge comes in */
      [34.275, 'gates', .62, 1.3, 96.049],    /* the bridge from the air: the orchestra's biggest entrance on the cut, 35.54 (96.0 plus 0.049 s for the deck's start delay, measured in Chrome) */
      [60.0, null, 0, 2.7]],                 /* the gates go out and are below -60 dBFS at least 1.6 s before "You can look now." (64.7) */
    /* a 2.0 s shot is out of this film at 29.833: the cue after it is 2.0 s earlier, and the quiet step that sat inside it is gone. */ /*arrive*/ 'g-castle': [[0, null, 0, .6],            /* the blindfold comes off in the film's own sound */
      [3.167, 'gates', .2, 1.2, 20.516],      /* (20.442 plus 0.074 s for the deck's start delay, measured in Chrome) the guard at the gate: the orchestra waits low under the film's own cue, in the quiet bars before its swell */
      [11.425, 'gates', .52, .7],             /* and swells into the hit at 29.4 on the cut to the castle, 12.125 */
      [14.0, 'gates', .07, 4.0],              /* after the hit it eases down and is under the film's own held G/D/A pad (19 to 26) by 18: about 4 to 10 dB below the film's track there */
      [28.3, 'gates', .02, 1.5],              /* steps back well before the join at 29.834, where a 2.0 s shot is cut out of the film */
      [31.0, 'gates', .3, 3.0],               /* the quiet is over: the orchestra comes back up slowly to where it was */
      [38.108, 'gold', .44, 1.8, 0]],         /* the masked crowd */
    /* the reception film (7.0 s): the crowd's song goes on from g-castle's last cue without a gap or a restart (no pin, it is already sounding), and rises to .46 = the level of the question that follows (place 'reception'), so nothing steps at the join */
    'reception': [[0, 'gold', .46, 1.5]],
    /* the two films that open after the question: they have no score of their own. The song keeps the question's level through the cut and eases out over 2.0 s from the film's first 0.2 s, under the film's own opening sound (nothing is added beyond the ease) */
    '../door/media/follow-1': [[0, 'gold', .46, .3], [.2, null, 0, 2.0]],
    '../room/look/media/stay-1': [[0, 'gold', .46, .3], [.2, null, 0, 2.0]],
  };
  var o = null, decks = [], live = null, pending = null, retry = null, at = {}, unlocked = false, log = [], titled = false, inside = false, last = '', quiet = 0;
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
      return { song: e[1], level: e[2], fade: e[3], pos: pin, held: f.held, wait: f.wait, why: f.n + '@' + e[0], sheet: sheet, t: f.t };
    }
    var p = place(); if (p === undefined) return null;
    if (!p) return { song: null, fade: .6, why: 'still' };
    var c = places[p]; return { song: c[0], level: c[1], fade: c[2], start: c[3], why: p };
  }
  function deck(c) { var a = new Audio(), g = c.createGain(); a.preload = 'auto'; a.loop = true; g.gain.value = 0; c.createMediaElementSource(a).connect(g).connect(c.destination); return { a: a, g: g, song: null, off: 0, level: 0 }; }
  function fade(d, to, s, overlap) {
    var p = d.g.gain, n = d.g.context.currentTime, from = p.value;
    p.cancelScheduledValues(n);
    p.setValueAtTime(from, n);
    if (overlap) {
      for (var i = 1; i < 16; i++) {
        var angle = i * Math.PI / 32;
        p.linearRampToValueAtTime(Math.hypot(from * Math.cos(angle), to * Math.sin(angle)), n + s * i / 16);
      }
    }
    p.linearRampToValueAtTime(to, n + Math.max(.03, s));
    d.level = to;
  }
  function seek(d, t) {
    var a = d.a;
    if (Math.abs(a.currentTime - t) < .12) return;
    try { a.currentTime = t; } catch (e) {
      var song = d.song;
      a.addEventListener('loadedmetadata', function () { if (song === d.song) a.currentTime = t; }, { once: true });
    }
  }
  function put(d, song) { if (d.song === song) return; if (d.song && !d.forget && d.a.currentTime > 0) at[d.song] = d.a.currentTime; d.forget = false; d.song = song; d.a.src = base + songs[song].file; }
  function rest(d, s, overlap) { if (d.a.playbackRate !== 1) d.a.playbackRate = 1; fade(d, 0, s, overlap); clearTimeout(d.off); d.off = setTimeout(function () { if (d.song && !d.forget) at[d.song] = d.a.currentTime; d.a.pause(); d.off = 0; }, s * 1000 + 80); }
  function note(t) { var k = t.why + '|' + t.song + '|' + t.level; if (k !== last) { last = k; log.push([Math.round(performance.now()), t.why, t.song, t.level, t.pos == null ? null : +t.pos.toFixed(2)]); } }
  function cancelPending() {
    if (!pending) return;
    var d = pending.d;
    pending = null;
    d.a.pause();
  }
  function tick() {
    var c = o.ctx(); if (!c || c.state !== 'running') return;
    if (!decks.length) decks = [deck(c), deck(c)];
    var t = aim(); if (!t) { if (++quiet < 12) return; t = { song: null, fade: .7, why: 'still' }; } else quiet = 0;
    // Freeze a synchronized score with its picture. A continuing bed can bridge a cut.
    if ((t.wait || t.held) && t.pos != null && live && live.song === t.song) {
      if (!live.a.paused) live.a.pause();
      return;
    }
    if (t.wait) return;
    if (pending && (t.held || pending.song !== t.song)) cancelPending();
    note(t);
    /* have the next song of this film waiting at its place, also through a silent stretch */
    if (t.sheet) { var idle = decks.filter(function (x) { return x !== live; })[0], nx = t.sheet.filter(function (e) { return e[0] > t.t && e[0] - t.t <= 8 && e[1] && e[1] !== t.song && e[4] != null; })[0];
      if (nx && !pending && !idle.off && idle.a.paused && (idle.song !== nx[1] || Math.abs(idle.a.currentTime - nx[4]) > 2)) { put(idle, nx[1]); seek(idle, nx[4]); } }
    if (!t.song) { if (live) { rest(live, t.fade); live = null; } return; }
    if (t.held) { if (live && !live.a.paused && !live.off) rest(live, .18); return; }
    if (!live || live.song !== t.song) {
      var d = decks.filter(function (x) { return x !== live && x.song === t.song; })[0] || decks.filter(function (x) { return x !== live; })[0];
      if (pending || (retry && retry.song === t.song && performance.now() < retry.at)) return;
      clearTimeout(d.off); d.off = 0; put(d, t.song); d.forget = false;
      seek(d, t.pos != null ? t.pos : at[t.song] != null ? at[t.song] : (t.start || 0));
      fade(d, 0, .03);
      var request = pending = { d: d, song: t.song };
      Promise.resolve(d.a.play()).then(function () {
        if (pending !== request) return;
        var now = aim();
        if (!now || now.held || now.wait || now.song !== request.song) { cancelPending(); return; }
        var overlap = !!live, duration = overlap ? Math.max(2.2, now.fade) : now.fade;
        if (live) rest(live, duration, true);
        live = d; pending = null; retry = null;
        fade(d, now.level, duration, overlap);
      }, function () {
        if (pending !== request) return;
        pending = null;
        retry = { song: request.song, at: performance.now() + 2000 };
      });
      return;
    }
    if (live.off) { clearTimeout(live.off); live.off = 0; }
    if (live.a.paused) { var p = live.a.play(), was = live; if (p) p.catch(function () { if (live === was) live = null; }); }
    // Correct small drift without jumping back into the lyric.
    var drift = t.pos == null ? 0 : t.pos - live.a.currentTime;
    var threshold = (live.a.playbackRate - 1) * drift > 0 ? .04 : .12;
    var rate = live.a.readyState > 2 && !live.a.seeking && Math.abs(drift) > threshold ? (drift > 0 ? 1.04 : .96) : 1;
    if (live.a.playbackRate !== rate) live.a.playbackRate = rate;
    if (live.level !== t.level) fade(live, t.level, t.fade);
  }
  /* phones only let a page play what a finger has started once */
  function unlock() {
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}
    var c = o && o.ctx(); if (!c) return; if (c.state !== 'running' && c.resume) c.resume();
    if (unlocked) return; if (!decks.length) decks = [deck(c), deck(c)]; unlocked = true;
    // A 10 ms silent WAV unlocks each unused element without fetching two songs during the seal.
    decks.forEach(function (d) {
      if (!d.a.paused || d.song) return;
      d.a.src = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
      var p = d.a.play();
      if (p) p.then(function () { if (!d.song) d.a.pause(); }, function () { if (!d.song) unlocked = false; });
    });
  }
  return {
    songs: songs, places: places, films: films, log: log,
    get state() { return live ? { song: live.song, at: +live.a.currentTime.toFixed(2), level: +live.g.gain.value.toFixed(3), playing: decks.filter(function (d) { return !d.a.paused; }).length } : { song: null, level: 0, playing: decks.filter(function (d) { return !d.a.paused; }).length }; },
    start: function (opts) { o = opts; base = opts.base || base; ['click', 'touchend', 'keydown'].forEach(function (e) { document.addEventListener(e, unlock, true); }); setInterval(tick, 60); document.addEventListener('visibilitychange', tick); document.addEventListener('click', function () { setTimeout(tick, 0); }, true); },   /* a tap on the sound button is heard at once, not on the next beat of the clock */
  };
})();
