'use strict';
// Shared fake page for the smoke and screen tests: a canvas, document, window and storage in a vm sandbox.
var fs = require("fs");
var vm = require("vm");
var path = require("path");
var root = path.join(__dirname, "..");

// A context that accepts any method call and remembers text drawn on the canvas.
function makeCtx(texts) {
  var store = {};
  return new Proxy(store, {
    get: function (t, k) {
      if (k in t) return t[k];
      if (k === 'measureText') return function () { return { width: 0 }; };
      if (k === 'fillText') return function (s) { texts.push(String(s)); };
      return function () {};
    },
    set: function (t, k, v) { t[k] = v; return true; }
  });
}

// Builds a fake page. storageMode: 'memory' or 'blocked' (every access throws).
// seed: optional save text in place before the scripts load.
function makePage(storageMode, seed) {
  var texts = [], listeners = {}, frames = [], mem = {};
  if (seed) mem["mirror-rooms-v1"] = seed;
  var ctx = makeCtx(texts);
  var canvas = {
    width: 0, height: 0,
    getContext: function () { return ctx; },
    getBoundingClientRect: function () { return { left: 0, top: 0, width: 800, height: 450 }; },
    addEventListener: function (type, fn) { (listeners['canvas:' + type] = listeners['canvas:' + type] || []).push(fn); },
    setPointerCapture: function () {}
  };
  var doc = {
    visibilityState: 'visible',
    getElementById: function (id) { return id === 'game' ? canvas : null; },
    addEventListener: function (type, fn) { (listeners['doc:' + type] = listeners['doc:' + type] || []).push(fn); }
  };
  var win = {
    devicePixelRatio: 1,
    location: { reload: function () {} },
    addEventListener: function (type, fn) { (listeners['win:' + type] = listeners['win:' + type] || []).push(fn); },
    requestAnimationFrame: function (fn) { frames.push(fn); }
  };
  var sandbox = { document: doc, console: console, Math: Math, Date: Date, JSON: JSON, Promise: Promise };
  Object.keys(win).forEach(function (k) { sandbox[k] = win[k]; });
  sandbox.window = sandbox;
  if (storageMode === 'blocked') {
    Object.defineProperty(sandbox, 'localStorage', { get: function () { throw new Error('blocked'); } });
  } else {
    sandbox.localStorage = {
      getItem: function (k) { return mem[k] === undefined ? null : mem[k]; },
      setItem: function (k, v) { mem[k] = String(v); }
    };
  }
  var context = vm.createContext(sandbox);
  ['js/engine.js', 'js/levels.js', 'js/save.js', 'js/audio.js', 'js/platform.js', 'js/main.js'].forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), context, { filename: f });
  });
  var now = 1000;
  function frame(n) {
    for (var i = 0; i < n; i++) {
      now += 1000 / 60;
      texts.length = 0;
      var fns = frames.splice(0, frames.length);
      fns.forEach(function (fn) { fn(now); });
    }
  }
  function key(type, code) {
    (listeners['win:' + type] || []).forEach(function (fn) { fn({ code: code, key: code, repeat: false, preventDefault: function () {} }); });
  }
  return { texts: texts, frame: frame, key: key, mem: mem, context: context, listeners: listeners };
}

module.exports = { makePage: makePage, root: root };
