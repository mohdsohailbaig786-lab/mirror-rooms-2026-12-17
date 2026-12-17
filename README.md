# Mirror Rooms

Ek chota puzzle-platformer, browser mein chalta hai. Aap rooms mein chalte, koodte aur jump karte hain, aur exit tak pahunchte hain. Ek delayed copy (echo) bhi hai: aapki apni chaal ka 'shaded' copy, jo mirror ki tarah doosri taraf se chalta hai. Ye copy plate dabaata hai, darwaza ko khula rakhta hai aur kaanton ko dhak deta hai. Aapko ye copy apne kaam mein lagana hai.

## Status (sach)

- Levels: 22 shipped, 4 worlds mein: Teach 6, Apply 6, Twist 6, Combine 4 (finale room bhi isi mein hai).
- Target tha 24 levels, 4 worlds mein 6-6-6-6. Ye poora nahi hua. Combine world mein abhi 4 levels hain. Ek level solver ko solvable nahi mila, is liye hata diya gaya. Jo level verify nahi hua, woh ship nahi hua.
- Pehle add hua: sound (code se bana, WebAudio), ambient music loop, volume, room ka best time aur deaths ka count, echo wale pehle 3 rooms mein ek line ka hint, Controls and credits screen, finale room, aur terms aur privacy mein owner ke liye contact field.
- Is round mein screens aur feel badle: pause menu mein Settings aur Levels, level cards par number, stars, best time ya "Not done", aur "Locked" label, world ke header, room khatam hone par stats (time, best, deaths, shards), "Game complete" screen, aur About screen jo chhote screen par wrap aur scroll hota hai. Feel mein death par shake aur flash, landing par squash aur dust, shard par burst, echo ka trail, pehle 2.2 s ka title card, aur hint ka banner hai. Reduced motion on ho to shake, flash aur fade band ho jaate hain.
- Real browser aur real phone par test NAHI hua. Headless Chromium is sandbox mein start nahi hota. Sirf fake page par smoke, screen aur logic tests, aur solver hue hain.
- Abhi nahi bana: level thumbnails (cards par sirf number aur stars hain, picture nahi), aur world select ka alag screen.
- Echo world 2 se shuru hota hai.
- Touch buttons ki side ka toggle settings mein hai, poori remap feature nahi.

## Kaise khelein

- Har room mein exit (arch aur star wala tile) tak pahunchna hai.
- Kaanton (laal tikon) se bachein. Girne par bhi room turant dobara shuru hota hai. Har death count hota hai.
- Portal ke ek sire par jaane se doosre sire par pahunch jaate hain. Portal se utarne ke baad hi wapas ja sakte hain.
- Plate (letter wala pad) dabane par us letter ka darwaza khulta hai, jab tak koi us plate par ya darwaze par khada ho.
- Shards (cyan heere) optional hain. Sab shards ke saath exit tak jaana star 2 deta hai.
- Star 3 ke liye room ko reference route se 8 ticks ke andar khatam karna hota hai.
- Room khatam hone par time, best time, deaths aur shards dikhte hain.
- Progress, best time aur settings sirf aapke browser mein save hote hain.

## Controls

- Keyboard: left aur right arrow ya A aur D. Jump ke liye up arrow ya Space (settings mein W bhi chun sakte hain). R se room restart. Z se ek qadam wapas (undo). Esc ya P se pause.
- Pause menu mein Resume, Restart room, Settings aur Levels hain. Settings se wapas aane par wahi room khula milta hai.
- Phone ya touch: left, right aur jump ke bade buttons (104 x 92 px) screen ke neeche ki strip mein.
- Settings mein sound on/off, volume (1 se 5), reduced motion, high contrast, jump key (Space, W ya Up arrow), touch buttons ki side, aur progress erase karne ka option hai (do baar tap karna padta hai). Browser storage band ho to settings mein ek note aata hai ki progress sirf is session tak rahega.
- Title screen par "Controls and credits" mein controls aur credits likhe hain.
- Tab chhupne ya window se bahar jaane par game pause hoti hai aur sound band hota hai. Wapas aane par pehle tap ya key se sound chalta hai.
- Portrait aur landscape dono mein room screen ke hisab se chhota bada hota hai.

## Sizes

- First load: 69.1 KB (index.html 1.9 KB + scripts 67.2 KB). Target 100 KB, hard limit 250 KB. `tests/check.js` se measure kiya gaya.
- Koi font, image ya audio file nahi. Sound aur music browser mein code se bante hain (`js/audio.js`).
- Koi external request nahi, koi tracking nahi.

