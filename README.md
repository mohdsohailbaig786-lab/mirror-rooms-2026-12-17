# Mirror Rooms

Ek chota puzzle-platformer, browser mein chalta hai. Aap rooms mein chalte, koodte aur jump karte hain, aur exit tak pahunchte hain. Ek delayed copy (echo) bhi hai: aapki apni chaal ka 'shaded' copy, jo mirror ki tarah doosri taraf se chalta hai. Ye copy plate dabaata hai, darwaza ko khula rakhta hai aur kaanton ko dhak deta hai. Aapko ye copy apne kaam mein lagana hai.

## Status (sach)

- Levels: 21 shipped, 4 worlds mein: Teach 6, Apply 6, Twist 6, Combine 3 (finale room bhi isi mein hai).
- Target tha 24 levels, 4 worlds mein 6-6-6-6. Ye poora nahi hua. Combine world mein abhi 3 levels hain. Ek level solver ko solvable nahi mila, is liye hata diya gaya. Jo level verify nahi hua, woh ship nahi hua.
- Is round mein add hua: sound (code se bana, WebAudio), ambient music loop, volume, room ka best time aur deaths ka count, echo wale pehle 3 rooms mein ek line ka hint, Controls and credits screen, finale room, aur terms aur privacy mein owner ke liye contact field.
- Real browser aur real phone par test NAHI hua. Headless Chromium is sandbox mein start nahi hota. Sirf fake page par smoke test, logic tests aur solver hue hain.
- Abhi nahi bana: world select par level thumbnails, screen transitions ke fade, pause menu se settings, aur reduced-motion ke liye alag transitions.
- Echo world 2 se shuru hota hai.
- Side remap (touch buttons ko left se right karna) settings mein ek simple toggle hai, poori remap feature nahi.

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
- Phone ya touch: left, right aur jump ke bade buttons (104 x 92 px) screen ke neeche ki strip mein.
- Settings mein sound on/off, volume (1 se 5), reduced motion, high contrast, jump key (Space, W ya Up arrow), touch buttons ki side, aur progress erase karne ka option hai.
- Title screen par "Controls and credits" mein controls aur credits likhe hain.
- Tab chhupne ya window se bahar jaane par game pause hoti hai aur sound band hota hai. Wapas aane par pehle tap ya key se sound chalta hai.
- Portrait aur landscape dono mein room screen ke hisab se chhota bada hota hai.

## Sizes

- First load: 57.3 KB (index.html 1.9 KB + scripts 55.4 KB). Target 100 KB, hard limit 250 KB. `tests/check.js` se measure kiya gaya.
- Koi font, image ya audio file nahi. Sound aur music browser mein code se bante hain (`js/audio.js`).
- Koi external request nahi, koi tracking nahi.

## Levels aur reference routes

Reference route ticks mein hai (1 tick = 0.1 s). Ye solver ka sabse chhota route hai, asli khelne ka time isse lamba hoga. Asli play time measure nahi hua. Room ke end par jo "Time" dikhta hai, woh asli khelne ka time hai, reference nahi.

Teach (duniya 1), 6 levels:

| # | Naam | Route (ticks) | Shards |
|---|------|---------------|--------|
| 1 | Pehla kadam | 15 | 0 |
| 2 | Upar chadho | 15 | 0 |
| 3 | Kaanton | 16 | 0 |
| 4 | Neeche se upar | 15 | 0 |
| 5 | Tukde | 13 | 3 |
| 6 | Darwaza (portal) | 11 | 0 |

Apply (duniya 2), 6 levels, echo ke saath. Pehle teen rooms mein hint hai:

| # | Naam | Route | Shards |
|---|------|-------|--------|
| 1 | Dusra haath (hint) | 15 | 0 |
| 2 | Chhota shard (hint) | 16 | 1 |
| 3 | Ulta darwaza (hint) | 15 | 0 |
| 4 | Ek plate, do darwaze | 22 | 0 |
| 5 | Lamba raasta | 18 | 0 |
| 6 | Akhri kamra | 22 | 0 |

Twist (duniya 3), 6 levels:

