(function () {
  var noop = function () {};
  var gaName = window.GoogleAnalyticsObject || 'ga';
  var ga = function () {
    var last = arguments[arguments.length - 1];
    if (last && typeof last === 'object' && typeof last.hitCallback === 'function') {
      setTimeout(last.hitCallback, 1);
    }
  };
  ga.create = function () {
    return { get: noop, set: noop, send: noop };
  };
  ga.getByName = function () {
    return { get: noop, set: noop, send: noop };
  };
  ga.getAll = function () {
    return [];
  };
  ga.remove = noop;
  ga.loaded = true;
  window[gaName] = ga;
  if (!window._gaq) {
    window._gaq = { push: function (item) { if (typeof item === 'function') item(); return 0; } };
  }
})();
