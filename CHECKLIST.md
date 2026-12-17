# Pre-submission checklist: Mirror Rooms

Based on the ten-point pre-submission checklist (research 15944, section 13b).
Statuses: **Pass** (checked and it holds), **Partly verified** (checked in code or in the test harness, not on a real device), **Not verified** (not checked yet), **Not applicable** (does not apply to this build).

Important: headless Chromium does not start in the build sandbox, so no real-browser or real-phone test has been run. Nothing below claims a real-browser or real-phone result.

| # | Item | Status | Evidence / note |
|---|------|--------|-----------------|
| 1 | Build under 20 MB, one folder, no external requests, first screen within 10 s on a mid phone with a slow connection | Partly verified | Folder is one set of plain files. First load is 47.1 KB (target 150 KB, hard limit 250 KB), checked by `tests/check.js`. No external requests, checked by a scan. Load time on a slow phone is **not measured**. |
| 2 | First tap starts the game and the audio. gameplayStart fires on the first input, not on load | Partly verified | Audio context is created only on the first pointer or key event (`js/main.js`, `unlockAudio`). gameplayStart is called on the first real input in a room. Not tested in a browser. |
| 3 | First 10 seconds teach the mirror by play, with no text block | Partly verified | Room screens have no text. Level 1 teaches walking and the exit. Level 6 (Darwaza) teaches the portal pair. The echo is NOT in world 1 yet: all six world 1 levels have echo delay 0. The echo is planned for world 2, so the mirror is not yet taught by play in this build. Not tested with players. |
| 4 | Works in portrait and landscape, buttons clear of notches and overlays | Partly verified | Layout scales the room to fit. Touch strip sits at the bottom and is 48 px or taller. Canvas uses `viewport-fit=cover`. Only one landscape size was run in the smoke test. Not tested on a real phone. |
| 5 | Two lanes or worlds differ in shape or icon, not colour alone | Partly verified | Tiles use shape plus colour: plates are lowercase letter pads, doors are uppercase bars, portals are a ring and a ring with a dot, gravity zones have arrows, shards are diamonds, exit is an arch with a star. World cards have no separate icon yet. |
| 6 | Pause and menu call gameplayStop. No SDK event during an ad. Audio muted during ads | Partly verified | Pause, level end and leaving a room call gameplayStop (a no-op stub). There are no ads in this build, so the ad-time rules do not apply yet. |
| 7 | Rewarded button optional, standard continue button equal or larger | Not applicable | No rewarded break in this build. The rewarded hook is a stub that resolves false. |
| 8 | All text in English, fonts bundled, no clone, nothing aimed at kids, PEGI-12 safe | Partly verified | All UI text is English. Fonts: system font stack only, so there is no font file to bundle. No clone of another game was used. Content rating is self-assessed, not reviewed. |
| 9 | localStorage in try/catch, the game still plays if it fails | Pass | Every read and write is guarded (`js/save.js`). Logic tests load and save with throwing storage, and the smoke test plays a full room with storage blocked. |
| 10 | Ten people outside your family played it, first 30 s watched, top quit point fixed, build number logged | Not verified | Not done. No outside players yet. |

## Extra checks for this build

| Item | Status | Evidence / note |
|------|--------|-----------------|
| Every shipped level has a stored route that wins, does not die and collects every shard | Pass for the levels shipped so far | `tests/levels.test.js` replays each route. Routes were found by BFS with `tools/solve-levels.js`. |
| Levels: 24 in 4 worlds | Not yet | Only world 1 (6 levels) is in this build. The test asserts at least 6 and will be raised to 24. |
| Play time 20 to 90 s per level | Not met for world 1 | Reference routes in world 1 are 1.1 to 1.6 s. Estimated play time with exploration is not measured. Later rooms must be longer. This is not claimed as met. |
| Restart under 1 s | Partly verified | Restart resets the state in one call. Not timed in a browser. |
| Solver state cap reached on any level | Pass for the levels shipped so far | Largest search so far is 306 states. |
| Level select unlock flow | Partly verified | Unlock rule is tested in `tests/logic.test.js`. Screen not run in a browser. |
| Fixed timestep, named constants for coyote time and jump buffer | Pass | `js/engine.js` (`C`) holds the constants. Step rate is 60 Hz, logic is 10 ticks per second. |
| Real browser test | Not verified | Headless Chromium does not start in the build sandbox. |
| Real phone test (portrait and landscape, touch) | Not verified | No device available. |
| Terms and privacy pages present and linked from the start screen | Pass | `terms.html` and `privacy.html`, linked from the footer of `index.html`. Both are a starting template and not legal advice. |

## Still open before publishing

- Real browser and real phone test, including touch buttons in portrait.
- Measure first-screen time on a throttled connection.
- Add the remaining 18 levels in worlds 2 to 4 and make rooms longer so each has a 20 to 90 s estimate.
- Fill the contact placeholder on the terms and privacy pages.
- Outside playtest (item 10).
- Decide the publishing target (CrazyGames, Poki or both) and check their current rules before upload.
