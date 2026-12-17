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

## Feel and feedback

Drawing runs at 60 Hz, so the room can show more than the logic tick does. These effects are in `js/main.js`:

- Player drawn between the last two tick positions, with a small stretch on jumps and squash on landing. A dust puff marks each landing.
- Death: a short screen shake and a red flash, then the room restarts at once.
- Shard pick-up: a short burst of diamonds at the tile.
- Echo: the copy leaves a fading afterimage trail, so you can read where it was.
- Title card: the room name shows for the first 2.2 s, then goes away. A hint banner shows while the room has a hint and the time is early.
- Jump sound plays only on a real upward jump (checked against gravity, so it works in gravity zones too).
- Reduced motion (setting, or the system preference) turns off the shake, the flash and the screen fade.

None of this changes the physics. The logic tick and the stored routes do not depend on it.

## Worlds (four chapters)

Chapter names follow the intro curve: teach, apply, twist and combine. Each world has an intro room, development rooms, a twist and a finale. There are 22 rooms: 6 in Teach, 6 in Apply, 6 in Twist and 4 in Combine. The target of 6 in every world (24) is not met. Each room is one idea or one clear combination. Rooms have a short title. Hard-to-read rooms have a one-line hint.

Each level has up to three stars:
- star 1: reach the exit
- star 2: reach the exit with all shards collected (a room with no shards gives star 2 on any win)
- star 3: the same, in at most the reference route length plus 8 ticks

Reference route = the shortest winning route with every shard, found by `tools/solve-levels.js` (1 tick = 0.1 s). The intended solution length is that route. Real play is longer. The 20 to 90 s play-time target is not measured.

### Level table (generated from js/levels.js)

| Room | Title | Idea it teaches or tests | Route (ticks) | Shards | Hint |
|---|---|---|---|---|---|
| w1-1 | Pehla kadam | Walk to the exit, nothing else | 15 | 0 | - |
| w1-2 | Upar chadho | Jump over a two-tile wall | 15 | 0 | - |
| w1-3 | Kaanton | Jump over spikes | 16 | 0 | - |
| w1-4 | Neeche se upar | Jump up through a one-way floor from below | 15 | 0 | - |
| w1-5 | Tukde | Shards are optional; pick up the ones on the way | 13 | 3 | - |
| w1-6 | Portal ka raasta | Portal pair gets you past a wall | 11 | 0 | - |
| w2-1 | Dusra haath | The copy presses a plate on the far side | 15 | 0 | yes |
| w2-2 | Chhota shard | The copy holds a door; a shard sits off the path | 16 | 1 | yes |
| w2-3 | Ulta darwaza | A door stays open while the copy stands in it | 15 | 0 | yes |
| w2-4 | Ek plate, do darwaze | One plate opens two doors (copy and you) | 22 | 1 | yes |
| w2-5 | Lamba raasta | Long route: plate and door, with a shard above | 18 | 1 | - |
| w2-6 | Akhri kamra | Last apply room: far plate, door, shard | 22 | 1 | - |
| w3-1 | Ulta zameen | Gravity zone flips you upward; shard at the top | 16 | 1 | - |
| w3-2 | Chalta takhta | Ride a moving platform; time the jump | 17 | 0 | - |
| w3-3 | Kaanton par saya | The copy covers a spike so you can walk over it | 14 | 0 | yes |
| w3-4 | Darwaza thaam | The copy holds a door; a shard sits above | 17 | 1 | - |
| w3-5 | Upar chadh ke | Gravity zone again, with a shard on the high side | 12 | 1 | - |
| w3-6 | Dur ki plate | Far plate, spikes and a door, with a shard | 17 | 1 | yes |
| w4-1 | Teen cheez | The copy covers a spike on the way to a plate | 17 | 0 | yes |
| w4-2 | Ulta lift | Moving platform inside a gravity lift | 15 | 0 | - |
| w4-3 | Do kadam, ek plate | Hold a plate with the copy long enough for the door | 16 | 1 | yes |
| w4-4 | Finale: sab ek saath | Finale: plates, doors, spikes, copy and gravity together | 31 | 1 | yes |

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

Loader, title (with terms and privacy footer links), Levels (unlock flow: a level opens when the one before it is done; cards show number, title, stars and best time, or "Not done" or "Locked"; world headers with stars per world and a total on top), gameplay HUD (top bar with pause, undo, restart and shard count), pause overlay (Resume, Restart room, Settings, Levels; Back from Settings returns to the paused room), room end (Level done, World complete or Game complete; time, best, deaths and shards; Next room, Game summary, Play again, Levels), Game complete summary (rooms done, stars, summed best time, Levels and Title), settings (sound, volume, reduced motion, high contrast, jump key, touch buttons side, erase progress with a second tap; a note when storage is blocked), Controls and credits (wraps and scrolls on narrow screens), error screen with a reload button. The room-end step calls the interstitial stub; nothing is shown in this build.

## Controls

- Keyboard: left and right arrows or A and D; up, space or W to jump; R to restart; Z to undo; Esc or P to pause.
- Touch: three buttons, left, right and jump, each 104 by 92 css px, in a bottom strip. Top bar buttons and title and level buttons are at least 44 px tall. Settings hold the jump key choice (Space, W or Up arrow) and a touch-side toggle that flips the left and right buttons. It is a toggle, not a full remap.
- Portrait and landscape: the room scales to fit. Touch buttons sit in a bottom strip.

## Storage

One key, `mirror-rooms-v1`, in localStorage. Every read and write is wrapped in try/catch. Bad data falls back to a clean start. If storage throws, the game still plays and progress lasts for the session only. The settings screen shows a note in that case.

## Sounds

WebAudio tones, generated in code. The audio context is created or resumed on the first tap or key press, never on load. No audio files.

## Size budget

- First load target: under 100 KB. Hard limit: 250 KB. `tests/check.js` measures the real files. Measured now: 69.1 KB (index.html 1.9 KB, scripts 67.2 KB).
- No frameworks, no fonts from outside, no images, no external request.

## Test plan (honest scope)

- Logic tests: physics step, echo recording and replay, plates and doors, portal latch, shard collection, save and load with failing storage.
- Level replay and solver for all levels.
- Smoke test with a fake DOM (no real browser). Shared fake DOM, canvas and storage helper in `tests/fakepage.js`.
- Screen tests with the fake DOM (`tests/screens.test.js`): level cards and locked labels, pause to Settings and back, blocked-storage note, finale route to "Game complete", a mouse click on the title, button heights of at least 44 px on title and level screens, and a soak of all 22 rooms with random input (moves, jumps, undo, restart, pause) that fails on any error screen.
- Size and syntax check.
- Not done: real browser test (headless Chromium does not start in this sandbox), real phone test, the look and feel of the screens and effects by eye, ten outside players. The soak uses random input, not human play.
