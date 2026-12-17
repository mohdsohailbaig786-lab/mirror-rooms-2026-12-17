'use strict';
// The only place for portal SDK and ad calls. In this build every call is a no-op stub.
// No script is loaded and no request is made. When a real SDK is added later, it goes here
// and the privacy page is updated first.
var MRPlatform = (function () {
  function no() {}
  function resolvedFalse() { return Promise.resolve(false); }
  return {
    gameplayStart: no,
    gameplayStop: no,
    happyTime: no,
    interstitialBreak: resolvedFalse,
    rewardedBreak: resolvedFalse
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MRPlatform;
if (typeof window !== 'undefined') window.MRPlatform = MRPlatform;
