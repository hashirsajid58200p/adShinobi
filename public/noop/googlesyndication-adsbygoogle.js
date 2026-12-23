(function () {
  var q = window.adsbygoogle;
  if (q && q.loaded) return;
  var arr = Array.isArray(q) ? q : [];
  arr.loaded = true;
  arr.push = function () {
    return 0;
  };
  window.adsbygoogle = arr;
})();
