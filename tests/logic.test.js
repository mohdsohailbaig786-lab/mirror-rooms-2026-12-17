'use strict';
// Logic tests for the rules in js/engine.js and the storage code in js/save.js.
// Run: node tests/logic.test.js
var assert = require('assert');
var path = require('path');
var root = path.join(__dirname, '..');
var E = require(path.join(root, 'js', 'engine.js'));
var SV = require(path.join(root, 'js', 'save.js'));
var PF = require(path.join(root, 'js', 'platform.js'));

var IDLE = E.INPUTS[0], RIGHT = E.INPUTS[2], LEFT = E.INPUTS[1], JUMP = E.INPUTS[3];
var failures = 0, passed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('PASS ' + name);
  } catch (e) {
    failures++;
    console.log('FAIL ' + name + ': ' + (e && e.message));
  }
}

function map(rows, extra) {
  var L = { id: 'test', w: 0, n: 'test', d: 0, m: null, mp: null, rows: rows };
  if (extra) for (var k in extra) L[k] = extra[k];
  return E.parse(L);
}

// Runs a list of inputs and returns the state after each tick.
function run(P, inputs) {
  var s = E.initState(P), out = [];
  inputs.forEach(function (inp) {
    s = E.tick(P, s, inp);
    out.push(s);
  });
  return out;
}

test('tick: a body with no floor falls one tile per tick', function () {
  var P = map(['S.......', '........', '########']);
  var s = run(P, [IDLE])[0];
  assert.strictEqual(s.py, 1);
  assert.strictEqual(s.dead, false);
});

test('tick: a jump rises two tiles when there is room above', function () {
  var P = map(['........', '........', 'S.......', '########']);
  var s = run(P, [JUMP])[0];
  assert.strictEqual(s.py, 0, 'jump lifts the body two tiles');
  assert.strictEqual(s.vy, -2);
});

test('tick: a jump is cut short by a ceiling', function () {
  var P = map(['........', 'S.......', '########']);
  var s = run(P, [JUMP])[0];
  assert.strictEqual(s.py, 0, 'body stops at the top row');
  assert.strictEqual(s.vy, 0, 'blocked jump drops the speed');
});

test('tick: walking right moves one tile per tick and stops at a wall', function () {
  var P = map(['S..#....', '########']);
  var st = run(P, [RIGHT, RIGHT, RIGHT]);
  assert.strictEqual(st[0].px, 1);
  assert.strictEqual(st[1].px, 2);
  assert.strictEqual(st[2].px, 2, 'wall at x3 must block');
});

test('shards: walking over a shard sets its bit, and exit needs no shard rule here', function () {
  var P = map(['S.o..E', '######']);
  var st = run(P, [RIGHT, RIGHT]);
  assert.strictEqual(st[0].sh, 0);
  assert.strictEqual(st[1].sh, 1, 'shard at x2 collected');
  assert.strictEqual(P.full, 1);
});

test('exit: stepping on E wins and stops the run', function () {
  var P = map(['S..E', '####']);
  var st = run(P, [RIGHT, RIGHT, RIGHT]);
  assert.strictEqual(st[0].won, false);
  assert.strictEqual(st[2].won, true);
});

test('spikes: walking into X kills the body', function () {
  var P = map(['S.X....E', '########']);
  var st = run(P, [RIGHT, RIGHT]);
  assert.strictEqual(st[1].dead, true);
});

test('echo: appears only from tick D on, and is mirrored across column M', function () {
  var P = map(['S.......', '########'], { d: 2 });
  assert.strictEqual(P.M, 7);
  var st = run(P, [RIGHT, RIGHT, RIGHT]);
  assert.strictEqual(st[0].echo, null, 'no echo before tick D');
  assert.strictEqual(st[1].echo && st[1].echo.x, 7, 'echo at tick 2 is already on');
  assert.strictEqual(st[1].echo && st[1].echo.x, 7, 'echo at tick 2 copies the start tile mirrored');
  assert.strictEqual(st[2].echo && st[2].echo.x, 6, 'echo at tick 3 copies tick 1 mirrored');
});

test('echo: presses a plate, so the matching door opens with no body on it', function () {
  var P = map(['S......a', '########'], { d: 1 });
  var st = run(P, [RIGHT]);
  assert.ok(st[0].open & E.bit('a'), 'echo on plate a should set the open bit');
});

test('echo: covers a spike on its tile, so the body survives stepping there', function () {
  // Echo mirrors across M=7 with D=1, so at tick 4 it sits on x4, where the spike is.
  var P = map(['S...X...', '########'], { d: 1 });
  var st = run(P, [RIGHT, RIGHT, RIGHT, RIGHT]);
  assert.strictEqual(st[3].px, 4);
  assert.strictEqual(st[3].dead, false, 'echo should cover the spike');
});

test('echo: without an echo the same spike kills the body', function () {
  var P = map(['S...X...', '########'], { d: 0 });
  var st = run(P, [RIGHT, RIGHT, RIGHT, RIGHT]);
  assert.strictEqual(st[3].dead, true);
});

