'use strict';
// Mirror Rooms screens, input, drawing and sound. Rules live in engine.js; this file only drives them.
(function () {
  var E = window.MRE, LV = window.MRLEVELS, SV = window.MRSave, PF = window.MRPlatform;
  var C = E.C;
  var WORLD_NAMES = ['Teach', 'Apply', 'Twist', 'Combine'];
  var TOP = 52;          // top bar height (css px)
  var BOTTOM = 120;      // touch strip height (css px)
  var MAX_HIST = 400;    // undo depth in ticks

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var store = SV.store();
  var save = SV.load(store);

  var Wc = 800, Hc = 450, DPR = 1;
  var screen = 'title';
  var focus = 0;
  var hits = [];          // clickable rectangles from the last drawn frame
  var touchBtns = [];     // touch buttons from the last drawn frame
  var pointers = {};      // pointerId -> 'l' | 'r' | 'j'
  var tL = false, tR = false, keyL = false, keyR = false;
  var drag = null;
  var scrollY = 0, maxScroll = 0;
  var play = null;        // current level session
  var particles = [];
  var shake = 0;
  var lay = { T: 32, ox: 0, oy: 0 };
  var touchSeen = false;
  var confirmReset = false;
  var worldDoneFlag = false;
  var last = 0;
  var errorMsg = '';

  // ---------- helpers ----------
  function pal() {
    if (save.settings.contrast) {
      return { bg: '#000000', room: '#05070f', wall: '#6b7bbd', wallEdge: '#ffffff', text: '#ffffff',
        sub: '#e6ecff', accent: '#00e5ff', btn: '#000000', btnEdge: '#ffffff', bar: '#000000', dim: '#8a93b8' };
    }
    return { bg: '#0b0f1e', room: '#10172e', wall: '#2a3358', wallEdge: '#4a5684', text: '#f4f6ff',
      sub: '#b8c2e6', accent: '#4fd8ff', btn: '#151b35', btnEdge: '#4a5684', bar: '#0e1428', dim: '#6b7599' };
  }

  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, align) {
    ctx.font = 'bold ' + Math.round(size) + 'px system-ui, -apple-system, Segoe UI, Arial, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function starPath(cx, cy, R, r) {
    ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var rad = k % 2 ? r : R, a = -Math.PI / 2 + k * Math.PI / 5;
      ctx.lineTo(cx + rad * Math.cos(a), cy + rad * Math.sin(a));
    }
    ctx.closePath();
  }

  function inside(r, x, y) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function pos(e) {
    var b = canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }

  function button(label, x, y, w, h, fn) {
    var p = pal();
    var idx = hits.length;
    var focused = screen !== 'play' && idx === focus;
    hits.push({ x: x, y: y, w: w, h: h, fn: fn });
    rrect(x, y, w, h, 10);
    ctx.fillStyle = p.btn;
    ctx.fill();
    rrect(x, y, w, h, 10);
    ctx.lineWidth = focused ? 4 : 2;
    ctx.strokeStyle = focused ? p.accent : p.btnEdge;
    ctx.stroke();
    text(label, x + w / 2, y + h / 2, Math.min(20, h * 0.42), p.text);
  }

  function go(name) {
    if (screen === 'play' && name !== 'play') PF.gameplayStop();
    screen = name;
    focus = 0;
    scrollY = 0;
    confirmReset = false;
    if (name !== 'done') worldDoneFlag = false;
  }

  function levelIndex(id) {
    for (var i = 0; i < LV.length; i++) if (LV[i].id === id) return i;
    return -1;
  }

  function worldDone(w) {
    for (var i = 0; i < LV.length; i++) {
      if (LV[i].w === w && (save.best[LV[i].id] || 0) < 1) return false;
    }
    return true;
  }

  function persist() { SV.save(store, save); }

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
        jumpBuf: 0, paused: false, started: false, stars: 0, deaths: 0 };
      play.prev = play.s;
      particles = [];
      shake = 0;
      go('play');
    } catch (e) {
      errorMsg = 'This room could not be opened.';
      go('error');
    }
  }

  function restartRoom() {
    if (!play) return;
    var p = play;
    p.s = E.initState(p.P);
    p.prev = p.s;
    p.hist = [];
    p.acc = 0;
    p.stepN = 0;
    p.jumpBuf = 0;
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
    if (save.settings.reduce) return;
    for (var k = 0; k < n; k++) {
      var a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 4;
      particles.push({ x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, life: 0.5 + Math.random() * 0.4, color: color });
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
    p.hist.push({ s: prevS });
    if (p.hist.length > MAX_HIST) p.hist.shift();
    var ns = E.tick(P, prevS, E.INPUTS[idx]);
    p.prev = prevS;
    p.s = ns;
    if (ns.dead) {
      play.deaths++;
      sfx('death');
      shake = 0.6;
      burst(prevS.px, prevS.py, '#ff5566', 14);
      restartRoom();
      return;
    }
    if (ns.sh !== prevS.sh) {
      sfx('shard');
      burst(ns.px, ns.py, '#4fe8ff', 12);
    }
    if (ns.open !== prevS.open) sfx('plate');
    if (j && ns.vy < 0 && prevS.vy >= 0) sfx('jump');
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
    var i = 0;
    for (; i < LV.length; i++) {
      if (SV.unlocked(LV, save.best, i) && (save.best[LV[i].id] || 0) < 1) break;
    }
    if (i >= LV.length) i = 0;
    startLevel(i);
  }

  // ---------- update ----------
  function update(dt) {
    if (screen === 'play' && play && !play.paused) {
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

  function drawTitle() {
    var p = pal(), cx = Wc / 2;
    var y0 = Math.max(48, Hc * 0.1);
    text('Mirror Rooms', cx, y0, Math.min(46, Wc * 0.09), p.text);
    text('Walk, jump, and use your echo', cx, y0 + 38, Math.min(17, Wc * 0.035), p.sub);
    // small picture: a player and its mirrored echo
    var gx = cx - 60, gy = y0 + 70;
    rrect(gx, gy, 44, 44, 8); ctx.fillStyle = '#f4f6ff'; ctx.fill();
    rrect(gx + 76, gy, 44, 44, 8); ctx.lineWidth = 3; ctx.strokeStyle = p.accent; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(cx, gy - 8); ctx.lineTo(cx, gy + 52); ctx.lineWidth = 2; ctx.strokeStyle = p.dim; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
    var bw = Math.min(280, Wc * 0.7), bh = 44, bx = cx - bw / 2, by = gy + 70;
    button('Play', bx, by, bw, bh, function () { playNext(); });
    button('Levels', bx, by + bh + 10, bw, bh, function () { go('select'); });
    button('Settings', bx, by + 2 * (bh + 10), bw, bh, function () { go('settings'); });
    button('Controls and credits', bx, by + 3 * (bh + 10), bw, bh, function () { go('about'); });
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

  function drawSelect() {
    var p = pal();
    ctx.fillStyle = p.bar;
    ctx.fillRect(0, 0, Wc, TOP);
    button('Back', 10, 6, 110, 40, function () { go('title'); });
    text('Levels', Wc / 2 + 55, TOP / 2, 20, p.text);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, TOP, Wc, Hc - TOP);
    ctx.clip();
    var gap = 10, tw = Math.min(118, (Wc - 32 - 5 * gap) / 6), th = 56;
    var y = TOP + 12 - scrollY;
    var worlds = [];
    LV.forEach(function (L, i) {
      var w = null;
      for (var k = 0; k < worlds.length; k++) if (worlds[k].w === L.w) w = worlds[k];
      if (!w) { w = { w: L.w, items: [] }; worlds.push(w); }
      w.items.push(i);
    });
    worlds.forEach(function (wd) {
      text('World ' + wd.w + ': ' + (WORLD_NAMES[wd.w - 1] || ''), 16, y + 9, 15, p.sub, 'left');
      y += 28;
      wd.items.forEach(function (li, k) {
        var x = 16 + k * (tw + gap);
        var open = SV.unlocked(LV, save.best, li);
        var best = save.best[LV[li].id] || 0;
        var visible = y >= TOP && y + th <= Hc;
        if (visible && open) {
          hits.push({ x: x, y: y, w: tw, h: th, fn: (function (i) { return function () { startLevel(i); }; })(li) });
        }
        if (y + th >= TOP && y <= Hc) {
          rrect(x, y, tw, th, 10);
          ctx.fillStyle = open ? p.btn : '#0a0d18';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = open ? p.btnEdge : '#2a3358';
          ctx.stroke();
          if (open) {
            text(wd.w + '.' + (k + 1), x + tw / 2, y + 19, 18, p.text);
            for (var s = 0; s < 3; s++) drawStar(x + tw / 2 + (s - 1) * 17, y + 42, 6, s < best, p.accent);
          } else {
            drawLock(x + tw / 2, y + th / 2 - 2, p.dim);
          }
        }
      });
      y += th + 22;
    });
    ctx.restore();
    maxScroll = Math.max(0, y + scrollY - Hc + 10);
  }

  function drawSettings() {
    var p = pal(), s = save.settings;
    ctx.fillStyle = p.bar;
    ctx.fillRect(0, 0, Wc, TOP);
    button('Back', 10, 6, 110, 40, function () { go('title'); });
    text('Settings', Wc / 2 + 55, TOP / 2, 20, p.text);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, TOP, Wc, Hc - TOP);
    ctx.clip();
    var bw = Math.min(360, Wc - 40), bh = 48, bx = Wc / 2 - bw / 2, y = TOP + 16 - scrollY;
    var rows = [
      ['Sound: ' + (s.sound ? 'on' : 'off'), function () { s.sound = !s.sound; persist(); syncAudio(); sfx('click'); }],
      ['Volume: ' + s.volume + ' of 5', function () { s.volume = s.volume % 5 + 1; persist(); syncAudio(); sfx('click'); }],
      ['Reduced motion: ' + (s.reduce ? 'on' : 'off'), function () { s.reduce = !s.reduce; persist(); }],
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
    ctx.restore();
    maxScroll = Math.max(0, y + scrollY - Hc + 10);
  }

  function drawDone() {
    var p = pal(), cx = Wc / 2, st = play.stars, L = play.L;
    var lockedLabel = ['Reach the exit', 'All shards', 'Quick run'];
    text('Level done', cx, Math.max(60, Hc * 0.16), 30, p.text);
    if (worldDoneFlag) text('World complete', cx, Math.max(60, Hc * 0.16) + 36, 18, p.accent);
    var sy = Hc * 0.36 + (worldDoneFlag ? 10 : 0);
    for (var k = 1; k <= 3; k++) {
      var sx = cx + (k - 2) * 78;
      drawStar(sx, sy, 30, k <= st, p.accent);
      text(lockedLabel[k - 1], sx, sy + 46, 13, k <= st ? p.text : p.dim);
    }
    var bw = Math.min(260, Wc * 0.7), bh = 50, bx = cx - bw / 2, by = sy + 84;
    var next = play.i + 1;
    if (next < LV.length && SV.unlocked(LV, save.best, next)) {
      button('Next room', bx, by, bw, bh, function () { startLevel(next); });
    } else {
      button('Levels', bx, by, bw, bh, function () { go('select'); });
    }
    button('Play again', bx, by + bh + 12, bw, bh, function () { startLevel(play.i); });
    button('Levels', bx, by + 2 * (bh + 12), bw, bh, function () { go('select'); });
    var got = 0, all = play.P.shards.length, b;
    for (b = 0; b < all; b++) if (play.s.sh & (1 << b)) got++;
    var statLine = 'Time ' + (play.s.t / 10).toFixed(1) + ' s   Best ' + (play.bestT / 10).toFixed(1) +
      ' s   Deaths ' + play.deaths + (all ? '   Shards ' + got + ' of ' + all : '');
    text(statLine, cx, sy + 68, 14, p.sub);
    text(L.id, cx, Hc - 18, 13, p.dim);
  }

  function drawAbout() {
    var p = pal(), cx = Wc / 2;
    ctx.fillStyle = p.bar;
    ctx.fillRect(0, 0, Wc, TOP);
    button('Back', 10, 6, 110, 40, function () { go('title'); });
    text('Controls and credits', cx + 55, TOP / 2, 20, p.text);
    var rows = [
      ['Controls', 18, p.text],
      ['Keyboard: left and right arrows or A and D. Jump: Up, Space or W.', 14, p.sub],
      ['R restarts the room. Z steps back one move. Esc or P pauses.', 14, p.sub],
      ['Touch: use the left, right and jump buttons at the bottom of the screen.', 14, p.sub],
      ['', 10, p.sub],
      ['About', 18, p.text],
      ['Mirror Rooms is a small puzzle game. Your echo repeats your moves', 14, p.sub],
      ['from the other side of the room. Use it to press plates and hold doors.', 14, p.sub],
      ['Sound is made by the game itself. No sound or image files are used.', 14, p.sub],
      ['No ads, no accounts and no outside requests. Progress stays in this browser.', 14, p.sub],
      ['', 10, p.sub],
      ['Terms and privacy links are at the bottom of the title screen.', 14, p.dim]
    ];
    var y = TOP + 40;
    rows.forEach(function (r) {
      if (r[0]) text(r[0], cx, y, r[1], r[2]);
      y += r[1] + 12;
    });
  }

  function drawError() {
    var p = pal(), cx = Wc / 2;
    text('Something went wrong', cx, Hc * 0.36, 24, p.text);
    text(errorMsg, cx, Hc * 0.46, 16, p.sub);
    button('Reload', cx - 110, Hc * 0.56, 220, 50, function () { location.reload(); });
  }

  // Draws the room and the top bar (and touch strip).
  function drawPlay() {
    var p = pal(), P = play.P, s = play.s, pr = play.prev, cx = Wc / 2;
    var showTouch = touchSeen || Wc < Hc;
    var areaB = Hc - (showTouch ? BOTTOM : 0);
    var areaH = areaB - TOP - 12, areaW = Wc - 16;
    var T = Math.max(8, Math.floor(Math.min(areaW / P.W, areaH / P.H)));
    var ox = Math.round((Wc - P.W * T) / 2), oy = Math.round(TOP + 6 + (areaH - P.H * T) / 2);
    lay = { T: T, ox: ox, oy: oy };

    var alpha = Math.min(1, (play.stepN + play.acc / C.FIXED_DT) / C.TICKS_PER_STEP);
    function lerp(a, b) { return a + (b - a) * alpha; }
    var sx = 0, sy = 0;
    if (shake > 0 && !save.settings.reduce) {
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
          ctx.globalAlpha = 0.12 + 0.1 * k;
          rrect(ox + te.x * T + T * 0.2, oy + te.y * T + T * 0.2, T * 0.6, T * 0.6, 4);
          ctx.fillStyle = p.accent; ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (s.echo) {
        var ex = pr.echo && Math.abs(pr.echo.x - s.echo.x) <= 1 && Math.abs(pr.echo.y - s.echo.y) <= 1
          ? lerp(pr.echo.x, s.echo.x) : s.echo.x;
        var ey = pr.echo && Math.abs(pr.echo.x - s.echo.x) <= 1 && Math.abs(pr.echo.y - s.echo.y) <= 1
          ? lerp(pr.echo.y, s.echo.y) : s.echo.y;
        rrect(ox + ex * T + T * 0.14, oy + ey * T + T * 0.14, T * 0.72, T * 0.72, 6);
        ctx.fillStyle = 'rgba(79,216,255,0.18)'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = p.accent; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
      }
    }

    // player (interpolated unless it teleported)
    var near = Math.abs(pr.px - s.px) <= 1 && Math.abs(pr.py - s.py) <= 1;
    var qx = near ? lerp(pr.px, s.px) : s.px, qy = near ? lerp(pr.py, s.py) : s.py;
    var faceDir = s.px > pr.px ? 1 : s.px < pr.px ? -1 : (play.faceDir || 1);
    play.faceDir = faceDir;
    var flipG = E.gravityAt(P, s.px, s.py) < 0;
    rrect(ox + qx * T + T * 0.14, oy + qy * T + T * 0.12, T * 0.72, T * 0.76, 7);
    ctx.fillStyle = p.text; ctx.fill();
    var ey2 = flipG ? oy + qy * T + T * 0.3 : oy + qy * T + T * 0.45;
    ctx.fillStyle = '#0b0f1e';
    ctx.beginPath(); ctx.arc(ox + qx * T + T * 0.5 + faceDir * T * 0.12, ey2, T * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // particles
    for (var q = 0; q < particles.length; q++) {
      var pt = particles[q];
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life * 2));
      ctx.fillStyle = pt.color;
      ctx.fillRect(ox + pt.x * T - 3, oy + pt.y * T - 3, 6, 6);
    }
    ctx.globalAlpha = 1;

    // one-line hint for rooms that teach the echo; shown for the first few seconds of a run
    if (play.L.h && s.t < 80 && !play.paused) {
      var hw = Math.min(Wc - 24, 600);
      ctx.fillStyle = 'rgba(8,10,20,0.78)';
      rrect(cx - hw / 2, TOP + 8, hw, 30, 8); ctx.fill();
      text(play.L.h, cx, TOP + 23, 14, p.text);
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
      button('', restX, 4, 44, 44, function () { restartRoom(); });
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
      var y0 = Hc - BOTTOM + 14, bh2 = 92;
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
    text('Paused', cx, Hc * 0.3, 30, p.text);
    var bw = Math.min(260, Wc * 0.7), bh = 50, bx = cx - bw / 2, by = Hc * 0.42;
    button('Resume', bx, by, bw, bh, function () { resume(); });
    button('Restart room', bx, by + bh + 12, bw, bh, function () { resume(); restartRoom(); });
    button('Levels', bx, by + 2 * (bh + 12), bw, bh, function () { go('select'); });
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
      else if (screen === 'play' && play) {
        drawPlay();
        if (play.paused) drawPauseOverlay();
      } else if (screen === 'done' && play) drawDone();
      else if (screen === 'error') drawError();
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
    for (var i = 0; i < touchBtns.length; i++) if (inside(touchBtns[i], x, y)) return touchBtns[i].role;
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
    if (e.pointerType === 'touch') touchSeen = true;
    var q = pos(e);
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
    if (!drag || drag.id !== e.pointerId) return;
    var q = pos(e), dy = q.y - drag.y;
    if (Math.abs(q.x - drag.x) > 8 || Math.abs(dy) > 8) drag.moved = true;
    if (drag.moved && (screen === 'select' || screen === 'settings')) {
      scrollY = Math.max(0, Math.min(maxScroll, scrollY - dy));
      drag.y = q.y;
    }
  });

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
          if (inside(hits[i], q.x, q.y)) {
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
      else if (screen === 'select' || screen === 'settings') go('title');
    }
  }

  window.addEventListener('keydown', function (e) {
    unlockAudio();
    var k = e.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].indexOf(k) >= 0) e.preventDefault();
    if (screen !== 'play' || !play || play.paused) {
      if (!e.repeat) {
        if (screen === 'play' && play && play.paused && (k === 'Escape' || k === 'KeyP')) resume();
        else menuKey(k);
      }
      return;
    }
    if (isLeft(k)) keyL = true;
    else if (isRight(k)) keyR = true;
    else if (isJump(k)) { if (!e.repeat) requestJump(); }
    else if (k === 'KeyR' && !e.repeat) restartRoom();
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
    pause();
    if (window.MRAudio) MRAudio.hide();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      pause();
      if (window.MRAudio) MRAudio.hide();
    }
  });

  window.addEventListener('resize', resize);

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
