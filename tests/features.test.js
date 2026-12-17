'use strict';
// Tests for the features added in the polish pass: saved times and volume, the sound module,
// echo hints, and the owner contact fields. Run: node tests/features.test.js
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var root = path.join(__dirname, '..');
var SV = require(path.join(root, 'js', 'save.js'));
var LV = require(path.join(root, 'js', 'levels.js'));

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

// ---------- save: times and volume ----------
test('save: defaults include an empty time table and volume 4', function () {
  var d = SV.defaults();
  assert.deepStrictEqual(d.time, {});
  assert.strictEqual(d.settings.volume, 4);
});

test('save: good times and volume survive a round trip through sanitize', function () {
  var d = SV.defaults();
  d.time['w1-1'] = 153;
  d.settings.volume = 2;
  var out = SV.sanitize(JSON.parse(JSON.stringify(d)));
  assert.strictEqual(out.time['w1-1'], 153);
  assert.strictEqual(out.settings.volume, 2);
});

test('save: bad times and volume values are dropped, not trusted', function () {
  var out = SV.sanitize({
    time: { a: -4, b: 'x', c: 0, d: 2e9, e: 12.7, f: 40 },
    settings: { volume: 9 }
  });
  assert.strictEqual(out.time.a, undefined);
  assert.strictEqual(out.time.b, undefined);
  assert.strictEqual(out.time.c, undefined);
  assert.strictEqual(out.time.d, undefined);
  assert.strictEqual(out.time.e, 12, 'fractions are floored');
  assert.strictEqual(out.time.f, 40);
  assert.strictEqual(out.settings.volume, 4, 'volume out of range falls back to the default');
});

test('save: a time table that is not an object is ignored', function () {
  var out = SV.sanitize({ time: 'nope', settings: 'nope' });
  assert.deepStrictEqual(out.time, {});
  assert.strictEqual(out.settings.sound, true);
});

// ---------- sound module: runs with and without WebAudio ----------
function loadAudio(windowObj) {
  var src = fs.readFileSync(path.join(root, 'js', 'audio.js'), 'utf8');
  // The timers are stubs: the music loop is checked by hand, and a real timer would keep node alive.
  var sandbox = { window: windowObj, Math: Math, console: console,
    setInterval: function () { return 1; }, clearInterval: function () {} };
  sandbox.window.window = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return sandbox.window.MRAudio;
}

function fakeAudio() {
  var log = { oscillators: 0, gains: 0, resumed: 0, suspended: 0 };
  function Ctx() {
    this.state = 'running';
    this.currentTime = 0;
    this.destination = {};
  }
  Ctx.prototype.createGain = function () {
    log.gains++;
    return { gain: { value: 1, setValueAtTime: function () {}, exponentialRampToValueAtTime: function () {} }, connect: function () {} };
  };
  Ctx.prototype.createOscillator = function () {
    log.oscillators++;
    return { frequency: { setValueAtTime: function () {}, exponentialRampToValueAtTime: function () {} }, connect: function () {}, start: function () {}, stop: function () {} };
  };
  Ctx.prototype.resume = function () { log.resumed++; this.state = 'running'; };
  Ctx.prototype.suspend = function () { log.suspended++; this.state = 'suspended'; };
  return { AudioContext: Ctx, log: log };
}

test('audio: loads and every call is safe when WebAudio is missing', function () {
  var A = loadAudio({});
  assert.ok(A, 'MRAudio is defined');
  A.init();
  A.sfx('jump');
  A.sfx('win');
  A.setSettings(true, 3);
  A.hide();
  A.setSettings(false, 3);
});

test('audio: sound effects create tones once the context exists', function () {
  var fake = fakeAudio();
  var A = loadAudio(fake);
  A.init();
  var before = fake.log.oscillators;
  A.sfx('shard');
  assert.ok(fake.log.oscillators > before, 'shard makes at least one tone');
});

test('audio: sound off makes no tones', function () {
  var fake = fakeAudio();
  var A = loadAudio(fake);
  A.init();
  A.setSettings(false, 4);
  var before = fake.log.oscillators;
  A.sfx('death');
  A.sfx('win');
  assert.strictEqual(fake.log.oscillators, before);
});

test('audio: hide suspends a running context and init resumes it', function () {
  var fake = fakeAudio();
  var A = loadAudio(fake);
  A.init();
  A.hide();
  assert.strictEqual(fake.log.suspended, 1);
  A.init();
  assert.strictEqual(fake.log.resumed, 1);
});

test('audio: a context that throws on creation does not break the game', function () {
  var A = loadAudio({ AudioContext: function () { throw new Error('blocked'); } });
  A.init();
  A.sfx('jump');
});

// ---------- echo hints ----------
test('levels: the first three echo rooms have a short hint', function () {
  ['w2-1', 'w2-2', 'w2-3'].forEach(function (id) {
    var L = LV.filter(function (x) { return x.id === id; })[0];
    assert.ok(L, id + ' exists');
    assert.strictEqual(typeof L.h, 'string', id + ' has a hint');
    assert.ok(L.h.length > 10 && L.h.length <= 70, id + ' hint length ' + L.h.length);
  });
});

test('levels: only rooms with a hint carry the field, and no hint is empty', function () {
  LV.forEach(function (L) {
    if (L.h !== undefined) assert.ok(typeof L.h === 'string' && L.h.trim().length > 0, L.id);
  });
});

// ---------- owner fields and page checks ----------
test('terms and privacy: the contact line is a marked owner field', function () {
  ['terms.html', 'privacy.html'].forEach(function (f) {
    var s = fs.readFileSync(path.join(root, f), 'utf8');
    assert.ok(s.indexOf('OWNER TO FILL') >= 0, f + ' has the owner field');
    assert.ok(s.indexOf('[add a contact email') < 0, f + ' no longer has the old placeholder');
  });
});

test('index.html: the sound script is loaded locally and nothing else is added from outside', function () {
  var s = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(s.indexOf('js/audio.js') > s.indexOf('js/save.js'), 'audio after save');
  assert.ok(s.indexOf('js/audio.js') < s.indexOf('js/main.js'), 'audio before main');
  assert.ok(!/https?:\/\//.test(s), 'no http links in index.html');
});

console.log('\n' + passed + ' passed, ' + failures + ' failed');
process.exitCode = failures ? 1 : 0;