## Levels aur reference routes

Reference route ticks mein hai (1 tick = 0.1 s). Ye solver ka sabse chhota route hai, asli khelne ka time isse lamba hoga. Asli play time measure nahi hua. Room ke end par jo "Time" dikhta hai, woh asli khelne ka time hai, reference nahi.

Teach (duniya 1), 6 levels. Apply (duniya 2), 6 levels. Twist (duniya 3), 6 levels. Combine (duniya 4), 4 levels. Table ka data `js/levels.js` se bana hai, aur har route `tools/solve-levels.js` se mila hai.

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

## Naya level kaise add karein

1. `js/levels.js` mein ek nayi object row likhen. `rows` mein map ke tiles hon, `S` spawn ke liye aur `E` exit ke liye. Optional `h` field mein ek line ka hint likh sakte hain.
2. `node tools/solve-levels.js --only <id>` chalayein, phir sab levels ke liye `node tools/solve-levels.js --write`. Ye shortest winning route dhoondh kar `s` field mein likh deta hai.
3. Agar route na mile to level solvable nahi hai. Level badlein ya hata dein. Jab tak route na mile, level ship nahi karna.
4. `node tests/levels.test.js` aur `node tests/check.js` chalayein. `MIN_LEVELS` ko naye count par set karein.

## Tests: kya hua, kya nahi

- Test hua: physics ke tick, echo ka record aur replay, plate aur darwaza, portal latch, shards, save aur load (storage fail hone par bhi, time aur volume ke saath), sound module (WebAudio ke bina bhi aur fake context ke saath), hint wale rooms, har shipped level ka stored route replay (jeet, koi death nahi, sab shards), aur fake page par poora game chalna. Screen tests (`tests/screens.test.js`) mein ye sab hai: level cards par "Locked", "Not done" aur world ka header; pause se Settings aur wapas; blocked storage ka note; finale room ka route aur "Game complete" screen; mouse click; title aur level buttons ki height 44 px se upar; aur sab 22 rooms par random input (moves, jump, undo, restart, pause) ka soak, jisme koi error screen nahi aana chahiye.
- Test NAHI hua: real browser mein, real phone par, touch buttons par, asli screen layout par, shake aur fade ka asli feel, asli sound (kaan se), aur bahar ke players ke saath. Soak test random input se hai, insaani khel nahi.

## Chalane ke commands

1. Folder mein `index.html` ko browser mein kholen. Koi install nahi chahiye.
2. Tests ke liye Node.js chahiye:
   - `node tests/check.js` (size, syntax aur external request ki jaanch)
   - `node tests/logic.test.js` (physics, portal, plates, save)
   - `node tests/levels.test.js` (har level ka stored route replay hota hai)
   - `node tests/smoke.js` (fake page par game ka chalna)
   - `node tests/features.test.js` (time, volume, sound module, hints, owner fields)
   - `node tests/screens.test.js` (level cards, pause, blocked storage, finale, click, button size, soak)
   - `node tools/solve-levels.js` (har level ka route dobara dhoondhta hai)

## Files

- `index.html` game ka entry page
- `js/engine.js` physics, tick function, solver
- `js/levels.js` sab levels ka data
- `js/main.js` screens, input, drawing, feel, stats, hints
- `js/audio.js` sound effects aur ambient music, WebAudio se code mein bane hue
- `js/save.js` localStorage (try/catch ke saath)
- `js/platform.js` SDK aur ad calls, abhi sirf no-op stubs
- `terms.html` aur `privacy.html` starting template hain, legal advice nahi. Contact line par ek OWNER FIELD hai jo owner ko bharna hai (`[OWNER TO FILL: ...]`).
- `docs/DESIGN.md` design doc
- `CHECKLIST.md` pre-submission checklist, sach status ke saath
- `tests/fakepage.js` fake DOM, canvas aur storage helper jo smoke aur screen tests use karte hain
- `tests/` aur `tools/` upar diye gaye commands

## Agla kaam

- 24 levels tak pahunchna (6-6-6-6). Abhi 22 hain, Combine world mein do aur chahiye.
- Real browser aur real phone par test, khaas kar touch buttons aur chhoti screen par level select.
- Level thumbnails, aur touch buttons ki poori side remap.
- Asli play time measure karna.
- Terms aur privacy mein owner ka contact bharna (OWNER FIELD).
- Outside players ka playtest.
- CrazyGames ya Poki par upload se pehle unke current rules check karna. Upload se pehle ek insaan ko terms aur privacy review karni chahiye.
