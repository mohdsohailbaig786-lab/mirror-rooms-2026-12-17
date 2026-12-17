'use strict';
// Smoke test: loads the shipped scripts in a sandbox with a fake canvas, DOM and storage,
// then runs the real game loop. It is not a browser test. Run: node tests/smoke.js
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var root = path.join(__dirname, '..');
var failures = 0, passed = 0;

var fake = require('./fakepage.js');
var makePage = fake.makePage;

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
