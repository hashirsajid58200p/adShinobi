(function () {
  var noop = function () {};
  var noopThis = function () { return this; };
  var makeSlot = function () {
    return {
      addService: noopThis,
      clearCategoryExclusions: noopThis,
      clearTargeting: noopThis,
      defineSizeMapping: noopThis,
      get: function () { return null; },
      getAdUnitPath: function () { return ''; },
      getAttributeKeys: function () { return []; },
      getCategoryExclusions: function () { return []; },
      getDomId: function () { return ''; },
      getResponseInformation: function () { return null; },
      getSlotElementId: function () { return ''; },
      getTargeting: function () { return []; },
      getTargetingKeys: function () { return []; },
      set: noopThis,
      setCategoryExclusion: noopThis,
      setClickUrl: noopThis,
      setCollapseEmptyDiv: noopThis,
      setForceSafeFrame: noopThis,
      setSafeFrameConfig: noopThis,
      setTargeting: noopThis,
      updateTargetingFromMap: noopThis,
    };
  };
  var pubads = {
    addEventListener: noopThis,
    clear: noop,
    clearCategoryExclusions: noopThis,
    clearTagForChildDirectedTreatment: noopThis,
    clearTargeting: noopThis,
    collapseEmptyDivs: noop,
    defineOutOfPagePassback: makeSlot,
    definePassback: makeSlot,
    disableInitialLoad: noop,
    display: noop,
    enableAsyncRendering: noop,
    enableSingleRequest: noop,
    enableSyncRendering: noop,
    enableVideoAds: noop,
    get: function () { return null; },
    getAttributeKeys: function () { return []; },
    getSlots: function () { return []; },
    getTargeting: function () { return []; },
    getTargetingKeys: function () { return []; },
    isInitialLoadDisabled: function () { return true; },
    refresh: noop,
    removeEventListener: noop,
    set: noopThis,
    setCategoryExclusion: noopThis,
    setCentering: noop,
    setCookieOptions: noopThis,
    setForceSafeFrame: noopThis,
    setLocation: noopThis,
    setPrivacySettings: noopThis,
    setPublisherProvidedId: noopThis,
    setRequestNonPersonalizedAds: noopThis,
    setSafeFrameConfig: noopThis,
    setTagForChildDirectedTreatment: noopThis,
    setTagForUnderAgeOfConsent: noopThis,
    setTargeting: noopThis,
    setVideoContent: noopThis,
    updateCorrelator: noop,
  };
  var companionAds = { addEventListener: noopThis, enableSyncLoading: noop, setRefreshUnfilledSlots: noop };
  var gt = window.googletag || {};
  var cmd = Array.isArray(gt.cmd) ? gt.cmd : [];
  gt.apiReady = true;
  gt.pubadsReady = true;
  gt.cmd = {
    push: function (fn) {
      if (typeof fn === 'function') {
        try { fn(); } catch (_) {}
      }
      return 0;
    },
  };
  gt.companionAds = function () { return companionAds; };
  gt.defineOutOfPageSlot = makeSlot;
  gt.defineSlot = makeSlot;
  gt.destroySlots = noop;
  gt.disablePublisherConsole = noop;
  gt.display = noop;
  gt.enableServices = noop;
  gt.getVersion = function () { return ''; };
  gt.openConsole = noop;
  gt.pubads = function () { return pubads; };
  gt.setAdIframeTitle = noop;
  gt.sizeMapping = function () {
    return { addSize: noopThis, build: function () { return []; } };
  };
  window.googletag = gt;
  for (var i = 0; i < cmd.length; i++) {
    if (typeof cmd[i] === 'function') {
      try { cmd[i](); } catch (_) {}
    }
  }
})();
