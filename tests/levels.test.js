'use strict';
// Replays the stored reference route of every level with the same tick() the game uses.
// A level ships only if its route wins, does not die, collects every shard, and is not trivially short.
// Run: node tests/levels.test.js
var assert = require('assert');
var path = require('path');
var root = path.join(__dirname, '..');
var E = require(path.join(root, 'js', 'engine.js'));
var LV = require(path.join(root, 'js', 'levels.js'));

// Raised to 24 once all four worlds are in. The count is printed so it cannot be missed.
var MIN_LEVELS = 20;
var failures = 0, passed = 0;

function ok(name, fn) {
  try {
    fn();
    passed++;
    console.log('PASS ' + name);
  } catch (e) {
    failures++;
    console.log('FAIL ' + name + ': ' + (e && e.message));
  }
}

ok('levels: at least ' + MIN_LEVELS + ' levels are shipped (currently ' + LV.length + ')', function () {
  assert.ok(LV.length >= MIN_LEVELS, 'only ' + LV.length + ' levels');
});

ok('levels: ids are unique and every level has a name and a world', function () {
  var seen = {};
  LV.forEach(function (L) {
    assert.ok(!seen[L.id], 'duplicate id ' + L.id);
    seen[L.id] = true;
    assert.ok(L.n && L.w >= 1 && L.w <= 4, 'bad name or world in ' + L.id);
  });
});

LV.forEach(function (L) {
  ok(L.id + ' (' + L.n + '): stored route wins, does not die, and takes at least ' + E.C.MIN_ROUTE_TICKS + ' ticks', function () {
    assert.ok(typeof L.s === 'string' && L.s.length > 0, 'no stored route');
    var P = E.parse(L);
    var res = E.replay(P, L.s);
    assert.strictEqual(res.dead, false, 'route dies at tick ' + res.at);
    assert.strictEqual(res.won, true, 'route does not reach the exit');
    assert.strictEqual(res.sh, P.full, 'route misses shards');
    assert.ok(L.s.length >= E.C.MIN_ROUTE_TICKS, 'route too short: ' + L.s.length);
  });
});

ok('levels: each level has a sensible width and a single spawn point', function () {
  LV.forEach(function (L) {
    var W = L.rows[0].length;
    L.rows.forEach(function (r) { assert.strictEqual(r.length, W, 'ragged row in ' + L.id); });
    assert.ok(W >= 8 && W <= 40, 'odd width in ' + L.id);
    var spawns = 0;
    L.rows.forEach(function (r) { spawns += r.split('S').length - 1; });
    assert.strictEqual(spawns, 1, 'need exactly one spawn in ' + L.id);
  });
});

console.log('\nlevels: ' + LV.length + ' shipped, ' + passed + ' checks passed, ' + failures + ' failed');
process.exitCode = failures ? 1 : 0;
