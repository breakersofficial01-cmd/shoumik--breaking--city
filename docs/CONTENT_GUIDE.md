# Content Guide — lessons, questions, posters, missions

This explains, in plain words, how game content is stored and updated.
Game code never reads these files directly; everything goes through
`src/content/ContentService.js`, so the storage can change (JSON → Google Sheet) without
touching gameplay code.

## 0. The Google Sheet (Update 9) — the easiest way
Everything below can now be edited in the shared sheet **Breaking City — Game Data**
(https://docs.google.com/spreadsheets/d/1fIEDXo3xX3RwOJR04mcujVnXGp9Iw8fmHygVqw6Q0lE/edit) once it
is connected (`tools/sheets/README.md`, 5 minutes, once).
- **Products**: `product_id | kind | name_en | name_bn | price | image_url | model_url | description | active | notes | heal`.
  Roadmap 2 S4: kind `drink` and the `heal` column (food / drink only) are for the hotel menu.
  kind = vehicles, weapons, outfits, food, homes, health (Roadmap 2: also fare, boats and — S9 —
  helicopters: ids skybird, rescue, executive; rows in `tools/sheets/products-roadmap2-s9.csv`). Only ids the game knows work (the rows
  already there). `model_url` is noted for Claude (3D models need a code step).
- **Classes**: `class_id | institute | subject | chapter | title | youtube_link | thumbnail_url | description | reward_per_correct | language | active | notes`.
  institute = `breaking-school` or `breaking-biology`. One row = one class on the landing page.
- **Questions**: `class_id | topic | question_id | question | option_a | option_b | option_c | option_d | answer | explanation | active`.
  Bangla text; answer = A/B/C/D; at least 3 questions per class (a Lesson Check asks 3).
- **Players**: written by the game — do not edit by hand.
Players get changes on their next online launch (cached for `data/sheet.json → refreshMinutes`).
Bad rows are skipped (see `?admin=1`), never crash the game.

## 1. Lessons and questions

**Language:** write questions, options and explanations in **Bangla**. The game shows them in
the Bangla font (Li Ador Noirrit, set in `data/ui.json`). Scientific terms can keep the
English word in brackets, e.g. "তন্তুময় তরুণাস্থি (ফাইব্রোকার্টিলেজ)".

### Now: `data/lessons.json`
One lesson = one YouTube class + its questions. See the sample lesson
`bio-bone-cartilage-01` in that file.

Fields per lesson: `id` (unique, never change once live), `institute`
(`breaking-school` or `breaking-biology`), `subject`, `chapter`, `title`, `youtubeUrl`,
`rewardPerCorrect` (Taka), `active` (true/false), `questions`.

Fields per question: `id`, `question`, `options` (A, B, C, D), `answer` (one letter),
`explanation` (shown after answering).

How the game uses them (Session 5, Class Mode):
- A lesson shows only at its institute's entrance and only while `active` is true.
- **Lesson Check:** each try picks `questionsPerAttempt` (3) random questions, shuffles the
  options, `timePerQuestionSec` (30) each. Every question pays `rewardPerCorrect` **once per
  player** — a retry only pays for questions not yet answered right. `maxAttempts` (2) tries
  per lesson; a try counts as soon as it starts. **Never change a question `id` once live**
  (paid questions are stored by id). Write at least 3 questions per lesson; more is better —
  the extra ones make each try different and feed Quiz Class.
- **Quiz Class** uses every question of the institute's active lessons. Money: `data/economy.json
  → quizClass`.
- Enroll button: `data/links.json → enrollBreakingSchool` / `enrollBreakingBiology` (empty = "coming soon").
- Check what loaded: open the game with `?admin=1` and tap the red **অ্যাডমিন** button — it
  lists lessons and questions per institute, the source, and every skipped row with the reason.

### Later: Google Sheet (to be connected with Claude Opus)
Make one Google Sheet with **two tabs**:

**Tab "Lessons"**

| lesson_id | institute | subject | chapter | title | youtube_link | reward_per_correct | active |
|---|---|---|---|---|---|---|---|
| bio-bone-cartilage-01 | breaking-biology | Biology | Bone and Cartilage | Bone and Cartilage — Class 1 | https://youtu.be/n9wUkCiCyD8 | 150 | TRUE |

**Tab "Questions"**

| lesson_id | question_id | question | option_a | option_b | option_c | option_d | answer | explanation |
|---|---|---|---|---|---|---|---|---|
| bio-bone-cartilage-01 | q1 | Which type of cartilage forms the intervertebral discs? | Hyaline cartilage | Elastic cartilage | Fibrocartilage | Calcified cartilage | C | ... |

Rules:
- `lesson_id` in Questions must match a row in Lessons — that's how a question is attached
  to a lecture. Any number of questions per lesson; the game picks 3 at random each attempt
  (setting in `defaults`).
- `answer` is just the letter A/B/C/D.
- Set `active` to FALSE to hide a lesson without deleting it.

To connect: in Google Sheets, File → Share → Publish to web → choose each tab → CSV → copy the
two links. Then ask Claude Opus: *"Connect lessons to the Google Sheet. Lessons CSV: … Questions
CSV: …"*. Opus puts the links into `data/lessons.json → source.googleSheet` and sets
`source.type` to `googleSheet`. The game then loads the sheet at start (cached, refreshes every
hour) and falls back to the JSON file when offline.

Note: a published sheet is readable by anyone who finds the link, so answers are not secret.
Fine for in-game money; before real prizes, move questions to a private server.

### How the answer is judged
The game compares the letter the player tapped with `answer`. Options are shuffled on screen,
but the game tracks which letter each button is, so shuffling never breaks checking.
Correct → green + Taka added. Wrong → red + the right answer and explanation shown.
Each lesson pays once per player; `maxAttempts` limits retries.

## 2. Posters — `data/posters.json` and `/posters/`
Step-by-step guide with picture sizes: **`posters/README.md`**.

Each row: `id`, `image` (file in `posters/`), `shape` (`wide` 2:1, `16:9`, `tall` 2:3), `link`
(opens in a new tab when tapped; may be empty), `startDate` / `endDate` (`YYYY-MM-DD`, both days
included, empty = no limit), `districts` (`"all"` or a list of district ids), `weight`, `active`.
Posters only appear in slots of their own shape; empty slots show the default poster of that
shape (`settings.defaults`). Bad rows are skipped and logged.

`cities` (Roadmap 3): `"all"` = the poster shows in every city, or a list of city ids =
only there. City ids: `breaking` (Breaking City), `city2` (Shoumik City), `city3` (White
Mountain City).

### 2a. Posters from the Google Sheet (Roadmap 3 C7)
You can manage posters from the game's Google Sheet instead of editing `data/posters.json`.

**One-time setup (5 minutes):**
1. In the Google Sheet "Breaking City — Game Data", add a new tab and name it exactly **Posters**.
2. Put these column names in the first row (any order):
   `id, image, shape, link, start_date, end_date, districts, cities, weight, active`
   (A ready example is in `tools/sheets/posters-sample.csv` — File → Import → Upload it.)
3. Open Extensions → Apps Script, paste the new `tools/sheets/Code.gs` over the old one, then
   Deploy → Manage deployments → ✏️ Edit → Version: **New version** → Deploy. The web-app link
   stays the same, so nothing else changes.

**One row = one poster:**
| column | what to write | example |
|---|---|---|
| id | a short unique name, no spaces | `biology-winter-batch` |
| image | the picture file in the `posters/` folder | `posters/breaking-biology-tall.jpg` |
| shape | `wide`, `16:9` or `tall` | `tall` |
| link | where a tap goes (or empty) | `https://youtu.be/...` |
| start_date / end_date | `2026-12-31` style dates, empty = no limit | `2026-12-01` |
| districts | `all`, or district ids with commas | `all` |
| **cities** | **`all`** = every city, or city ids with commas | `city2, city3` |
| weight | bigger = shown more often (1–5) | `2` |
| active | `TRUE` or `FALSE` (FALSE hides it) | `TRUE` |

**The `cities` column in simple words:** write `all` to show the poster in all three cities.
Write `breaking` to show it only in Breaking City, `city2` only in Shoumik City, `city3` only in
White Mountain City, or several with commas: `breaking, city3`. Capital letters and extra
spaces are fine. An empty `cities` cell counts as `all`.

**Good to know:**
- When the Posters tab has at least one good row, the game uses the tab and ignores the
  posters in `data/posters.json`. Without the tab (or with no internet) the file is used.
- Rows with a mistake (unknown shape, a wrong date, a `cities` cell with only commas) are skipped;
  the other rows still work. Open the game with `?debug=1` to see why a row was skipped.
- Changes show up within about 30 minutes (`data/sheet.json → refreshMinutes`), or at once
  after reopening the game.
- The picture itself must still be uploaded to the `posters/` folder of the website
  (`posters/README.md` has the sizes).

## 2b. Reward codes — `data/rewards.json` (Session 7)
Codes players unlock by finishing lessons (shown in Shoumik's profile card with a Copy button).
Each row: `id` (unique), `lessonsRequired` (whole number ≥ 1 — a lesson counts once one of its
questions was answered right), `code` (the text they copy, e.g. a course coupon), `title` and `note`
(`{ "en": "…", "bn": "…" }`), `link` (optional: where to use the code, opens in a new tab),
`active`, `startDate` / `endDate` (`YYYY-MM-DD`, empty = no limit). Bad rows are skipped and logged.
**The three codes in the file are samples — replace them with real ones.** Loaded through the
Content Service, so it can become a Google Sheet tab "Rewards" with the same columns later.

## 2c. Radio, shop signs, sounds and the profile card (Session 7)
- **Radio** — `data/radio.json`: station names, style (`pop`, `folk`, `synth`), tempo, DJ lines
  (`en` + `bn`). **Real songs (easiest):** copy the `.mp3` into `audio/radio/` and add a line to the
  `breakingFm` station's `songs`: `{ "file": "track1.mp3", "title": "Song name", "credit": "Artist – CC BY 4.0" }`.
  Any station can get songs the same way (`folder` + `songs`). Older way, still works: add the file to
  `data/assets.json` as `"sound.radio.myTrack"` and list the id in the station's `tracks`.
  128 kbps mp3, 3–5 MB each. Never use songs you do not have the rights to; put credits in `credits.html` too.
- **Shop signboards** — `data/signboards.json → names`: Bangla name + optional small English line
  (max 64 names, keep them short). `styles` = board / letter colours.
- **Sounds** — every sound is made in code. To replace one with a recording, add
  `"sound.<id>"` to `data/assets.json` (ids are the keys in `data/audio.json → sounds`, e.g.
  `sound.gun.pistol`, `sound.crow`, `sound.explosion`; horns: `sound.horn.bell`, `sound.horn.car`…).
- **Profile card** — `data/profile.json`: Shoumik's name and the lines under it (`facts`), and
  which stats are shown.
- **Time of day, rain, load-shedding** — `data/dayNight.json`, `data/weather.json` (every number
  has a `_comment`).

## 3. Everything else
Prices, vehicles, weapons, places, text: `data/*.json`. Each file has a `_comment` field
explaining it. Places and vehicles are described at the end of this guide.

## Hangout spots (dance spots) — `data/hotspots.json`
Each row in `hotspots` is one spot where young adults dance to a boombox:

| Field | Meaning |
|---|---|
| `id` | short unique name, e.g. `tsc` |
| `name` | `{ "en": "...", "bn": "..." }` |
| `col`, `row` | which city block (see the map in `docs/GAME_SPEC.md`; col 0 = west, row 0 = north) |
| `side` | which edge of that block: `N`, `S`, `E` or `W` |
| `along` | 0–1, how far along that edge |
| `inset` | metres in from the kerb (0.75 = on the sidewalk edge, 6 = inside a park) |
| `rows`, `dancers` | lines of dancers (1–3) and how many people (1–12) |
| `bpm` | speed of the music (70–150) |
| `active` | `false` hides the spot |

Bad rows are skipped and reported in the debug log, like lessons. Who dances and how loud the
music is are in `settings` in the same file.

## Shoumik's outfits — `data/outfits.json`
Change colours freely (hex codes). `style` must be one of `tee`, `polo`, `panjabi`, `doctor`.
`"unlocked": false` hides an outfit until it is bought in the clothes shop; give it a price in
`data/economy.json → prices.outfits` and add its id to the clothes shop's `stock` in `data/shops.json`.

## Shops, prices and homes — `data/shops.json` + `data/economy.json → prices`
- A shop = `id`, `kind` (`vehicles`, `homes`, `weapons`, `outfits`, `food`, Roadmap 2: `boats`, `helicopters`), `name` (en + bn), the
  road junction `col`/`row` and the `corner` it stands on (NE/NW/SE/SW), and `stock` (ids).
- Prices live in `data/economy.json → prices.<kind>.<id>`; an item without a price is not sold.
- Food: name and `heal` in `data/shops.json → food`. Homes: name, ring position and `garage`
  (junction + road direction where owned vehicles park) in `data/shops.json → homes`.
- Ring look and colours: `marker` and `kinds` in the same file.

## Hotel menu — `data/menu.json` + `data/hotels.json` (Roadmap 2 S4)
- A menu item: `"id": { "kind": "food" | "drink", "cat": "bd" | "fast" | "sweet" | "drink",
  "name": { "en", "bn" }, "heal": 40, "icon": "🍛", "model": [parts] }`; its price goes in
  `data/economy.json → prices.food` (or `prices.drink`). Model parts are explained in the
  `_comment` of `menu.json` (a plate / bowl / glass + a food-kit model or a code-built shape).
- Put the id into a hotel's `menu` (or `bar.menu`) list in `data/hotels.json`.
- Change price / name / heal / switch off from the Google Sheet: Products row with the same
  `product_id` and kind `food` or `drink`. Check with `node tools/hotel-check.js`.
- Drinks are always soft drinks, juices, lassi / borhani or mocktails (no alcohol).

## Places (ride destinations) — `data/places.json`
Every row is a named place. A hired rickshaw or CNG can take Shoumik to any place with
`"ride": true`, and each place gets its own rickshaw + CNG stand.

| Field | Meaning |
|---|---|
| `id` | short unique name, e.g. `nilkhet` |
| `name` | `{ "en": "...", "bn": "..." }` — shown in the ride menu |
| `col`, `row` | the **road junction** next to the place (junction 0,0 = north-west corner of the city; the map is in `docs/GAME_SPEC.md`) |
| `ride` | `false` hides it from the ride menu |

| `landmark` | optional — puts a landmark building there (see below) |

A place whose junction is inside a lake or park is ignored. Bad rows are skipped and logged.

**Landmarks.** `"landmark": { "type": "curzonHall", "block": [5, 12], "facing": "N" }`
- `type` = which model (17 are built: sangsad, shaheedMinar, shaplaChattar, curzonHall,
  dhakaUniversity, tsc, dhakaMedical, buet, notreDame, ssmc, ahsanManzil, lalbaghFort, sadarghat,
  nilkhet, gulshanTowers, karwanBazar, breakingSchool, breakingBiology). Their colours and a few
  sizes are in `data/landmarks.json → types` and are safe to change.
- `block` = the city BLOCK it stands on (block col,row is south-east of junction col,row), or
  `area` = a plaza from `data/districts.json` (Sangsad uses `sangsad-grounds`).
- `facing` = which way the front looks: `N`, `S`, `E`, `W`. One landmark per block.
- Roadmap 2 S9: a new helipad tower = one more place with `"landmark": { "type": "heliTower", "block": [col, row], "facing": "N" }`
  on a free city block (it gets pads, a waiting helicopter, the lift and a map pin by itself).
- Moving a landmark = changing `block`. A brand-new kind of building needs code (ask Claude).

## Vehicles, traffic and fares
- `data/vehicles.json` → `types`: one block per vehicle. Safe things to change: `name`,
  `maxSpeed` (metres per second; ×3.6 = km/h), `acceleration`, `brake`, `handling` (0–1),
  `mass`, `health`, `colors` (hex codes). The `_comment` at the top explains every field.
- Ride fares: `data/economy.json` → `rides` (`rickshaw`, `cng`).
- How much traffic: `data/quality.json` → `traffic` and `parked` for each graphics level.
- Which vehicles drive in which district, the two jam junctions and the bus stops:
  `data/traffic.json`.
- Stunt ramps: `data/world.json` → `ramps` → `list` (`at` = junction position, `heading` in
  degrees).
- To give Shoumik a vehicle before the showroom exists, open the game with `?debug=1` and type
  in the browser console: `BC.events.emit('vehicle:grant', { type: 'sports' })`.

## Missions (side jobs) — `data/missions.json` (Roadmap 4)
Missions are optional jobs in Breaking City. One mission = **one row** in the `missions` list. You
do not need any code. (Later, in M6, the same rows can come from a `missions` tab in the Google Sheet.)

**The easy way (M2): fill a template.** A template is a ready-made mission with blanks. Copy a row
that uses the template you want, give it a new `id`, `title`, `brief`, `giver`, `unlock` and `reward`,
and change only the `fill` values. Example (a delivery):

```json
{ "id": "side.delivery.tea1", "kind": "side", "template": "delivery", "city": "breaking",
  "title": { "bn": "চায়ের ফ্লাস্ক", "en": "Tea flask run" }, "brief": { "bn": "…", "en": "…" },
  "giver": { "place": "karwan-bazar", "corner": "NE" }, "unlock": { "lessonsPassed": 2 },
  "reward": { "cash": 90, "repeatCash": 45, "items": [] }, "repeatable": true, "cooldownMin": 10,
  "fill": { "from": "karwan-bazar", "to": "farmgate", "item": "tea", "itemName": { "bn": "চায়ের ফ্লাস্ক", "en": "tea flask" }, "time": 120 } }
```

The blanks of each template (**bold** = must be filled; the rest have a default):

| template | what happens | blanks in `fill` |
|---|---|---|
| `delivery` | pick something up, drive it there, hand it over on foot | **from**, **to**, **item**, **itemName**, fromCorner, toCorner, time (150) |
| `race` | get the right vehicle, go to the start, race through checkpoints | **start**, **checkpoints** (list of places), vehicleTypes (any), rivals (2), rivalType, rivalSpeed (0.9), time (180) |
| `chase` | catch a runaway vehicle | **place**, **vehicle** (e.g. `motorbike`), **targetName**, time (150) |
| `escape` | get a car, lose the police, hide | **hideout**, stars (2), loseTime (180), hideTime (120) |
| `fare` | taxi / rickshaw / CNG passenger from A to B | **from**, **to**, **passenger** (a people type from pedestrians.json), **passengerName**, vehicleTypes (any), time (150) |
| `takedown` | wreck gang cars | **place**, **targetName**, targets (1), vehicle (`suv`), color, time (180) |
| `photo` | stand in the spot, face the landmark, press 📷 | **spot**, **subject** (a place with a landmark), corner, angle (35) |
| `escort` | like a fare, but too many bumps and the passenger gets out | **from**, **to**, **passenger**, **passengerName**, maxDamage (250), time (220) |

Wrong `fill` (a missing blank, an unknown place, a mosque, an attack at a real institution, a banned
word) = the row is skipped and the reason is in the admin report. Templates that move around (chase,
escape, takedown) have no "mission area"; the others fail if the player goes far away from the route.

**How to add a side job by hand:**
1. Open `data/missions.json` and copy one of the rows (everything from `{` to `}` inside `missions`).
2. Give it a new `id` (letters, dots, dashes; e.g. `side.delivery.fuchka1`). Every id must be different.
3. Write the `title` and the `brief` (the story on the start card) in Bangla (`bn`) and English (`en`).
   Keep it light and funny, like an action-comedy movie.
4. `giver.place` = where the gold start ring stands: an `id` from `data/places.json` (e.g. `nilkhet`,
   `farmgate`, `karwan-bazar`). `corner` (`NE`, `NW`, `SE`, `SW`) picks the street corner.
5. `unlock.lessonsPassed` = how many lessons the player must pass first (study comes first).
6. `reward.cash` = Taka for the first win (keep it small: ৳80–৳300), `reward.repeatCash` = Taka for
   later wins, `cooldownMin` = minutes before it can be played again. `reward.items` = a prize
   money can't buy (`title`, `vehicle` with a `type` from vehicles.json and a `color`, `outfit`, `weapon`),
   given only once per player.
7. `steps` = what the player does, in order. Each step has a `type`:

| type | what the player does | main fields |
|---|---|---|
| `goto` | walk or drive to a place | `place`, `radius`? |
| `enterVehicle` | get into the driver's seat of a vehicle | `vehicleTypes`? (e.g. `["cng"]`) |
| `driveTo` | reach a place in a vehicle | `place` |
| `pickup` | stand at a place a moment to pick something up | `place`, `item`, `itemName` {bn, en} |
| `dropoff` | bring that thing to a place | `place`, `item`, `onFoot`? (true = step out first) |
| `wait` | wait some seconds (inside a place's ring if a `place` is given) | `seconds` |
| `loseWanted` | get rid of the police stars | `startStars`? (1–5: police come at the start) |
| `race` | drive through checkpoints in order, beat the AI racers | `checkpoints` (list), `rivals`? 0–4, `rivalType`?, `rivalSpeed`? |
| `chase` | catch a runaway vehicle (stay next to it or wreck it) | `place`, `vehicle`, `targetName` |
| `follow` | tail a vehicle to where it goes — not too close | `place`, `to`, `vehicle`, `targetName` |
| `escort` | pick up a passenger and take him somewhere | `place`, `to`, `passenger`, `passengerName`, `maxDamage`? |
| `eliminate` | wreck the gang cars | `place`, `targets` 1–6, `vehicle`, `color`, `targetName` |
| `survive` | stay free for some seconds | `seconds`, `startStars`? |
| `photo` | stand in the spot, face the landmark, press 📷 | `place`, `subject` (place id), `angle`? |

   Any step can also have `timeLimit` (seconds, shows the ⏱ timer), `text` {bn, en} (your own
   objective line instead of the standard one) and `checkpoint: true` (Try again starts here).
8. Save the file, reload the game, and check the admin report (`?admin=1`, it lists every content type) or the browser console with `?debug=1`: a bad row is
   **skipped and logged** with the reason; it never crashes the game.

**The validator refuses a row when:** a step, start or target is a mosque or any religious place, or
closer than about one block to one; an attack step targets a real institution (colleges, hospitals,
Police HQ, Sangsad Bhaban); the text has political, religious, romantic or sad words (list in
`settings.guard.bannedWords`); a place id does not exist; or a field is missing. Real institutions can
still be backdrops or start points.

**Settings** (`settings` at the top): what counts as a passed lesson (`passMinCorrect`,
`quizRoundsPerLesson`), ring sizes (`radius`), marker colours (`markers`), map icons (`map`), the
guard lists (`guard`). Text of the buttons and the objective lines is in `data/strings.json → mission.*`.
