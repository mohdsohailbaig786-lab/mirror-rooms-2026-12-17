'use strict';
// Screen tests: level cards, pause to settings, blocked storage, and the finale to the game-complete screen.
// Runs the real scripts in the fake page from tests/fakepage.js. Not a browser test. Run: node tests/screens.test.js
var fs = require('fs');
var path = require('path');
var fake = require('./fakepage.js');
var E = null;
var failures = 0, passed = 0;

function assert(c, msg) { if (!c) throw new Error(msg); }
function ok(name, fn) {
  try { fn(); passed++; console.log('PASS ' + name); }
  catch (e) { failures++; console.log('FAIL ' + name + ': ' + (e && e.message)); }
}
function has(page, s) { return page.texts.indexOf(s) >= 0; }
function noError(page) { assert(!has(page, 'Something went wrong') && !has(page, 'Something went wrong while drawing.'), 'error screen shown'); }

// Loads the same engine and level data as the game, for the stored routes.
function loadData() {
  var vm = require('vm');
  var sandbox = { window: {} };
  vm.createContext(sandbox);
  ['js/engine.js', 'js/levels.js'].forEach(function (f) {
    vm.runInContext(fs.readFileSync(path.join(fake.root, f), 'utf8'), sandbox, { filename: f });
  });
  return { E: sandbox.window.MRE, LV: sandbox.window.MRLEVELS };
}
var data = loadData();

// Replays one stored route on the fake page. Each route character is one logic tick (6 frames).
// Codes: 0 stay, 1 left, 2 right; 3, 4, 5 are the same with a jump.
function playRoute(page, route) {
  var wantL = false, wantR = false;
  for (var i = 0; i < route.length; i++) {
    var code = Number(route[i]);
    var d = [0, -1, 1, 0, -1, 1][code], j = code >= 3;
    var l = d < 0, r = d > 0;
    if (l !== wantL) { page.key(l ? 'keydown' : 'keyup', 'ArrowLeft'); wantL = l; }
    if (r !== wantR) { page.key(r ? 'keydown' : 'keyup', 'ArrowRight'); wantR = r; }
    if (j) page.key('keydown', 'Space');
    page.frame(6);
  }
}

ok('level cards show room titles, best times and locked rooms on a new save', function () {
  var page = fake.makePage('memory');
  page.frame(2);
  page.key('keydown', 'ArrowDown');
  page.key('keydown', 'Enter');
  page.frame(2);
  assert(has(page, 'Levels'), 'levels screen not drawn');
  assert(has(page, data.LV[0].n), 'first room title not drawn on its card');
  assert(has(page, 'Locked'), 'locked cards not labelled');
  assert(has(page, 'Not done'), 'open card without a best time not labelled');
  assert(has(page, 'World 1  Teach'), 'world header not drawn');
  noError(page);
});

ok('pause shows Settings, and Back returns to the paused room', function () {
  var page = fake.makePage('memory');
  page.frame(1);
  page.key('keydown', 'Enter');
  page.frame(1);
  page.key('keydown', 'Escape');
  page.frame(2);
  assert(has(page, 'Paused'), 'pause overlay not drawn');
  assert(has(page, 'Settings'), 'pause has no Settings button');
  page.key('keydown', 'ArrowDown');
  page.key('keydown', 'ArrowDown');
  page.key('keydown', 'Enter');
  page.frame(2);
  assert(has(page, 'Volume: 4 of 5'), 'settings not opened from pause');
  page.key('keydown', 'Escape');
  page.frame(2);
  assert(has(page, 'Paused'), 'Back from settings did not return to the paused room');
  noError(page);
});

ok('settings shows a note when browser storage is blocked', function () {
  var page = fake.makePage('blocked');
  page.frame(1);
  page.key('keydown', 'ArrowDown');
  page.key('keydown', 'ArrowDown');
  page.key('keydown', 'Enter');
  page.frame(2);
  assert(has(page, 'Settings'), 'settings not opened');
  assert(has(page, 'Browser storage is blocked. Progress lasts this session only.'), 'no blocked-storage note');
  noError(page);
});

