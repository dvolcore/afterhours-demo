/* After Hours, the joined night: what crosses module lines at run time. Installed by join/build.py (patches.py) as join/join.js. */
(function () {
  /* The spice meter dims while a film plays. It reads that from the page's own pause button, which the Great Hall hides because the
     address has its own controls: so while the hall's film is playing (and the hall still holds the score silent) the meter dims too. */
  var was = null;
  setInterval(function () {
    var m = document.getElementById('ah-spice'); if (!m || m.hidden) return;
    var p = document.getElementById('pause'), hv = document.querySelector('.ahh video');
    var hall = !!(hv && !hv.ended && document.querySelector('.ahh[data-score]') && !document.querySelector('.ahh-hook'));
    var film = !!(p && !p.hidden) || hall;
    if (film !== was || m.classList.contains('film') !== film) { m.classList.toggle('film', film); was = film; }
  }, 200);
})();
