# Pre-submission checklist: Mirror Rooms

Based on the ten-point pre-submission checklist (research 15944, section 13b).
Statuses: **Pass** (checked and it holds), **Partly verified** (checked in code or in the test harness, not on a real device or browser), **Not verified** (not checked yet), **Not applicable** (does not apply to this build).

Important: headless Chromium does not start in the build sandbox, so no real-browser or real-phone test has been run. Nothing below claims a real-browser or real-phone result. The tests are Node scripts with a fake DOM and a fake audio context.

## Ten-point list

| # | Item | Status | Evidence / note |
|---|------|--------|-----------------|
| 1 | Build under 20 MB, one folder, no external requests, first screen within 10 s on a mid phone with a slow connection | Partly verified | Folder is one set of plain files. First load is 57.3 KB (target 100 KB, hard limit 250 KB), measured by `tests/check.js`. No external requests, checked by a scan. Load time on a slow phone is **not measured**. |
| 2 | First tap starts the game and the audio. gameplayStart fires on the first input, not on load | Partly verified | Audio context is created or resumed only on the first pointer or key event (`unlockAudio` in `js/main.js`, `js/audio.js`). gameplayStart is called on the first real input in a room. The audio module is tested with a fake context. Not tested in a browser. |
| 3 | First 10 seconds teach the mirror by play, with no text block | Partly verified | Room screens have no text in world 1. World 1 teaches walking, jumping, spikes, one-way floors, shards and the portal. The echo is first used in world 2 (level 1 on). The first three echo rooms show a one-line hint. Not tested with players. |
| 4 | Works in portrait and landscape, buttons clear of notches and overlays | Partly verified | Layout scales the room to fit. Touch strip sits at the bottom and is 120 css px tall. Left, right and jump buttons are 104 by 92 css px, and the top bar buttons are 44 px. Canvas uses `viewport-fit=cover`. Only one landscape size was run in the smoke test. Not tested on a real phone. |
| 5 | Two lanes or worlds differ in shape or icon, not colour alone | Partly verified | Tiles use shape plus colour: plates are lowercase letter pads, doors are uppercase bars, portals are rings, gravity zones have arrows, shards are diamonds, exit is an arch with a star. World cards have no separate icon yet. |
| 6 | Pause and menu call gameplayStop. No SDK event during an ad. Audio muted during ads | Partly verified | Pause, level end and leaving a room call gameplayStop (a no-op stub). Pausing on tab hide and window blur also mutes the audio (`MRAudio.hide`). There are no ads in this build, so the ad-time rules do not apply yet. |
| 7 | Rewarded button optional, standard continue button equal or larger | Not applicable | No rewarded break in this build. The rewarded hook is a stub that resolves false. |
| 8 | All text in English, fonts bundled, no clone, nothing aimed at kids, PEGI-12 safe | Partly verified | All UI text is English. Fonts: system font stack only, so there is no font file to bundle. No clone of another game was used. Content rating is self-assessed, not reviewed. |
| 9 | localStorage in try/catch, the game still plays if it fails | Pass | Every read and write is guarded (`js/save.js`). Logic tests load and save with throwing storage, and the smoke test plays with storage blocked. Saved times and volume are also checked by `tests/features.test.js`. |
| 10 | Ten people outside your family played it, first 30 s watched, top quit point fixed, build number logged | Not verified | Not done. No outside players yet. |

## Extra checks for this build

| Item | Status | Evidence / note |
|------|--------|-----------------|
| Every shipped level has a stored route that wins, does not die and collects every shard | Pass for the 21 shipped levels | `tests/levels.test.js` replays each stored route in the same engine (21 shipped, 24 checks, 0 failed). Routes were found by exhaustive search with `tools/solve-levels.js`. The last run re-solved w4-3 (the finale) at 31 ticks. |
| Levels: 24 in 4 worlds (6 each) | Not met | 21 shipped: Teach 6, Apply 6, Twist 6, Combine 3. Combine has the finale room (w4-3) but is one room short of 6. One candidate was dropped after the search found no route. The test floor is 21. |
| Stars: 2 for all shards, 3 for at most route length plus 8 ticks | Partly verified | Rule is in `E.stars` in `js/engine.js`. The level replay test checks the route wins, does not die and takes every shard. It does not check the star values. |
| Play time 20 to 90 s per level | Not met, not measured | Reference routes are 10 to 31 ticks, that is 1.0 to 3.1 s. Real play time with exploration is not measured. Not claimed as met. |
| Restart under 1 s | Partly verified | Restart resets the state in one call. Not timed in a browser. |
| Solver state cap reached on any level | Pass so far | Cap is 1,500,000 states. The last run (w4-3) used 56,529 states. Earlier full runs also stayed below the cap. No level hit the cap. |
| Level select unlock flow | Partly verified | Unlock rule (a level opens when the one before it has at least 1 star) is tested in `tests/logic.test.js`. The select screen is not run in a browser. |
| Level select on narrow screens (tile about 46 px at 360 px width, worlds of 6, 6, 6 and 3 levels) | Not verified | Layout was not checked in a browser or on a phone. |
| Fixed timestep, named constants for coyote time and jump buffer | Pass | `js/engine.js` (`C`) holds the constants. Render at 60 Hz, logic at 10 ticks per second. |
| Saved room times, best time and deaths | Partly verified | Times are stored per room with sanitising (`tests/features.test.js`). The end-of-room screen shows them. Not seen in a browser. |
| Volume and sound on or off | Partly verified | Five volume steps and an on/off switch are saved. Tones are generated in code. The sound module is tested with a fake audio context. Heard on a real device: not tested. |
| Controls and credits screen | Partly verified | Opens from the title in the smoke test. Text checked by reading, not by a player. |
| Owner contact field in terms and privacy | Partly verified | Both pages have a marked `[OWNER TO FILL: ...]` contact line (`tests/features.test.js`). The owner still has to fill it in before any upload. |
| Real browser test | Not verified | Headless Chromium does not start in the build sandbox. |
| Real phone test (portrait and landscape, touch) | Not verified | No device available. |
| Terms and privacy pages present and linked from the start screen | Partly verified | `terms.html` and `privacy.html` are linked from the footer of `index.html`. Both are dated 2026-12-17 and match the stored data (progress, settings, erase option). Both are a starting template and not legal advice. The contact line is still an owner field. |

## Still open before publishing

- Real browser and real phone test, including touch buttons in portrait and the level select on a narrow screen.
- Measure first-screen time on a throttled connection.
- Reach 24 levels in 4 worlds (one more Combine room is needed), and make rooms long enough for a 20 to 90 s play time.
- Fill the contact field on the terms and privacy pages (owner).
- World select thumbnails, level-select transitions with reduced motion, and settings reachable from the pause menu. These are not built.
- Full touch-target audit beyond the bottom strip.
- Outside playtest (item 10).
- Decide the publishing target (CrazyGames, Poki or both) and check their current rules before upload. A person should review the terms and privacy pages first.
