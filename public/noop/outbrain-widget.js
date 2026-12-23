(function () {
  var noop = function () {};
  window.OBR = window.OBR || {
    extern: {
      researchWidget: noop,
      refreshSpecificWidget: noop,
      reloadWidget: noop,
      callRecs: noop,
      callClick: noop,
      renderSpaWidgets: noop,
    },
  };
})();
