/* AdShinobi local MV3 Google IMA3 surrogate — resolves ad requests cleanly so video players start content immediately */
(function () {
  var noop = function () {};

  function AdError(msg, code, vastCode, type) {
    this._msg = msg || 'No ads available';
    this._code = code || 1009;
    this._vast = vastCode || 1009;
    this._type = type || 'adLoadError';
  }
  AdError.Type = { AD_LOAD: 'adLoadError', AD_PLAY: 'adPlayError' };
  AdError.ErrorCode = {
    VAST_EMPTY_RESPONSE: 1009,
    VAST_LOAD_TIMEOUT: 301,
    UNKNOWN_ERROR: 900,
    COMPANION_AD_LOADING_FAILED: 603,
  };
  AdError.prototype = {
    getErrorCode: function () { return this._code; },
    getInnerError: function () { return null; },
    getMessage: function () { return this._msg; },
    getType: function () { return this._type; },
    getVastErrorCode: function () { return this._vast; },
    toString: function () { return 'AdError ' + this._code + ': ' + this._msg; },
  };

  function AdErrorEvent(err, ctx) {
    this.type = 'adError';
    this._err = err || new AdError();
    this._ctx = ctx || null;
  }
  AdErrorEvent.Type = { AD_ERROR: 'adError' };
  AdErrorEvent.prototype = {
    getError: function () { return this._err; },
    getUserRequestContext: function () { return this._ctx; },
  };

  function AdEvent(type, adData) {
    this.type = type;
    this._adData = adData || {};
  }
  AdEvent.Type = {
    AD_BREAK_READY: 'adBreakReady',
    AD_BUFFERING: 'adBuffering',
    AD_CAN_PLAY: 'adCanPlay',
    AD_METADATA: 'adMetadata',
    AD_PROGRESS: 'adProgress',
    ALL_ADS_COMPLETED: 'allAdsCompleted',
    CLICK: 'click',
    COMPLETE: 'complete',
    CONTENT_PAUSE_REQUESTED: 'contentPauseRequested',
    CONTENT_RESUME_REQUESTED: 'contentResumeRequested',
    DURATION_CHANGE: 'durationChange',
    FIRST_QUARTILE: 'firstQuartile',
    IMPRESSION: 'impression',
    INTERACTION: 'interaction',
    LINEAR_CHANGED: 'linearChanged',
    LOADED: 'loaded',
    LOG: 'log',
    MIDPOINT: 'midpoint',
    PAUSED: 'pause',
    RESUMED: 'resume',
    SKIPPABLE_STATE_CHANGED: 'skippableStateChanged',
    SKIPPED: 'skip',
    STARTED: 'start',
    THIRD_QUARTILE: 'thirdQuartile',
    USER_CLOSE: 'userClose',
    VIDEO_CLICKED: 'videoClicked',
    VIDEO_ICON_CLICKED: 'videoIconClicked',
    VIEWABLE_IMPRESSION: 'viewable_impression',
    VOLUME_CHANGED: 'volumeChange',
    VOLUME_MUTED: 'mute',
  };
  AdEvent.prototype = {
    getAd: function () {
      return {
        getAdId: function () { return ''; },
        getAdPodInfo: function () {
          return {
            getAdPosition: function () { return 1; },
            getIsBumper: function () { return false; },
            getMaxDuration: function () { return -1; },
            getPodIndex: function () { return 0; },
            getTimeOffset: function () { return 0; },
            getTotalAds: function () { return 1; },
          };
        },
        getCompanionAds: function () { return []; },
        getContentType: function () { return ''; },
        getDuration: function () { return 0; },
        getHeight: function () { return 0; },
        getWidth: function () { return 0; },
        isLinear: function () { return true; },
        isSkippable: function () { return true; },
      };
    },
    getAdData: function () { return this._adData; },
  };

  function makeEventEmitter(obj) {
    obj._listeners = {};
    obj.addEventListener = function (type, fn) {
      if (typeof fn !== 'function') return;
      if (!obj._listeners[type]) obj._listeners[type] = [];
      obj._listeners[type].push(fn);
    };
    obj.removeEventListener = function (type, fn) {
      var list = obj._listeners[type];
      if (!list) return;
      obj._listeners[type] = list.filter(function (f) { return f !== fn; });
    };
    obj._emit = function (type, ev) {
      var list = obj._listeners[type];
      if (!list || !list.length) return false;
      for (var i = 0; i < list.length; i++) {
        try { list[i](ev); } catch (_) {}
      }
      return true;
    };
  }

  function AdsManager() {
    makeEventEmitter(this);
    this._vol = 0;
  }
  AdsManager.prototype = {
    collapse: noop,
    configureAdsManager: noop,
    destroy: noop,
    discardAdBreak: noop,
    expand: noop,
    focus: noop,
    getAdSkippableState: function () { return true; },
    getCuePoints: function () { return []; },
    getRemainingTime: function () { return 0; },
    getVolume: function () { return this._vol; },
    init: noop,
    isCustomClickTrackingUsed: function () { return false; },
    isCustomPlaybackUsed: function () { return false; },
    pause: noop,
    resize: noop,
    resume: noop,
    setVolume: function (v) { this._vol = v; },
    skip: noop,
    start: function () {
      var self = this;
      setTimeout(function () {
        self._emit(AdEvent.Type.CONTENT_RESUME_REQUESTED, new AdEvent(AdEvent.Type.CONTENT_RESUME_REQUESTED));
        self._emit(AdEvent.Type.ALL_ADS_COMPLETED, new AdEvent(AdEvent.Type.ALL_ADS_COMPLETED));
      }, 4);
    },
    stop: noop,
    updateAdsRenderingSettings: noop,
  };

  function AdsManagerLoadedEvent(ctx) {
    this.type = 'adsManagerLoaded';
    this._ctx = ctx || null;
  }
  AdsManagerLoadedEvent.Type = { ADS_MANAGER_LOADED: 'adsManagerLoaded' };
  AdsManagerLoadedEvent.prototype = {
    getAdsManager: function () { return new AdsManager(); },
    getUserRequestContext: function () { return this._ctx; },
  };

  function AdsLoader() {
    makeEventEmitter(this);
    this._settings = new ImaSdkSettings();
  }
  AdsLoader.prototype = {
    contentComplete: noop,
    destroy: noop,
    getSettings: function () { return this._settings; },
    getVersion: function () { return '3.600.0'; },
    requestAds: function (adsRequest, userRequestContext) {
      var self = this;
      var ctx = userRequestContext !== undefined ? userRequestContext : (adsRequest && adsRequest.userRequestContext) || null;
      setTimeout(function () {
        var handledError = self._emit(
          AdErrorEvent.Type.AD_ERROR,
          new AdErrorEvent(new AdError('No ads available', 1009, 1009, 'adLoadError'), ctx)
        );
        if (!handledError) {
          self._emit(AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED, new AdsManagerLoadedEvent(ctx));
        }
      }, 4);
    },
  };

  function AdDisplayContainer() {}
  AdDisplayContainer.prototype = { initialize: noop, destroy: noop };

  function AdsRequest() {
    this.adTagUrl = '';
    this.adsResponse = '';
    this.forceNonLinearFullSlot = false;
    this.linearAdSlotWidth = 0;
    this.linearAdSlotHeight = 0;
    this.nonLinearAdSlotWidth = 0;
    this.nonLinearAdSlotHeight = 0;
    this.liveStreamPrefetchSeconds = 0;
    this.setAdWillAutoPlay = noop;
    this.setAdWillPlayMuted = noop;
    this.setContinuousPlayback = noop;
  }

  function AdsRenderingSettings() {
    this.restoreCustomPlaybackStateOnAdBreakComplete = true;
    this.enablePreloading = false;
    this.useStyledLinearAds = false;
    this.useStyledNonLinearAds = false;
    this.autoAlign = true;
    this.bitrate = -1;
    this.loadVideoTimeout = -1;
    this.mimeTypes = null;
    this.playAdsAfterTime = -1;
    this.uiElements = null;
  }

  function ImaSdkSettings() {
    this._locale = 'en';
    this._vpaidMode = 2;
    this._ppid = '';
    this._flags = {};
  }
  ImaSdkSettings.VpaidMode = { DISABLED: 0, ENABLED: 1, INSECURE: 2 };
  ImaSdkSettings.CompanionBackfillMode = { ALWAYS: 'always', ON_MASTER_AD: 'on_master_ad' };
  ImaSdkSettings.prototype = {
    getCompanionBackfill: function () { return 'always'; },
    getDisableCustomPlaybackForIOS10Plus: function () { return false; },
    getFeatureFlags: function () { return this._flags; },
    getLocale: function () { return this._locale; },
    getNumRedirects: function () { return 4; },
    getPlayerType: function () { return ''; },
    getPlayerVersion: function () { return ''; },
    getPpid: function () { return this._ppid; },
    getVpaidMode: function () { return this._vpaidMode; },
    isCookiesEnabled: function () { return false; },
    setAutoPlayAdBreaks: noop,
    setCompanionBackfill: noop,
    setCookiesEnabled: noop,
    setDisableCustomPlaybackForIOS10Plus: noop,
    setFeatureFlags: function (f) { this._flags = f || {}; },
    setLocale: function (l) { this._locale = l; },
    setNumRedirects: noop,
    setPlayerType: noop,
    setPlayerVersion: noop,
    setPpid: function (p) { this._ppid = p; },
    setSessionId: noop,
    setVpaidMode: function (m) { this._vpaidMode = m; },
  };

  function CompanionAdSelectionSettings() {}
  CompanionAdSelectionSettings.CreativeType = { ALL: 'All', FLASH: 'Flash', IMAGE: 'Image' };
  CompanionAdSelectionSettings.ResourceType = { ALL: 'All', HTML: 'Html', IFRAME: 'IFrame', STATIC: 'Static' };
  CompanionAdSelectionSettings.SizeCriteria = { IGNORE: 'IgnoreSize', SELECT_EXACT_MATCH: 'SelectExactMatch', SELECT_NEAR_MATCH: 'SelectNearMatch' };

  var g = window.google || (window.google = {});
  var ima = g.ima || {};
  ima.VERSION = '3.600.0';
  ima.AdDisplayContainer = AdDisplayContainer;
  ima.AdError = AdError;
  ima.AdErrorEvent = AdErrorEvent;
  ima.AdEvent = AdEvent;
  ima.AdsLoader = AdsLoader;
  ima.AdsManager = AdsManager;
  ima.AdsManagerLoadedEvent = AdsManagerLoadedEvent;
  ima.AdsRenderingSettings = AdsRenderingSettings;
  ima.AdsRequest = AdsRequest;
  ima.CompanionAdSelectionSettings = CompanionAdSelectionSettings;
  ima.ImaSdkSettings = ImaSdkSettings;
  ima.OmidAccessMode = { FULL: 'full', DOMAIN: 'domain', LIMITED: 'limited' };
  ima.UiElements = { AD_ATTRIBUTION: 'adAttribution', COUNTDOWN: 'countdown' };
  ima.ViewMode = { NORMAL: 'normal', FULLSCREEN: 'fullscreen' };
  ima.settings = new ImaSdkSettings();
  ima.dai = ima.dai || { api: { StreamManager: AdsManager, StreamRequest: AdsRequest, VODStreamRequest: AdsRequest, LiveStreamRequest: AdsRequest, StreamEvent: AdEvent } };
  g.ima = ima;
})();
