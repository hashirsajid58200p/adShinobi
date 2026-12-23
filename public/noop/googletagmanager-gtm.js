(function () {
  var noop = function () {};
  var dl = Array.isArray(window.dataLayer) ? window.dataLayer : [];
  window.dataLayer = dl;
  if (typeof window.gtag !== 'function') {
    window.gtag = function () {
      var last = arguments[arguments.length - 1];
      if (last && typeof last === 'object' && typeof last.event_callback === 'function') {
        setTimeout(last.event_callback, 1);
      }
    };
  }
  window.google_tag_manager = window.google_tag_manager || {};
  for (var i = 0; i < dl.length; i++) {
    var entry = dl[i];
    if (entry && typeof entry === 'object' && typeof entry.eventCallback === 'function') {
      setTimeout(entry.eventCallback, 1);
    }
  }
  dl.push = function (obj) {
    Array.prototype.push.call(dl, obj);
    if (obj && typeof obj === 'object' && typeof obj.eventCallback === 'function') {
      setTimeout(obj.eventCallback, 1);
    }
    return dl.length;
  };
  void noop;
})();
