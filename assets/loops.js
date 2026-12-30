/* Short silent loops: they play three times and rest on a full frame, and stay still for people who asked for less motion. */
(function () {
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('video.thrice').forEach(function (v) {
    var n = 0, rest = +v.dataset.rest || 0;
    if (calm) { v.removeAttribute('autoplay'); v.pause(); return; }
    v.addEventListener('ended', function () { if (++n < 3) { v.currentTime = 0; v.play(); } });
    v.addEventListener('timeupdate', function () { if (n === 2 && v.currentTime >= rest) v.pause(); });
  });
})();
