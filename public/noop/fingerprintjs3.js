(function () {
  window.FingerprintJS = {
    load: function () {
      return Promise.resolve({
        get: function () { return Promise.resolve({ visitorId: '00000000000000000000000000000000', components: {} }); },
      });
    },
  };
})();
