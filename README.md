# Mirror Rooms

Ek chota puzzle-platformer, browser mein chalta hai. Aap rooms mein chalte, koodte aur jump karte hain, aur exit tak pahunchte hain. Ek delayed copy (echo) bhi hai: aapki apni chaal ka 'shaded' copy, jo mirror ki tarah doosri taraf se chalta hai. Ye copy plate dabaata hai, darwaza ko khula rakhta hai aur kaanton ko dhak deta hai. Aapko ye copy apne kaam mein lagana hai.

## Status (sach)

- Levels: 19 shipped, 4 worlds mein: Teach 6, Apply 6, Twist 5, Combine 2.
- Target tha 24 levels, 4 worlds mein 6-6-6-6. Ye poora nahi hua. Ek level (Lift aur darwaza) solver ko solvable nahi mila, is liye hata diya gaya. Combine world mein sirf 2 levels hain aur finale room abhi nahi bana. Ye shortfall ek jaan-boojh kar liya gaya faisla hai: jo level verify nahi hua, woh ship nahi hua.
- Echo world 2 se shuru hota hai.
- Side remap (touch buttons ko left se right karna) settings mein hai, lekin ye ek simple toggle hai, poori remap feature nahi.
- Real browser aur real phone par test NAHI hua. Sirf fake page par smoke test aur logic tests hue hain.

## Kaise khelein

- Har room mein exit (arch aur star wala tile) tak pahunchna hai.
- Kaanton (laal tikon) se bachein. Girna bhi khatam hai, room turant dobara shuru hota hai.
- Portal ke ek sire par jaane se doosre sire par pahunch jaate hain. Portal se utarne ke baad hi wapas ja sakte hain.
- Plate (letter wala pad) dabane par us letter ka darwaza khulta hai, jab tak koi us plate par ya darwaze par khada ho.
- Shards (cyan heere) optional hain. Sab shards ke saath exit tak jaana star 2 deta hai.
- Star 3 ke liye room ko reference route se 8 ticks ke andar khatam karna hota hai.
- Progress aur settings sirf aapke browser mein save hote hain.

## Controls

- Keyboard: left aur right arrow ya A aur D. Jump ke liye up arrow, space ya W. R se room restart. Z se ek qadam wapas (undo). Esc ya P se pause.
- Phone ya touch: left, right aur jump ke buttons, kam se kam 48 px.
- Settings mein sound, reduced motion, high contrast, jump key (Space, W ya Up arrow), touch buttons ki side, aur progress erase karne ka option hai.
- Portrait aur landscape dono mein room screen ke hisab se chhota bada hota hai.

## Sizes

- First load: 50.3 KB (index.html 1.9 KB + scripts 48.5 KB). Target 150 KB, hard limit 250 KB. `tests/check.js` se measure kiya gaya.
- Koi font, image ya audio file nahi. Sound browser mein code se banta hai.
- Koi external request nahi, koi tracking nahi.

## Levels aur reference routes

Reference route ticks mein hai (1 tick = 0.1 s). Ye solver ka sabse chhota route hai, asli khelne ka time isse lamba hoga. Asli play time measure nahi hua.

Teach (duniya 1), 6 levels, total 85 ticks:

| # | Naam | Route (ticks) | Shards |
|---|------|---------------|--------|
| 1 | Pehla kadam | 15 | 0 |
| 2 | Upar chadho | 15 | 0 |
| 3 | Kaanton | 16 | 0 |
| 4 | Neeche se upar | 15 | 0 |
| 5 | Tukde | 13 | 3 |
| 6 | Darwaza (portal) | 11 | 0 |

Apply (duniya 2), 6 levels, echo ke saath:

| # | Naam | Route | Shards |
|---|------|-------|--------|
| 1 | Dusra haath | 15 | 0 |
| 2 | Chhota shard | 16 | 1 |
| 3 | Ulta darwaza | 15 | 0 |
| 4 | Ek plate, do darwaze | 22 | 0 |
| 5 | Lamba raasta | 18 | 0 |
| 6 | Akhri kamra | 22 | 0 |

Twist (duniya 3), 5 levels:

| # | Naam | Route | Shards |
|---|------|-------|--------|
| 1 | Ulta zameen (gravity zone) | 16 | 1 |
| 2 | Chalta takhta (moving platform) | 17 | 0 |
| 3 | Kaanton par saya (echo spike cover) | 14 | 0 |
| 4 | Darwaza thaam (echo darwaza hold) | 16 | 0 |
| 5 | Upar chadh ke (gravity wall) | 10 | 0 |

Combine (duniya 4), 2 levels:

| # | Naam | Route | Shards |
|---|------|-------|--------|
| 1 | Teen cheez (plate, darwaza, kaanta, echo) | 17 | 0 |
| 2 | Ulta lift (gravity corridor, moving platform) | 15 | 0 |

## Naya level kaise add karein

1. `js/levels.js` mein ek nayi object row likhen. `rows` mein map ke tiles hon, `S` spawn ke liye aur `E` exit ke liye.
2. `node tools/solve-levels.js --only <id>` chalayein, phir sab levels ke liye `node tools/solve-levels.js --write`. Ye shortest winning route dhoondh kar `s` field mein likh deta hai.
3. Agar route na mile to level solvable nahi hai. Level badlein ya hata dein. Jab tak route na mile, level ship nahi karna.
4. `node tests/levels.test.js` aur `node tests/check.js` chalayein.

## Tests: kya hua, kya nahi

- Test hua: physics ke tick, echo ka record aur replay, plate aur darwaza, portal latch, shards, save aur load (storage fail hone par bhi), har shipped level ka stored route replay (jeet, koi death nahi, sab shards), aur fake page par poora game chalna.
- Test NAHI hua: real browser mein, real phone par, touch buttons par, aur bahar ke players ke saath.

## Chalane ke commands

1. Folder mein `index.html` ko browser mein kholen. Koi install nahi chahiye.
2. Tests ke liye Node.js chahiye:
   - `node tests/check.js` (size, syntax aur external request ki jaanch)
   - `node tests/logic.test.js` (physics, portal, plates, save)
   - `node tests/levels.test.js` (har level ka stored route replay hota hai)
   - `node tests/smoke.js` (fake page par game ka chalna)
   - `node tools/solve-levels.js` (har level ka route dobara dhoondhta hai)

## Files

- `index.html` game ka entry page
- `js/engine.js` physics, tick function, solver
- `js/levels.js` sab levels ka data
- `js/main.js` screens, input, sound, drawing
- `js/save.js` localStorage (try/catch ke saath)
- `js/platform.js` SDK aur ad calls, abhi sirf no-op stubs
- `terms.html` aur `privacy.html` starting template hain, legal advice nahi. Contact ki jagah abhi placeholder hai.
- `docs/DESIGN.md` design doc
- `CHECKLIST.md` pre-submission checklist, sach status ke saath
- `tests/` aur `tools/` upar diye gaye commands

## Agla kaam

- 24 levels tak pahunchna (6-6-6-6), aur finale room.
- Real browser aur real phone par test, khaas kar touch buttons aur chhoti screen par level select.
- Asli play time measure karna.
- Terms aur privacy mein contact bharna.
- Outside players ka playtest.
- CrazyGames ya Poki par upload se pehle unke current rules check karna. Upload se pehle ek insaan ko terms aur privacy review karni chahiye.
