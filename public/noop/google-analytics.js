/* AdShinobi local MV3 Google Analytics surrogate — drains ga(fn) ready callbacks & hitCallback cleanly */
(function () {
  var noop = function () {};
  var tracker = {
    get: function (k) { return k === 'clientId' ? '0.0' : ''; },
    set: noop,
    send: noop,
  };
  var gaName = window.GoogleAnalyticsObject || 'ga';
  var prev = window[gaName];
  var queued = prev && Array.isArray(prev.q) ? prev.q.slice() : [];

  var runCall = function (args) {
    if (typeof args[0] === 'function') {
      setTimeout(function () { try { args[0](tracker); } catch (_) {} }, 1);
      return;
    }
    var last = args[args.length - 1];
    if (last && typeof last === 'object' && typeof last.hitCallback === 'function') {
      setTimeout(function () { try { last.hitCallback(); } catch (_) {} }, 1);
    }
  };

  var ga = function () { runCall(arguments); };
  ga.create = function () { return tracker; };
  ga.getByName = function () { return tracker; };
  ga.getAll = function () { return [tracker]; };
  ga.remove = noop;
  ga.loaded = true;
  ga.l = Date.now();
  window[gaName] = ga;

  if (!window._gaq) {
    window._gaq = {
      push: function (item) {
        if (typeof item === 'function') {
          try { item(); } catch (_) {}
        }
        return 0;
      },
    };
  }

  for (var i = 0; i < queued.length; i++) {
    runCall(queued[i]);
  }
})();
