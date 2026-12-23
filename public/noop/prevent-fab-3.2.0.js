(function () {
  var noop = function () {};
  var Fab = function () {};
  Fab.prototype = {
    check: function () { return false; },
    clearEvent: noop,
    emitEvent: function () { return this; },
    on: function (detected, fn) {
      if (!detected && typeof fn === 'function') setTimeout(fn, 1);
      return this;
    },
    onDetected: function () { return this; },
    onNotDetected: function (fn) {
      if (typeof fn === 'function') setTimeout(fn, 1);
      return this;
    },
    setOption: function () { return this; },
  };
  var instance = new Fab();
  window.FuckAdBlock = Fab;
  window.BlockAdBlock = Fab;
  window.fuckAdBlock = instance;
  window.blockAdBlock = instance;
})();
