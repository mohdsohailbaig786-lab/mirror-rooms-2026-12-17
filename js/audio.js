'use strict';
// Sound effects and a light ambient loop, made with WebAudio in code. No audio files.
// The audio context is created or resumed only after a tap or key press, never on load.
var MRAudio = (function () {
  var ctx = null, sfxBus = null, musicBus = null;
  var sound = true, level = 4, musicOn = false, timer = null, nextT = 0, step = 0;
  var CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];  // MIDI notes: Am, F, C, G
  var STEP = 0.36, PER_CHORD = 8;

  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  function gains() {
    var v = sound ? level / 5 : 0;
    if (sfxBus) sfxBus.gain.value = 0.8 * v;
    if (musicBus) musicBus.gain.value = 0.35 * v;
  }

  function init() {
    try {
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume();
      } else {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        sfxBus = ctx.createGain();
        sfxBus.connect(ctx.destination);
        musicBus = ctx.createGain();
        musicBus.connect(ctx.destination);
      }
    } catch (e) {
      ctx = null;
      return;
    }
    gains();
    if (sound) startMusic();
  }

  function tone(freq, dur, type, vol, slide, delay, bus) {
    if (!ctx || !sound) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
      g.gain.setValueAtTime(vol || 0.05, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(bus || sfxBus);
      o.start(t0);
      o.stop(t0 + dur + 0.03);
    } catch (e) { /* sound is optional */ }
  }

  function sfx(name) {
    if (name === 'jump') tone(420, 0.09, 'square', 0.045, 760);
    else if (name === 'land') tone(150, 0.06, 'sine', 0.07, 96);
    else if (name === 'shard') { tone(880, 0.1, 'triangle', 0.07, 1320); tone(1320, 0.14, 'sine', 0.04, null, 0.05); }
    else if (name === 'plate') tone(330, 0.08, 'sine', 0.08, 440);
    else if (name === 'door') tone(196, 0.2, 'triangle', 0.06, 294);
    else if (name === 'death') tone(240, 0.3, 'sawtooth', 0.045, 70);
    else if (name === 'restart') tone(300, 0.12, 'triangle', 0.04, 190);
    else if (name === 'win') {
      tone(523, 0.14, 'triangle', 0.07); tone(659, 0.14, 'triangle', 0.07, null, 0.12);
      tone(784, 0.14, 'triangle', 0.07, null, 0.24); tone(1047, 0.3, 'triangle', 0.08, null, 0.36);
    } else if (name === 'star') tone(1100, 0.08, 'sine', 0.06);
    else if (name === 'click') tone(460, 0.04, 'sine', 0.05);
    else if (name === 'hint') tone(600, 0.07, 'sine', 0.03);
  }

  // Ambient loop: a soft pad per chord, a bass note, and a small arpeggio on every step.
  function scheduleStep() {
    var n = step % (PER_CHORD * CHORDS.length), k = n % PER_CHORD;
    var chord = CHORDS[Math.floor(n / PER_CHORD)];
    var when = nextT - ctx.currentTime, i;
    if (k === 0) {
      for (i = 0; i < 3; i++) tone(hz(chord[i] - 12), PER_CHORD * STEP, 'triangle', 0.012, null, when, musicBus);
      tone(hz(chord[0] - 24), 1.2, 'sine', 0.05, null, when, musicBus);
    }
    var note = chord[[0, 1, 2, 1][k % 4]] + 12;
    tone(hz(note), 0.5, 'sine', 0.02, null, when, musicBus);
    nextT += STEP;
    step++;
  }

  function pump() {
    if (!ctx || !musicOn || ctx.state !== 'running') return;
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.1;  // after a suspend, do not replay the gap
    while (nextT < ctx.currentTime + 0.5) scheduleStep();
  }

  function startMusic() {
    if (!ctx || timer) return;
    musicOn = true;
    nextT = Math.max(nextT, ctx.currentTime + 0.1);
    timer = setInterval(pump, 120);
    pump();
  }

  function stopMusic() {
    musicOn = false;
    if (timer) clearInterval(timer);
    timer = null;
  }

  // Called with the saved settings. Sound off stops the loop and silences effects.
  function setSettings(soundOn, vol) {
    sound = !!soundOn;
    level = vol || 4;
    gains();
    if (sound) startMusic();
    else stopMusic();
  }

  // Tab hidden or window blurred: stop all sound. It comes back on the next tap or key.
  function hide() {
    try {
      if (ctx && ctx.state === 'running') ctx.suspend();
    } catch (e) { /* optional */ }
  }

  return { init: init, sfx: sfx, setSettings: setSettings, hide: hide };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MRAudio;
if (typeof window !== 'undefined') window.MRAudio = MRAudio;
