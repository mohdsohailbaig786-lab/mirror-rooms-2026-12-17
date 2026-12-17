'use strict';
// Mirror Rooms logic. Pure functions, no DOM. The game and the tests use the same tick().

var MRE = (function () {
  var C = {
    TICK_DT: 0.1,          // seconds per logic tick (10 per second)
    FIXED_DT: 1 / 60,      // fixed render/clock step
    TICKS_PER_STEP: 6,     // fixed steps per logic tick
    MAX_FALL: 3,           // tiles per tick
    JUMP_VY: 2,            // upward tiles per tick on jump
    COYOTE_TICKS: 1,       // ticks after leaving a ledge when a jump still works
    JUMP_BUFFER_TICKS: 1,  // ticks a jump press is kept (applied in the game loop)
    MIN_ROUTE_TICKS: 10,   // a level's reference route must be at least this long
    MAX_STATES: 1500000    // solver cap
  };

  // Input codes used in stored routes: one character per tick.
  var INPUTS = [
    { d: 0, j: false }, { d: -1, j: false }, { d: 1, j: false },
    { d: 0, j: true },  { d: -1, j: true },  { d: 1, j: true }
  ];
  var CODE = '012345';

  function bit(ch) { return 1 << (ch.toLowerCase().charCodeAt(0) - 97); }
  function isPlate(c) { return c === 'a' || c === 'b' || c === 'c'; }
  function isDoor(c) { return c === 'A' || c === 'B' || c === 'C'; }

  function parse(L) {
    var rows = L.rows, H = rows.length, W = rows[0].length, i, j;
    var grid = [], shards = [], shardIdx = {}, portal = {}, start = null;
    for (j = 0; j < H; j++) {
      if (rows[j].length !== W) throw new Error('row width mismatch in ' + L.id);
      grid.push(rows[j].split(''));
    }
    for (j = 0; j < H; j++) {
      for (i = 0; i < W; i++) {
        var c = grid[j][i];
        if (c === 'S') start = { x: i, y: j };
        if (c === 'o') { shardIdx[i + ',' + j] = shards.length; shards.push({ x: i, y: j }); }
        if (c === '1' || c === '2') portal[c] = { x: i, y: j };
      }
    }
    if (!start) throw new Error('no spawn in ' + L.id);
    var P = {
      L: L, W: W, H: H, grid: grid, start: start, shards: shards, shardIdx: shardIdx,
      full: shards.length ? (1 << shards.length) - 1 : 0,
      portal: portal, D: L.d || 0, M: (L.m === undefined || L.m === null ? W - 1 : L.m),
      mp: L.mp || null, mpPeriod: L.mp ? 2 * (L.mp.x1 - L.mp.x0) : 0
    };
    if (P.mp && !(P.mp.x1 > P.mp.x0)) throw new Error('moving platform needs x1 > x0 in ' + L.id);
    return P;
  }

  function at(P, x, y) {
    if (x < 0 || x >= P.W || y < 0 || y >= P.H) return '#';
    return P.grid[y][x];
  }

  // Moving platform left column at tick t (triangle wave, one tile per tick).
  function mpX(P, t) {
    if (!P.mp) return -1;
    var per = P.mpPeriod, half = per / 2, k = ((t % per) + per) % per;
    return P.mp.x0 + (k <= half ? k : per - k);
  }

  // Is the tile at (x, y) solid for a body moving in direction dir (0 = sideways)?
  // fall is the current gravity direction (+1 down, -1 up).
  function solid(P, st, x, y, dir, fall) {
    if (x < 0 || x >= P.W) return true;
    if (y < 0) return true;
    if (y >= P.H) return false;
    var c = P.grid[y][x];
    if (c === '#') return true;
    if (isDoor(c) && !(st.open & bit(c))) return true;
    if (c === '=' && dir !== 0 && dir === fall) return true;
    if (P.mp && y === P.mp.y) {
      var px0 = mpX(P, st.t);
      if (x === px0 || x === px0 + 1) return true;
    }
    return false;
  }

  function gravityAt(P, x, y) { return at(P, x, y) === 'g' ? -1 : 1; }

  // Plates pressed and doors held open by bodies standing at the end of a tick.
  function openMask(P, bodies) {
    var pressed = 0, i, c;
    for (i = 0; i < bodies.length; i++) {
      c = at(P, bodies[i].x, bodies[i].y);
      if (isPlate(c)) pressed |= bit(c);
      if (isDoor(c)) pressed |= bit(c);
    }
    return pressed;
  }

  function initState(P) {
    var h = [], i;
    for (i = 0; i < P.D; i++) h.push([P.start.x, P.start.y]);
    var s = {
      px: P.start.x, py: P.start.y, vy: 0, lat: false, open: 0, sh: 0,
      g: false, cy: 0, t: 0, h: h, won: false, dead: false, echo: null
    };
    s.open = openMask(P, [{ x: s.px, y: s.py }]);
    s.g = solid(P, s, s.px, s.py + 1, 1, 1);
    return s;
  }

  function canJump(P, s) {
    var G = gravityAt(P, s.px, s.py);
    return solid(P, s, s.px, s.py + G, G, G) || s.cy < C.COYOTE_TICKS;
  }

  // One logic tick. Returns a new state; s is not changed.
  function tick(P, s, inp) {
    var t = s.t + 1;
    var ns = {
      px: s.px, py: s.py, vy: s.vy, lat: s.lat, open: s.open, sh: s.sh,
      g: s.g, cy: s.cy, t: t, h: s.h, won: false, dead: false, echo: null
    };
    var pmx, ppx, G, sup, jumpable, steps, sgn, k, ny, c, echo, bodies, i;

    // 1. Moving platform moves, carries a player standing on it, and may crush.
    if (P.mp) {
      ppx = mpX(P, s.t);
      pmx = mpX(P, t);
      if (s.g && s.py + 1 === P.mp.y && s.px >= ppx && s.px <= ppx + 1) {
        ns.px += pmx - ppx;
      }
      if (ns.py === P.mp.y && ns.px >= pmx && ns.px <= pmx + 1) { ns.dead = true; return ns; }
    }
    if (ns.px < 0 || ns.px >= P.W) { ns.dead = true; return ns; }
    if (solid(P, ns, ns.px, ns.py, 0, 1)) { ns.dead = true; return ns; } // squashed into a wall

    // 2. Gravity is set by the tile the player starts this tick in.
    G = gravityAt(P, ns.px, ns.py);

    // 3. Sideways move.
    if (inp.d) {
      if (!solid(P, ns, ns.px + inp.d, ns.py, 0, G)) ns.px += inp.d;
    }

    // 4. Vertical speed.
    sup = solid(P, ns, ns.px, ns.py + G, G, G);
    jumpable = sup || s.cy < C.COYOTE_TICKS;
    if (inp.j && jumpable) ns.vy = -C.JUMP_VY * G;
    else if (sup) ns.vy = 0;
    else ns.vy = Math.max(-C.MAX_FALL, Math.min(C.MAX_FALL, ns.vy + G));

    // 5. Vertical move, one tile at a time.
    steps = Math.abs(ns.vy);
    sgn = ns.vy > 0 ? 1 : (ns.vy < 0 ? -1 : 0);
    for (k = 0; k < steps; k++) {
      ny = ns.py + sgn;
      if (solid(P, ns, ns.px, ny, sgn, G)) { ns.vy = 0; break; }
      ns.py = ny;
    }
    if (ns.py >= P.H) { ns.dead = true; return ns; }

    // 6. Portal pair with exit latch.
    c = at(P, ns.px, ns.py);
    if (c === '1' || c === '2') {
      if (!s.lat) {
        var o = P.portal[c === '1' ? '2' : '1'];
        ns.px = o.x; ns.py = o.y; ns.vy = 0; ns.lat = true;
        c = at(P, ns.px, ns.py);
      }
    } else {
      ns.lat = false;
    }

    // 7. Echo: the player's position from D ticks ago, mirrored.
    echo = null;
    if (P.D > 0 && t >= P.D) {
      var hp = s.h[0];
      var ex = P.M - hp[0];
      if (ex >= 0 && ex < P.W) echo = { x: ex, y: hp[1] };
    }
    ns.echo = echo;
    if (P.D > 0) ns.h = s.h.slice(1).concat([[ns.px, ns.py]]);

    // 8. Spikes, shards, exit. An echo standing on a spike covers it.
    if (c === 'X') {
      var covered = echo && echo.x === ns.px && echo.y === ns.py;
      if (!covered) { ns.dead = true; return ns; }
    }
    if (c === 'o') ns.sh = s.sh | (1 << P.shardIdx[ns.px + ',' + ns.py]);
    if (c === 'E') ns.won = true;

    // 9. Plates and doors for the next tick.
    bodies = [{ x: ns.px, y: ns.py }];
    if (echo) bodies.push(echo);
    ns.open = openMask(P, bodies);
    // A door with a body standing in it stays open.
    for (i = 0; i < bodies.length; i++) {
      var dc = at(P, bodies[i].x, bodies[i].y);
      if (isDoor(dc)) ns.open |= bit(dc);
    }

    // 10. Standing state for the next tick.
    ns.g = solid(P, ns, ns.px, ns.py + 1, 1, 1);
    ns.cy = ns.g ? 0 : Math.min(s.cy + 1, 9);
    return ns;
  }

  function stateKey(P, s) {
    var hk = '';
    for (var i = 0; i < s.h.length; i++) hk += s.h[i][0] + '.' + s.h[i][1] + ';';
    return [
      s.px, s.py, s.vy, s.lat ? 1 : 0, s.open, s.sh, s.g ? 1 : 0,
      Math.min(s.cy, C.COYOTE_TICKS + 1), hk,
      P.mp ? s.t % P.mpPeriod : 0, Math.min(s.t, P.D)
    ].join('|');
  }

  // Replay a route. Returns { won, dead, ticks, sh, at } where at is the tick of the death or the win.
  function replay(P, route) {
    var s = initState(P), i, code, inp;
    for (i = 0; i < route.length; i++) {
      code = CODE.indexOf(route[i]);
      if (code < 0) return { won: false, dead: true, ticks: i, sh: s.sh, at: i, error: 'bad code' };
      inp = INPUTS[code];
      s = tick(P, s, inp);
      if (s.dead) return { won: false, dead: true, ticks: i + 1, sh: s.sh, at: i + 1 };
      if (s.won) return { won: i === route.length - 1, dead: false, ticks: i + 1, sh: s.sh, at: i + 1 };
    }
    return { won: false, dead: false, ticks: route.length, sh: s.sh, at: route.length };
  }

  // Breadth-first search for the shortest route to the exit.
  // needAllShards: the goal also needs every shard collected.
  function solve(P, needAllShards, maxStates) {
    var cap = maxStates || C.MAX_STATES;
    var nodes = [{ s: initState(P), p: -1, a: -1 }];
    var seen = new Set([stateKey(P, nodes[0].s)]);
    var frontier = [0], depth = 0;
    var full = needAllShards ? P.full : 0;
    while (frontier.length) {
      var next = [];
      for (var fi = 0; fi < frontier.length; fi++) {
        var idx = frontier[fi];
        var s = nodes[idx].s;
        for (var a = 0; a < INPUTS.length; a++) {
          var ns = tick(P, s, INPUTS[a]);
          if (ns.dead) continue;
          if (ns.won && (ns.sh & full) === full) {
            var out = [CODE[a]], q = idx;
            while (q > 0) { out.push(CODE[nodes[q].a]); q = nodes[q].p; }
            return { route: out.reverse().join(''), states: nodes.length, length: depth + 1 };
          }
          if (ns.won) continue;
          var key = stateKey(P, ns);
          if (seen.has(key)) continue;
          seen.add(key);
          nodes.push({ s: ns, p: idx, a: a });
          next.push(nodes.length - 1);
          if (nodes.length > cap) return { route: null, states: nodes.length, length: -1, capped: true };
        }
      }
      frontier = next;
      depth++;
    }
    return { route: null, states: nodes.length, length: -1 };
  }

  function stars(P, L, res) {
    // res is the result of replay(P, route) for a run that won.
    if (!res || !res.won) return 0;
    var n = 1;
    if (P.full === 0 || res.sh === P.full) n = 2;
    var par = L.s ? L.s.length : 0;
    if (n === 2 && par && res.ticks <= par + 8) n = 3;
    return n;
  }

  return {
    C: C, INPUTS: INPUTS, CODE: CODE,
    parse: parse, initState: initState, tick: tick, canJump: canJump,
    mpX: mpX, stateKey: stateKey, replay: replay, solve: solve, stars: stars,
    gravityAt: gravityAt, at: at, bit: bit
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MRE;
if (typeof window !== 'undefined') window.MRE = MRE;
