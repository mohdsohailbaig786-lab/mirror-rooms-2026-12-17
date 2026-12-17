'use strict';
// Mirror Rooms screens, input, drawing and sound. Rules live in engine.js; this file only drives them.
(function () {
  var E = window.MRE, LV = window.MRLEVELS, SV = window.MRSave, PF = window.MRPlatform;
  var C = E.C;
  var WORLD_NAMES = ['Teach', 'Apply', 'Twist', 'Combine'];
  var TOP = 52;             // top bar height (css px)
  var MAX_HIST = 400;       // undo depth in ticks
  var MIN_TARGET = 44;      // smallest touch target (css px)
  var INTRO_TIME = 2.2;     // seconds the room title card shows
  var FADE_SPEED = 5;       // screen fade, per second
  var FLASH_SPEED = 5;      // death flash, per second

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var store = SV.store();
  var save = SV.load(store);
  var storeOK = !!store;    // false when localStorage is blocked or a write fails
  var reducedMQ = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  var Wc = 800, Hc = 450, DPR = 1;
  var screen = 'title';
  var focus = 0;
  var kbMode = false;       // focus ring is drawn only after a key press
  var hits = [];            // clickable rectangles from the last drawn frame
  var touchBtns = [];       // touch buttons from the last drawn frame
  var pointers = {};        // pointerId -> 'l' | 'r' | 'j'
  var tL = false, tR = false, keyL = false, keyR = false;
  var drag = null;
  var hover = null;         // mouse position over the canvas, or null
  var scrollY = 0, maxScroll = 0;
  var play = null;          // current level session
  var particles = [];
  var shake = 0, fadeT = 0, flashT = 0, clock = 0;
  var touchSeen = false;
  var confirmReset = false;
  var worldDoneFlag = false;
  var settingsFrom = 'title';
  var last = 0;
  var errorMsg = '';

  // ---------- helpers ----------
  // Reduced motion: the game setting, or the device setting when the game setting is not on.
  function motionOff() {
    return !!(save.settings.reduce || (reducedMQ && reducedMQ.matches));
  }

  function pal() {
    if (save.settings.contrast) {
      return { contrast: true, bg: '#000000', room: '#05070f', wall: '#6b7bbd', wallEdge: '#ffffff', text: '#ffffff',
        sub: '#e6ecff', accent: '#00e5ff', btn: '#000000', btnHover: '#1d2a55', btnPress: '#2b3d7a', btnEdge: '#ffffff',
        off: '#0a0a0a', offEdge: '#6b7bbd', bar: '#000000', dim: '#c9d2f0', ring: '#ffff00', echo: '#00e5ff',
        echoFill: 'rgba(0,229,255,0.45)', dust: '#ffffff' };
    }
    return { contrast: false, bg: '#0b0f1e', room: '#10172e', wall: '#2a3358', wallEdge: '#4a5684', text: '#f4f6ff',
      sub: '#b8c2e6', accent: '#4fd8ff', btn: '#151b35', btnHover: '#1f2a52', btnPress: '#0f1530', btnEdge: '#4a5684',
      off: '#0a0d18', offEdge: '#2a3358', bar: '#0e1428', dim: '#7480a8', ring: '#4fd8ff', echo: '#4fd8ff',
      echoFill: 'rgba(79,216,255,0.28)', dust: '#c9d4ff' };
  }

  function hash(n) { var v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function setFont(size) {
    ctx.font = 'bold ' + Math.round(size) + 'px system-ui, -apple-system, Segoe UI, Arial, sans-serif';
  }

  function text(str, x, y, size, color, align) {
    setFont(size);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  // Shortens a string with "..." so it fits in maxW pixels (used for room titles on cards).
  function fitText(str, maxW, size) {
    setFont(size);
    if (!ctx.measureText) return str;
    var w = ctx.measureText(str).width;
    if (!w || w <= maxW) return str;
    var s = str;
    while (s.length > 1 && ctx.measureText(s + '...').width > maxW) s = s.slice(0, -1);
    return s + '...';
  }

  function starPath(cx, cy, R, r) {
    ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var rad = k % 2 ? r : R, a = -Math.PI / 2 + k * Math.PI / 5;
      ctx.lineTo(cx + rad * Math.cos(a), cy + rad * Math.sin(a));
    }
    ctx.closePath();
  }

  function inRect(x, y, w, h, px, py) {
    return px !== null && px !== undefined && px >= x && px <= x + w && py >= y && py <= y + h;
  }

  function pos(e) {
    var b = canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }

  // A button. off = true draws it dim and makes it unclickable (disabled).
  function button(label, x, y, w, h, fn, off) {
    var p = pal();
    var idx = hits.length;
    var hot = !off && inRect(x, y, w, h, hover && hover.x, hover && hover.y);
    var down = !off && !!drag && !drag.moved && inRect(x, y, w, h, drag.x, drag.y);
    var focused = !off && kbMode && screen !== 'play' && idx === focus;
    if (!off) hits.push({ x: x, y: y, w: w, h: h, fn: fn });
    var dy = down ? 2 : 0;
    if (focused) {
      rrect(x - 4, y + dy - 4, w + 8, h + 8, 14);
      ctx.lineWidth = 3; ctx.strokeStyle = p.ring; ctx.stroke();
    }
    rrect(x, y + dy, w, h, 10);
    ctx.fillStyle = off ? p.off : down ? p.btnPress : hot ? p.btnHover : p.btn;
    ctx.fill();
    rrect(x, y + dy, w, h, 10);
    ctx.lineWidth = 2;
    ctx.strokeStyle = off ? p.offEdge : p.btnEdge;
    ctx.stroke();
    text(label, x + w / 2, y + h / 2 + dy, Math.min(20, h * 0.42), off ? p.dim : p.text);
  }

  function go(name) {
    if (screen === 'play' && name !== 'play') PF.gameplayStop();
    if (name !== screen) fadeT = motionOff() ? 0 : 1;
    screen = name;
    focus = 0;
    scrollY = 0;
    confirmReset = false;
    if (name !== 'done') worldDoneFlag = false;
  }

  function worldDone(w) {
    for (var i = 0; i < LV.length; i++) {
      if (LV[i].w === w && (save.best[LV[i].id] || 0) < 1) return false;
    }
    return true;
  }

  function allDone() {
    if (!LV.length) return false;
    for (var i = 0; i < LV.length; i++) if ((save.best[LV[i].id] || 0) < 1) return false;
    return true;
  }

  function starsTotal() {
    var n = 0;
    for (var i = 0; i < LV.length; i++) n += Math.min(3, save.best[LV[i].id] || 0);
    return n;
  }

  function persist() { storeOK = SV.save(store, save); }

  // ---------- sound (js/audio.js makes the tones in code; it starts on the first tap or key) ----------
  function unlockAudio() { if (window.MRAudio) MRAudio.init(); }
  function syncAudio() { if (window.MRAudio) MRAudio.setSettings(save.settings.sound, save.settings.volume); }
  function sfx(name) { if (window.MRAudio && save.settings.sound) MRAudio.sfx(name); }

  // ---------- level session ----------
  function startLevel(i) {
    try {
      var L = LV[i];
      var P = E.parse(L);
      play = { i: i, L: L, P: P, s: E.initState(P), prev: null, hist: [], acc: 0, stepN: 0,
        jumpBuf: 0, paused: false, started: false, stars: 0, deaths: 0, intro: INTRO_TIME, sq: 0, faceDir: 1 };
      play.prev = play.s;
      particles = [];
      shake = 0;
      flashT = 0;
      go('play');
    } catch (e) {
      errorMsg = 'This room could not be opened.';
      go('error');
    }
  }

  // Back to the start of the room. A death gets a red flash; a manual restart a short fade.
  function restartRoom(kind) {
    if (!play) return;
    var p = play;
    p.s = E.initState(p.P);
    p.prev = p.s;
    p.hist = [];
    p.acc = 0;
    p.stepN = 0;
    p.jumpBuf = 0;
    p.sq = 0;
    if (kind === 'manual' && !motionOff()) fadeT = Math.max(fadeT, 0.6);
  }

  function undo() {
    if (!play || play.paused || !play.hist.length) return;
    var h = play.hist.pop();
    play.s = h.s;
    play.prev = h.s;
    play.stepN = 0;
  }

  function requestJump() {
    if (play && !play.paused) play.jumpBuf = C.JUMP_BUFFER_TICKS;
  }

  function dirNow() {
    var l = keyL || tL, r = keyR || tR;
    return (r ? 1 : 0) - (l ? 1 : 0);
  }

  function burst(x, y, color, n) {
    if (motionOff()) return;
    for (var k = 0; k < n; k++) {
      var a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 4;
      particles.push({ x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, life: 0.5 + Math.random() * 0.4, color: color });
    }
  }

  // Dust puff at the feet when the player lands. Pushed out sideways, drifts up and fades.
  function dust(x, y, n) {
    if (motionOff()) return;
    for (var k = 0; k < n; k++) {
      var dir = k % 2 ? 1 : -1;
      particles.push({ x: x, y: y, vx: dir * (1 + Math.random() * 2), vy: -(0.5 + Math.random() * 1.5),
        life: 0.35 + Math.random() * 0.2, color: pal().dust });
    }
  }

  function logicTick() {
    var p = play, P = p.P;
    var d = dirNow();
    var j = p.jumpBuf > 0;
    if (j) p.jumpBuf = 0;
    var idx = j ? (d === 0 ? 3 : d < 0 ? 4 : 5) : (d === 0 ? 0 : d < 0 ? 1 : 2);
    if (!p.started && idx !== 0) {
      p.started = true;
      PF.gameplayStart();
    }
    var prevS = p.s;
    var G = E.gravityAt(P, prevS.px, prevS.py);
    p.hist.push({ s: prevS });
    if (p.hist.length > MAX_HIST) p.hist.shift();
    var ns = E.tick(P, prevS, E.INPUTS[idx]);
    p.prev = prevS;
    p.s = ns;
    if (ns.dead) {
      play.deaths++;
      sfx('death');
      shake = motionOff() ? 0 : 0.6;
      flashT = motionOff() ? 0 : 1;
      burst(prevS.px, prevS.py, '#ff5566', 14);
      restartRoom('death');
      return;
    }
    // Landing: falling in the gravity direction and now stopped.
    if (ns.vy === 0 && prevS.vy * G > 0) {
      sfx('land');
      p.sq = motionOff() ? 0 : 1;
      dust(ns.px + 0.5, ns.py + (G > 0 ? 1 : 0), 6);
    }
    if (ns.sh !== prevS.sh) {
      sfx('shard');
      burst(ns.px, ns.py, '#4fe8ff', 12);
    }
    if (ns.open !== prevS.open) sfx('plate');
    if (j && ns.vy * G < 0 && prevS.vy * G >= 0) sfx('jump');
    if (ns.won) {
      finishLevel(ns);
    }
  }

  function finishLevel(ns) {
    var p = play;
    var res = { won: true, sh: ns.sh, ticks: ns.t };
    var st = E.stars(p.P, p.L, res);
    p.stars = st;
    var old = save.best[p.L.id] || 0;
    if (st > old) save.best[p.L.id] = st;
    var oldT = save.time[p.L.id];
    if (!oldT || ns.t < oldT) save.time[p.L.id] = ns.t;
    p.bestT = save.time[p.L.id];
    persist();
    PF.gameplayStop();
    sfx('win');
    worldDoneFlag = worldDone(p.L.w);
    if (worldDoneFlag) PF.interstitialBreak();
    go('done');
  }

  function pause() {
    if (screen !== 'play' || !play || play.paused) return;
    play.paused = true;
    PF.gameplayStop();
    focus = 0;
  }

  function resume() {
    if (!play) return;
    play.paused = false;
    if (play.started) PF.gameplayStart();
    focus = 0;
  }

  function playNext() {
    if (allDone()) { startLevel(0); return; }
    var i = 0;
    for (; i < LV.length; i++) {
      if (SV.unlocked(LV, save.best, i) && (save.best[LV[i].id] || 0) < 1) break;
    }
    if (i >= LV.length) i = 0;
    startLevel(i);
  }

  // ---------- update ----------
  function update(dt) {
    clock += dt;
    if (screen === 'play' && play && !play.paused) {
      if (play.intro > 0) play.intro -= dt;
      play.acc += dt;
      while (play.acc >= C.FIXED_DT) {
        play.acc -= C.FIXED_DT;
        play.stepN++;
        if (play.stepN >= C.TICKS_PER_STEP) {
          play.stepN = 0;
          logicTick();
          if (screen !== 'play') break;
        }
      }
    }
    fadeT = Math.max(0, fadeT - dt * FADE_SPEED);
    flashT = Math.max(0, flashT - dt * FLASH_SPEED);
    if (play) play.sq = Math.max(0, (play.sq || 0) - dt * 7);
    for (var k = particles.length - 1; k >= 0; k--) {
      var q = particles[k];
      q.x += q.vx * dt * 0.5;
      q.y += q.vy * dt * 0.5;
      q.vy += 9 * dt;
      q.life -= dt;
      if (q.life <= 0) particles.splice(k, 1);
    }
    shake = Math.max(0, shake - dt * 2.5);
  }

  // ---------- drawing ----------
  function drawStar(cx, cy, R, filled, color) {
    starPath(cx, cy, R, R * 0.45);
    if (filled) { ctx.fillStyle = color; ctx.fill(); }
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  // Quiet drifting dots behind the menus. Still when motion is off.
  function drawBackdrop(p) {
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, Wc, Hc);
    var still = motionOff();
    for (var i = 0; i < 40; i++) {
      var rx = hash(i + 1), ry = hash(i + 101), rs = hash(i + 201);
      var x = rx * Wc, y = ry * Hc;
      if (!still) y = ((y - clock * (6 + rs * 14)) % Hc + Hc) % Hc;
      ctx.globalAlpha = 0.12 + rs * 0.3;
      ctx.fillStyle = i % 5 === 0 ? p.accent : p.sub;
      var r = 1 + rs * 2;
      ctx.fillRect(x, y, r, r);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle() {
    var p = pal(), cx = Wc / 2;
    drawBackdrop(p);
    var big = Hc >= 380;
    var y0 = big ? Math.max(48, Hc * 0.1) : 36;
    text('Mirror Rooms', cx, y0, Math.min(46, Wc * 0.09), p.text);
    if (big) {
      text('Walk, jump, and use your echo', cx, y0 + 38, Math.min(17, Wc * 0.035), p.sub);
      // small picture: a player and its mirrored echo
      var bob = motionOff() ? 0 : Math.sin(clock * 2) * 3;
      var gx = cx - 60, gy = y0 + 70 + bob;
      rrect(gx, gy, 44, 44, 8); ctx.fillStyle = '#f4f6ff'; ctx.fill();
      rrect(gx + 76, gy, 44, 44, 8); ctx.lineWidth = 3; ctx.strokeStyle = p.accent; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(cx, gy - 8); ctx.lineTo(cx, gy + 52); ctx.lineWidth = 2; ctx.strokeStyle = p.dim; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
    }
    var bw = Math.min(280, Wc * 0.7), gap = 10, bx = cx - bw / 2;
    var by = big ? y0 + 140 : y0 + 30;
    var bh = Math.max(MIN_TARGET, Math.min(48, Math.floor((Hc - 8 - by - 3 * gap) / 4)));
    button('Play', bx, by, bw, bh, function () { playNext(); });
    button('Levels', bx, by + (bh + gap), bw, bh, function () { go('select'); });
    button('Settings', bx, by + 2 * (bh + gap), bw, bh, function () { settingsFrom = 'title'; go('settings'); });
    button('Controls and credits', bx, by + 3 * (bh + gap), bw, bh, function () { go('about'); });
    if (allDone()) text('All rooms done. Thank you for playing.', cx, Hc - 16, 13, p.accent);
  }

  function drawLock(cx, cy, color) {
    ctx.fillStyle = color;
    ctx.fillRect(cx - 7, cy - 2, 14, 11);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 5, Math.PI, 0);
    ctx.stroke();
  }

  function drawTopBar(label, rightText) {
    var p = pal();
    ctx.fillStyle = p.bar;
    ctx.fillRect(0, 0, Wc, TOP);
    button('Back', 10, 4, 110, MIN_TARGET, function () { if (screen === 'settings') backFromSettings(); else go('title'); });
    text(label, Wc / 2, TOP / 2, 20, p.text);
    if (rightText) text(rightText, Wc - 14, TOP / 2, 14, p.sub, 'right');
  }

  // One level card. Open cards are buttons; locked cards are shown dim and cannot be clicked.
  function drawCard(li, k, x, y, w, h) {
    var p = pal(), L = LV[li];
    var open = SV.unlocked(LV, save.best, li);
    var best = Math.min(3, save.best[L.id] || 0);
    var idx = hits.length;
    var hot = open && inRect(x, y, w, h, hover && hover.x, hover && hover.y);
    var down = open && !!drag && !drag.moved && inRect(x, y, w, h, drag.x, drag.y);
    var focused = open && kbMode && idx === focus;
    if (open) hits.push({ x: x, y: y, w: w, h: h, fn: (function (i) { return function () { startLevel(i); }; })(li) });
    var dy = down ? 2 : 0;
    var num = L.w + '.' + L.id.split('-')[1];
    rrect(x, y + dy, w, h, 12);
    ctx.fillStyle = !open ? p.off : down ? p.btnPress : hot ? p.btnHover : p.btn;
    ctx.fill();
    rrect(x, y + dy, w, h, 12);
    ctx.lineWidth = focused ? 4 : 2;
    ctx.strokeStyle = focused ? p.ring : open ? p.btnEdge : p.offEdge;
    ctx.stroke();
    if (!open) {
      text(num, x + 12, y + 16 + dy, 15, p.dim, 'left');
      drawLock(x + w / 2, y + h / 2 + dy, p.dim);
      text('Locked', x + w / 2, y + h - 16 + dy, 12, p.dim);
      return;
    }
    text(num, x + 12, y + 16 + dy, 15, p.text, 'left');
    text(fitText(L.n, w - 24, 13), x + 12, y + 38 + dy, 13, p.sub, 'left');
    for (var s = 0; s < 3; s++) drawStar(x + 18 + s * 18, y + h - 22 + dy, 6.5, s < best, p.accent);
    var t = save.time[L.id];
    text(t ? 'Best ' + (t / 10).toFixed(1) + ' s' : 'Not done', x + w - 12, y + h - 20 + dy, 12, t ? p.text : p.dim, 'right');
  }

  function drawSelect() {
    var p = pal();
    drawBackdrop(p);
    drawTopBar('Levels', 'Stars ' + starsTotal() + ' of ' + LV.length * 3);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, TOP, Wc, Hc - TOP);
    ctx.clip();
    var gap = 12, pad = 16, ch = 84;
    var cols = Math.max(2, Math.floor((Wc - pad * 2 + gap) / (150 + gap)));
    var cw = Math.floor((Wc - pad * 2 - (cols - 1) * gap) / cols);
    var y = TOP + 10 - scrollY;
    var worlds = [];
    LV.forEach(function (L, i) {
      var w = null;
      for (var k = 0; k < worlds.length; k++) if (worlds[k].w === L.w) w = worlds[k];
      if (!w) { w = { w: L.w, items: [] }; worlds.push(w); }
      w.items.push(i);
    });
    worlds.forEach(function (wd) {
      var got = 0;
      wd.items.forEach(function (li) { got += Math.min(3, save.best[LV[li].id] || 0); });
      text('World ' + wd.w + '  ' + (WORLD_NAMES[wd.w - 1] || ''), pad, y + 12, 16, p.text, 'left');
      text(got + ' of ' + wd.items.length * 3 + ' stars', Wc - pad, y + 12, 13, p.sub, 'right');
      y += 34;
      wd.items.forEach(function (li, k) {
        var col = k % cols, row = Math.floor(k / cols);
        var x = pad + col * (cw + gap), cy = y + row * (ch + gap);
        if (cy + ch >= TOP && cy <= Hc) drawCard(li, k, x, cy, cw, ch);
      });
      y += Math.ceil(wd.items.length / cols) * (ch + gap) + 10;
    });
    ctx.restore();
    maxScroll = Math.max(0, y + scrollY - Hc + 16);
  }

  // Screens that scroll with the wheel and drag.
  function scrolls() { return screen === 'select' || screen === 'settings' || screen === 'about'; }

  function backFromSettings() {
    if (settingsFrom === 'play' && play) go('play');
    else go('title');
  }

  function drawSettings() {
    var p = pal(), s = save.settings;
    drawBackdrop(p);
    drawTopBar('Settings', null);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, TOP, Wc, Hc - TOP);
    ctx.clip();
    var bw = Math.min(360, Wc - 40), bh = 48, bx = Wc / 2 - bw / 2, y = TOP + 16 - scrollY;
    var deviceReduce = !!(reducedMQ && reducedMQ.matches);
    var rows = [
      ['Sound: ' + (s.sound ? 'on' : 'off'), function () { s.sound = !s.sound; persist(); syncAudio(); sfx('click'); }],
      ['Volume: ' + s.volume + ' of 5', function () { s.volume = s.volume % 5 + 1; persist(); syncAudio(); sfx('click'); }],
      ['Reduced motion: ' + (s.reduce ? 'on' : deviceReduce ? 'on (device setting)' : 'off'), function () { s.reduce = !s.reduce; persist(); }],
      ['High contrast: ' + (s.contrast ? 'on' : 'off'), function () { s.contrast = !s.contrast; persist(); }],
      ['Jump key: ' + ({ Space: 'Space', KeyW: 'W', ArrowUp: 'Up arrow' })[s.jumpKey], function () {
        var k = SV.JUMP_KEYS, n = k.indexOf(s.jumpKey);
        s.jumpKey = k[(n + 1) % k.length]; persist();
      }],
      ['Touch buttons: ' + (s.flipTouch ? 'move to right' : 'move to left'), function () { s.flipTouch = !s.flipTouch; persist(); }],
      [confirmReset ? 'Tap again to erase progress' : 'Erase progress', function () {
        if (!confirmReset) { confirmReset = true; return; }
        confirmReset = false;
        var keep = save.settings;
        save = SV.defaults();
        save.settings = keep;
        persist();
      }]
    ];
    rows.forEach(function (r) {
      button(r[0], bx, y, bw, bh, r[1]);
      y += bh + 12;
    });
    if (!storeOK) {
      text('Browser storage is blocked. Progress lasts this session only.', Wc / 2, y + 16, 14, p.sub);
      y += 40;
    }
    ctx.restore();
    maxScroll = Math.max(0, y + scrollY - Hc + 16);
  }

  function drawDone() {
    var p = pal(), cx = Wc / 2, st = play.stars, L = play.L;
    var lockedLabel = ['Reach the exit', 'All shards', 'Quick run'];
    var last = play.i === LV.length - 1;
    var gameDone = last && allDone();
    var hy = Math.max(34, Math.min(64, Hc * 0.12));
    text(gameDone ? 'Game complete' : 'Level done', cx, hy, 30, p.text);
    text(L.id + '  ' + L.n, cx, hy + 30, 16, p.sub);
    if (worldDoneFlag && !gameDone) text('World complete', cx, hy + 54, 16, p.accent);
    var R = Math.min(30, Hc * 0.07);
    var sy = hy + (worldDoneFlag && !gameDone ? 110 : 90);
    for (var k = 1; k <= 3; k++) {
      var sx = cx + (k - 2) * 78;
      drawStar(sx, sy, R, k <= st, p.accent);
      text(lockedLabel[k - 1], sx, sy + R + 16, 13, k <= st ? p.text : p.dim);
    }
    var got = 0, all = play.P.shards.length, b;
    for (b = 0; b < all; b++) if (play.s.sh & (1 << b)) got++;
    var statLine = 'Time ' + (play.s.t / 10).toFixed(1) + ' s   Best ' + (play.bestT / 10).toFixed(1) +
      ' s   Deaths ' + play.deaths + (all ? '   Shards ' + got + ' of ' + all : '');
    var statY = sy + R + 42;
    text(statLine, cx, statY, 14, p.sub);
    var rows = [];
    var next = play.i + 1;
    if (gameDone) rows.push(['Game summary', function () { go('end'); }]);
    else if (next < LV.length && SV.unlocked(LV, save.best, next)) rows.push(['Next room', function () { startLevel(next); }]);
    else rows.push(['Levels', function () { go('select'); }]);
    rows.push(['Play again', function () { startLevel(play.i); }]);
    rows.push(['Levels', function () { go('select'); }]);
    var bw = Math.min(260, Wc * 0.7), gap = 10, bx = cx - bw / 2, by = statY + 28;
    var bh = Math.max(MIN_TARGET, Math.min(50, Math.floor((Hc - by - 12 - (rows.length - 1) * gap) / rows.length)));
    rows.forEach(function (r, i) { button(r[0], bx, by + i * (bh + gap), bw, bh, r[1]); });
  }

  function drawEnd() {
    var p = pal(), cx = Wc / 2, stars = starsTotal(), total = LV.length * 3, timeSum = 0;
    LV.forEach(function (L) { if (save.time[L.id]) timeSum += save.time[L.id]; });
    drawBackdrop(p);
    text('Game complete', cx, Math.max(60, Hc * 0.18), 34, p.text);
    text('All ' + LV.length + ' rooms in 4 worlds are done.', cx, Math.max(60, Hc * 0.18) + 40, 16, p.sub);
    text('Stars ' + stars + ' of ' + total, cx, Math.max(60, Hc * 0.18) + 84, 20, p.accent);
    text('Sum of your best times ' + (timeSum / 10).toFixed(1) + ' s', cx, Math.max(60, Hc * 0.18) + 112, 14, p.sub);
    var bw = Math.min(260, Wc * 0.7), gap = 10, bx = cx - bw / 2, by = Hc * 0.6;
    var bh = Math.max(MIN_TARGET, Math.min(50, Math.floor((Hc - by - 16 - gap) / 2)));
    button('Levels', bx, by, bw, bh, function () { go('select'); });
    button('Title', bx, by + bh + gap, bw, bh, function () { go('title'); });
  }

  // Splits a line into lines that fit maxW pixels at this size (words only; a long word is kept whole).
  function wrapLine(str, maxW, size) {
    setFont(size);
    var words = str.split(" "), out = [], cur = "";
    words.forEach(function (w) {
      var t = cur ? cur + " " + w : w;
      if (!ctx.measureText || !cur || ctx.measureText(t).width <= maxW) cur = t;
      else { out.push(cur); cur = w; }
    });
    if (cur || !out.length) out.push(cur);
    return out;
  }

  function drawAbout() {
    var p = pal(), cx = Wc / 2;
    drawBackdrop(p);
    drawTopBar("Controls and credits", null);
    var rows = [
      ["Controls", 18, p.text],
      ["Keyboard: left and right arrows or A and D. Jump: Up, Space or W.", 14, p.sub],
      ["R restarts the room. Z steps back one move. Esc or P pauses.", 14, p.sub],
      ["Touch: use the left, right and jump buttons at the bottom of the screen.", 14, p.sub],
      ["", 10, p.sub],
      ["About", 18, p.text],
      ["Mirror Rooms is a small puzzle game. Your echo repeats your moves from the other side of the room. Use it to press plates and hold doors.", 14, p.sub],
      ["Sound is made by the game itself. No sound or image files are used.", 14, p.sub],
      ["No ads, no accounts and no outside requests. Progress stays in this browser.", 14, p.sub],
      ["", 10, p.sub],
      ["Terms and privacy links are at the bottom of every screen.", 14, p.dim]
    ];
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, TOP, Wc, Hc - TOP);
    ctx.clip();
    var y = TOP + 36 - scrollY, maxW = Math.min(Wc - 32, 560);
    rows.forEach(function (r) {
      if (r[0]) {
        wrapLine(r[0], maxW, r[1]).forEach(function (ln) {
          text(ln, cx, y, r[1], r[2]);
          y += r[1] + 6;
        });
        y += 6;
      } else {
        y += r[1];
      }
    });
    ctx.restore();
    maxScroll = Math.max(0, y + scrollY - Hc + 16);
  }

  function drawError() {
    var p = pal(), cx = Wc / 2;
    text('Something went wrong', cx, Hc * 0.36, 24, p.text);
    text(errorMsg, cx, Hc * 0.46, 16, p.sub);
    button('Reload', cx - 110, Hc * 0.56, 220, 50, function () { location.reload(); });
  }

  // Draws the room, the title card, the top bar and (on touch screens) the touch strip.
  function drawPlay() {
    var p = pal(), P = play.P, s = play.s, pr = play.prev, cx = Wc / 2;
    var showTouch = touchSeen || Wc < Hc;
    var bot = Hc < 420 ? 104 : 120;
    var areaB = Hc - (showTouch ? bot : 0);
    var areaH = areaB - TOP - 12, areaW = Wc - 16;
    var T = Math.max(8, Math.floor(Math.min(areaW / P.W, areaH / P.H)));
    var ox = Math.round((Wc - P.W * T) / 2), oy = Math.round(TOP + 6 + (areaH - P.H * T) / 2);

    var alpha = Math.min(1, (play.stepN + play.acc / C.FIXED_DT) / C.TICKS_PER_STEP);
    function lerp(a, b) { return a + (b - a) * alpha; }
    var sx = 0, sy = 0;
    if (shake > 0 && !motionOff()) {
      sx = (Math.random() - 0.5) * shake * 8;
      sy = (Math.random() - 0.5) * shake * 8;
    }

    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, Wc, Hc);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = p.room;
    ctx.fillRect(ox, oy, P.W * T, P.H * T);

    // mirror seam
    if (P.D > 0) {
      var mx = ox + (P.M + 0.5) * T;
      ctx.beginPath(); ctx.moveTo(mx, oy); ctx.lineTo(mx, oy + P.H * T);
      ctx.lineWidth = 2; ctx.strokeStyle = p.dim; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]);
    }

    // tiles
    var cells = P.grid;
    for (var y = 0; y < P.H; y++) {
      for (var x = 0; x < P.W; x++) {
        var c = cells[y][x], px = ox + x * T, py = oy + y * T;
        drawCell(c, x, y, px, py, T, s, P, p);
      }
    }

    // moving platform (interpolated)
    if (P.mp) {
      var curX = E.mpX(P, s.t), prevX = s.t > 0 ? E.mpX(P, s.t - 1) : curX;
      var mxp = lerp(prevX, curX);
      ctx.fillStyle = '#8c7bff';
      rrect(ox + mxp * T + 1, oy + P.mp.y * T + 1, 2 * T - 2, T - 2, 4); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = p.text; ctx.stroke();
    }

    // echo (interpolated, with a short afterimage)
    if (P.D > 0) {
      var trail = play.hist.slice(-3);
      for (var k = 0; k < trail.length; k++) {
        var te = trail[k].s.echo;
        if (te) {
          ctx.globalAlpha = 0.14 + 0.1 * k;
          rrect(ox + te.x * T + T * 0.2, oy + te.y * T + T * 0.2, T * 0.6, T * 0.6, 4);
          ctx.fillStyle = p.echo; ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (s.echo) {
        var near = pr.echo && Math.abs(pr.echo.x - s.echo.x) <= 1 && Math.abs(pr.echo.y - s.echo.y) <= 1;
        var ex = near ? lerp(pr.echo.x, s.echo.x) : s.echo.x;
        var ey = near ? lerp(pr.echo.y, s.echo.y) : s.echo.y;
        rrect(ox + ex * T + T * 0.14, oy + ey * T + T * 0.14, T * 0.72, T * 0.72, 6);
        ctx.fillStyle = p.echoFill; ctx.fill();
        ctx.lineWidth = p.contrast ? 4 : 3; ctx.strokeStyle = p.echo;
        ctx.setLineDash(p.contrast ? [] : [5, 4]); ctx.stroke(); ctx.setLineDash([]);
      }
    }

    // player (interpolated unless it teleported), with stretch on fast moves and squash on landing
    var near2 = Math.abs(pr.px - s.px) <= 1 && Math.abs(pr.py - s.py) <= 1;
    var qx = near2 ? lerp(pr.px, s.px) : s.px, qy = near2 ? lerp(pr.py, s.py) : s.py;
    var faceDir = s.px > pr.px ? 1 : s.px < pr.px ? -1 : (play.faceDir || 1);
    play.faceDir = faceDir;
    var flipG = E.gravityAt(P, s.px, s.py) < 0;
    var stretch = motionOff() ? 0 : Math.min(1, Math.abs(s.vy) / 3) * 0.14;
    var squash = motionOff() ? 0 : (play.sq || 0) * 0.22;
    var kY = 1 + stretch - squash, kX = 2 - kY;
    var pcx = ox + qx * T + T * 0.5, pcy = oy + qy * T + T * 0.5;
    var pw = T * 0.72 * kX, ph = T * 0.76 * kY;
    rrect(pcx - pw / 2, pcy - ph / 2, pw, ph, 7);
    ctx.fillStyle = p.contrast ? '#ffffff' : '#f4f6ff'; ctx.fill();
    var eyeY = pcy + (flipG ? -0.2 : -0.05) * T * kY;
    ctx.fillStyle = '#0b0f1e';
    ctx.beginPath(); ctx.arc(pcx + faceDir * T * 0.12 * kX, eyeY, T * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // particles
    for (var q = 0; q < particles.length; q++) {
      var pt = particles[q];
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life * 2));
      ctx.fillStyle = pt.color;
      ctx.fillRect(ox + pt.x * T - 3, oy + pt.y * T - 3, 6, 6);
    }
    ctx.globalAlpha = 1;

    // death flash over the room
    if (flashT > 0) {
      ctx.fillStyle = 'rgba(255,85,102,' + (0.35 * flashT).toFixed(3) + ')';
      ctx.fillRect(ox, oy, P.W * T, P.H * T);
    }

    // room title card for the first moments of a room
    if (play.intro > 0) {
      ctx.globalAlpha = Math.min(1, play.intro * 2);
      var iw = Math.min(Wc - 24, 520);
      rrect(cx - iw / 2, TOP + 8, iw, 36, 10);
      ctx.fillStyle = 'rgba(8,10,20,0.85)'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = p.accent; ctx.stroke();
      text(fitText(play.L.id + '  ' + play.L.n, iw - 24, 17), cx, TOP + 26, 17, p.text);
      ctx.globalAlpha = 1;
    }

    // one-line hint for rooms that teach the echo; shown for the first few seconds of a run
    if (play.L.h && s.t < 80 && !play.paused) {
      var hw = Math.min(Wc - 24, 600), hy = play.intro > 0 ? TOP + 52 : TOP + 8;
      ctx.fillStyle = 'rgba(8,10,20,0.85)';
      rrect(cx - hw / 2, hy, hw, 30, 8); ctx.fill();
      text(play.L.h, cx, hy + 15, 14, p.text);
    }

    // top bar
    ctx.fillStyle = p.bar;
    ctx.fillRect(0, 0, Wc, TOP);
    if (!play.paused) {
      button('', 8, 4, 44, 44, function () { pause(); });
      ctx.fillStyle = p.text;
      ctx.fillRect(8 + 16, 4 + 14, 4, 16); ctx.fillRect(8 + 24, 4 + 14, 4, 16);
      var undoX = Wc - 104, restX = Wc - 52;
      button('', undoX, 4, 44, 44, function () { undo(); });
      drawArrowIcon(undoX + 22, 26, -1, p.text);
      button('', restX, 4, 44, 44, function () { restartRoom('manual'); });
      drawArrowIcon(restX + 22, 26, 1, p.text);
      // shard counter
      var have = 0, all = P.shards.length;
      for (var b = 0; b < all; b++) if (s.sh & (1 << b)) have++;
      if (all) {
        var dx = Wc / 2 - 40;
        diamond(dx, TOP / 2, 8, '#4fe8ff');
        text(have + ' / ' + all, dx + 18, TOP / 2, 16, p.text, 'left');
      }
    }

    // touch strip
    touchBtns = [];
    if (showTouch && !play.paused) {
      var y0 = Hc - bot + 12, bh2 = bot - 22;
      var dpadX = save.settings.flipTouch ? Wc - 12 - 220 : 12;
      var jumpX = save.settings.flipTouch ? 12 : Wc - 12 - 128;
      touchBtn('l', dpadX, y0, 104, bh2, p, '<');
      touchBtn('r', dpadX + 116, y0, 104, bh2, p, '>');
      touchBtn('j', jumpX, y0, 128, bh2, p, '^');
    }
  }

  function drawArrowIcon(cx, cy, dir, color) {
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.beginPath();
    if (dir < 0) { ctx.arc(cx, cy, 8, Math.PI * 0.2, Math.PI * 1.6, false); ctx.moveTo(cx - 9, cy - 3); ctx.lineTo(cx - 9, cy - 9); ctx.lineTo(cx - 3, cy - 8); }
    else { ctx.arc(cx, cy, 8, Math.PI * 1.8, Math.PI * 0.6 + Math.PI * 2, false); ctx.moveTo(cx + 9, cy - 3); ctx.lineTo(cx + 9, cy - 9); ctx.lineTo(cx + 3, cy - 8); }
    ctx.stroke();
  }

  function diamond(cx, cy, r, color) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
  }

  function touchBtn(role, x, y, w, h, p, glyph) {
    var r = { x: x, y: y, w: w, h: h, role: role };
    touchBtns.push(r);
    rrect(x, y, w, h, 14);
    ctx.fillStyle = 'rgba(21,27,53,0.85)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = p.btnEdge; ctx.stroke();
    var cx = x + w / 2, cy = y + h / 2;
    ctx.fillStyle = p.text;
    ctx.beginPath();
    if (role === 'l') { ctx.moveTo(cx + 14, cy - 18); ctx.lineTo(cx - 16, cy); ctx.lineTo(cx + 14, cy + 18); }
    else if (role === 'r') { ctx.moveTo(cx - 14, cy - 18); ctx.lineTo(cx + 16, cy); ctx.lineTo(cx - 14, cy + 18); }
    else { ctx.moveTo(cx - 22, cy + 12); ctx.lineTo(cx, cy - 16); ctx.lineTo(cx + 22, cy + 12); }
    ctx.closePath(); ctx.fill();
  }

  function drawCell(c, x, y, px, py, T, s, P, p) {
    var cx = px + T / 2, cy = py + T / 2, bit, open;
    if (c === '#') {
      ctx.fillStyle = p.wall; ctx.fillRect(px, py, T, T);
      ctx.strokeStyle = p.wallEdge; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
    } else if (c === '=') {
      ctx.fillStyle = '#8fa3d9'; ctx.fillRect(px, py, T, Math.max(3, T * 0.22));
    } else if (c === 'X') {
      ctx.fillStyle = '#ff5566';
      for (var k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo(px + k * T / 3, py + T); ctx.lineTo(px + (k + 0.5) * T / 3, py + T * 0.3); ctx.lineTo(px + (k + 1) * T / 3, py + T);
        ctx.closePath(); ctx.fill();
      }
    } else if (c === 'E') {
      ctx.beginPath();
      ctx.moveTo(px + T * 0.18, py + T); ctx.lineTo(px + T * 0.18, py + T * 0.45);
      ctx.arc(cx, py + T * 0.45, T * 0.32, Math.PI, 0);
      ctx.lineTo(px + T * 0.82, py + T); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd34d'; ctx.stroke();
      drawStar(cx, py + T * 0.62, T * 0.15, true, '#ffd34d');
    } else if (c === 'o') {
      var bi = P.shardIdx[x + ',' + y];
      if (!(s.sh & (1 << bi))) diamond(cx, cy, T * 0.22, '#4fe8ff');
    } else if (c === '1' || c === '2') {
      var col = c === '1' ? '#ff9f43' : '#b388ff';
      ctx.beginPath(); ctx.arc(cx, cy, T * 0.32, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(2, T * 0.12); ctx.strokeStyle = col; ctx.stroke();
      if (c === '2') { ctx.beginPath(); ctx.arc(cx, cy, T * 0.1, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); }
    } else if (c === 'g') {
      ctx.fillStyle = 'rgba(122,92,255,0.22)'; ctx.fillRect(px, py, T, T);
      ctx.fillStyle = '#b388ff';
      for (var a = 0; a < 2; a++) {
        var ay = py + T * (0.3 + a * 0.35);
        ctx.beginPath(); ctx.moveTo(cx, ay - T * 0.12); ctx.lineTo(cx + T * 0.16, ay + T * 0.08); ctx.lineTo(cx - T * 0.16, ay + T * 0.08); ctx.closePath(); ctx.fill();
      }
    } else if (c === 'a' || c === 'b' || c === 'c') {
      bit = E.bit(c);
      var pc = { a: '#ff7ab6', b: '#7aff9a', c: '#ffd166' }[c];
      var pressed = !!(s.open & bit);
      ctx.fillStyle = pc;
      ctx.fillRect(px + T * 0.1, py + T * (pressed ? 0.78 : 0.68), T * 0.8, T * (pressed ? 0.2 : 0.3));
      text(c.toUpperCase(), cx, py + T * 0.36, Math.max(9, T * 0.3), pc);
    } else if (c === 'A' || c === 'B' || c === 'C') {
      bit = E.bit(c);
      open = !!(s.open & bit);
      var dc = { A: '#ff7ab6', B: '#7aff9a', C: '#ffd166' }[c];
      if (open) {
        ctx.setLineDash([4, 3]); ctx.lineWidth = 2; ctx.strokeStyle = dc;
        ctx.strokeRect(px + T * 0.3, py + 1, T * 0.4, T - 2); ctx.setLineDash([]);
      } else {
        ctx.fillStyle = dc; ctx.fillRect(px + T * 0.3, py, T * 0.4, T);
        text(c, cx, cy, Math.max(9, T * 0.3), '#0b0f1e');
      }
    }
  }

  function drawPauseOverlay() {
    var p = pal(), cx = Wc / 2;
    ctx.fillStyle = 'rgba(5,7,15,0.72)';
    ctx.fillRect(0, 0, Wc, Hc);
    text('Paused', cx, Hc * 0.2, 30, p.text);
    var bw = Math.min(260, Wc * 0.7), gap = 10, by = Hc * 0.3 + 10;
    var bh = Math.max(MIN_TARGET, Math.min(50, Math.floor((Hc - by - 16 - 3 * gap) / 4)));
    var items = [
      ['Resume', function () { resume(); }],
      ['Restart room', function () { resume(); restartRoom('manual'); }],
      ['Settings', function () { settingsFrom = 'play'; go('settings'); }],
      ['Levels', function () { go('select'); }]
    ];
    items.forEach(function (it, k) { button(it[0], cx - bw / 2, by + k * (bh + gap), bw, bh, it[1]); });
  }

  function render() {
    hits = [];
    touchBtns = [];
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var p = pal();
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, Wc, Hc);
    try {
      if (screen === 'title') drawTitle();
      else if (screen === 'select') drawSelect();
      else if (screen === 'settings') drawSettings();
      else if (screen === 'about') drawAbout();
      else if (screen === 'end') drawEnd();
      else if (screen === 'play' && play) {
        drawPlay();
        if (play.paused) drawPauseOverlay();
      } else if (screen === 'done' && play) drawDone();
      else if (screen === 'error') drawError();
      if (fadeT > 0) {
        ctx.globalAlpha = Math.min(1, fadeT);
        ctx.fillStyle = p.bg;
        ctx.fillRect(0, 0, Wc, Hc);
        ctx.globalAlpha = 1;
      }
    } catch (e) {
      errorMsg = 'Something went wrong while drawing.';
      screen = 'error';
    }
    if (focus >= hits.length) focus = 0;
  }

  function frame(now) {
    var dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
    last = now;
    try {
      update(dt);
    } catch (e) {
      errorMsg = 'Something went wrong. Please reload the page.';
      screen = 'error';
    }
    render();
    window.requestAnimationFrame(frame);
  }

  // ---------- input ----------
  function touchHeldNow() {
    tL = false; tR = false;
    for (var id in pointers) {
      if (pointers[id] === 'l') tL = true;
      if (pointers[id] === 'r') tR = true;
    }
  }

  function touchRole(x, y) {
    for (var i = 0; i < touchBtns.length; i++) if (inRect(touchBtns[i].x, touchBtns[i].y, touchBtns[i].w, touchBtns[i].h, x, y)) return touchBtns[i].role;
    return null;
  }

  function resize() {
    var r = canvas.getBoundingClientRect();
    Wc = Math.max(320, Math.floor(r.width));
    Hc = Math.max(320, Math.floor(r.height));
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(Wc * DPR);
    canvas.height = Math.floor(Hc * DPR);
  }

  canvas.addEventListener('pointerdown', function (e) {
    unlockAudio();
    kbMode = false;
    if (e.pointerType === 'touch') touchSeen = true;
    var q = pos(e);
    hover = null;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* optional */ }
    if (screen === 'play' && play && !play.paused) {
      var role = touchRole(q.x, q.y);
      if (role) {
        pointers[e.pointerId] = role;
        touchHeldNow();
        if (role === 'j') requestJump();
        drag = null;
        return;
      }
    }
    drag = { id: e.pointerId, x: q.x, y: q.y, moved: false };
  });

  canvas.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'touch' && !drag) hover = pos(e);
    if (!drag || drag.id !== e.pointerId) return;
    var q = pos(e), dy = q.y - drag.y;
    if (Math.abs(q.x - drag.x) > 8 || Math.abs(dy) > 8) drag.moved = true;
    if (drag.moved && scrolls()) {
      scrollY = Math.max(0, Math.min(maxScroll, scrollY - dy));
      drag.y = q.y;
    }
  });

  canvas.addEventListener('pointerleave', function () { hover = null; });

  canvas.addEventListener('wheel', function (e) {
    if (!scrolls()) return;
    if (e.cancelable) e.preventDefault();
    scrollY = Math.max(0, Math.min(maxScroll, scrollY + e.deltaY));
  }, { passive: false });

  function endPointer(e, tap) {
    if (pointers[e.pointerId]) {
      delete pointers[e.pointerId];
      touchHeldNow();
      drag = null;
      return;
    }
    if (drag && drag.id === e.pointerId) {
      var q = pos(e);
      if (tap && !drag.moved) {
        for (var i = 0; i < hits.length; i++) {
          // On scrolling screens only the Back button (first hit) can work under the top bar.
          if (scrolls() && q.y < TOP && i !== 0) continue;
          if (inRect(hits[i].x, hits[i].y, hits[i].w, hits[i].h, q.x, q.y)) {
            var fn = hits[i].fn;
            drag = null;
            fn();
            return;
          }
        }
      }
      drag = null;
    }
  }

  canvas.addEventListener('pointerup', function (e) { endPointer(e, true); });
  canvas.addEventListener('pointercancel', function (e) { endPointer(e, false); });
  canvas.addEventListener('lostpointercapture', function (e) { endPointer(e, false); });

  function isLeft(k) { return k === 'ArrowLeft' || k === 'KeyA'; }
  function isRight(k) { return k === 'ArrowRight' || k === 'KeyD'; }
  function isJump(k) { return k === 'ArrowUp' || k === 'Space' || k === save.settings.jumpKey; }

  function menuKey(k) {
    if (k === 'ArrowDown' || k === 'ArrowRight') focus = hits.length ? (focus + 1) % hits.length : 0;
    else if (k === 'ArrowUp' || k === 'ArrowLeft') focus = hits.length ? (focus + hits.length - 1) % hits.length : 0;
    else if (k === 'Enter' || k === 'Space') {
      var h = hits[focus];
      if (h) h.fn();
    } else if (k === 'Escape') {
      if (screen === 'play' && play && play.paused) resume();
      else if (screen === 'play') pause();
      else if (screen === 'done') go('select');
      else if (screen === 'settings') backFromSettings();
      else if (screen === 'select' || screen === 'about' || screen === 'end') go('title');
    }
  }

  window.addEventListener('keydown', function (e) {
    unlockAudio();
    var k = e.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(k) >= 0) e.preventDefault();
    if (screen !== 'play' || !play || play.paused) {
      kbMode = true;
      if (!e.repeat) {
        if (screen === 'play' && play && play.paused && (k === 'Escape' || k === 'KeyP')) resume();
        else menuKey(k);
      }
      return;
    }
    if (isLeft(k)) keyL = true;
    else if (isRight(k)) keyR = true;
    else if (isJump(k)) { if (!e.repeat) requestJump(); }
    else if (k === 'KeyR' && !e.repeat) restartRoom('manual');
    else if (k === 'KeyZ' && !e.repeat) undo();
    else if ((k === 'Escape' || k === 'KeyP') && !e.repeat) pause();
  });

  window.addEventListener('keyup', function (e) {
    if (isLeft(e.code)) keyL = false;
    else if (isRight(e.code)) keyR = false;
  });

  window.addEventListener('blur', function () {
    keyL = false; keyR = false;
    pointers = {}; touchHeldNow();
    drag = null;
    pause();
    if (window.MRAudio) MRAudio.hide();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      keyL = false; keyR = false;
      pointers = {}; touchHeldNow();
      pause();
      if (window.MRAudio) MRAudio.hide();
    }
  });

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

  // Read-only view of the clickable areas from the last frame. The smoke and screen tests use it.
  window.MRDebug = {
    targets: function () { return hits.map(function (h) { return { x: h.x, y: h.y, w: h.w, h: h.h }; }); },
    screen: function () { return screen; }
  };

  // ---------- boot ----------
  resize();
  syncAudio();
  try {
    if (!LV || !LV.length) throw new Error('no levels');
  } catch (e) {
    errorMsg = 'The rooms could not be loaded.';
    screen = 'error';
  }
  window.requestAnimationFrame(frame);
})();
