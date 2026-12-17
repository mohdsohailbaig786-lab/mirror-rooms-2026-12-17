'use strict';
// Progress and settings storage. Every read and write is guarded, so a broken or blocked
// localStorage never stops the game. Bad data falls back to a clean start.
var MRSave = (function () {
  var KEY = 'mirror-rooms-v1';
  var JUMP_KEYS = ['Space', 'KeyW', 'ArrowUp'];

  function defaults() {
    return {
      v: 1,
      best: {},
      time: {},
      settings: { sound: true, volume: 4, reduce: false, contrast: false, jumpKey: 'Space', flipTouch: false }
    };
  }

  function sanitize(d) {
    var out = defaults();
    if (!d || typeof d !== 'object') return out;
    if (d.best && typeof d.best === 'object') {
      for (var id in d.best) {
        if (!Object.prototype.hasOwnProperty.call(d.best, id)) continue;
        var v = d.best[id];
        if (typeof v === 'number' && v >= 0 && v <= 3 && id.length < 20) out.best[id] = Math.floor(v);
      }
    }
    if (d.time && typeof d.time === 'object') {
      for (var tid in d.time) {
        if (!Object.prototype.hasOwnProperty.call(d.time, tid)) continue;
        var tv = d.time[tid];
        if (typeof tv === 'number' && tv > 0 && tv <= 1000000 && tid.length < 20) out.time[tid] = Math.floor(tv);
      }
    }
    var s = d.settings;
    if (s && typeof s === 'object') {
      if (typeof s.volume === 'number' && s.volume >= 1 && s.volume <= 5) out.settings.volume = Math.floor(s.volume);
      ['sound', 'reduce', 'contrast', 'flipTouch'].forEach(function (k) {
        if (typeof s[k] === 'boolean') out.settings[k] = s[k];
      });
      if (JUMP_KEYS.indexOf(s.jumpKey) >= 0) out.settings.jumpKey = s.jumpKey;
    }
    return out;
  }

  // store is any object with getItem and setItem (localStorage or a stand-in).
  function load(store) {
    try {
      if (!store) return defaults();
      var raw = store.getItem(KEY);
      if (!raw) return defaults();
      return sanitize(JSON.parse(raw));
    } catch (e) {
      return defaults();
    }
  }

  function save(store, data) {
    try {
      if (!store) return false;
      store.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function getStore() {
    try {
      return (typeof window !== 'undefined' && window.localStorage) || null;
    } catch (e) {
      return null;
    }
  }

  // Level i is open for the first level, and after the level before it has at least one star.
  function unlocked(levels, best, i) {
    if (i <= 0) return true;
    return (best[levels[i - 1].id] || 0) >= 1;
  }

  return {
    KEY: KEY, JUMP_KEYS: JUMP_KEYS,
    defaults: defaults, sanitize: sanitize, load: load, save: save,
    store: getStore, unlocked: unlocked
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MRSave;
if (typeof window !== 'undefined') window.MRSave = MRSave;
