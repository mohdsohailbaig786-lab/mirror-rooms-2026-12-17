# Mirror Rooms - design doc (written before coding, 2026-12-17)

## One line

A small puzzle-platformer. You walk through rooms, and a delayed mirror copy of you (the echo) repeats your moves from the other side of the room. Use the copy to press plates, hold doors and cover spikes.

## Why a new game and not Flip Lanes

Flip Lanes is a one-tap game with a thin idea. The member said it was too simple and the concept was weak. Mirror Rooms is a new build. It takes two ideas from Mirror World (the delayed echo and the portal seam) and builds a puzzle game on them. Flip Lanes is not changed.

## Core rules

- The room is a grid of tiles. One tile is one unit.
- Logic runs in ticks of 0.1 s (10 per second). Rendering runs at 60 frames per second on a fixed timestep (1/60 s). Each frame, the game advances the fixed clock. Every 6 fixed steps is one logic tick. Drawing interpolates between the last two tick positions, so motion looks smooth.
- Each tick the player does one of six things: stand still, walk left, walk right, jump, jump-left, jump-right.
- Gravity pulls down, except inside a gravity zone where it pulls up.
- The echo is the player's position from DELAY ticks ago, mirrored across the room's mirror column (x becomes M - x). It only copies. Its moves never change the player's physics.
- The echo can: press plates, hold doors open while it stands in them, and cover spikes. If an echo stands on a spike, the spike is harmless for the player on the same tile.
- The echo cannot: block the player, push things, kill, or collect shards.
- A dead player (spikes, falling out, squashed by a moving platform) restarts the room at once.

## Tiles (one character each)

| Char | Meaning | Shape and colour |
|---|---|---|
| `#` | wall | solid grey block |
| `=` | one-way floor | thin bar, solid only when falling onto it |
| `X` | spikes | red triangles |
| `S` | spawn | no mark, player starts here |
| `E` | exit | arch with a star |
| `o` | shard (optional) | cyan diamond |
| `1` `2` | portal pair | two rings, orange and violet |
| `g` | gravity zone | purple tint, arrows point up |
| `a` `b` `c` | pressure plate | flat pad, letter shown |
| `A` `B` `C` | door for plate a, b, c | vertical bars, closed means solid |

Shape plus colour always. Colour is never the only cue.

## Portal rule (exit latch)

Stepping on a portal end sends you to the other end. You arrive with the latch on. The latch clears only after you step off a portal tile. This stops you bouncing between the two ends.

## Jump and feel

- Jump gives an upward speed of 2 tiles per tick. Gravity adds 1 tile per tick of fall, up to a maximum fall of 3 tiles per tick. Jump height is about 3 tiles.
- Named constants: `COYOTE_TICKS = 1` (you may still jump one tick after leaving a ledge), `JUMP_BUFFER_TICKS = 1` (a jump pressed one tick early is kept for the next tick).
- Restart room: under 1 second (it is instant). Undo: one tick back, kept as a stack of earlier states.

## Worlds (four chapters)

Chapter names follow the intro curve: teach, apply, twist, combine and finale.

1. **Teach** (6 levels): walk, jump, spikes, one-way floors, shards, the portal pair. No text on screen.
2. **Apply** (6 levels): pressure plates and doors. The echo appears here and presses a plate on the far side.
3. **Twist** (6 levels): gravity zone, moving platform, the echo covers spikes, the echo holds a door.
4. **Combine** (6 levels): every mechanic in one room, and a finale room.

Each level: at least 6 levels per world, 24 in total. Each level has up to three stars:
- star 1: reach the exit
- star 2: reach the exit with all shards collected
- star 3: the same, in at most the reference route length plus 8 ticks

Par time (the reference route length in ticks, times 0.1 s) is stored per level. The 20 to 90 second play time target is an estimate, not a measured number. Par times are shown in the README.

## Level data

One file, `js/levels.js`. Each level is an object:

```
{ id: 'w1-1', w: 1, n: 'Ek kadam', d: 0, m: 17, mp: null, rows: ['....', ...], s: '0203...' }
```

- `d` is the echo delay in ticks (0 means no echo).
- `m` is the mirror column for the echo.
- `mp` is the moving platform, `{ y, x0, x1 }`, or null. It moves one tile per tick between x0 and x1 and back.
- `rows` is the map.
- `s` is the reference route: one character per tick, codes `0` idle, `1` left, `2` right, `3` jump, `4` jump-left, `5` jump-right. It is written by `tools/solve-levels.js`, not by hand.

## Solvability gate

- `js/engine.js` holds the exact same tick function used by the game.
- `tools/solve-levels.js` runs a breadth-first search over the full discrete state (position, vertical speed, latch, door bits, echo history, gravity contact, coyote count, shard bits, moving platform phase). It writes the shortest route to `s` for each level.
- `tests/levels.test.js` replays every stored route in the same engine and checks: it reaches the exit, no death on the way, all shards collected, and the route is at least 10 ticks long (not trivially short).
- The search itself is `tools/solve-levels.js`, run by hand. It is not a separate test file yet.

A level with no verified route must not ship.

## Platform hooks

`js/platform.js` is the only place for SDK and ad calls. In this build all calls are no-op stubs: `gameplayStart`, `gameplayStop`, `happyTime`, `interstitialBreak` (resolves false) and `rewardedBreak` (resolves false). No external request is made.

## Screens

Loader, title (with terms and privacy footer links), level select (unlock flow: a level opens when the one before it is done), gameplay HUD (stars, restart, undo, pause), pause overlay, level complete, world complete (interstitial stub), settings (sound, reduced motion, high contrast, jump key choice), error screen with a reload button.

## Controls

- Keyboard: left and right arrows or A and D; up, space or W to jump; R to restart; Z to undo; Esc or P to pause.
- Touch: three buttons, left, right and jump, each at least 48 px. Settings hold the jump key choice (Space, W or Up arrow). Button side remap is not built yet.
- Portrait and landscape: the room scales to fit. Touch buttons sit in a bottom strip.

## Storage

One key, `mirror-rooms-v1`, in localStorage. Every read and write is wrapped in try/catch. Bad data falls back to a clean start. If storage throws, the game still plays and progress lasts for the session only.

## Sounds

WebAudio tones, generated in code. The audio context is created or resumed on the first tap or key press, never on load. No audio files.

## Size budget

- First load target: under 150 KB. Hard limit: 250 KB. `tests/check.js` measures the real files.
- No frameworks, no fonts from outside, no images, no external request.

## Test plan (honest scope)

- Logic tests: physics step, echo recording and replay, plates and doors, portal latch, shard collection, save and load with failing storage.
- Level replay and solver for all levels.
- Smoke test with a fake DOM (no real browser).
- Size and syntax check.
- Not done: real browser test (headless Chromium does not start in this sandbox), real phone test, ten outside players.
