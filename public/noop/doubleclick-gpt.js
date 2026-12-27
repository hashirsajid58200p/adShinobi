/* AdShinobi local MV3 GPT surrogate — satisfies publisher callbacks & slotRenderEnded without ad requests */
(function () {
  var noop = function () {};
  var noopThis = function () { return this; };
  var noopNull = function () { return null; };
  var noopStr = function () { return ''; };
  var noopArr = function () { return []; };
  var listeners = {};
  var slots = [];

  var makeSlot = function (adUnitPath, size, optDiv) {
    var slot = {
      addService: noopThis,
      clearCategoryExclusions: noopThis,
      clearTargeting: noopThis,
      defineSizeMapping: noopThis,
      get: noopNull,
      getAdUnitPath: function () { return adUnitPath || ''; },
      getAttributeKeys: noopArr,
      getCategoryExclusions: noopArr,
      getConfig: function () { return {}; },
      getDomId: function () { return optDiv || ''; },
      getEscapedQemQueryId: noopStr,
      getHtml: noopStr,
      getResponseInformation: noopNull,
      getServices: noopArr,
      getSizes: function () { return Array.isArray(size) ? size : []; },
      getSlotElementId: function () { return optDiv || ''; },
      getSlotId: function () { return { getId: function () { return optDiv || ''; }, getDomId: function () { return optDiv || ''; } }; },
      getTargeting: noopArr,
      getTargetingKeys: noopArr,
      set: noopThis,
      setCategoryExclusion: noopThis,
      setClickUrl: noopThis,
      setCollapseEmptyDiv: noopThis,
      setConfig: noopThis,
      setForceSafeFrame: noopThis,
      setSafeFrameConfig: noopThis,
      setTargeting: noopThis,
      updateTargetingFromMap: noopThis,
    };
    slots.push(slot);
    return slot;
  };

  var emitSlotRenderEnded = function (slot) {
    var list = listeners.slotRenderEnded;
    if (!list || !list.length) return;
    var ev = {
      advertiserId: null,
      campaignId: null,
      creativeId: null,
      isBackfill: false,
      isEmpty: true,
      lineItemId: null,
      serviceName: 'publisher_ads',
      size: null,
      slot: slot || makeSlot(),
      sourceAgnosticCreativeId: null,
      sourceAgnosticLineItemId: null,
    };
    setTimeout(function () {
      for (var i = 0; i < list.length; i++) {
        try { list[i](ev); } catch (_) {}
      }
    }, 4);
  };

  var pubads = {
    addEventListener: function (type, fn) {
      if (typeof fn === 'function') {
        if (!listeners[type]) listeners[type] = [];
        listeners[type].push(fn);
      }
      return pubads;
    },
    clear: function () { return true; },
    clearCategoryExclusions: noopThis,
    clearTagForChildDirectedTreatment: noopThis,
    clearTargeting: noopThis,
    collapseEmptyDivs: function () { return true; },
    defineOutOfPagePassback: makeSlot,
    definePassback: makeSlot,
    disableInitialLoad: noop,
    display: function (_path, _size, optDiv) {
      var match = slots.find(function (s) { return s.getSlotElementId() === optDiv; });
      emitSlotRenderEnded(match);
    },
    enableAsyncRendering: function () { return true; },
    enableLazyLoad: noopThis,
    enableSingleRequest: function () { return true; },
    enableSyncRendering: function () { return true; },
    enableVideoAds: noop,
    get: noopNull,
    getAttributeKeys: noopArr,
    getConfig: function () { return {}; },
    getCorrelator: noopStr,
    getName: function () { return 'publisher_ads'; },
    getSlots: function () { return slots.slice(); },
    getTargeting: noopArr,
    getTargetingKeys: noopArr,
    isInitialLoadDisabled: function () { return true; },
    refresh: function (targetSlots) {
      var list = Array.isArray(targetSlots) && targetSlots.length ? targetSlots : slots;
      for (var i = 0; i < list.length; i++) emitSlotRenderEnded(list[i]);
    },
    removeEventListener: function (type, fn) {
      if (!listeners[type]) return false;
      listeners[type] = listeners[type].filter(function (f) { return f !== fn; });
      return true;
    },
    set: noopThis,
    setCategoryExclusion: noopThis,
    setCentering: noop,
    setConfig: noopThis,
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
    updateCorrelator: noopThis,
  };

  var companionAds = {
    addEventListener: noopThis,
    enableSyncLoading: noop,
    setRefreshUnfilledSlots: noop,
  };
  var contentService = {
    addEventListener: noopThis,
    setContent: noop,
  };

  var gt = window.googletag || {};
  var cmd = Array.isArray(gt.cmd) ? gt.cmd.slice() : [];
  gt.apiReady = true;
  gt.pubadsReady = true;
  gt.enums = gt.enums || {
    OutOfPageFormat: { TOP_ANCHOR: 1, BOTTOM_ANCHOR: 2, REWARDED: 3, INTERSTITIAL: 4, LEFT_SIDE_RAIL: 5, RIGHT_SIDE_RAIL: 6 },
  };
  gt.cmd = {
    push: function (fn) {
      if (typeof fn === 'function') {
        try { fn(); } catch (_) {}
      }
      return 0;
    },
  };
  gt.companionAds = function () { return companionAds; };
  gt.content = function () { return contentService; };
  gt.defineOutOfPageSlot = makeSlot;
  gt.defineSlot = makeSlot;
  gt.destroySlots = function () { slots = []; return true; };
  gt.disablePublisherConsole = noop;
  gt.display = function (divOrSlot) {
    var slot = typeof divOrSlot === 'string'
      ? slots.find(function (s) { return s.getSlotElementId() === divOrSlot; })
      : divOrSlot;
    emitSlotRenderEnded(slot);
  };
  gt.enableServices = noop;
  gt.getConfig = function () { return {}; };
  gt.getVersion = noopStr;
  gt.openConsole = noop;
  gt.pubads = function () { return pubads; };
  gt.secureSignalProviders = gt.secureSignalProviders || { push: noop, clearAllCache: noop };
  gt.setAdIframeTitle = noop;
  gt.setConfig = noop;
  gt.sizeMapping = function () {
    return { addSize: noopThis, build: noopArr };
  };
  window.googletag = gt;

  for (var i = 0; i < cmd.length; i++) {
    if (typeof cmd[i] === 'function') {
      try { cmd[i](); } catch (_) {}
    }
  }
})();
