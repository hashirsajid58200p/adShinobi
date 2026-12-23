(function () {
  var Fp2 = function () {};
  Fp2.prototype.get = function (cb) {
    if (typeof cb === 'function') setTimeout(function () { cb('00000000000000000000000000000000', []); }, 1);
  };
  Fp2.get = function (optsOrCb, cb) {
    var fn = typeof optsOrCb === 'function' ? optsOrCb : cb;
    if (typeof fn === 'function') setTimeout(function () { fn([]); }, 1);
  };
  Fp2.x64hash128 = function () { return '00000000000000000000000000000000'; };
  window.Fingerprint2 = Fp2;
})();
