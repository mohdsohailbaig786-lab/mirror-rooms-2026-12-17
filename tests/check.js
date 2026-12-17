'use strict';
// Size, syntax and rules check for the shipped files.
// Run: node tests/check.js
var fs = require('fs');
var path = require('path');
var childProcess = require('child_process');
var root = path.join(__dirname, '..');
var TARGET = 100 * 1024;   // first-load target
var HARD = 250 * 1024;     // hard limit
var failures = 0, passed = 0;

function rd(rel) { return fs.readFileSync(path.join(root, rel), 'utf8'); }
function size(rel) { return fs.statSync(path.join(root, rel)).size; }
function ok(name, fn) {
  try { fn(); passed++; console.log('PASS ' + name); }
  catch (e) { failures++; console.log('FAIL ' + name + ': ' + (e && e.message)); }
}
function kb(n) { return (n / 1024).toFixed(1) + ' KB'; }

var required = ['index.html', 'terms.html', 'privacy.html', 'js/engine.js', 'js/levels.js',
  'js/save.js', 'js/platform.js', 'js/main.js', 'docs/DESIGN.md', 'CHECKLIST.md', 'README.md'];

ok('required files are present', function () {
  required.forEach(function (f) {
    if (!fs.existsSync(path.join(root, f))) throw new Error('missing ' + f);
  });
});

var jsFiles = fs.readdirSync(path.join(root, 'js')).filter(function (f) { return /\.js$/.test(f); }).map(function (f) { return 'js/' + f; });

ok('every script passes a syntax check', function () {
  jsFiles.concat(['tools/solve-levels.js', 'tests/check.js', 'tests/logic.test.js', 'tests/levels.test.js', 'tests/smoke.js', 'tests/screens.test.js', 'tests/fakepage.js']).forEach(function (f) {
    childProcess.execFileSync(process.execPath, ['--check', path.join(root, f)], { stdio: 'pipe' });
  });
});

// The first load is index.html plus every script it references.
var html = rd('index.html');
var scripts = [];
html.replace(/<script\s+src="([^"]+)"/g, function (m, src) { scripts.push(src); return m; });

ok('index.html loads only local scripts, in order (engine, levels, save, audio, platform, main)', function () {
  var want = ['js/engine.js', 'js/levels.js', 'js/save.js', 'js/audio.js', 'js/platform.js', 'js/main.js'];
  assert(scripts.join(',') === want.join(','), 'got ' + scripts.join(','));
});

function assert(c, msg) { if (!c) throw new Error(msg); }

var firstLoad = Buffer.byteLength(html, 'utf8');
scripts.forEach(function (s) { firstLoad += size(s); });

ok('first load is under the 100 KB target', function () {
  assert(firstLoad <= TARGET, 'first load ' + kb(firstLoad) + ' is over ' + kb(TARGET));
});

ok('first load is under the 250 KB hard limit', function () {
  assert(firstLoad <= HARD, 'first load ' + kb(firstLoad) + ' is over ' + kb(HARD));
});

ok('no external requests: no http or https URLs and no @import in shipped files', function () {
  var files = ['index.html', 'terms.html', 'privacy.html'].concat(jsFiles);
  files.forEach(function (f) {
    var t = rd(f);
    assert(!/https?:\/\//.test(t), f + ' has a full URL');
    assert(!/@import/.test(t), f + ' has @import');
    assert(!/<link\s/i.test(t), f + ' has a link tag (fonts or styles)');
  });
});

ok('no network or tracking calls in game code', function () {
  jsFiles.forEach(function (f) {
    var t = rd(f);
    ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'navigator.sendBeacon', 'WebSocket', 'document.cookie'].forEach(function (w) {
      assert(t.indexOf(w) < 0, f + ' contains ' + w);
    });
  });
});

ok('index.html links to terms.html and privacy.html', function () {
  assert(/href="terms\.html"/.test(html), 'no terms link');
  assert(/href="privacy\.html"/.test(html), 'no privacy link');
});

ok('terms and privacy pages are dated 2026-12-17 and carry the template note', function () {
  ['terms.html', 'privacy.html'].forEach(function (f) {
    var t = rd(f);
    assert(/Last updated 2026-12-17/.test(t), f + ' has no date');
    assert(/not legal advice/.test(t), f + ' has no template note');
  });
});

console.log('\nsizes: index.html ' + kb(Buffer.byteLength(html, 'utf8')) +
  ', scripts ' + kb(firstLoad - Buffer.byteLength(html, 'utf8')) +
  ', first load total ' + kb(firstLoad) + ' (target 100 KB, hard limit 250 KB)');
jsFiles.forEach(function (f) { console.log('  ' + f + ' ' + kb(size(f))); });
console.log('\n' + passed + ' passed, ' + failures + ' failed');
process.exitCode = failures ? 1 : 0;
