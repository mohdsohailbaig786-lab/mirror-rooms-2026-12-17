'use strict';
// Smoke test: loads the shipped scripts in a sandbox with a fake canvas, DOM and storage,
// then runs the real game loop. It is not a browser test. Run: node tests/smoke.js
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var root = path.join(__dirname, '..');
var failures = 0, passed = 0;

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
function makePage(storageMode) {
  var texts = [], listeners = {}, frames = [], mem = {};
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

function ok(name, fn) {
  try { fn(); passed++; console.log('PASS ' + name); }
  catch (e) { failures++; console.log('FAIL ' + name + ': ' + (e && e.message)); }
}

// Plays world 1, level 1 by holding right (its stored route is all right moves).
ok('boot, open the first room from the title, and finish it by holding right', function () {
  var page = makePage('memory');
  page.frame(2);
  assert(page.texts.indexOf('Mirror Rooms') >= 0, 'title not drawn');
  page.key('keydown', 'Enter');
  page.frame(2);
  page.key('keydown', 'ArrowRight');
  page.frame(120);
  assert(page.texts.indexOf('Level done') >= 0, 'level did not end with a done screen');
  var saved = JSON.parse(page.mem['mirror-rooms-v1'] || '{}');
  assert(saved.best && saved.best['w1-1'] >= 1, 'progress was not saved');
});

ok('pause with Escape, resume with Escape, and the game keeps running', function () {
  var page = makePage('memory');
  page.frame(1);
  page.key('keydown', 'Enter');
  page.frame(1);
  page.key('keydown', 'Escape');
  page.frame(2);
  assert(page.texts.indexOf('Paused') >= 0, 'pause overlay not drawn');
  page.key('keydown', 'Escape');
  page.frame(2);
  assert(page.texts.indexOf('Paused') < 0, 'pause overlay still drawn after resume');
  assert(page.texts.indexOf('Something went wrong') < 0, 'error screen shown');
});

ok('the game still plays when storage is blocked', function () {
  var page = makePage('blocked');
  page.frame(2);
  page.key('keydown', 'Enter');
  page.frame(2);
  page.key('keydown', 'ArrowRight');
  page.frame(120);
  assert(page.texts.indexOf('Level done') >= 0, 'level did not end with storage blocked');
  assert(page.texts.indexOf('Something went wrong') < 0, 'error screen shown');
});

ok('the settings screen opens and draws its rows', function () {
  var page = makePage('memory');
  page.frame(1);
  page.key('keydown', 'ArrowDown');
  page.frame(1);
  page.key('keydown', 'ArrowDown');
  page.frame(1);
  page.key('keydown', 'Enter');
  page.frame(2);
  assert(page.texts.indexOf('Settings') >= 0, 'settings not drawn');
});

ok('the settings screen shows the volume row', function () {
  var page = makePage('memory');
  page.frame(1);
  page.key('keydown', 'ArrowDown');
  page.frame(1);
  page.key('keydown', 'ArrowDown');
  page.frame(1);
  page.key('keydown', 'Enter');
  page.frame(2);
  assert(page.texts.some(function (t) { return /^Volume: 4 of 5/.test(t); }), 'volume row not drawn');
});

ok('the controls and credits screen opens from the title', function () {
  var page = makePage('memory');
  page.frame(1);
  page.key('keydown', 'ArrowDown');
  page.frame(1);
  page.key('keydown', 'ArrowDown');
  page.frame(1);
  page.key('keydown', 'ArrowDown');
  page.frame(1);
  page.key('keydown', 'Enter');
  page.frame(2);
  assert(page.texts.indexOf('Controls and credits') >= 0, 'about screen not drawn');
  assert(page.texts.indexOf('Something went wrong') < 0, 'error screen shown');
});

console.log('\n' + passed + ' passed, ' + failures + ' failed');
process.exitCode = failures ? 1 : 0;

function assert(c, msg) { if (!c) throw new Error(msg); }
