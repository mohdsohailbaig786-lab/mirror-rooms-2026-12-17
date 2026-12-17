# Mirror Rooms

Ek chota puzzle-platformer game, browser mein chalta hai. Aap rooms mein chalte, koodte aur jump karte hain. Portal se ek room se doosre room mein jaate hain. Agle levels mein aapki apni chaal ka ek delayed copy (echo) bhi aayega, jo plate dabaega, darwaza rokega aur kaanton ko dhak dega.

Status: abhi is build mein Duniya 1 ke 6 levels hain (24 mein se). Baaqi levels par kaam chal raha hai. Echo abhi is build mein nahi hai, woh agli duniya mein aayega.

## Kaise khelein

- Har room mein apne aap ko exit tak pahunchana hai (arch aur star wala tile).
- Kaanton (laal tikon) se bachein. Neeche girna bhi khatam hai, room dobara shuru hota hai.
- Portal ke ek sire par jaane se doosre sire par pahunch jaate hain. Portal se utarne ke baad hi dobara wapas ja sakte hain.
- Shards (cyan heere) optional hain. Sab shards ke saath exit tak jaana star 2 deta hai.
- Star 3 ke liye room ko reference route se 8 ticks ke andar khatam karna hota hai.

## Controls

- Keyboard: left aur right arrow ya A aur D. Jump ke liye up, space ya W. R se room restart. Z se ek qadam wapas (undo). Esc ya P se pause.
- Phone ya touch: left, right aur jump ke teen buttons, har ek kam se kam 48 px.
- Settings mein sound, reduced motion, high contrast aur jump key (Space, W ya Up arrow) badal sakte hain. Button side badalne ka option abhi nahi bana.
- Portrait aur landscape dono mein room screen ke hisab se chhota bada hota hai.

## Kaise chalayein

1. Folder mein `index.html` ko browser mein kholen. Koi install nahi chahiye.
2. Tests ke liye Node.js chahiye. Ye chalayein:
   - `node tests/check.js` (size, syntax aur external request ki jaanch)
   - `node tests/logic.test.js` (physics, portal, plates, save)
   - `node tests/levels.test.js` (har level ka stored route replay hota hai)
   - `node tests/smoke.js` (fake page par game ka chalna)
   - `node tools/solve-levels.js` (har level ka route khud dhoondhta hai)

## Sizes

- First load: 47.1 KB (target 150 KB, hard limit 250 KB), `tests/check.js` se measure kiya gaya.
- Koi font, image ya audio file nahi. Sound browser mein code se banta hai.
- Koi external request nahi, koi tracking nahi.

## Levels

Duniya 1 (Teach), 6 levels:

| # | Naam | Reference route (ticks) | Time (0.1 s per tick) |
|---|------|-------------------------|-----------------------|
| 1 | Pehla kadam | 15 | 1.5 s |
| 2 | Upar chadho | 15 | 1.5 s |
| 3 | Kaanton | 16 | 1.6 s |
| 4 | Neeche se upar | 15 | 1.5 s |
| 5 | Tukde | 13 (3 shards) | 1.3 s |
| 6 | Darwaza | 11 | 1.1 s |

Ye reference time sirf solver ka sabse chhota route hai. Asli khelne ka time (20 se 90 second ka target) abhi measure nahi hua. Agle levels mein rooms lambe honge.

## Naya level kaise add karein

1. `js/levels.js` mein ek nayi object row likhen. `rows` mein map ke tiles hon, `S` spawn ke liye aur `E` exit ke liye.
2. `node tools/solve-levels.js --write` chalayein. Ye sabse chhota winning route dhoondh kar `s` field mein likh deta hai.
3. Agar `FAIL` aaye to level solvable nahi hai. Level badlein. Jab tak route na mile, level ship nahi karna.
4. `node tests/levels.test.js` aur `node tests/check.js` chalayein.

## Abhi tak kya test hua hai, aur kya nahi

- Test hua: physics ka ek tick, portal latch, shards, save aur load (storage fail hone par bhi), har level ka stored route, aur fake page par poora game chalna.
- Test NAHI hua: real browser mein (sandbox mein headless Chromium nahi chalta), real phone par, aur bahar ke players ke saath.

## Agla kaam

- Duniya 2, 3 aur 4 ke 18 levels, echo ke saath.
- Real browser aur real phone par touch test.
- Har level ka khelne ka time measure karna.
- Terms aur privacy pages mein contact ki jagah bharna (abhi placeholder hai).
- CrazyGames aur Poki par upload se pehle unke current rules check karna. Upload se pehle ek insaan ko terms aur privacy review karni chahiye.

## Files

- `index.html` game ka entry page
- `js/engine.js` physics, tick function, solver ke liye state
- `js/levels.js` sab levels ka data
- `js/main.js` screens, input, sound, drawing
- `js/save.js` localStorage (try/catch ke saath)
- `js/platform.js` SDK aur ad calls, abhi sirf no-op stubs
- `terms.html` aur `privacy.html` starting template hain, legal advice nahi
- `docs/DESIGN.md` design doc
- `CHECKLIST.md` 10-point pre-submission checklist, sach status ke saath
- `tests/` aur `tools/` upar diye gaye commands