test('plates and doors: a plate opens its door only while something stands on it', function () {
  var P = map(['........', 'S.a.A..E', '########']);
  var st = run(P, [RIGHT, RIGHT, RIGHT, RIGHT]);
  assert.ok(st[1].open & E.bit('a'), 'standing on plate a opens door A');
  assert.strictEqual(st[2].open & E.bit('a'), 0, 'leaving the plate closes the door');
  assert.strictEqual(st[3].px, 3, 'closed door A blocks the way');
  assert.strictEqual(st[3].dead, false);
});

test('portal: stepping on 1 moves the body to 2 and latches until it steps off', function () {
  var P = map(['S.1..2..E', '#########']);
  var st = run(P, [RIGHT, RIGHT, RIGHT]);
  assert.strictEqual(st[1].px, 5, 'arriving on portal 1 teleports to portal 2');
  assert.strictEqual(st[2].px, 6, 'latched body does not bounce back into the portal');
});

test('portal: a full run through the portal wins', function () {
  var P = map(['S.1..2..E', '#########']);
  var res = E.replay(P, '22222');
  assert.strictEqual(res.won, true);
  assert.strictEqual(res.dead, false);
});

test('replay: a bad input code is reported, not thrown', function () {
  var P = map(['S..E', '####']);
  var res = E.replay(P, '2x2');
  assert.strictEqual(res.won, false);
  assert.strictEqual(res.dead, true);
});

test('solve: finds a route for a small room and the route replays to a win', function () {
  var P = map(['S.o..E', '######']);
  var sol = E.solve(P, true, 100000);
  assert.ok(sol.route, 'a route should exist');
  var res = E.replay(P, sol.route);
  assert.strictEqual(res.won, true);
  assert.strictEqual(res.sh, P.full);
});

test('stars: 1 for reaching the exit, 2 with all shards, 0 when not won', function () {
  var P = map(['S.o..E', '######']);
  var L = { s: '22222' };
  assert.strictEqual(E.stars(P, L, { won: false, sh: 0, ticks: 5 }), 0);
  assert.strictEqual(E.stars(P, L, { won: true, sh: 0, ticks: 20 }), 1);
  assert.strictEqual(E.stars(P, L, { won: true, sh: 1, ticks: 20 }), 2);
  assert.strictEqual(E.stars(P, L, { won: true, sh: 1, ticks: 13 }), 3);
});

// ---------- save ----------
function throwingStore() {
  return {
    getItem: function () { throw new Error('storage blocked'); },
    setItem: function () { throw new Error('storage full'); }
  };
}

test('save: load falls back to a clean start when storage throws', function () {
  var d = SV.load(throwingStore());
  assert.deepStrictEqual(d.best, {});
  assert.strictEqual(d.settings.sound, true);
});

test('save: save reports failure and does not throw when storage throws', function () {
  assert.strictEqual(SV.save(throwingStore(), SV.defaults()), false);
});

test('save: load falls back when no storage is given at all', function () {
  assert.deepStrictEqual(SV.load(null).best, {});
});

test('save: a round trip keeps best stars and settings', function () {
  var mem = {}, store = { getItem: function (k) { return mem[k] === undefined ? null : mem[k]; }, setItem: function (k, v) { mem[k] = String(v); } };
  var d = SV.defaults();
  d.best['w1-1'] = 2;
  d.settings.jumpKey = 'KeyW';
  assert.strictEqual(SV.save(store, d), true);
  var back = SV.load(store);
  assert.strictEqual(back.best['w1-1'], 2);
  assert.strictEqual(back.settings.jumpKey, 'KeyW');
});

test('save: bad stored data is cleaned, not trusted', function () {
  var d = SV.sanitize({ best: { 'w1-1': 9, 'w1-2': 2, 'w1-3': 'x' }, settings: { jumpKey: 'KeyQ', sound: 'yes', reduce: true } });
  assert.deepStrictEqual(d.best, { 'w1-2': 2 });
  assert.strictEqual(d.settings.jumpKey, 'Space');
  assert.strictEqual(d.settings.sound, true);
  assert.strictEqual(d.settings.reduce, true);
});

test('save: unlock flow opens the next level after one star', function () {
  var levels = [{ id: 'a' }, { id: 'b' }];
  assert.strictEqual(SV.unlocked(levels, {}, 0), true);
  assert.strictEqual(SV.unlocked(levels, {}, 1), false);
  assert.strictEqual(SV.unlocked(levels, { a: 1 }, 1), true);
});

test('platform: every ad and SDK hook is a stub with the expected names', function () {
  assert.strictEqual(typeof PF.gameplayStart, 'function');
  assert.strictEqual(typeof PF.gameplayStop, 'function');
  assert.strictEqual(typeof PF.happyTime, 'function');
  assert.strictEqual(typeof PF.interstitialBreak, 'function');
  assert.strictEqual(typeof PF.rewardedBreak, 'function');
});

var pending = [];
function asyncTest(name, p) {
  pending.push(p.then(function () {
    passed++;
    console.log('PASS ' + name);
  }, function (e) {
    failures++;
    console.log('FAIL ' + name + ': ' + (e && e.message));
  }));
}

asyncTest('platform: ad breaks resolve false (no ad is shown)', Promise.all([PF.interstitialBreak(), PF.rewardedBreak()]).then(function (r) {
  assert.deepStrictEqual(r, [false, false]);
}));

Promise.all(pending).then(function () {
  console.log('\n' + passed + ' passed, ' + failures + ' failed');
  process.exitCode = failures ? 1 : 0;
});
