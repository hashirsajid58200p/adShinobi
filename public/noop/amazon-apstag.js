(function () {
  var noop = function () {};
  var ap = window.apstag || {};
  ap.init = noop;
  ap.fetchBids = function (_opts, cb) {
    if (typeof cb === 'function') setTimeout(function () { cb([]); }, 1);
  };
  ap.setDisplayBids = noop;
  ap.targetingKeys = function () { return []; };
  ap.rpa = noop;
  ap.upa = noop;
  ap.dpa = noop;
  window.apstag = ap;
})();