ok('finishing the last room shows Game complete, and the summary screen follows', function () {
  var last = data.LV[data.LV.length - 1];
  var best = {}, time = {};
  data.LV.forEach(function (L) { if (L !== last) { best[L.id] = 3; time[L.id] = 300; } });
  var seed = JSON.stringify({ v: 1, best: best, time: time, settings: { sound: false, volume: 4, reduce: true, contrast: false, jumpKey: 'Space', flipTouch: false } });
  var page = fake.makePage('memory', seed);
  page.frame(2);
  page.key('keydown', 'Enter');      // Play picks the only room not done yet
  page.frame(2);
  playRoute(page, last.s);
  page.frame(2);
  assert(has(page, 'Game complete'), 'no game-complete screen after the finale');
  page.key('keydown', 'Enter');      // first row: Game summary
  page.frame(2);
  assert(has(page, 'All ' + data.LV.length + ' rooms in 4 worlds are done.'), 'summary screen not drawn');
  noError(page);
});

function tap(page, x, y) {
  var pd = page.listeners['canvas:pointerdown'] || [], pu = page.listeners['canvas:pointerup'] || [];
  var ev = { clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', preventDefault: function () {} };
  pd.forEach(function (fn) { fn(ev); });
  pu.forEach(function (fn) { fn(ev); });
}
function centre(t) { return { x: t.x + t.w / 2, y: t.y + t.h / 2 }; }

ok('a mouse click on a title button opens it, and the Levels screen draws its stars total', function () {
  var page = fake.makePage('memory');
  page.frame(2);
  var t = page.context.MRDebug.targets();
  assert(t.length === 4, 'title should have 4 buttons, has ' + t.length);
  var c = centre(t[1]);
  tap(page, c.x, c.y);
  page.frame(2);
  assert(has(page, 'Stars 0 of ' + data.LV.length * 3), 'levels screen not opened by click');
  noError(page);
});

ok('buttons are at least 44 pixels tall on the title and level screens', function () {
  var page = fake.makePage('memory');
  page.frame(2);
  page.context.MRDebug.targets().forEach(function (t) { assert(t.h >= 44, 'title button too short: ' + t.h); });
  page.key('keydown', 'ArrowDown');
  page.key('keydown', 'Enter');
  page.frame(2);
  page.context.MRDebug.targets().forEach(function (t) { assert(t.h >= 44 || t.w < 44, 'level target too short: ' + t.h); });
});

// Soak: every room gets seeded random input (moves, jumps, undo, restart, pause). Deaths and wins are
// allowed; the only failure is an error screen.
ok('every room survives random play with undo, restart and pause without an error screen', function () {
  var seedRng = 12345;
  function rnd() { seedRng = (seedRng * 1103515245 + 12345) & 0x7fffffff; return seedRng / 0x7fffffff; }
  data.LV.forEach(function (L, i) {
    var best = {}, time = {};
    for (var j = 0; j < i; j++) { best[data.LV[j].id] = 3; time[data.LV[j].id] = 300; }
    var seed = JSON.stringify({ v: 1, best: best, time: time, settings: { sound: false, volume: 4, reduce: false, contrast: false, jumpKey: 'Space', flipTouch: false } });
    var page = fake.makePage('memory', seed);
    page.frame(2);
    page.key('keydown', 'Enter');
    page.frame(2);
    for (var b = 0; b < 80; b++) {
      var r = rnd();
      if (r < 0.04) page.key('keydown', 'KeyZ');
      else if (r < 0.06) page.key('keydown', 'KeyR');
      else if (r < 0.07) { page.key('keydown', 'Escape'); page.frame(1); page.key('keydown', 'Escape'); }
      else {
        var code = Math.floor(rnd() * 6), d = [0, -1, 1, 0, -1, 1][code];
        page.key('keyup', 'ArrowLeft'); page.key('keyup', 'ArrowRight');
        if (d < 0) page.key('keydown', 'ArrowLeft');
        if (d > 0) page.key('keydown', 'ArrowRight');
        if (code >= 3) page.key('keydown', 'Space');
      }
      page.frame(6);
      if (has(page, 'Something went wrong') || has(page, 'Something went wrong while drawing.')) {
        throw new Error('error screen in room ' + L.id + ' at block ' + b);
      }
    }
  });
});

console.log('\n' + passed + ' passed, ' + failures + ' failed');
process.exitCode = failures ? 1 : 0;
