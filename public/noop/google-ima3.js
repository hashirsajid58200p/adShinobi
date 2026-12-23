(function () {
  var noop = function () {};
  var Ctor = function () {};
  Ctor.prototype = {
    addEventListener: noop,
    removeEventListener: noop,
    destroy: noop,
    init: noop,
    start: noop,
    resize: noop,
    requestAds: noop,
    contentComplete: noop,
    getAdsManager: function () { return new Ctor(); },
    setVolume: noop,
    getVolume: function () { return 0; },
    pause: noop,
    resume: noop,
    skip: noop,
    stop: noop,
  };
  var g = window.google || (window.google = {});
  g.ima = g.ima || {
    VERSION: '3.0',
    AdDisplayContainer: Ctor,
    AdsLoader: Ctor,
    AdsRequest: Ctor,
    AdsRenderingSettings: Ctor,
    CompanionAdSelectionSettings: Ctor,
    UiElements: { AD_ATTRIBUTION: 'adAttribution', COUNTDOWN: 'countdown' },
    ViewMode: { NORMAL: 'normal', FULLSCREEN: 'fullscreen' },
    AdEvent: { Type: { LOADED: 'loaded', STARTED: 'started', COMPLETE: 'complete', ALL_ADS_COMPLETED: 'allAdsCompleted', CONTENT_RESUME_REQUESTED: 'contentResumeRequested', CONTENT_PAUSE_REQUESTED: 'contentPauseRequested' } },
    AdErrorEvent: { Type: { AD_ERROR: 'adError' } },
    AdsManagerLoadedEvent: { Type: { ADS_MANAGER_LOADED: 'adsManagerLoaded' } },
    settings: { setVpaidMode: noop, setLocale: noop, setPlayerType: noop, setPlayerVersion: noop, setNumRedirects: noop, setAutoPlayAdBreaks: noop },
  };
})();