| # | Naam | Route | Shards |
|---|------|-------|--------|
| 1 | Ulta zameen (gravity) | 16 | 1 |
| 2 | Chalta takhta (moving platform) | 17 | 0 |
| 3 | Kaanton par saya (echo, spikes) | 14 | 0 |
| 4 | Darwaza thaam (echo, doors) | 16 | 0 |
| 5 | Upar chadh ke (gravity) | 10 | 0 |
| 6 | Dur ki plate (echo, plates, doors, spikes) | 17 | 1 |

Combine (duniya 4), 3 levels:

| # | Naam | Route | Shards |
|---|------|-------|--------|
| 1 | Teen cheez (echo, plates, doors, spikes) | 17 | 0 |
| 2 | Ulta lift (moving platform, gravity) | 15 | 0 |
| 3 | Finale: sab ek saath (plates, doors, spikes, echo) | 31 | 1 |

## Naya level kaise add karein

1. `js/levels.js` mein ek nayi object row likhen. `rows` mein map ke tiles hon, `S` spawn ke liye aur `E` exit ke liye. Optional `h` field mein ek line ka hint likh sakte hain.
2. `node tools/solve-levels.js --only <id>` chalayein, phir sab levels ke liye `node tools/solve-levels.js --write`. Ye shortest winning route dhoondh kar `s` field mein likh deta hai.
3. Agar route na mile to level solvable nahi hai. Level badlein ya hata dein. Jab tak route na mile, level ship nahi karna.
4. `node tests/levels.test.js` aur `node tests/check.js` chalayein. `MIN_LEVELS` ko naye count par set karein.

## Tests: kya hua, kya nahi

- Test hua: physics ke tick, echo ka record aur replay, plate aur darwaza, portal latch, shards, save aur load (storage fail hone par bhi, time aur volume ke saath), sound module (WebAudio ke bina bhi aur fake context ke saath), hint wale rooms, har shipped level ka stored route replay (jeet, koi death nahi, sab shards), aur fake page par poora game chalna (settings, volume row, controls screen).
- Test NAHI hua: real browser mein, real phone par, touch buttons par, asli sound (kaan se), aur bahar ke players ke saath.

## Chalane ke commands

1. Folder mein `index.html` ko browser mein kholen. Koi install nahi chahiye.
2. Tests ke liye Node.js chahiye:
   - `node tests/check.js` (size, syntax aur external request ki jaanch)
   - `node tests/logic.test.js` (physics, portal, plates, save)
   - `node tests/levels.test.js` (har level ka stored route replay hota hai)
   - `node tests/smoke.js` (fake page par game ka chalna)
   - `node tests/features.test.js` (time, volume, sound module, hints, owner fields)
   - `node tools/solve-levels.js` (har level ka route dobara dhoondhta hai)

## Files

- `index.html` game ka entry page
- `js/engine.js` physics, tick function, solver
- `js/levels.js` sab levels ka data
- `js/main.js` screens, input, drawing, stats, hints
- `js/audio.js` sound effects aur ambient music, WebAudio se code mein bane hue
- `js/save.js` localStorage (try/catch ke saath)
- `js/platform.js` SDK aur ad calls, abhi sirf no-op stubs
- `terms.html` aur `privacy.html` starting template hain, legal advice nahi. Contact line par ek OWNER FIELD hai jo owner ko bharna hai (`[OWNER TO FILL: ...]`).
- `docs/DESIGN.md` design doc
- `CHECKLIST.md` pre-submission checklist, sach status ke saath
- `tests/` aur `tools/` upar diye gaye commands

## Agla kaam

- 24 levels tak pahunchna (6-6-6-6). Abhi 21 hain.
- Real browser aur real phone par test, khaas kar touch buttons aur chhoti screen par level select.
- World select par level thumbnails, aur screen transitions.
- Asli play time measure karna.
- Terms aur privacy mein owner ka contact bharna (OWNER FIELD).
- Outside players ka playtest.
- CrazyGames ya Poki par upload se pehle unke current rules check karna. Upload se pehle ek insaan ko terms aur privacy review karni chahiye.
