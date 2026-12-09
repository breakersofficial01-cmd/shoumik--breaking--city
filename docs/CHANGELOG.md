# Changelog

## 2026-11-16 — Project setup (Claude Opus 5.5)
- Added project rules (`CLAUDE.md`), build plan (`docs/SESSIONS.md`) and content guide.
- Added `data/lessons.json` with one test lesson (Bone and Cartilage, YouTube n9wUkCiCyD8,
  3 questions), `data/features.json`, `data/links.json`.
- No game code yet. Next: Session 1.

## 2026-11-16 — Shoumik character (Claude Opus 5.5)
- Added `docs/CHARACTER.md` written from the owner's 8 reference photos (build, face, hair,
  beard, watch, 5 outfits with hex colours).
- Added `assets/shoumik/face.png` (face texture) and `assets/shoumik/portrait.png` (HUD).
- Session 2 now uses these files; photos no longer required.
- Fixed hosting sub-path to `/shoumik--breaking--city/`.

## 2026-11-16 — Bangla quiz + font (Claude Opus 5.5)
- Test lesson questions, options and explanations translated to Bangla.
- Added `data/ui.json` (Bangla default, Li Ador Noirrit font with Hind Siliguri fallback).
- New rules in CLAUDE.md: Bangla font loader, Class Mode fully in Bangla with Bangla digits.
- Font file not committed yet (licence check pending, see NEXT.md).

## 2026-11-16 — Session 1: engine, city and updatable foundations
The game now runs: open `index.html` from any static host and walk around the city.

Foundations
- `src/core/`: event bus, versioned save with migrations + autosave (30 s and on leaving),
  config loader for `data/*.json`, wallet (`cash:changed`), input, game loop, seeded RNG,
  debug panel (`?debug=1`).
- `src/content/`: Content Service with `LocalJsonAdapter` (on) and `GoogleSheetCsvAdapter`
  (written and tested, switched off), CSV parser, lesson validator. Bad rows are skipped and
  reported; order is network → cached copy → local JSON.
- `src/features/index.js` feature registry driven by `data/features.json`. Features built:
  `player`, `touchControls`, `hud`, `minimap`, `settings` (quality only for now).
- `src/assets/registry.js` asset registry with `data/assets.json` overrides.
- `src/ui/fonts.js` font loader + `src/ui/i18n.js` strings/Bangla digits. Loading screen and
  HUD use them.

World
- `index.html` with the Three.js import map (three@0.170.0), loading screen, Tap-to-start,
  rotate-to-landscape screen, notch safe areas, resize handling.
- Sunset sky dome, sun, warm lights, distance fog.
- City generator (fixed seed) from `data/districts.json` + `data/world.json`: 14×16 blocks,
  6 districts with their own palettes/density/heights, roads with markings and zebra
  crossings, raised sidewalks, lanes, ~3,800 buildings (balconies, shutters, blank signboards,
  stair rooms), roof tanks, poles and tangled wires, trees, Dhanmondi Lake, Hatirjheel (with
  two bridges), Buriganga river edge, Sangsad grounds reserved, two parks.
- Chunks with distance culling/unloading, merged geometry, instanced props, quality
  Low/Medium/High.
- Placeholder Shoumik (walk/run/sprint/jump, collision), Vice-City chase camera with wall
  avoidance, mobile joystick + buttons, keyboard/mouse, rotating minimap, HUD with ৳500.

Docs and tools
- New `docs/GAME_SPEC.md`, `docs/HANDOFF.md`, `tools/smoke-test.js`.
- New data files: `world, districts, economy, game, quality, player, camera, controls,
  strings, assets`. `features.json` gained the five Session 1 features; `ui.json` gained
  `hud`, `minimap`, `loading`.

Changed from the setup notes
- `data/ui.json → fonts.bn.fileInstalled` (false) was added. The custom font file is only
  requested when this is true, so a missing file no longer causes a failed download on every
  launch. Adding the font is now: put the file in place **and** set this to true.

Tested (headless Chromium, software GL): boot with zero console errors, keyboard and touch
movement, jump, collision, camera drag, quality switch, portrait pause, save → reload,
save migration v0→v1 and broken-save backup, Google Sheet adapter (online, cached offline,
local fallback, bad rows skipped). **Not tested on a real phone yet.**

Known issues / rough edges
- Frame rate on a real mid-range Android is unmeasured; Old Dhaka is the heaviest area.
- The camera circles when you only push sideways (classic Vice City behaviour); tune
  `data/camera.json → onFoot.followSpeed` if it feels wrong.
- Attack / Enter / Weapon / Horn buttons are visible but do nothing until later sessions.
- Trees and poles are solid but thin; the camera ignores them.
- Far chunks appear as hazy silhouettes and pop in at the edge of the view distance.
- iPhone Safari cannot go fullscreen, so the browser bar stays visible there.
- No sound, no day/night, no language button yet (planned sessions).

Next: Session 2 (real Shoumik model and people).

## 2026-11-16 — Session 2: Shoumik and people
Shoumik is now the real character and the streets are full of people.

Shoumik
- New low-poly model built in code (about 2,000 triangles, 12 draw calls): stocky build, round
  face, black quiff, full beard, black watch on the left wrist. His face photo
  (`assets/shoumik/face.png`) is shrunk to a 128 px PS2-style texture, tone-matched and
  feathered onto the front of the head. The old placeholder file is gone.
- Outfit system: `data/outfits.json` with all 5 outfits (`casual_maroon` default,
  `panjabi_navy`, `panjabi_grey`, `doctor` with stethoscope, `polo_black`). Pick one in
  Settings (gear) → পোশাক. The choice is saved. No logos.
- One shared skeleton + animator for him and every pedestrian (`src/entities/people/`):
  idle, arms-crossed signature idle (after 3.5 s standing), walk, run, jump, fall, punch,
  melee swing, aim, shoot, enter/exit vehicle, sit, dance (3 moves), knocked down, cower,
  shout, hit, clap.
- Attack button / mouse click = punch (left, right, left…). Other features start any
  animation with the `player:action` event; `?debug=1` + number keys 1–0 previews them.

People
- Pedestrians (`src/features/pedestrians/`): 16 kinds from `data/pedestrians.json` — lungi,
  panjabi, shirt-pant, office wear, saree, salwar kameez, hijab, hawkers with a basket on the
  head, rickshaw pullers with a gamcha, students with backpacks, four Gen-Z streetwear kinds
  (oversized tees, cargo pants, crop jackets, caps, bucket hats, chains, sneakers). Each
  district has its own mix and crowd density. All adults.
- They walk the sidewalks, wait and cross at corners, sometimes stop to look at their phone,
  step out of Shoumik's way. Punch one: he goes down (and later gets up and runs) or, if he is
  the brave type, puts his fists up and hits back; people nearby run, cower or shout in
  Bangla speech bubbles.
- Performance: one instanced "crowd" draws everybody in ~12 draw calls; a fixed pool of
  pedestrians is recycled around the player (16 / 28 / 40 by quality); far people are drawn
  simpler and animate less often.
- Hangout spots (`src/features/hotspots/`, `data/hotspots.json` through the Content Service):
  TSC, Dhanmondi lakeside, Hatirjheel, Gulshan café — a neon dance mat, a boombox and Gen-Z
  dancers moving in time to a placeholder beat (made in code, louder as you get closer).
  Stand on the spot and press ঢোকো / E to dance with them; move to stop.

Under the hood
- `CollisionWorld.dynamic` (moving circles), `Game.crowd`, HUD hint line (`prompt:show`),
  save format v2 (adds `outfit`, migration included), new events (see HANDOFF).
- New tool `tools/character-shots.js` (close-up screenshots of every outfit/animation);
  the smoke test now also checks that pedestrians exist.

Tested (headless Chromium): boot with zero console errors on low+touch and high, all 5
outfits, every animation, pedestrians walking/crossing, punch → knock-down / flee /
fight-back / calm down again, hotspot dancers, joining the dance, outfit saved.
**Not tested on a real phone. Sound could not be heard in the test machine.**

Known issues
- This work sits on top of Session 1, which was on its own branch and had not been merged into `main`; both are now together on this branch.
- Shoumik's face is a flat photo on a round head: fine from the front, flat from the side.
- No health yet: pedestrians' punches only shove Shoumik (health comes in Session 6).
- Pedestrians only use the main sidewalks, not the small lanes inside blocks (Old Dhaka's
  inner lanes are empty) and they do not avoid each other.
- Legs can poke through long kurtas/kameez when walking; far people have stiff limbs.
- Walkers squeeze past the single-row lakeside/café dancers rather than going round.
- The boombox beat is a simple placeholder; there is no sound on/off switch until Session 7.

Next: Session 3 (vehicles and traffic).

## 2026-11-16 — Session 3: vehicles and traffic
The streets now have traffic, and Shoumik can drive, ride, crash and jump.

Vehicles
- 11 low-poly vehicles built in code from `data/vehicles.json`: rickshaw (with a painted art
  panel on the back, 3 designs), bicycle, green CNG, leguna, motorbike, sedan, SUV, sports car,
  colourful dented local bus, police pickup (no logos), ambulance. Each has speed,
  acceleration, brake, handling, mass, health and paint colours.
- Get in / out with ঢোকো / E (with the enter and exit animations). If somebody is driving,
  Shoumik throws him out: the driver lands on the road, shouts, and either runs or fights.
- Arcade driving: accelerate, brake, reverse, handbrake drifts with tyre smoke, body lean,
  bikes lean into corners. The chase camera sits behind the vehicle (further back for a bus).
- Crashes push vehicles around and cost health: grey smoke → black smoke and flames →
  5 seconds of burning → explosion (hurts everything near it) → burnt wreck.
- 5 stunt ramps in Suhrawardy Udyan, the Sangsad plaza and Chandrima Udyan: hit one fast and
  the car flies.
- Hire a waiting rickshaw (৳20) or CNG (৳100): press ঢোকো next to it, choose one of 21 places
  and the driver takes you there. "পৌঁছে দাও ▶▶" skips the trip (it also skips by itself after
  30 s). There is a stand at every place.
- Empty vehicles are parked along the roads to take. Vehicles Shoumik **owns** are stored in
  the save and wait near the Shahbag start corner every time the game opens (homes with
  garages and the showroom come in Session 5).
- Horn button / H (placeholder sounds: bell, beep, car, bus, siren). Small display on top
  while driving: vehicle name, speed in km/h, health bar.

Traffic
- AI vehicles drive on the left in two lanes (cars inside, rickshaws / buses / CNGs outside),
  take junctions in a curve, wait their turn at junctions, keep a gap, honk when something
  blocks them, back off after a crash. Buses and legunas pull up at bus stops (shelters with a
  red roof on about every fifth road side).
- Each district has its own mix: Old Dhaka is mostly rickshaws, Gulshan cars and SUVs,
  Motijheel buses and CNGs. Farmgate and Shahbag are permanent jams (more vehicles, slower,
  shorter green time).
- People jump out of the way of fast vehicles ("সামলে!") and are knocked down when hit.

Under the hood
- `src/entities/vehicles/` (shared engine: fleet, physics, damage, models, AI driver),
  `src/entities/effects/particles.js`, `src/world/roads.js` (road graph, lanes, signals,
  routes, bus stops), `src/world/ramps.js`, features `vehicles` and `traffic`.
- New data: `data/vehicles.json`, `data/traffic.json`, `data/places.json` (through the Content
  Service). New numbers in `camera.json` (driving), `quality.json` (traffic, parked),
  `economy.json` (ride fares), `world.json` (ramps), `pedestrians.json` (reactions to vehicles).
- Touch buttons change their labels while driving (গ্যাস / ব্রেক / নামো). New events are
  listed in `docs/HANDOFF.md`. Save format is unchanged (still version 2).
- New tool `tools/vehicle-shots.js`: screenshots of every vehicle and an automatic test of
  driving, ramp jump, drift, carjacking, a hired ride, an explosion and one minute of traffic.

Tested (headless Chromium): zero console errors on Low + touch and on Medium; all the steps
above; a minute of traffic at Shahbag with no crashes, nobody stuck and nobody off his lane;
owned vehicles come back after a reload. Vehicle code costs about 0.4 ms per frame on a
desktop CPU. **Not tested on a real phone. Horn sounds could not be heard in the test machine.**

Known issues
- Sessions 1 and 2 were still on their own branches (not merged into `main`); this session
  was built on top of them, so this branch contains Sessions 1–3.
- Junctions have no visible traffic lights or police yet — vehicles simply take turns.
- Inside a closed vehicle Shoumik is hidden (dark glass) and while climbing in he is drawn
  through the door. Open vehicles (rickshaw, bikes) show him properly.
- Riders do not pedal or lean; two-wheelers never fall over; vehicles never roll over.
- AI drivers only use the main roads, not the small lanes inside blocks, and never overtake.
  A long bus cuts corners over the kerb.
- Parked cars stand half on the sidewalk (as in Dhaka) so that they do not block the slow lane.
- A hired ride is dropped about 14 m before the junction, earlier if traffic is queuing.
- No health for Shoumik yet: being run over or blown up only throws him (Session 6).
- Wrecks vanish after 45 s even while you look at them. No engine sounds until Session 7.
- The places in `data/places.json` are only names and junctions until Session 4 builds the
  landmarks; Session 4 may move them.

Next: Session 4 (real Dhaka landmarks and the poster system).

## 2026-11-17 — Session 4: real Dhaka landmarks and the poster system
Breaking City now looks like Dhaka: 18 landmarks, MRT Line 6 with moving trains, and adverts
everywhere that players can tap to open.

Landmarks (`src/world/landmarks/`, colours in `data/landmarks.json`, places in `data/places.json`)
- Low-poly look-alikes, no logos or crests: Jatiya Sangsad Bhaban (with its lake and brick plaza),
  Shaheed Minar, TSC, Dhaka University, Curzon Hall, Dhaka Medical College, BUET, Nilkhet book
  market, Gulshan glass towers, Karwan Bazar, Shapla Chattar, Notre Dame College, Sir Salimullah
  Medical College, Ahsan Manzil, Lalbagh Fort, Sadarghat (terminal, pontoons, launches, boats).
- **Breaking School** (campus, block 2,11) and **Breaking Biology Institution** (Dhanmondi, block
  5,7): big neon glass buildings, names in English + Bangla on every side, a glowing entrance
  ring. Stand in it and press ঢোকো → "classes open soon" (Class Mode is Session 5; the
  `entrance:enter` event is ready for it).
- Name boards in Bangla + English on every landmark (painted on a canvas after the fonts load).
- Dhanmondi Lake: paddle boats, lamp posts with fairy lights on the bridge. Hatirjheel: white
  arches and coloured lights on both bridges, boats.
- MRT Line 6 on pillars (Bijoy Sarani → Shahbag → Karwan Bazar → Motijheel) with 4 stations and
  2 trains that stop at every station (`src/features/metro/`). Elevated expressway on pillars
  down the east side. Pillars stand between the lanes and are solid; traffic is unaffected.
- A place gets a landmark with one `landmark` entry in `data/places.json`; the block keeps its
  sidewalks, poles and wires. Steps at Sangsad and Shaheed Minar can be walked and driven up.

Posters (`src/features/posters/`, content in `data/posters.json`, slots in `data/posterSlots.json`)
- 487 fixed slots: 34 roof billboards (2:1), 16 LED screens at junctions (16:9, change every 10 s),
  40 wall posters, 165 bus-stop posters and 232 metro/flyover pillar posters (2:3), plus adverts
  on the back of every bus and on ~45% of rickshaws.
- Posters show only between their start and end dates and in their districts; weighted daily pick;
  empty slots show "এখানে আপনার বিজ্ঞাপন". Loaded through the Content Service (ready for a sheet).
- Pictures load lazily near the player through the asset registry. Small posters are drawn within
  75 / 160 / 220 m by quality; billboards and LED screens as far as the city is drawn.
- Tap to open: look at a poster that has a link → "পোস্টার খুলুন ↗" button (or tap the poster, or
  F). The link opens in a new tab / app.
- 3 sample posters + 3 default posters in `posters/`, and `posters/README.md` (sizes, how to add one).

Under the hood
- Places now load at boot (the city layout needs the landmark plots). New config files
  `landmarks`, `posterSlots`; `quality.json` gained `posterDistance`; `controls.json` gained F
  (`open`); new strings `poster.*`, `entrance.*`. New features `posters`, `metro`, `entrances`.
  Save format unchanged (version 2).
- New tools: `tools/landmark-shots.js` (photos of every landmark) and `tools/poster-check.js`
  (posters, tap-to-open, LED rotation, train, entrance, vehicle adverts).
  `tools/vehicle-shots.js` drives and lines vehicles up north of the Sangsad lake now.

Tested (headless Chromium): zero console errors on Low + touch and on Medium; every landmark
photographed; poster check (one slot of every kind drawn, F opens the YouTube link, LED screen
changes, trains move, entrance prompt + note, bus and rickshaw adverts); the full Session 3
vehicle test (drive, ramp jump, drift, carjack, hired ride, explosion, a minute of traffic).
Draw calls at the Shahbag start corner: about 84 on Low, 127 on Medium.
**Not tested on a real phone.**

Known issues
- Landmarks are simplified look-alikes; some details (Sangsad's exact openings, Curzon Hall's
  domes, Ahsan Manzil's stair) are approximate. Nothing can be entered except the two Breaking
  entrance rings (and those only show a note until Session 5).
- The MRT deck and the expressway are scenery: you cannot walk, drive or ride on them yet. The
  viaduct crosses Dhanmondi Lake / Hatirjheel without pillars in the water.
- Draw calls went up (Low 57 → 84 at the busiest corner). Needs a real-phone check.
- Roof billboards can overlap a roof water tank or stair room; some wall posters cover windows.
- Rickshaw adverts crop the left and right of the 2:1 picture.
- Poster pictures stay in memory once loaded (fine for a few dozen posters).
- The Breaking School "admission" sample poster has no link yet: `data/links.json` is still empty.
- Sessions 1–3 were still on their own branches (not merged into `main`); this branch was built on
  top of the Session 3 branch, so it contains Sessions 1–4.

Next: Session 5 (classes, Lesson Check, money and shops).

## 2026-11-18 — Session 4.5 Part A: lighting and graphics upgrade (Claude Opus 5.5)
Owner approved moving the look from "PS2 era" to **Gangstar Vegas level** (rule changed in
`CLAUDE.md`; Session 4.5 added to `docs/SESSIONS.md`). Also: Sessions 1–4 were merged into `main`
(they were only on side branches), so GitHub Pages can show the game.

What changed on screen
- Filmic tone mapping (ACES) and a brighter exposure: punchier sunset colours.
- Real sun shadows from buildings, trees, poles, people, cars and Shoumik (Medium/High).
- Bloom: Breaking School / Breaking Biology neon, hotspot neon, entrance rings, landmark name
  boards and the sun glow.
- Colour grade: more saturation and warmth, slight contrast, soft vignette.
- Lakes and the Buriganga reflect the sunset sky.

Under the hood
- New `data/graphics.json` (all look values) and new `src/world/graphics/` (index, postfx,
  shadows, glow). `data/quality.json` levels gained `postfx`, `bloom`, `shadowMapSize`,
  `softShadows`, `msaa`. `game.graphics` renders the frame now.
- Glow materials marked with `markGlow()` in landmarks, hotspots and entrances.
- New tool `tools/look-shots.js`; `tools/landmark-shots.js` renders through `game.graphics`.
- Save format unchanged.

Tested (headless Chromium, software rendering): zero console errors on Low, Medium and High;
smoke test passes on all three; switching quality in-game works (shadows/bloom on and off).
Vehicle test and poster check pass completely on Low (27 m/s, ramp jump, drift, carjack, ride,
explosion, LED rotation, trains). On Medium/High the software renderer is too slow for their
real-time timers (speed, LED rotation), so those checks time out there — not a game bug, but
it means **Medium is noticeably heavier**. Not tested on a real phone.

Known issues
- Medium/High cost more GPU (shadow pass + bloom): check FPS on the owner's phone; switch to কম
  if it stutters.
- Very low sunset sun: shadows use a slightly higher sun angle than the sun you see.
- Shadowed roads are quite dark; tune `data/graphics.json → lighting.hemiIntensity`.
- Models are still code-built: the big jump in detail needs Parts B (real Shoumik) and C (cars,
  buildings).

Next: Session 4.5 Part B (real Shoumik GLB) when the owner sends the Mixamo files, else Session 5.

## 2026-11-19 — Session 4.5 Part B: the real 3D Shoumik (Claude Opus 5.5)
The owner sent Shoumik's 3D model rigged on Mixamo plus 31 animations (9 zips, ~2.6 GB of FBX).

- New `assets/shoumik/shoumik.glb` (4.2 MB): mesh reduced 618,812 → 20,000 triangles with a
  new 1024² texture baked from the 4K original, Mixamo skeleton, 32 clips (forward travel
  removed from walk/run/sprint etc.). New signature idle `idleCrossed`: arms crossed, built on
  top of Mixamo's breathing idle.
- New `src/entities/shoumik/glbModel.js`: plays the clips from the existing Animator's state
  (idle ↔ walk ↔ run ↔ sprint by speed with clip speed matched to his real speed, jump/fall,
  actions with their fades; upper-body-only actions while walking).
- `data/player.json → model.glb`: which qualities use it (Medium, High), height, brightness,
  clip names, action → clip map. `data/assets.json` registers `model.player.glb`. Low keeps the
  code-built Shoumik (no 4 MB download on weak phones). If the file fails, the code-built
  model is used.
- `src/entities/shoumik/model.js` exports `makeShoumikDims` (shared by both models).
- Tools: `tools/shoumik-shots.js` (close-ups of each state), `tools/shoumik-pipeline/` (the
  conversion: own mesh simplifier `qem.cpp`, UV/texture bake `bake.py`, clip export and GLB
  assembly).
- Save format unchanged.

Tested (headless Chromium, software rendering): smoke test passes on Low, Medium and High with
no console errors; close-ups of idle (arms crossed), walk, run, punch, aim, dance, jump and
seated on Medium and High; vehicle test passes fully on Low (19/19). On Medium the same
time-based vehicle checks as in Part A time out in the software renderer (not new).

Known issues
- Outfits do not change the 3D model yet (one outfit in the file).
- In vehicles he uses the driving pose even as a rickshaw passenger; enter/exit are short
  blends, not the long Mixamo door clips.
- 4.2 MB extra download on Medium/High (loads once, then cached by the browser).
- The owner's city kit (Quaternius Downtown City MegaKit, CC0) is received but not used yet
  (Part C).

## 2026-11-19 — Session 4.5 Part C (1): real cars, MRT train and gun models (Claude Opus 5.5)
Owner's asset packs, checked for licences first. Only free CC0 packs (Quaternius) are used;
see `assets/CREDITS.md`.

- **Real cars on Medium/High.** Sedan, yellow cab (new type `taxi`), SUV, sports car (2 shapes),
  police car and ambulance now use real 3D bodies (`assets/vehicles/*.glb`). Each body is merged
  into one mesh (same draw cost as before), painted from `data/vehicles.json`, fitted to the
  type's size, and its wheel positions come from the model (the game still spins its own
  wheels). Low quality and any failed file keep the code-built bodies. New code:
  `src/entities/vehicles/realModels.js`; switch: `data/vehicles.json → realModels.useOn`.
- Police type is now 4.6 m long (fits the police car model); SUV 4.6 × 2.05 m; ambulance
  5.3 × 2.2 m. Yellow cabs drive in the default mix, Motijheel and Gulshan.
- Bus, rickshaw, CNG, leguna, motorbike and bicycle stay code-built (no pack has a good Dhaka
  version; the bus keeps its poster panel).
- **MRT Line 6** cars use the train pack's high-speed model, recoloured to the Dhaka MRT
  livery from `data/landmarks.json → train.model` (front cars at both ends). Low = built cars.
- **Gun models**: 55 CC0 models (40 guns + accessories) in `assets/weapons/`, registered as
  `model.weapon.*`. `data/weapons.json` lists the 7 guns the game will use and how they sit in
  Shoumik's right hand (tuned on the `shoot` pose). Weapons gameplay is still Session 6.
- Train pack (steam, cargo, high-speed, track) and public-transport extras registered as
  `model.train.*` for later.
- Tools: `tools/metro-shots.js` (photos of the MRT), `tools/weapon-grip.js` (gun in hand).
- **Not used:** the "car 3d model" pack (21 vehicles). Most are extracted from commercial games
  (Forza Horizon, F1 2014/2015, FlatOut 2) or a company website; the rest have no licence and
  copy real brands. Kept out of the repo.

Tests: smoke test passes on Low / Medium / High; full vehicle test passes on Low. On Medium the
four time-based checks (ramp, drift, pedalling, explosion) still fail in the slow software
renderer only, as before this change.

## 2026-11-19 — Session 4.5 Part C (2): Downtown City MegaKit on every building and street (Claude Opus 5.5)
The owner's city pack (Quaternius Downtown City MegaKit, CC0) is now the look of the whole city,
on every quality level, at the SAME cost as before (no extra triangles or draw calls).

- **How:** the city's ~3,800 buildings are drawn as wall "bays" whose texture tile repeats once
  per floor. Instead of placing thousands of kit pieces (far too heavy for phones), the kit's
  real wall pieces are rendered into those tiles: `assets/city/facades.jpg` (8 tiles × 256 px,
  96 KB). Wall materials are baked grey so each building is still tinted with its own colour
  (red brick on campus, pastel plaster in Dhanmondi, ...).
  - Residential: six-pane brick window · Office: quoined double windows · Glass towers: kit
    curtain wall with a dusk-sky reflection and highlight · Old Dhaka: arched double windows ·
    Doors: arched kit door · Plain walls: kit plaster panels.
  - Shops: a Dhaka shop bay built for this (half-raised corrugated shutter over a lit shop
    inside, kit interior texture) — the kit has no shutters.
  - Balconies: concrete parapet with an iron grill.
- **Ground:** `assets/city/ground.jpg` keeps every road marking, zebra and the red/grey Dhaka
  pavers, now with the kit's real asphalt, concrete and dirt grain.
- Asset registry: texture files can set `wrapS` / `wrapT` / `anisotropy` in `data/assets.json`.
- Tools: `tools/city-kit/bake-facades.js` (+ `facade-recipes.json`: which kit pieces make each
  tile), `tools/city-kit/bake-ground.js` (+ `ground_detail.py`), `tools/street-shots.js` (eye-level
  photos of a building front in every district). The kit itself (244 MB) is not in the repo.
- Landmarks share the facade texture and were checked (Curzon Hall, DMC, Notre Dame, SSMC,
  Ahsan Manzil, Karwan Bazar).

Tests: smoke test passes on Low and High; landmark photos checked.

## 2026-11-19 — Session 4.5 Part C (3): 3D kit buildings in 4 zones (Claude Opus 5.5)
- On Medium/High, buildings in 4 zones are real 3D Downtown City MegaKit buildings: start area
  (Shahbag), Breaking Biology (Dhanmondi), Shapla Chattar (Motijheel), Ahsan Manzil (Old Dhaka).
  Brick blocks with pediment windows (spaced window–wall–window), stone cornices, arched doors,
  glass storefronts under the shop signs, and office curtain walls that reflect the sky.
- Built on the normal footprints, so collisions, shops and signs stay the same. Towers (> 7 floors)
  keep the textured look. Budget: 70–100k triangles per zone, one zone built at a time (built
  within 520 m, dropped beyond 760 m), ~7 draw calls per zone. Low: unchanged.
- Code: `src/world/hero/` (index.js = zones/merge/culling, design.js = pieces on a footprint);
  `buildingMesher.js` skips walls of hero buildings; `data/heroBuildings.json` (zones, styles,
  budgets); `data/quality.json → heroBuildings`. Pieces: `assets/city/kit-pieces.glb` (0.9 MB,
  17 kit pieces, interiors removed, 512 px textures), made by `tools/city-kit/pack-pieces.js`.
- Tool: `tools/hero-shots.js` (zone list + street/above photos).
Tests: smoke test passes on Low / Medium / High; vehicle test passes on Low.

## 2026-11-19 — Session 4.5 Part D: our own painted sunset sky (Claude Opus 5.5)
- New 360° sky made in code (`src/world/skyPainter.js`), painted ONCE at load into a texture, so
  it costs nothing per frame. Based on the owner's reference photos (colours and mood only):
  deep orange horizon glowing more on the sun side, peach → rose → purple-navy overhead,
  streaky sunset clouds lit gold from below, a soft halo around the sun, faint stars high up.
- Every number and colour in `data/world.json → sky.painted`; fog colour matched to the
  horizon. Reflections (water, glass, cars) use the same sky automatically.
- The poster-style images the owner sent were not used as files (not a 360° sky, unclear
  licence); only their colours guided the painting.
- Tool: `tools/sky-shots.js`. Tests: smoke test passes on Low and High.

## 2026-11-19 — Session 5: Classes, Lesson Check, money and shops (Claude Opus 5.5)
Shoumik can now study for Taka and spend it.

Class Mode (`src/features/classes/`)
- Opens from the pink ring at Breaking School and Breaking Biology Institution (pauses the game).
  Everything in Bangla with the Bangla font and Bangla digits, even if the game language is
  English (new `tl()`, `numIn()`, `moneyIn()` in `src/ui/i18n.js`).
- **Lesson Check:** lessons of that institute grouped by subject · chapter with
  নতুন / আবার চেষ্টা করো / সম্পন্ন badges. Lesson screen with reward and "earned so far", a big
  **ইউটিউবে দেখো** link that opens YouTube outside the game (no embed, no tracking), and
  চেক শুরু করো: 3 random questions, shuffled options (ক খ গ ঘ, real letters tracked), 30 s
  timer with a bar, instant ✔ সঠিক! / ✘ ভুল! / ⏰ সময় শেষ! with the right answer and explanation.
  Each question pays ৳150 once per player; 2 tries per lesson (a try counts when it starts, so
  closing half-way cannot be used to peek). Results saved per lesson; sends `lesson:completed`.
- **Quiz Class:** rounds of up to 10 questions from the institute's lessons; ৳50 per right
  answer, ৳200 every 5 in a row, ৳300 for the first round of the day; optional daily cap
  (`data/economy.json → quizClass.dailyCap`, 0 = none).
- **Enroll** opens `data/links.json → enrollBreakingSchool / enrollBreakingBiology` (still empty →
  "coming soon").
- **`?admin=1`**: red অ্যাডমিন button → lessons and questions per institute, where each content
  type loaded from, and every skipped row with its reason.
- The test lesson `bio-bone-cartilage-01` works end to end.

Shops (`src/features/shops/`, `data/shops.json`, prices in `data/economy.json → prices`)
- 11 shops as glowing rings with a floating Bangla name sign on sidewalk corners and coloured
  dots on the minimap (new `map:blips` event; far dots sit on the rim): car showroom (Gulshan),
  bike shop, property office (Motijheel), weapon shop (Old Dhaka), clothes shop, 3 tea stalls and
  3 fuchka stalls.
- Buying: vehicles (`vehicle:grant`), outfits (black polo, grey panjabi and doctor's apron are now
  sold; maroon tee and navy panjabi stay free; old saves keep the one they wore), weapons (owned
  list for Session 6), homes (Old Dhaka mess, Dhanmondi flat, Gulshan house), food (heals).
- Homes: a white ring at each owned home; sleeping there = full health + save + spawn point;
  owned vehicles park at that home's garage (`garage:changed`). Choose between homes in the
  property office.
- **Health:** new bar under the wanted stars. Punches and crashes lower it but never below 10 for
  now (knock-outs come with Session 6); food and sleep fill it.

Under the hood
- Save format **v3** (migration from v2): `health`, `home`, `garage`, `classes`; lesson results.
- `src/ui/overlay.js` (shared full-screen panel: pause, Esc, save on close, HTML escaping);
  `src/ui/panels.css` for the new screens (styles.css was over 400 lines).
- Settings rebuilds its outfit list when one is bought (`outfit:owned`).
- Fixed: `player:hit` without a position made Shoumik's position NaN (now only the hurt animation).
- New tool `tools/class-check.js` (Class Mode and shops end to end, 40+ checks).

Tests (headless Chromium, software rendering): class check passes on Low and Medium with no
console errors; smoke test passes on Low and Medium; vehicle test passes fully on Low (Medium
still shows the 4 known time-based failures of the slow software renderer).

Known issues
- Breaking School has no lessons yet (Class Mode says so); Breaking Biology has one lesson with
  3 questions, so Quiz Class repeats the same 3 questions. More lessons are needed in
  `data/lessons.json` (or the Google Sheet).
- Enroll links and the Li Ador Noirrit font file are still missing (Hind Siliguri is used).
- Bought outfits only show on Low (the 3D Shoumik has one outfit); guns can be bought but not used
  until Session 6; weapon names are shown as ids (pistol, smg…).
- No daily cap on Quiz Class by default — a player can practise the same questions for money.

## 2026-11-19 — Session 6: Crime, weapons and police (Claude Opus 5.5)
Shoumik can now fight, shoot, get wanted, get busted, go to jail and study his way out.

Weapons (`src/features/weapons/`, `data/weapons.json`)
- Fists, cricket bat, machete, pistol, revolver, SMG, sawed-off, shotgun, assault rifle, sniper
  rifle and molotovs. Q / অস্ত্র switches; a badge next to the minimap shows the weapon and bullets.
- Guns are the real 3D models in his hand on every quality (real Shoumik: `grips`; code-built
  Shoumik: new `lowGrips`); bat, machete and bottle are built in code. Aim / shoot / swing
  animations play on both models.
- Phones: aim assist locks on to the best target in front (red ring). Computer: free aim at the
  crosshair, right mouse = closer over-the-shoulder view (`data/camera.json → aim`).
- Bullets: tracers, muzzle flash, sparks on walls/cars, blood on people; stop at walls; shotguns
  fire pellets; vehicles take damage, burn and explode. Molotovs fly in an arc and leave a fire
  that hurts people, Shoumik and vehicles.
- Weapon shop now also sells the bat, machete, molotovs (3 per buy), body armour and ammo boxes
  (need the gun first).

Health, death and blood (`data/combat.json`)
- People have life (100; police 120; black-uniform unit 180). They die from weapons, fast vehicles
  (≈50 km/h) and blasts, lie in a spreading blood pool and are cleared after 35 s. Punches still only
  knock people down, unless they are already lying down.
- Shoumik: armour (blue bar) takes 70 % of damage first; bullets, fire and explosions hurt him; the
  old "never below 10 health" floor is gone.
- Settings → রক্ত (Blood) চালু / বন্ধ.

Wanted stars (`src/features/crime/`, `data/economy.json → wanted`)
- Crimes add heat; 5 thresholds = 5 stars. Stars blink while no police unit sees him and one star
  fades every 14 s out of sight. The chase goes on after a reload.
- Stats for the profile card: kills, policeKilled, carsDestroyed, longestChase, busted, wasted,
  shotsFired (`save.data.stats`).

Police (`src/features/police/`, `data/police.json`)
- 1★ baton officers who arrest, 2★ armed officers, 3★ police pickups that chase and ram (crew
  jumps out), 4★ black-uniform unit with rifles, black pickups and road blocks, 5★ + helicopter
  with spotlight and gunner (can be shot down). Fewer units on Low / Medium.
- Officers shout in Bangla (থামো! পুলিশ!), shoot with tracers, can be punched, shot, run over and
  killed (serious crime). Police pickups can be stolen.

Busted / jail / wasted (`src/features/jail/`)
- BUSTED banner → bail ৳1,000 × stars → pay and walk out at Police HQ, or go to jail: cash goes
  towards the bail and every right Lesson Check answer pays ৳250 more (progress bar, Bangla, Bangla
  digits, 30 s timer, no way out with Esc). Jail is saved.
- WASTED banner → wake at Dhaka Medical College, pay 10 % of cash, lose weapons.

Under the hood
- Save format **v4** (migration from v3): ammo, weapon, armour, wanted, jail; guns bought in
  Session 5 get their starting ammo.
- New shared modules: `src/core/targets.js` (`game.targets`), `src/entities/effects/combatFx.js`
  (`game.combatFx`), `src/ui/quiz.js` + `src/ui/quizScreens.js` (moved from classes, now shared
  with the jail), `src/ui/bubbles.js` (moved from pedestrians, shared with police), `src/ui/combat.css`.
- `createOverlay` got `escape: false`; `ChaseCamera.setAim()`; input action `aim` (right mouse).
- New tool `tools/crime-check.js` (40 checks). `tools/class-check.js` expects save v4;
  `tools/weapon-grip.js` skips weapons without a GLB.

Tests (headless Chromium, software rendering): crime check passes on Low; class check and smoke test
pass; vehicle test — see below. Visual checks of the pistol and bat in his hand on Low and Medium.

Known issues
- Police drive straight at him when they can see him and follow junctions otherwise; in narrow Old
  Dhaka lanes pickups can still get stuck on corners for a moment before reversing.
- Officers on foot have no path finding: behind a building they walk round it by trial and error.
- No drive-by shooting from vehicles yet; no gun sounds yet (Session 7).
- Phone aim assist only locks on to people and the helicopter, not to vehicles (shoot vehicles by
  facing them).
- Real-phone FPS with a 5-star chase is unmeasured.

## 2026-11-19 — Session 7: Vibe and polish (Claude Opus 5.5)
The city now lives through day and night, rains, loses power, and sounds like Dhaka.

Day and night (`src/features/dayNight/`, `data/dayNight.json`)
- 1 game day = 24 real minutes, saved. A new game starts at the golden sunset.
- Three painted skies (blue day with clouds, the existing pink/orange sunset, purple night with
  stars and a moon) blend smoothly; the sun crosses the sky (east → painted sunset side) and real
  shadows follow it; a weak blue moon light at night.
- Each hour has a look key: light colours, fog, exposure, neon strength, bloom, lit windows,
  sign glow, reflections. Sunset pink/orange → purple dusk → neon night.
- Night: ~40 % of windows glow warm, shops behind open shutters glow, neon and markers brighter,
  3D tower glass glows softly.
- **Load-shedding**: every 2.5–6 min one district (half the time yours) goes dark for 30 s:
  windows, shop signs, LED screens, billboards; generators hum; a "লোডশেডিং!" toast.

Monsoon rain (`src/features/weather/`, `data/weather.json`)
- Rain comes and goes by itself (dry 3–7 min, rain 1.5–3.5 min). Drops around the camera (one draw
  call; 900 / 2200 / 4000 by quality), darker wet roads with a sheen, grey fog, weaker sun, rain
  sound, lightning flashes with thunder. Roads take a minute to dry.

Bangla signboards (`src/world/signboards.js`, `data/signboards.json`)
- The blank shop boards now show 40 Bangla shop names (রহমান স্টোর, চা ঘর, ফার্মেসি, ফটোকপি
  এখানে…; some with a small English line), painted once after the Bangla font loads. Letters glow
  at night. One extra draw call per city chunk.

Sound (`src/audio/`, `src/features/sound/`, `data/audio.json`)
- One shared Web Audio mixer (`game.audio`) with 4 buses (all, effects, music, city). Everything is
  generated in code (no files to license): 6 gun types, police shots, explosions, molotov glass,
  punches, crashes, engine of the vehicle you drive, horns, random rickshaw bells, crowd murmur,
  traffic rumble, hawkers' calls, crows (by day), rain, thunder, sirens, fire, generators, clicks,
  a reward chime, a camera shutter. Any sound can be swapped for a real file in `data/assets.json`.
- Horns and the hangout boombox now play through the mixer (volume sliders apply).

Radio (`src/features/radio/`, `data/radio.json`)
- Cars, CNGs, legunas, bikes and buses: ঢাকা বিটস ১০১.৫ (pop), নদী এফএম ৯২.০ (folk), নিয়ন নাইট
  ৮৮.৮ (synthwave). Code-made music (new random song every few minutes), DJ lines in Bangla /
  English slide in at the top. R or the new রেডিও button (only while driving) → next station → off.

Profile card, reward codes, screenshots, 17+ screen
- Tap the portrait → profile card: শৌমিক কুমার, Sir Salimullah Medical College, Ex-Notre Dame
  College, 14 stats (`data/profile.json`).
- Reward codes (`data/rewards.json`, Content Service): unlock after N lessons, toast + chime, Copy
  button in the profile card. **The 3 codes are samples.**
- Camera button / P: screenshot with a BREAKING CITY watermark → Save or Share (phone share sheet).
- 17+ screen on first launch (Bangla / English), game paused behind it, saved.

Settings (rewritten)
- Graphics, sound on/off + 4 volume sliders, বাংলা / English, button size (small / normal / large),
  left-handed layout (buttons left, joystick right), blood, outfit, reset save (asks twice; keeps
  settings and the 17+ answer).

Under the hood
- Save format **v5** (migration from v4): `clock`, `rewards`, `playSeconds`, new settings fields.
- `world.cityShading` (shader patches: windows, sign glow, wet roads, power cut), `sky.enableCycle`,
  `graphics.setSunDirection / refreshEnvironment / setBloomStrength / setExposure`,
  `glow.setGlowLevel`, `SunShadows.setDirection`. New events listed in `docs/HANDOFF.md`.
- New input actions `radio` (R) and `photo` (P); touch buttons can be `drivingOnly`.
- HUD: generic `toast:show`. Posters: LED / billboards dark during load-shedding. Police send
  `police:fired`. `?autostart=1` skips the 17+ screen (tests); `&agegate=1` shows it.
- New tool `tools/vibe-check.js` (25+ checks + screenshots). `tools/class-check.js` expects save v5.

Tests (headless Chromium, software rendering, served under the GitHub Pages sub-path): vibe check
passes on Low and Medium (zero console errors); smoke test passes on Low (+touch), Medium and High
(night + rain); class check (36 checks) and crime check pass on Low. Vehicle test on Low: driving,
ramp, drift, carjacking and the rickshaw ride pass; the explosion step passes on its own but can
time out in the full run — the Session 6 code does the same in this sandbox (fixed waits in a slow
software renderer), so it is not a new problem. Pictures of every time of day, rain, load-shedding,
signs, the settings, profile card, 17+ screen and a watermarked screenshot were checked by eye.
**Not tested on a real phone; sounds could not be heard in the test machine.**

Known issues
- All sounds and radio music are code-made placeholders — they sound "retro synth", not like real
  recordings. Real royalty-free files can replace any of them without code changes.
- Night streets have no street lamps or car headlights yet (light comes from windows, signs and
  neon). Pedestrians do not open umbrellas in the rain.
- Lit windows are decided per 3 m cell, so on some buildings a window can be half lit.
- The 3D kit towers' glass glows evenly at night (no single lit windows).
- The reward codes in `data/rewards.json` are samples; `data/links.json` YouTube links are still
  empty (the "under 17" screen shows lesson links once they are filled in).
- Sharing a screenshot needs a browser with the share sheet (Chrome on Android: yes); otherwise
  only Save is shown.

## 2026-11-19 — Social links (Claude Opus 5.5)
- `data/links.json`: YouTube, Facebook and Instagram for Breaking School (SSC) and Breaking Biology
  (HSC). Share-tracking parts of the URLs were removed. The YouTube links now show on the
  "under 17" screen. TikTok and enroll links are still empty.


## 2026-11-19 — Session 8: Release (Claude Opus 5.5)
Breaking City is now an installable app that plays offline, picks the right graphics for the
phone by itself, and has privacy and credits pages. All 8 build sessions are done.

Installable app + offline play
- `manifest.webmanifest` (fullscreen, landscape, relative paths for the GitHub Pages sub-path) and
  new "BC" sunset icons in `assets/icons/` (made by the new `tools/make-icons.js`; replace freely).
- `sw.js` service worker, settings in the new `data/pwa.json` (passed in the worker's URL, so a
  change there updates every player's worker). Game code, data and content (lessons, posters,
  links, rewards) are **network first** (fresh when online, offline copy after an 8 s timeout or
  with no internet); 3D models, pictures and sounds come from the offline copy and refresh in the
  background; three.js (pinned) is saved once; Google Fonts copy first. New releases arrive by
  themselves — no version number to bump. `cacheVersion` wipes every offline copy; `register:
  false` is an emergency off switch.
- `src/core/pwa.js`: registers the worker after the game starts, catches the browser's install
  offer. Settings → **অ্যাপ** row: Install button (or the iPhone / Chrome-menu hint), Privacy and
  Credits links. URL flags `?sw=0` / `?sw=1`; test browsers get no worker unless `?sw=1`.

Performance
- **Automatic quality**: on first launch (until the player picks one) weak devices start on Low
  (`src/core/deviceCheck.js`, rules in the new `data/performance.json`: ≤2 GB RAM, ≤4 cores or a
  known slow GPU). New feature `autoQuality` measures real FPS and steps High → Medium → Low, then
  lowers the resolution on Low (to 60 %), each with a Bangla/English toast. Choosing a quality in
  Settings turns it off. Save gains `settings.qualityAuto` and `settings.resolutionScale` (filled
  in by defaults; save format stays v5).
- Low quality refreshes the sky reflections every 75 s instead of 25 s
  (`data/quality.json → environmentRefreshSeconds`).
- **Lost WebGL context** (phone short on memory): the game saves, pauses and shows "গ্রাফিক্স থেমে
  গেছে" with a Reload button instead of a frozen black screen.

Pages and docs
- `privacy.html` and `credits.html` (Bangla + English, language button, Bangla font through the
  font loader), text in the new `data/pages.json`, social buttons from `data/links.json`.
- New `docs/DEPLOY.md`: GitHub Pages switch-on, publishing each session with a pull request,
  testing on a phone, editing content on github.com, undoing a bad update.
- `docs/HANDOFF.md` v8: how to add a lesson / poster quickly, the release architecture (§12f) and
  the roadmap (§14: Google Sheet lessons, phone tuning, Capacitor Android app, PC polish, better
  models, online save + leaderboards).
- New tool `tools/release-check.js` (offline boot, pages, automatic quality, lost context).

Known issues
- Not tested on a real phone. The automatic quality thresholds are a first guess; send the FPS
  from `?debug=1` on your phone so they can be tuned.
- The install button only appears when Chrome decides the site is installable (usually after a
  few seconds of use); before that Settings shows the Chrome-menu hint. iPhone has no button
  (Share → Add to Home Screen).
- Offline copy holds only what was loaded online: a Low player who never loaded a Medium-only
  model plays offline with the code-built fallback for it.
- Google Fonts is not saved if it failed to load online; offline the phone's own Bangla font is used.
- Credits name "Claude Code (Anthropic)" for programming — edit `data/pages.json` if you prefer
  otherwise. Li Ador Noirrit is still not installed (licence), TikTok/enroll links still empty.

## 2026-11-20 — Update 9: accounts, Google Sheet, full map, more shops, health (Claude Opus 5.5)
The owner's 13 changes in one update.

Accounts and the Google Sheet
- **Sign up / sign in** before the game (new `src/ui/signIn.js`, `src/core/account.js`): name,
  Bangladeshi mobile number (01XXXXXXXXX, also +880… / Bangla digits), class (list in the new
  `data/accounts.json`), 4-digit PIN twice. One account per phone number. Only a salted SHA-256
  hash of the PIN is kept. Several players can share a phone: each account has its own save
  (`breakingCity.save.<phone>`). Players already on the phone are quick buttons on Sign in.
  The first account made on a phone takes over the old single-player save (the owner's progress).
- New shared Google Sheet **"Breaking City — Game Data"** (owner's Drive, editable by owner and
  Claude): tabs **Products** (45 items: names en/bn, price, image, active), **Classes** (YouTube
  class link, thumbnail, description, reward), **Questions** (per class and topic), **Players**
  (written by the game), README.
- `tools/sheets/Code.gs`: the Apps Script web app the owner deploys once (`tools/sheets/README.md`).
  It serves Products/Classes/Questions to the game (the sheet itself stays private), creates
  accounts (refuses a phone number that already exists), signs in (salt + secret pepper hash,
  5 wrong PINs = 15 min wait, a random token per sign-in) and saves progress (cash, health,
  vehicles, weapons, homes, lessons done + the whole save JSON).
- New content adapter `SheetApiAdapter` (`data/sheet.json → apiUrl`, one place for the link):
  lessons come from Classes + Questions, the new content type **products** overrides shop names,
  prices and pictures. Until the link is set everything works from the local files.
- Progress is sent to the Players tab every 60 s and when the game is hidden; signing in on
  another phone brings the newer save.
- HUD: **the player's name** (initial badge + name) replaces Shoumik's portrait; tap it →
  **profile** with name, masked phone, class, online-save state, health / armour / cash bars,
  owned vehicles, weapons (with bullets), homes, clothes, completed lessons, stats, reward codes and
  **Sign out** (asks twice).
- Privacy page rewritten for accounts (`data/pages.json`).

Map
- **Tap the minimap (or M) → full-screen map**: drag, pinch / wheel zoom, ◎ back to you, legend
  with on/off groups, every shop with its icon and name, clinics, health packs. Breaking School and
  Breaking Biology are big pink 🎓 pins with "show the way" buttons at the top.
- **GPS route**: tap any place → "পথ দেখাও" → a yellow line along the roads on both maps; it
  follows you and clears when you arrive.
- **Police on the map** while wanted: officers (blue), police cars 🚓 and the helicopter 🚁 blink on
  the minimap (pinned to the rim when far) and the full map.

Shops, money and health
- 44 shops (was 11): **16 weapon shops** (the most), 8 restaurants (kacchi, khichuri, kabab,
  burgers…), 6 tea/fuchka stalls, 5 clothes shops, 6 **hospitals and clinics**, car/bike shops and
  the property office. Each has its own icon on its sign and the maps.
- Walk into a shop ring → a **price card** (red = you cannot pay). In the shop, an item you cannot
  afford shows "আরও ৳X লাগবে" → the **earn offer**: 📺 YouTube classes, 📝 quiz for money, and the
  way to Breaking School / Breaking Biology.
- **Class landing page** (a small neon-sunset website inside the game): all classes with thumbnail,
  description, reward and status, filter by institute; "ইউটিউবে দেখো" opens YouTube outside the
  game, "কুইজের উত্তর দাও" starts that class's Lesson Check (pays per right answer, once).
- **36 health packs** on sidewalks (+25 % health each, back after 90 s); clinics sell +25 %, +50 %
  and full treatment (`data/shops.json → health`, `data/healthPacks.json`).
- **New players start with ৳1,000 and a pistol with 30 bullets** (`data/economy.json → starter`).
  When the bullets run out: the way to the nearest weapon shop + its ammo price, and if the money
  is not enough, the classes / quiz offer.

Code
- New features `earn` (offer + landing page), `healthPacks`; minimap split into `cityMap.js`,
  `bigMap.js`, `route.js`. New events: `earn:offer`, `earn:landing`, `class:start`, `route:set`,
  `route:clear`, `map:open`, `input:map`, `weapon:empty`; `player:heal { share }`;
  `map:blips` points can carry `icon, label, group, big, small, pin, blink, routeable`.
- `save.load()` takes the account's key; new saves get the starter gun (no format change, still v5).
- Tests: new `tools/session9-check.js` (mocks the Apps Script: sign-up, duplicate number, wrong PIN,
  sync, sign-in on a "new phone", map, route, shops, earn offer, landing → quiz pays, ammo help,
  health pack, police on map) — passes. `class-check` and `crime-check` updated for the starter
  pistol and 44 shops — pass. `smoke-test` passes.

Known issues
- The sheet link is not live until the owner deploys the Apps Script and sends the `/exec` URL
  (5 minutes, `tools/sheets/README.md`). Until then accounts live on each phone only.
- A 4-digit PIN is short; the sheet slows guessing (5 tries / 15 min) but it is not bank-grade.
- Signing in on a second phone makes the first phone's online saves stop (it keeps saving locally)
  until it signs in again.
- Thumbnails need direct image links; none are filled in yet (a colour card with the subject shows).
- Not tested on a real phone yet.

## 2026-11-20 — Sheet link added (Claude Opus 5.5)
- `data/sheet.json → apiUrl` = the owner's Apps Script web app.
- Checked it: it answers "Script function not found: doGet", so the deployment does not contain
  `tools/sheets/Code.gs` yet. Until the owner redeploys with the code, the game falls back to
  its local files (content). Sign-up needs the sheet, so new accounts cannot be made until the
  script works — fix the deployment before merging to main.
- `?autostart=1` (test tools) no longer uses the live sheet unless `&sheet=1` is added.
- Later the same day: the owner redeployed the script (new link in `data/sheet.json`). Checked live:
  content (45 products, 1 class, 3 questions, no player data), sign-up, duplicate number refused,
  wrong PIN refused, sign-in returns the save, save updates the Players row (phone keeps its 0,
  PIN only as a hash). The test player was deleted. The game loads content from the live sheet
  with no errors. `Code.gs` now opens the sheet by id (`SHEET_ID`).

## 2026-11-21 — Update 9b: death = new session, free after the penalty (Claude Opus 5.5)
- **Health 0 = dead → a new session**: WASTED banner, then he starts again at the game's start
  point (Shahbag, `data/player.json → spawn`) with full health. Only **৳500** is cut (never below
  ৳0; `data/economy.json → wasted.fee`). Vehicles, weapons, bullets, homes, clothes and lessons
  all stay (`loseWeapons: false`). Screen "নতুন সেশন শুরু". Was: hospital, 10 % bill, weapons lost.
- **Free after the penalty**: after paying the bail or finishing the jail questions (and after a
  new session) every police officer, pickup, road block and the helicopter leave at once
  (`police:standDown`), and for `bail.freeSeconds` (60 s) no crime adds stars (`wanted:amnesty`).
  Cause found: units only "retreated" past him, and a car set on fire during the chase could
  explode after the arrest and count as a new crime, bringing the stars back. Toast "তুমি এখন মুক্ত।".
- `tools/crime-check.js` checks both (all police gone after bail, a late explosion adds no stars,
  death cuts ৳500 and keeps everything, new session at the start point).

## 2026-11-21 — Roadmap 2 · Session 1: street look (Claude Opus 5.5)
Update 9b and the Roadmap 2 plan were merged into `main` first (pull request #2).

The streets now look lived-in, by day and at night. Free CC0 models only.
- **Street lamps** (~1,590) along every block, arm over the road, grey steel (Kenney City Kit
  Roads, CC0). At night the bulbs glow and soft warm **light pools** appear on the ground; on
  Medium 2 and High 6 **real lights** follow you to the nearest lamps (cars, people and walls get
  lit). Lamps fade in with the lit windows and go dark during load-shedding. **Double lamps** in
  the parks (~70).
- **Benches** (~290, sidewalks and parks), **dustbins** (~340, green / yellow / blue), green
  **waste containers** in the small lanes (~240), **pole transformers** (~180).
- **17 construction sites**: buildings next to a main road wrapped in **bamboo scaffolding**
  (Dhaka style), half with a see-through green net, a site fence on the sidewalk, cones and
  barriers at the kerb.
- **14 steel foot overbridges** across main roads with side panels, roof, lamps under the roof and
  stairs down to both sidewalks (solid; not climbable yet). Never under the MRT / flyover, next to
  a landmark, on a stunt ramp or at a bus stop.
- **More street trees** in the gaps between poles.
- **More signboards**: boards across the first upper floor (coaching centres, doctors' chambers…)
  and big rooftop name boards; 16 new Bangla names (56 in all). Shop names are re-shuffled.
- Everything is solid: lamps, benches, bins, containers, transformers, site fences, barriers,
  footbridge stairs (people walk round them).

Code
- New `src/world/street/` (`index.js` StreetDressing = `world.street`, `plan.js`,
  `footbridgePlan.js`, `footbridges.js`, `meshes.js`); new feature `streetLights`; new data file
  `data/street.json`; `data/quality.json → streetLights` (0 / 2 / 6); `data/signboards.json →
  upper, roof` + names; asset id `model.street.props` → `assets/street/street-props.glb` (85 KB).
- Packing tool `tools/street-kit/pack-props.js` (+ `recipes.json`): Kenney GLBs → one GLB with
  vertex colours (palette baked), grey recolour, metres, bulbs split off as `.glow` meshes.
- Small street props are merged into one mesh per chunk (plus one for bulbs and one for light
  pools), scaffold cells and nets are instanced. Own seeded random numbers: buildings, poles and
  old trees are exactly where they were.
- `cityShading.windows` getter (night level).
- Test: new `tools/street-look-check.js` (counts, day/night lamps, real lights per quality,
  solid footbridge stairs, photos) — passes on Medium and Low. `smoke-test` passes.
- Cost at the start corner (headless): by day Low 143 → 157 draw calls, Medium 282 → 310; at night
  Low 143 → 162, Medium 284 → 322 (560k triangles incl. the shadow pass).
- Older tests compared before/after this session: poster-check (LED, entrance, bus/rickshaw
  adverts), vehicle-shots (ramp jump, drift) and the last crime-check step fail the SAME way on the
  code before this session (software-rendering timing, not this change); the star-fade check is
  timing-sensitive and passed on a rerun. vibe-check (power, times) and smoke-test pass.

Known issues
- Footbridges cannot be climbed yet; they are decoration with solid stairs (NEXT.md).
- Light pools are flat discs at kerb height (they float 15 cm over the road surface).
- The Quaternius street pack could not be downloaded (Google Drive quota); Kenney models used.
- Not tested on a real phone yet — please check FPS at night on Medium (`?debug=1`).

## 2026-11-21 — Roadmap 2 · G1: fast start, gradual loading, real trees (Claude Opus 5.5)
Session 1 was merged into `main` (pull request #3). Owner: "expand the game, more graphics, but
it must launch as soon as possible; each new area loads gradually; hosting can be paid if needed".

Faster start (measured at 8 Mbps / 80 ms, headless): Low 11.7 → **7.5 s**, Medium 20.5 → **13.0 s**;
on a slow network (200 ms) Low 21.7 → 13.0 s, Medium 31.0 → 18.5 s.
- **All 3D models compressed** with meshopt (`tools/compress-models.js`): 18.5 → 9.4 MB, same look
  (Shoumik 4.2 → 1.9 MB). The registry reads them (`gltfLoader()` + MeshoptDecoder) and turns
  the vertex data back to floats once.
- **Downloads start at once** (`src/core/streamer.js`): the start area's models begin downloading
  the moment the settings arrive — while the player signs in and while the city is built.
- **Feature code loads in parallel** (was one file after another).
- **modulepreload list** in `index.html` (`tools/make-preload.js`): the browser fetches all 165
  code files + three.js add-ons at once.
- **Gradual loading after the start** (new feature `streaming`, `data/streaming.json`): MRT
  trains and every gun download in the background while FPS is fine; `areas` groups load when
  Shoumik comes near (ready for the airport, cantonment, river... of Roadmap 2).

Graphics
- **Real 3D trees** (Kenney Nature Kit, CC0, `assets/nature/trees.glb`, 40 KB): round trees, oaks
  and three kinds of **coconut palm**, mixed per district (more palms in Gulshan and by the
  lakes, few in Old Dhaka). Medium/High, near the player; the simple trees stay far away and on
  Low. Tree shadows on High only.

Code / data
- New: `src/core/streamer.js`, `src/features/streaming/`, `data/streaming.json`,
  `tools/compress-models.js`, `tools/make-preload.js`, `tools/street-kit/trees.json`
  (`pack-props.js --recipes`, `colors` per kit material).
- `data/quality.json → realTrees, treeShadows`; `data/world.json → props.tree.models`;
  asset id `model.nature.trees`; hero buildings load through the registry.
- docs/ROADMAP-2.md: new "Graphics + size track" (G2 buildings, G3 ground/water, G4 effects)
  and the size rules.

## 2026-11-21 — Roadmap 2 · Session 2: more cars and weapons (Claude Opus 5.5)
G1 was merged into `main` (pull request #4).

Vehicles (Kenney Car Kit, CC0, repainted per colour; 0.40 MB for all seven)
- **Hatchback** ৳25,000 · **Pickup** ৳45,000 · **Microbus** ৳55,000 · **Box truck** ৳80,000 ·
  **Luxury car** ৳1,20,000 — sold at the car showroom, and in traffic (more microbuses and
  pickups in Motijheel / Old Dhaka, luxury cars in Gulshan).
- **Police jeep**: one in three police cars in a chase is a jeep.
- **Army truck**: plain olive, no insignia; drives around Sher-e-Bangla Nagar (the cantonment
  comes in Session 8).

Weapons (9 new, in all 16 weapon shops)
- Knife ৳800, heavy pistol ৳9,000, mini SMG ৳13,000, combat shotgun ৳24,000, carbine ৳30,000,
  bullpup rifle ৳42,000, marksman rifle ৳60,000 (unused guns of the Ultimate Gun Pack).
- **Grenades** ৳6,000 for 3: thrown like molotovs, bounce to a stop, explode after 2 s.
- **Grenade launcher** ৳90,000 (+ ৳5,000 for 4 shells): the shell explodes on contact.
- Explosions throw and burn nearby cars, knock down / kill people, hurt Shoumik if he is close,
  and are a crime (60 heat). Ammo boxes for every new gun.

Code / tools
- `tools/car-kit/pack-cars.js` (+ `cars.json`); `damage.js → fireball(), blast()`,
  `fleet.blast()`; `throwing.js` handles molotov / grenade / launcher shells; police car types list.
- Products tab: the Google Sheet could not be written from here — rows are in
  `tools/sheets/products-roadmap2-s2.csv` for the owner to paste (the game sells the items anyway).
- Tests: crime-check buys and uses knife, grenade and launcher (pass); vehicle gallery 19 types.

## 2026-11-21 — Roadmap 2 · Session 3: bigger world (Claude Opus 5.5)
S2 was merged into `main` (pull request #5).

The city is no longer walled in. Around it there is now about 3.5 × 3.9 km of land
(`src/world/terrain/`, all numbers in the new `data/terrain.json`):
- **Northern Paddy Fields**: green and golden rice plots with earth bunds between them (drawn
  sharply per pixel by a small shader), paddy clumps, bushes, bamboo, palms, log piles, ponds
  and a lotus pond.
- **Golden Sand Desert** (west): rolling dunes, tall and short cacti, red rocks and rock
  spires, dry bushes, and an **oasis** ringed by palms.
- **Coconut Coast** (east): coconut groves, then a wide **beach** with umbrellas, canoes,
  tents and rocks, and the **sea** (Bay of Bengal) out to the horizon. The sea stops you a
  few metres into the water (boats come in Session 7).
- **The Buriganga** now flows into the sea, with sandy banks, and a road bridge, the
  **Buriganga Bridge**: 9 m high with lamp posts that light up at night. It leads to the
  **Char Lands** (south bank): more fields and ponds.
- **Green Hills** along the outer edge (west, north, south) with forests, pines, boulders
  and crags; far **mountains on the horizon** that follow the time of day.
- **Highways out of the city**: Northern Highway, Desert Road, Beach Road, Marine Drive along
  the beach, Fields Link Road and Char Road (asphalt with painted lines; they climb into the
  hills).
- **Lakes and ponds in the city**: Gulshan Lake (east edge of Gulshan, one road bridge) and
  stone-edged park ponds: Ramna Park, Banani Lake Park, Dhanmondi Pond.
- Walking or driving out of the city shows the zone name (like the districts). Cars follow
  the hills and tilt with them.
- **Map**: the whole land is painted on the minimap and full map, with 8 new points
  (🌾 Countryside group in the legend). The GPS route to a countryside spot follows the city
  roads and then the right highway (or the bridge).
- **Rides**: 4 new rickshaw/CNG destinations at the city exits: Northern Highway, Desert
  Road, Beach Road, Buriganga Bridge.

Fast start kept: the ground, roads, bridge and water are code (no download). The
countryside models (Kenney Nature Kit, CC0: `assets/nature/outskirts.glb`, 88 KB) download
only when Shoumik comes near an edge of the city (`data/streaming.json → areas`, one group
per zone). Terrain tiles are built a few per frame near the player (fine grid nearby, coarse
further away); props are planted at most two tiles per frame.

Code / data / tools
- New: `src/world/terrain/` (index, field, tiles, props, roads, backdrop, noise),
  `data/terrain.json`, `tools/terrain-kit/outskirts.json` (pack recipe),
  `tools/world-check.js` (test + photos).
- Changed: `world.js` (`world.terrain`, `terrainAt`, `areaAt`, heights include the land,
  no city-limit walls), `water.js` (sea, ponds, river ends at the sea), `layout.js` (area
  type `pond`), `groundMesher.js` (open city edge, pond parks, bridge gap), vehicles
  `physics.js` / `fleet.js` (follow the land), `roads.js` (`nearestJunction` clamps to the
  grid), minimap (`cityMap.js` paints the land; canvas origin `ox/oz`), `route.js`, player
  (zone names), `data/districts.json`, `data/places.json`, `data/streaming.json`,
  `data/assets.json`, `data/strings.json`.
- Test: `node tools/world-check.js --three <dir> --out <folder>` — all checks pass
  (streaming, height = drawn ground, sea/river/pond/edge collisions, bridge deck 9 m, a car
  driven over the bridge to the south bank, map + GPS). Smoke test passes.

Known issues
- AI traffic, pedestrians and police stay on the city roads (the countryside is quiet).
- Mountains are pale in the daytime fog on Low/Medium (short view distance).
- The sea and river cannot be entered yet (boats: Session 7).

## 2026-11-21 — Roadmap 2 · Session 4: three big hotels, waiter, food menu, bar (Claude Opus 5.5)
S3 was merged into `main` (pull request #6).

Three big hotels stand in the city (on the map, the full map legend "🏨 Hotels", and as
rickshaw / CNG destinations):
- **Breaking Hotel** (Gulshan, block 11,3): a 25-floor dark-glass tower with pink/cyan neon,
  slanted crown and beacon. Inside: lobby, restaurant (fast food) and a **bar + dance lounge**.
- **Shoumik's Culinary** (Hatirjheel, block 11,8): cream and gold, golden crown; mixed menu.
- **Bengali Heritage** (Old Dhaka, block 11,14): red brick with white Mughal arches and domed
  kiosks; Bangladeshi menu.
Every hotel: canopy with a red carpet, bollards (cars cannot drive in), plants, lamps, a name
board, the name on the podium and the tower.

Walk in through the **sliding glass doors** → short fade → the inside: lobby (reception desk
with a receptionist, sofas, plants, chandeliers, the hotel name over the arch) and the
restaurant (16–28 tables with chairs, a kitchen door, a glowing serving counter, paintings),
with diners already eating. The camera comes closer indoors, the room lights itself (same by
day and night) and there is no rain inside.

**Eating**: stand next to a free table → ‘ঢোকো’ / E → Shoumik sits, the **waiter walks over**
from the kitchen, the **menu card** opens (tabs: দেশি খাবার / ফাস্ট ফুড / মিষ্টি / পানীয়; price +
health on every line; up to 4 items) → pay → the waiter goes to the kitchen and comes back
with the dishes **on his tray** → he puts them on the table → each dish is eaten (shrinks) and
gives its health. ‘ঢোকো’ again = order more; Jump = stand up. At the bar the bartender serves
drinks across the counter. On the dance floor ‘ঢোকো’ = dance (adults only, plain party dancing,
soft drinks and mocktails only — no alcohol).

**Menu: 58 items** (`data/menu.json`, prices in `data/economy.json → prices.food / drink`):
22 Bangladeshi (kacchi, tehari, khichuri, bhuna khichuri, ilish curry, beef bhuna, chicken
roast, morog polao, fuchka, chotpoti, singara, samosa, piyaju, beguni, paratha + egg, haleem,
kabab, mishti doi, roshogolla, chomchom, jilapi, payesh), 16 fast food and other (burger,
pizza, fried chicken, fries, sandwich, noodles, fried rice, pasta, hot dog, sushi, steak,
salad, ice cream, cake, doughnut, pancakes) and 20 drinks (tea, milk tea, coffee, cold coffee,
lassi, borhani, mango / orange juice, lemonade, green coconut water, sugarcane juice,
chocolate / strawberry milkshake, cola, lemon soda, orange soda — no brands —, mint mojito,
blue lagoon, fruit punch mocktails, bottled water). Each has its own **3D dish**: 23 CC0 food
models (Kenney Food Kit + Quaternius Ultimate Food Pack, `assets/food/food.glb`, 242 KB after
meshopt) and code-built plates, bowls, glasses, bottles, coconuts and Bangladeshi dishes.
All items are in the **Products tab** of the Google Sheet (kind `food` / `drink`, new `heal`
column): the sheet can change name, price, heal or switch an item off.

Fast start kept: the food models and the insides stream in (`data/streaming.json → areas`
`hotel-<id>`) only when Shoumik comes within 260 m; the doors stay shut ("opening…") until then.

Code / data / tools
- New: `src/world/landmarks/hotels.js` (outside), `src/features/hotels/` (index, interior,
  staff, order, menu, dishes), `src/ui/hotels.css`, `data/hotels.json`, `data/menu.json`,
  `tools/food-kit/` (pack-food.js + food.json), `tools/hotel-check.js`,
  `tools/sheets/products-roadmap2-s4.csv`.
- Changed: `src/audio/boombox.js` (moved from hotspots, shared with the bar), `collision.js`
  (`setFlags`), landmarks index (hotel builder, `signUv`), dayNight (indoor light), weather
  (no drops inside), product validator (kind `drink`, `heal`), sheet adapter (`heal`), big map
  legend, `data/places.json`, `landmarks.json`, `pedestrians.json` (waiter / waitress),
  `economy.json`, `strings.json`, `streaming.json`, `assets.json`, `features.json`,
  `pages.json` (credits), `shops.json` (khichuri name).
- Test: `node tools/hotel-check.js --three <dir> --out <folder>` — all checks pass for all three
  hotels (streamed inside, walk in/out, indoor camera, sit, waiter, menu, Taka paid, food served,
  health gained, stand up, bar + bartender, dancing). Smoke test, session9-check and
  class-check pass.
- The live Google Sheet (Products tab) was updated: 50 new menu rows (kind food / drink), a new
  `heal` column (filled for the old food rows too), and the khichuri row (Khichuri, ৳120).

Known issues
- The waiter walks through other diners' chairs in a straight line sometimes (no path finding).
- Arms do not hold the tray (it floats in front of the waiter's chest).
- Street stalls still sell tea / borhani / lassi as kind `food`; the hotel uses kind `drink`
  (two sheet rows if you want to change both prices).

## 2026-11-26 — Roadmap 2 · Session 5: real 3D people and animals (Claude Opus 5.5)
**People.** On Medium and High the people nearest to Shoumik (10 on Medium, 18 on High, within
30 / 42 m) are now **rigged, animated 3D people** instead of the code-built shapes; everyone
further away, and everyone on Low, stays code-built exactly as before. Because the switch happens
inside the shared crowd renderer, **every** kind of person gets it with no change in behaviour:
pedestrians (walking, crossing, fleeing, cowering, fighting back, falling, lying dead), hotspot
dancers, police on foot (cap, gun, aiming, shooting), carjacked drivers, and in the hotels the
waiter, bartender, receptionist, diners and bar dancers.
- Body: Kenney "Animated Characters 3" (CC0). Animations: Shoumik's own Mixamo clips retargeted
  onto it — idle, walk, run, sit, dance (2 kinds), clap, fall down, hit, punch, aim, shoot, drive,
  shout — plus three made for this game: **cower** (crouched, hands over the head) and
  **carry idle / carry walk** (both hands forward, palms up).
- **The waiter holds the tray in his hands** (the tray now follows his hands while he walks).
- Dhaka clothes: one grey texture is recoloured per person by body region, plus added pieces:
  shirt-pant, office shirt + tie, **panjabi** (long shirt), **lungi**, **saree** (with the anchal
  over the shoulder), **salwar-kameez** with orna, **hijab** (hood + cape), long hair / bun,
  caps and bucket hats, backpacks, hand bags, the hawker's basket, gamcha, gold chains, police
  uniform + vest + gun, waiter uniform, and Gen-Z street outfits at the hangout spots. Skin tones
  and black hair from data/pedestrians.json. Everyone is an adult and modestly dressed.
- Gradual loading: the people model (506 KB) and their texture (96 KB) download right after the
  start (data/streaming.json → afterStart, Medium/High only); the code-built crowd is shown until
  they arrive. Nothing extra is downloaded on Low.

**Animals** (code-built, instanced, no download): **stray dogs and cats** on the sidewalks,
**cows** (Deshi, with the hump) and **Black Bengal goats** in Old Dhaka's lanes and the countryside
fields, **crows** (grey neck) on the wires and roof edges, **ducks** on the lakes and ponds
(Dhanmondi, Hatirjheel, Gulshan Lake, the park ponds and the village ponds). They wander, lie
down, graze, look around, swim and bob; a gunshot, an explosion or a crash makes them run (crows
and ducks fly away); a car coming at them makes them jump aside — hitting one with a car only
makes it hop and run off (no gore, no injuries). 9 / 18 / 28 at most on Low / Medium / High.

Code / data / tools
- New: `src/entities/people/real/` (realPeople.js, skinPainter.js, attachments.js),
  `src/features/animals/` (index, models, render, spots, brain), `data/people.json`,
  `data/animals.json`, `assets/people/people.glb` + `skins.png`, `tools/people-kit/`
  (pack-people.js, page.js, people.json), `tools/people-check.js`.
- Changed: `crowd.js` (3D tier, `add(look, pose, animator)`), `looks.js` (`look.desc`),
  `animator.js` (`speed`), pedestrians / hotspots / police officers / hotel staff pass their
  Animator, hotel `Server` sets `person.carryObject = tray`, `config.js` (people, animals),
  `features/index.js` + `data/features.json` (animals), `data/assets.json`, `data/streaming.json`,
  `data/pages.json` + `assets/CREDITS.md` (credits), index.html preload list.
- Tests: `node tools/people-check.js` — all checks pass (counts per quality, 20 archetypes in 3D,
  13 animations with the feet on the ground, street day/night, hotel waiter + tray, guests, bar
  dancers, police on foot, animals per quality and place by day and night, a gunshot scares
  them, no console errors). Smoke test, hotel-check (all three hotels) and crime-check pass.
- Cost (headless, Shahbag start): Medium 356 → 360 draw calls with 8 real people, High 436 → 453
  with 14 (+ shadows); Low unchanged.

Known issues
- Google Drive refused every Quaternius download on 2026-11-26 ("Quota exceeded"), so the 3D
  people use Kenney's body (big-headed, slightly cartoony; the head is shrunk to 78 %) and the
  animals are code-built. See docs/NEXT.md for switching to Quaternius when the ZIPs are uploaded.
- One body shape for men and women (women differ by face, hair, clothes and height).
- 3D people play actions full-body (an officer stops his walk animation while aiming).
- Lungis / sarees are stiff tubes that swing with the thighs (no cloth simulation).
- Crows on wires can sit a little above or below the wire (wires sag randomly).

## 2026-11-26 — Roadmap 2 · Session 6: ride with other people (buses, MRT, trains)
Shoumik can now ride a local bus, MRT Line 6 and a new railway line, sitting inside with other
passengers.

Riding
- **Buses** (`src/features/buses/`): stand at any of the 162 bus-stop shelters for a moment (not
  while wanted or right after a shot) → a bus is called,
  drives up the road and stops (people get off and on) → E at the front door → pay ৳20 → he sits
  inside. The bus drives a line and pulls up at every stop on the way. Each stop has a name (the
  nearest place: "শাহবাগ / Shahbag", numbered when two share a place).
- **MRT** (`src/features/metro/`): walk to the stairs under a station → E → he waits on the
  platform (ETA shown) → a train stops → E → pay ৳40 → sit inside. E with no train = back down.
- **Railway** (new, `src/world/landmarks/railway.js` + `src/features/railway/`): a broad-gauge
  ground line from **Kamalapur Railway Station** (east edge of the city, Kamalapur-style wavy
  umbrella roof) along the coast fields to **Coconut Coast** and **Sobujpur** in the northern
  paddy fields (2.3 km). Walkable platforms, station houses with Bangla + English name boards,
  lamps, benches. One train (engine + 3 coaches; real Quaternius Train Pack cars on Medium/High,
  code-built on Low) shuttles up and down; walk onto a platform → it waits → E → pay ৳60. A
  moving train knocks you down if you stand on the track.
- **Getting off**: নামো / E / Jump = get off at the next stop. **Big map (M)**: tap a stop or station
  while riding → "এখানে নামবো / Get off here" → the GPS shows it and the ride ends there. ⏩ = fade
  and jump to just before the next stop.
- **HUD**: line name, next stop (Bangla first, English second), the picked stop, buttons
  নামো · 🎥 view · 🗺 pick a stop · ⏩ next stop.
- **Camera**: inside view (from the back of the cabin, drag to look around) or outside (chase cam
  behind the vehicle) — 🎥 button or C. Cabins have seats, poles, ceiling lights and an open
  window band you look through.
- **Wanted**: stars do not fade while riding (`wanted:hold`); with 2+ stars the police stop the
  bus after a few seconds and push him out.

Passengers
- Varied Dhaka adults (data/transit.json → passengers.archetypes) sit or stand inside; at each
  stop 0–2 walk out of the door and away, 1–2 walk up and get on. They go through the shared
  crowd with their Animator, so the nearest are real 3D people on Medium/High (sit pose; the bus
  driver uses the drive pose) and code-built on Low.
- Only while he rides or waits at that stop / platform, and only the vehicle he rides plus the
  nearest ones get passengers: 5/4 (bus/train car) on Low,
  8/7 on Medium, 11/10 on High; 1 / 2 / 3 vehicles.

Fixed
- MRT trains could roll straight through a station: the next stop was re-picked every frame and a
  station less than 1 m ahead stopped counting. A train now fixes its target stop when it
  departs (`LineTrain.target`).

Code / data / tools
- New shared code `src/entities/transit/`: `lineTrain.js` (the MRT train class, moved out of the
  metro feature, now also the railway's), `trainModel.js` (moved from `features/metro/model.js`),
  `lineRide.js` (station → platform → board → ride → get off), `rider.js` (Shoumik's seat, ride HUD,
  inside/outside camera, fade), `cabin.js` (insides + seats), `passengers.js`, `fares.js`.
- New features `buses`, `railway`; `metro` now uses LineTrain + LineRide. `ChaseCamera.setInside()`.
- New `data/transit.json`; `data/economy.json → fares` (bus 20, metro 40, train 60);
  `data/landmarks.json → railways, railwayColors`; strings `transit.*`, `map.group.transit`.
- The Products tab can override fares (kind `fare`, product_id bus / metro / train) — three rows
  were added to the Google Sheet (`tools/sheets/products-roadmap2-s6.csv`); the validator accepts
  kind `fare`.
- Vehicles feature: the service bus cannot be carjacked; E belongs to a bus/train prompt while one
  shows (`game.transitPrompt`). Big map: points can carry an `action` button. Countryside props stay
  off the railway (`terrain.props.clearAt`).
- No new model files: the trains reuse the Quaternius Train Pack already in `assets/trains/` (CC0).
- Test: `node tools/ride-check.js --three <dir> --out <folder> [--only bus,metro,train,counts,night]`.
- Tests (headless, Medium): `tools/ride-check.js` — all checks pass (bus: called, arrives, E boards,
  ৳20, 7 passengers, HUD next stop, two stops with ⏩, gets off at the stop, police stop at 2 stars;
  MRT: stairs → platform at 10.9 m, train stops, ৳40, passengers, map "get off here" + GPS, arrives
  at Motijheel's stairs; train: Kamalapur platform, ৳60, passengers, Jump → off at Coconut Coast on
  the platform; passengers per car Low 4 / Medium 7 / High 10, code-built on Low; night photos; no
  console errors). Smoke test, hotel-check (Breaking Hotel) and crime-check pass. vehicle-shots
  (ride, traffic): the hired rickshaw ride works, but "the puller is pedalling (1 m)" fails — the same
  on the previous main (timing in the slow headless browser). people-check: counts pass; gallery 1–2
  show 6 of 7 real 3D people — also the same on the previous main.

Known issues
- The MRT stairs are a fade (you do not climb them); the platform wait is a standing pose.
- Cars on the highways drive over the railway at the two level crossings (no gate, the train does
  not stop them); a train only knocks down Shoumik on foot.
- From outside you cannot see passengers through the bus windows (only in the inside view).
- Bus lines are random (a line picks a far stop as its end and is extended); stops are named after
  the nearest place, so several share a name with a number ("শাহবাগ ২").
- Headless tests run ~4× slow-motion: ride-check takes 20–30 minutes.

## 2026-11-26 — Roadmap 2 · Session 7: water — boats, ghats, boat club, the Buriganga launch
Shoumik can now drive boats on the lakes, the Buriganga river and the sea, and ride a river
launch with passengers.

Boats
- **Ghats** (⚓ on the map): Hatirjheel, Gulshan Lake, Dhanmondi Lake, the Buriganga (Old Dhaka)
  and Coconut Beach. Each has a wooden jetty and boats moored bow-out in a row. Free country boats
  (নৌকা) wait at every ghat; the boats you own wait at whichever ghat you walk to.
- **Drive**: stand near a boat → E → at the helm. Stick / W-S throttle and reverse, A-D rudder,
  Jump brake, H horn; the HUD shows the speed. Boats stay on open water and bounce off the bank,
  rock on the waves, lift the bow at speed, lean into turns and leave a foam wake. E near a bank
  or jetty = step onto dry land ("নামতে তীর বা জেটির কাছে যাও" when there is none).
- **Boat club** (🚤 Hatirjheel Boat Club): speedboat ৳60,000 (blue), speedboat ৳75,000 (green),
  yacht ৳250,000. Bought boats are saved (`save.data.owned.boats`).
- Types: country boat 4.5 m/s, speedboats 24–26 m/s, yacht 13 m/s (`data/boats.json`).

The Buriganga launch
- One river launch shuttles Babubazar Launch Ghat → Sadarghat Launch Terminal → Sea Mouth Ghat
  (where the river meets the Bay). Walk to a ghat on the bank → E → wait on the floating pontoon
  (gangway to the bank) → the launch comes alongside → E, ৳50 → sit on the deck with passengers
  (8 on Medium). Get off at the next ghat (নামো / E / Jump) or pick a ghat on the big map; ⏩ skips.
  Inside view = the passenger deck; outside = behind the launch.

Models and size
- New `assets/boats/boats.glb` (80 KB, meshopt): Kenney Watercraft Kit 2.1 (CC0) — speedboats,
  sail yacht, rowing boat, and the small ocean liner as the river launch; palette baked into
  vertex colours with `tools/food-kit/pack-food.js` (now takes `--recipes` / `--name`; recipe
  `tools/boat-kit/boats.json`). Streamed after start (`data/streaming.json → afterStart`);
  code-built boats / launch until it arrives. Credits: `assets/CREDITS.md`, `data/pages.json`.

Code / data
- New: `src/world/waterMap.js` (`world.waterAt`), `src/features/boats/` (boat, docks, wake, index),
  `src/features/ferry/`, `src/entities/boats/models.js`, `data/boats.json`, `tools/boat-check.js`,
  `tools/boat-kit/boats.json`, `tools/sheets/products-roadmap2-s7.csv`.
- Changed: shops (kind `boats` → `boat:grant`), `data/shops.json` (boat club), economy
  (`prices.boats`, `fares.launch`), `data/transit.json` (launch cabin, passengers, camera), save
  (`owned.boats`), validators (Products kinds `boats`), LineRide (kind-specific prompt strings),
  Passengers (counts per kind), big map legend (boats), strings `boat.*`, `transit.*.launch`.
- Products tab: 4 new rows (speedboat, speedboatGreen, yacht; launch fare).
- Tests (headless, Medium): `tools/boat-check.js` — all checks pass (5 ghats on dry land with
  mooring spots; Buriganga: E into a country boat, it moves, driving into the bank never leaves the
  water, E out onto dry land; boat club: speedboat + yacht ৳310,000 paid and saved, both wait at the
  beach jetty, the speedboat reaches 15+ m/s on the sea, yacht; launch: Sadarghat pontoon, launch
  alongside, ৳50, 8 passengers, map pick → off at the Sea Mouth Ghat on the bank; night photos; no
  console errors). Smoke test, ride-check (bus, MRT, train), class-check (shops), crime-check and
  hotel-check pass.

Known issues
- Hatirjheel is several small basins between its road bridges (boats cannot pass under them);
  the river and the sea are the big open water.
- Boats pass through the moving launch and the country boats painted at Sadarghat.
- No swimming: you only get out of a boat at a bank or jetty; the jetties are decoration (you get
  in from the ghat spot on land, up to 10 m from the boat).
- Boats cannot reach the countryside ponds; the Buriganga Bridge piers do not stop boats.

## 2026-11-26 — Roadmap 2 · Session 8: the cantonment and the army
A walled army cantonment now stands north of the city, with soldiers, army trucks and tanks —
and its own wanted rules.

Cantonment
- **Dhaka Cantonment** (ঢাকা সেনানিবাস, 🪖 on the map, name on the HUD when he walks in): a flat,
  walled 280 m square in the Northern Paddy Fields west of the Northern Highway; **Cantonment
  Road** leads from the highway to the main gate. Boundary wall with posts and a green band, gate
  pillars with a Bangla + English name board, a red-white barrier that lifts for vehicles, a guard
  post + sentry box, three watchtowers, three barracks, an office block, the officers' mess, a
  parade ground with a saluting dais and a flag pole (plain green pennant), a vehicle yard with a
  shed, roads, trees and lamps that glow at night. Plain olive colours, no real army insignia.
- Gradual loading: built in code only when Shoumik comes within ~560 m (`data/streaming.json →
  areas → cantonment`); nothing is downloaded.

Army
- Soldiers (3D people in olive uniforms with rifles; code-built on Low) guard the gate, stand
  inside and patrol. Army trucks and tanks are parked in the yard; a truck drives round the ring
  road and a tank round the parade ground.
- **Tanks** (code-built, `src/entities/vehicles/modelsMilitary.js`): tracked hull + a turret that
  turns towards the target; shells fly and explode like a grenade. Shoumik cannot get into a tank.
- **Visitor pass**: E at the guard-post window, ৳500, 5 minutes inside without trouble.
- **Wanted rules**: near the gate without a pass the guards shout a warning; inside = **1 star**
  and the guards come to arrest him. Attacking a soldier or an army vehicle = **5 stars** and the
  army alert: soldiers shoot, extra soldiers, army trucks (crew jumps out) and tanks chase him and
  fire. Riding / driving never clears stars. Busted and wasted work as before; then the army
  stands down (soldiers back to their posts, tanks drive home).
- Counts per quality (`data/army.json → quality`): Low 3 soldiers + 1 tank, Medium 5 + 2,
  High 8 + 3; at the army level Low adds 2 soldiers, 1 truck, 1 tank.

Code / data
- New feature `src/features/army/` (index, base, rules, soldier, drive, tank, shells, units),
  `src/entities/vehicles/modelsMilitary.js`, `data/army.json`, `tools/army-check.js`.
- Terrain: new `pads` layer (flat ground for built-up areas; the S10 airport can use one),
  Cantonment Road; vehicles: type `tank` (style `tank`), `tags.noBoard`; crime: `army:sight`
  counts like police sight, `army:killed` counts as a kill; economy crimes `trespassArmy` (30) and
  `attackArmy` (1000); strings `army.*`; credits note (code-built, no new files).
- The Quaternius Tank Pack (CC0) was tried but Google Drive answered "Quota exceeded" — the tank is
  code-built for now (docs/NEXT.md says how to swap the model in).
- Tests (headless, Medium): `tools/army-check.js` — all checks pass (built only when near, flat
  ground, solid walls + open gate, zone name, map blip; residents; tank + truck drive inside;
  pass ৳500 → no star; warning → 1 star (trespassArmy) → guards arrest → BUSTED → bail; shooting a
  soldier → 5 stars, alert, extra soldiers, trucks and a tank chase, the turret aims at him, shells
  fire and explode; stars stay in a car; WASTED → army stands down; counts Low 3/1/2, Medium 5/2/3,
  High 8/3/4 match the data; day + night photos; no console errors).
  Smoke test, crime-check, ride-check (39 checks) and boat-check (23 checks) pass. people-check:
  everything passes except "gallery: 7 people are real 3D" (4–6 of 7) — the same check fails on the
  previous main too (timing in the slow headless browser), not caused by this session.

Known issues
- The tank is code-built (no CC0 model downloaded yet).
- Soldiers do not drill on the parade ground; buildings are not enterable (S11).
- The police also come at 5 stars (their helicopter too), so the army level is crowded on High.
- A tank chasing through the city follows the road grid but can still get stuck on corners for a
  moment (it backs off and tries again).

## 2026-12-01 — Jolt Physics extras (owner-approved)
Explosions now throw things around on Medium and High.

- **Debris**: every explosion (grenade, launcher shell, car blowing up, tank shell) throws chunks of
  burnt metal, concrete and glass that bounce off the ground and walls and vanish after ~8 s.
- **Flying wrecks**: an exploding vehicle flies up, spins and lies where it lands — on its roof or
  side, too — until something pushes it. Tanks, buses and army trucks only hop.
- **Thrown people**: people near a blast are thrown through the air, tumble and land.
- Jolt Physics (MIT, `jolt-physics@1.1.1`, WebAssembly, ~0.9 MB compressed) is pinned in the import
  map and downloaded only on Medium/High, 4 s after the start (not before playing). Low never
  downloads it; if it fails to load, explosions look as before. Driving, walking and collisions
  still use the game's own arcade physics (CLAUDE.md updated with the owner's approval).
- Code: `src/entities/physics/joltWorld.js` (the only file that talks to Jolt),
  `src/features/physicsFx/` (index, debris, flights), small hooks in `vehicle.js`, `fleet.js`,
  `crowd.js`, `realPeople.js`; `data/physics.json`; `tools/physics-check.js`.
- Tests (headless): `tools/physics-check.js` — all checks pass (Low: no Jolt download, explosion as
  before; Medium: Jolt loads after the start; 12 chunks fly up to 4.5 m and land on the ground, none
  below it; a pedestrian is thrown and lands; an exploding car flies 3.3 m high and lies on its roof;
  everything cleaned up; Jolt step ~0.01–0.6 ms per frame; no console errors).

Known issues
- Thrown people tumble as one stiff body (no bending limbs yet — real ragdolls are an idea in NEXT.md).
- Jolt only knows the ground and the collision boxes near a blast, so a chunk may rest on a
  building's collision box at a few metres' height instead of its real roof shape.
- Only explosions use Jolt; car crashes without an explosion are unchanged.

## 2026-12-01 — Real ragdolls (Jolt)
People knocked down or killed by an explosion near the camera now fly as real ragdolls instead of
one stiff body.

- 11 Jolt pieces per ragdoll (hips, torso, head, upper and lower arms, thighs, shins) built from the
  person's pose at that moment and joined like a body: knees and elbows are hinges that only bend
  the natural way, the neck, shoulders and hips are limited cone joints; the pieces of one body never
  collide with each other. The 3D person's bones follow the pieces, so arms and legs flop and fold
  when they hit the ground.
- Only 3D people (Medium/High, near the camera), at most 2 flying at once on Medium and 4 on High
  (`data/physics.json → ragdoll`). A ragdoll at rest costs nothing and lies there until the person
  gets up or is removed. Everyone else falls with the normal animation (no more stiff tumbling body).
- Code: `src/features/physicsFx/ragdoll.js` (new), `flights.js` (ragdoll list instead of thrown
  capsules), `src/entities/physics/joltWorld.js` (hinge + cone joints, one collision group per body),
  `realPeople.js` (keeps a ragdoll's 3D body, bones from the pieces), `crowd.js` (shadow under it).
- Tests (headless, Medium): `tools/physics-check.js --only ragdoll` — a blast next to a 3D person makes
  a ragdoll with all 11 pieces, the joints never pulled more than 7–8 cm apart, it came to rest lying
  on the ground (pelvis 0.13 m above it, nothing below it), the cap held (2 at once on Medium) with six
  blasts at once; close-up photos (flying, landed face-down, sprawled); no console errors.

Known issues
- A survivor who gets up snaps back to where the blast knocked him down (his game position does not
  move with the ragdoll).
- Gunshot deaths and people hit by cars still use the normal fall animation.

## 2026-12-01 — Fix: black flicker while driving · real car hits
Two bugs from the owner's 43-second phone recording.

**Black flicker (one-frame dark blocks while driving fast).** Cause found and measured: the chase
camera only steers round buildings; tree crowns, lamp posts, poles and other street props are
walk-only obstacles, and a tree crown is much wider (1.3–2.3 m) than its trunk collider. Driving
near the kerb (where the props stand, 7.5 m from the road's middle), the trailing camera passed
straight through them; for one frame a crown or pole right at the lens filled the view.
`tools/camera-check.js` (a car driving the streets at 80 km/h near the kerb, 900 frames at 1/45 s)
caught it: a tree crown 0.6 m in front of the lens, **99 % of the view nearly black**.
- Fix: the street-prop materials (trees, poles, lamps, benches, bins, scaffolding, lamp heads) skip
  every pixel closer than 0.8 m to the camera and fade in with a fine dither up to 1.5 m
  (`src/world/graphics/nearFade.js`, `data/graphics.json → nearFade`). Same frame after the fix:
  27 % dark pixels (normal road and shadows), the street visible through the crown. One distance
  test per prop pixel, no extra draw calls, shadows unchanged. The camera no longer has to dodge
  props, so it does not pump in and out along tree-lined streets.
- Safety net: the bloom ignores NaN / overflowing pixels, so one broken pixel on a phone GPU can no
  longer be blurred into a black block (`postfx.js`). Checked and ruled out: render targets are only
  resized on a window resize; rain is thin lines; no big transparent sheet sits at the camera.
- Debug: `?debug=1&camdebug=1` shows the closest mesh in front of the camera every frame and counts
  frames with a prop at the lens (`src/entities/cameraDebug.js`, `BC.cameraRig.stats`);
  `?camprops=0` turns the fade off for a before/after.

**Pedestrians hit by a car fell like a stiff plank** (the code-built fall rotated the whole body as
one piece after an instant 1.4 m jump). Now (`src/features/pedestrians/impact.js`):
- Medium/High, 3D people near the camera: a real Jolt ragdoll (11 bodies, hinge knees and elbows,
  cone hips/shoulders/neck) built from the walking pose at the moment of impact and thrown by the
  car — more speed to the legs than the head plus a hip spin, so slow = shoved over, fast = thrown
  up and over (sideways when hit off-centre). At most 3 move at once; a new hit freezes the oldest.
  Bodies sleep when still; fixed 60 Hz step (as before).
- Low / far people / Jolt not loaded: three new fall animations — stumble, knocked back, flip over
  — picked by speed, on a physics arc with up to 2 bounces and a slide; walls stop the body.
- Survivors get up where they landed (new getUp animation; 3D people blend from the ragdoll pose
  into the fall clip played backwards), then run. The dead (≥ 50 km/h) fade out after 9 s; blood
  pool where the body stops. Survivors of blasts also get up where their ragdoll landed now (no
  more snapping back).
- Heavier thump sound by speed; camera shake by speed when it is Shoumik's car
  (`data/camera.json → shake`).
- Ragdolls at once: now 3 on Medium and High (was 2 / 4), for blasts too.
- Tests (headless): `tools/carhit-check.js` — all pass: Medium slow hit 5 m/s → ragdoll shoved
  1.9 m, gets up; fast 20 m/s → thrown 16–18 m, hips 1.8–2.1 m high, joints within 7–9 cm, lies on
  the ground, fades and is removed; 5 hits at once → 3 moving (cap); camera shakes. Low: stumble on
  a 0.8 m shove, gets up; flip on a 0.9 m high arc with a bounce, fades. No console errors.
  `tools/camera-check.js` as above; `tools/physics-check.js --only low,ragdoll` and
  `tools/smoke-test.js` still pass.

Known issues
- The car is not part of the physics, so after a fast hit it can drive through the flying body.
- Police officers and soldiers hit by a car still fall the old way (see NEXT.md).
- On Low the bodies are the simple code-built people, so the fall is an animation, not a ragdoll.


## 2026-12-01 — Roadmap 2 S9: helicopters you can fly
Four sky towers with rooftop helipads, helicopters to steal or buy, arcade flying on phone and PC,
and a far-city view while flying.

- **Helipad towers** (new landmark type `heliTower`, `src/world/landmarks/heliTower.js`): Banani Sky
  Tower, Gulshan Heliport Tower (next to Breaking Hotel), Hatirjheel Sky Tower (next to Shoumik's
  Culinary), Motijheel Trade Tower — 24 floors (84 m), two-tone glass, neon floor lines, the name on
  top; on the roof two **H pads** (yellow ring, white H, green edge lights that glow at night), a
  lift room, red beacons. On the map (🚁, "Helipads", GPS works). Built in code (no download).
- **Lift**: the yellow ring at the lobby → E → short fade → on the roof; the ring by the roof lift
  room takes him down. NEW roof deck in the player feature (`game.player.deck`): he walks on the roof
  and cannot fall off; saving on a roof stores the lift door downstairs.
- **Helicopters** (`src/features/helicopters/`, code-built, no logos): Skybird, Executive (fastest),
  Orange Rescue (toughest). A resident's helicopter waits on pad 1 of each tower — taking it = crime
  `stealHelicopter` (2 stars). Buy one at **Banani Sky Helicopters** (৳3,00,000 / ৳4,20,000 /
  ৳7,00,000; Products-tab kind `helicopters`, rows in `tools/sheets/products-roadmap2-s9.csv`): it
  waits on pad 2 of whichever tower he goes up (`save.data.owned.helicopters`).
- **Flying** (arcade, all numbers in `data/helicopters.json`): rotor spins up, stick = forward / back
  + turn, new ▲ / ▼ buttons (phone) or Space / Shift / Ctrl (PC) = up / down; tilts into the move and
  turns, hover bob, spinning rotor with a blur disc, soft "flare" when landing. Buildings have their
  real height (`obstacles.js`): flying into one stops it, bounces back and costs health; smoke when
  badly hurt, then fire and an explosion. Get out (E) only when landed on the ground or a helipad.
  HUD: name, km/h, height, health bar.
- **Far-city view**: from 25 m to 90 m above the ground the camera pulls back (up to 1.8×) and the
  view distance grows (Low ×1.45, Medium ×1.75, High ×2 — `world.setViewBoost`); city chunks past
  the normal view are built **simple** (ground + walls only) and rebuilt in full when near again.
  The chase camera ignores its flat walls when the target is high (helicopter, roof).
- **Police helicopter** (5 stars) now stays 14 m above a flying Shoumik and flies 40 m/s to keep up.
- The black-flicker near fade and the car-hit ragdolls are untouched (no changes to those files).
- New: `data/helicopters.json`, `tools/heli-check.js`; changed: chunks / world / dayNight (view
  boost), chase camera (`pull`, `wallsBelow`, `flying` mode), input (`up` / `down`, Ctrl key),
  touch controls (flying mode), player (deck), shops / validators (kind `helicopters`), police
  helicopter, places / landmarks / economy / shops / strings / controls / camera / police data.
- Tests (headless): `tools/heli-check.js` (Medium) — all checks pass: 4 towers, 2 pads each, a
  resident helicopter waits, pads on the map; lift up (on the deck at 84.2 m) / walking stays on the
  roof / lift down; stealing = crime + 2 stars; took off and climbed to 111 m, flies forward, turns;
  far view 300 → 523 m, camera pull 1.8, 11 of 22 chunks simple; the 5-star police helicopter flies
  above him; a crash into a 50 m building stops it at the wall and costs health; a soft landing on
  another tower's helipad, out onto its roof, view back to normal, lift down; an empty helicopter
  sinks to the road, hop + land on the road, out on the street; buying → it waits on pad 2; no
  console errors. Headless FPS (software GL, compare only): Medium 6.3 on the pad → 6.3 flying high,
  Low 17.9 → 16.5 (Low: 3 simple chunks, view 303 m) — flying high costs about the same as the street.
  Also passing: `tools/smoke-test.js` (Low), `tools/camera-check.js` (worst frame 27 % dark pixels,
  as after the flicker fix; no black frames).

Known issues
- Helicopters are code-built: no CC0 helicopter model could be downloaded (Poly Pizza answered with
  a Cloudflare check; Kenney and Quaternius have no helicopter). The GLB hook is ready (NEXT.md).
- No rotor sound yet; no rotor wash (dust / people ducking).
- Obstacle heights for other landmarks and props are fixed numbers (32 m / 9 m), not their real shape.
- Real-phone FPS while flying still has to be measured.

## 2026-12-01 — Real helicopter models (owner's upload)
- The flyable helicopters now use the owner's **UH-1N** model (`assets/helicopters/utility.glb`,
  ~24k triangles, 229 KB), repainted per type (white Skybird, navy Executive, orange Rescue); the 5-star
  **police helicopter** uses the owner's **Apache** model (`assets/helicopters/police.glb`, ~12k triangles,
  171 KB, dark police blue). Both stream in after the start (`data/streaming.json → afterStart
  model.heli.*`); the code-built helicopters show until they arrive and if they fail.
- Cleaned for the game: textures with real US Marines markings, the star roundel and serial numbers
  removed (plain role colours: Paint, Glass, Dark, Metal, Interior, Red); weapons, rocket / missile
  pods, the camera turret, emblems and seats removed; main and tail rotors split off and spinning.
- New: `tools/heli-kit/pack-heli.mjs` + `helis.json` (OBJ → GLB), `src/entities/helicopters/glbHeli.js`
  (shared loader + repaint for both features); `data/assets.json` ids `model.heli.utility`,
  `model.heli.police`; `data/helicopters.json → types.<id>.model / seatGlb`; `data/police.json →
  helicopter.model / modelOffsetY`.
- Licence: CGTrader Royalty Free License (no AI), not CC0 — the owner's temporary exception
  (`assets/CREDITS.md`); to be replaced by another model later.
- Tests: `tools/heli-check.js` (Medium) all checks pass with the real models, no console errors.

## 2026-12-01 — Owner test money link
- New feature `testCash` (`src/features/testCash/`, settings in `data/testing.json`): opening the
  game with `?testcash=<amount>&key=<secret key>` sets the signed-in player's cash, saves it and
  sends it to the Players tab with the normal sync. Only the SHA-256 hash of the key is in the
  repo; the owner has the key. Wrong key = nothing happens. The two words are removed from the
  address after use. Use count: `save.data.stats.testCashUsed`.
- Why: editing `save_json` in the sheet loses to any open game, which uploads its own save
  every 60 seconds.

## 2026-12-01 — Roadmap 2 S10: airport and planes
An airport outside the city, small planes to steal, buy and fly, and a passenger flight to a far
desert town.

- **Breaking City International Airport** (new terrain pad `airport` in the fields north-east of the
  city, between the city edge and the railway; ✈️ on the map, GPS works). **Airport Road** comes from
  the Northern Highway to the gate. Built in code only when Shoumik comes within ~760 m (streaming area
  `airport`, no downloads), so the first play stays as small as before. Runway 09 / 27 (544 × 30 m:
  piano keys, painted numbers, centreline, touchdown bars, edge lights, green threshold / red end lights,
  approach light bars — glowing brighter at night), a taxiway with three links and blue edge lights, the
  apron with stand lines, a painted helipad and floodlight masts, three hangars (vaulted roofs, open
  doors), a glass **terminal** with a canopy, a neon roof line and the name board ("ব্রেকিং সিটি
  আন্তর্জাতিক বিমানবন্দর / BREAKING CITY INTERNATIONAL AIRPORT") on both sides, the **control tower**,
  forecourt, car park, road with lamps, a **windsock**, a **fence** with the gate (pillars + name board).
  Two parked airliners at the terminal. No real airport or airline logos.
- **Sonali Town airstrip** (pad `town`, the Golden Sand Desert at the foot of the north-west hills;
  **Sonali Town Road** from the city's north-west corner): a 464 m strip with lights, an apron, the
  airstrip shed with its name board, a street of colourful houses and shops, a water tank, a windsock.
  Also built only when near. The S3 lotus pond moved west to make room for the airport.
- **Planes you can fly** (`src/features/planes/`, all numbers in `data/planes.json`): **Sparrow**
  (high-wing light plane, ~220 km/h), **Falcon** (sport plane, ~330 km/h), **Trainer** (the residents'
  third plane). Code-built (no CC0 plane could be downloaded): spinning propeller with a blur disc,
  wheels, nav lights, beacon, banking turns. Planes wait in front of the hangars (and one at Sonali
  Town) — taking one = crime `stealPlane` (2 stars). **Breaking Air Planes** shop by the hangars (Sparrow
  ৳5,50,000, Falcon ৳9,50,000; Products kind `planes`, rows in `tools/sheets/products-roadmap2-s10.csv`):
  a bought plane waits on the owned spot by the hangars (`save.data.owned.planes`).
- **Arcade flying**: phone ▲ / ▼ = throttle + / −, joystick down / up = nose up / down, left / right =
  bank + turn (nose wheel on the ground); PC Shift / Ctrl = throttle, S / W = nose up / down, A / D =
  turn, Space = brake, E = get in / out (out only when stopped on the ground). Speed up on the runway,
  pull back after take-off speed; the nose levels by itself; too slow in the air = **stall** (it sinks,
  the nose drops, HUD "⚠ স্টল"). **Landing assist**: low over the ground with the throttle back, let go
  of the stick and the plane settles into a gentle sink and touches down softly. A gentle touchdown is free, a hard one or a steep bank costs health;
  hitting buildings, hangars, the fence or a hill = crash damage, at 0 it burns and explodes. HUD: name,
  km/h, height, throttle, health.
- **Far view for planes**: the S9 far-city view (camera pull, Low ×1.5 / Medium ×1.8 / High ×2.1 view)
  plus two things for fast planes: while high only the nearest 55 / 65 / 75 % of the normal view is
  built in full detail (the rest stays simple), and the chunks the plane flies into (3 s ahead) are
  built first (`chunks.detail`, `chunks.lead`).
- **Passenger flight**: the blue ring in front of the terminal → E → ticket ৳১,২০০ (`fares.plane`) →
  seated in the airliner with 6 / 12 / 18 other passengers (Low / Medium / High) → taxi, take-off, a
  loop over Breaking City at 170 m, approach, landing, taxi to the gate → E / নামো = off in front of
  Sonali Town's shed; the same back. Bangla-first ride HUD (shared with the bus / MRT / launch), inside
  / outside view, ⏩ to the gate.
- Helicopters can land on the airport apron (painted helipad); airport and town buildings, the fence
  and the windsock are solid for helicopters and planes (new `world.skyBoxes`). The black-flicker near
  fade, the car-hit ragdolls, the police helicopter and the army rules are untouched.
- New: `data/airport.json`, `data/planes.json`, `src/features/airport/`, `src/features/planes/`,
  `src/entities/aircraft/` (frame, plane models; helicopters' obstacles.js and farView.js moved here),
  `tools/airport-check.js`. Changed: terrain pads / roads / pond, streaming areas, economy, shops (+ a
  shop on a pad), transit (plane cabin), camera (`plane`), controls (throttle labels), strings,
  chunks / world (detail + lead), touch controls (`plane` mode), validators (kind `planes`), map groups.
- Tests (headless): `tools/airport-check.js` (Medium) — all checks pass: not built at the start, built
  when near (55 colliders + sky boxes), on the map, GPS route; 3 resident planes, the plane shop; stealing
  = 2 stars; take-off at ~100 km/h after pulling back, climb to 142 m, far view 300 → 521 m (camera pull
  1.56, full detail on the nearest 67 %, chunks 129 m ahead first), bank 0.8 rad and a 90° turn; stall at
  68 km/h with the HUD warning; soft landing on the runway (no damage), brake, get out; crash into the
  terminal (44 m/s, did not go through); buying a Sparrow (৳5,50,000) → it waits by the hangars;
  passenger flight: fare ৳1,200, 12 passengers, Bangla HUD, taxi, take-off, ⏩, Sonali Town built on
  arrival, off at the town, a plane waits there, the flight back, off at the terminal; a helicopter lands
  on the apron. No console errors. Headless FPS (software GL, compare only): Medium — airport on foot 6.3,
  plane on the runway 6.3, flying high 7.8, passenger flight 7.4; Low — runway 17.5, flying high 22.9
  (flying high is not slower than the ground). Also passing: `tools/heli-check.js` (all 32 checks),
  `tools/smoke-test.js`, `tools/camera-check.js` (worst frame 26 % dark pixels, as after the flicker fix).

Known issues
- Planes and the airliner are code-built (no CC0 plane could be downloaded); the GLB hook is ready.
- No engine / propeller / jet sounds yet.
- The passenger cabin stays level while the airliner banks (only the outside model tilts).
- The hangars look open but are solid (planes cannot taxi inside).
- Real-phone FPS while flying a plane still has to be measured by the owner.

## 2026-12-01 — Shoumik Villa: his own house, rest, sleep and a YouTube TV (owner request)
- **Shoumik Villa** (শৌমিক ভিলা): a new landmark on block 2,7 in Dhanmondi, between the two arms of
  Dhanmondi Lake (`data/places.json` id `shoumik-villa`, type `shoumikVilla`,
  `src/world/landmarks/villa.js`). Cream two-storey house with a balcony, black water tank and dish on
  the roof, split-AC units, lit windows; garden with lamps, flower beds, a gazebo and a parking space;
  boundary wall with a gate, the **Breaking School logo plate** left of the gate and the name plate
  right of it. On the map (🏡, "show the way" works) and a ride destination.
- **Inside** (new feature `villa`, `src/features/villa/`, settings `data/villa.json`): living room +
  dining (sofa with amber cushions, glass table, big TV, bookshelf, framed Breaking School logo), bedroom
  (double bed, bedside lamps, wardrobe, mirror, AC, TV in front of the bed) and a study (desk, glowing
  laptop, bookshelf). Wooden front door swings open. Same indoor light / camera / no-rain as the hotels.
- **Safe house**: walking in clears ALL wanted stars — police and army stop chasing (owner decision).
- **Rest**: E next to the sofa or the bed → sit; health comes back (4 per second). A button bar shows
  Watch TV · Sleep (bed) · Stand up; Jump also stands up.
- **Sleep** (bed): fade to night, clock +8 h, full health, wanted cleared, game saved, and the villa
  becomes the place he wakes up after a restart (`save.data.home`).
- **YouTube TV** (owner-approved exception to the YouTube rule, see CLAUDE.md): Watch TV moves the camera
  in front of the TV and a smart-TV app sits exactly over the 3D picture. Tabs: **Breaking School** and
  **Breaking Biology** uploads, Trending in Bangladesh, Music, Sports, Gaming, Comedy, Entertainment;
  search all of YouTube (Bangla + English UI); suggestion chips; "More videos"; tap → YouTube's own
  player (youtube-nocookie.com) fills the TV; Back, Home, Full screen, Off. A pasted YouTube link plays
  at once. Game sound is turned down while the TV is on (`audio.setDuck`). TV off = the Breaking School
  logo on the screen. No Taka for watching.
- **Quota care** (YouTube Data API v3, owner's browser key restricted to the website, 10,000 units a day
  for all players): home tabs use 1-unit lists cached 3 h; searches cost 100 and are cached 24 h on the
  phone; one phone may start 40 new searches a day; when the quota runs out the TV says "search is
  resting for today" and the tabs + pasted links still work.
- **Logos**: the owner's Breaking School SVGs in `assets/brand/` (registry ids `image.brand.*`).
- **Fix (all landmarks)**: the sign atlas (`src/world/landmarks/signs.js`) was a fixed 1024 px square;
  with 9 big signs it overflowed and every small name board (Curzon Hall, TSC, MRT stations…) was drawn
  off the canvas. It now grows as tall as its signs need.
- New test: `tools/villa-check.js` (fake YouTube, never uses the real quota) — 36 checks pass on
  Medium; Low checked too; smoke test passes; no console errors.

Known issues
- The playlists are not in yet (the owner sends them later → `data/villa.json → tv.rows`).
- Some videos refuse to play outside youtube.com (their owner's choice); search already asks only for
  playable ones, lists can still contain a few — YouTube's player then shows its own message.
- On phones the first video may start muted or wait for a tap on YouTube's play button (browser rule).
- Upstairs is outside only (no stairs yet); the garage door / wardrobe from Roadmap S11 are not done.

## 2026-12-02 — Roadmap 2 S11: walk into buildings (Claude Opus 5.5)
Airport check first (owner could not see it after S10): the live site was published from the S10 merge
(GitHub Pages build of `bf2c48b`, success) and `tools/airport-check.js --only area` passes on it — the
airport is built when Shoumik comes near and is on the map (✈️). It lies north-east OUTSIDE the old
city edge, so the full map (which opens on Shoumik) has to be zoomed out / dragged up-right to see it.
Small fix: the full map's legend showed "•" instead of ✈️ for the Airports group.

- **Doors you walk into** (`src/features/interiors/`, `data/interiors.json`): a glowing door frame on
  the building wall (pulsing panel, awning, arrow, floating name sign). Walk into it or press ঢোকো / E
  → short fade → the room; walk back out of the door (or E) → fade → on the street in front of it.
  Bangla-first prompts ("… — ভেতরে যেতে হেঁটে ঢোকো বা ‘ঢোকো’ চাপো").
- **Homes he owns**: bed (sleep = full health + save + spawn point), wardrobe (outfit panel), sofa, TV,
  fan, rug, and a garage door (roller shutter) → out on the street next to his parked vehicles.
- **Shops + restaurants**: Back-lane Arms, Motijheel Arms (gun racks, shopkeeper), Clothes Shop, Gulshan
  Fashion House (clothes rails, mirror, cashier, shoppers), Kacchi Ghar, Karwan Bazar Hotel (tables with
  diners, counter, menu board). Their rings outside are switched off; the shop panel opens at the
  counter inside.
- **Breaking School / Breaking Biology classrooms**: desks, a whiteboard in the brand colours, the
  institute's name board (no logos), a teacher (adult), fans. Sitting at a desk opens Class Mode —
  quiz rules unchanged (Bangla, Bangla digits, money only for right answers, YouTube only external).
  The entrance rings are switched off.
- **Police HQ**: lobby, front desk, officers, waiting chairs, holding cell bars. BUSTED → he is taken
  to the front desk and pays the bail there (or studies in jail as before); then he is free inside and
  walks out. Walking into Police HQ with stars = busted.
- **Apartments**: Lake View Apartments, Bokul Apartments, Shapla Residency — stairwell (steps, letter
  boxes, guard) → stairs → one flat (living room, dining table, kitchen, bed, a resident) → back down.
- **Police rule**: police wait at the door. Inside nobody can see, shoot, punch or arrest him and his
  stars do not fade (they are waiting outside); he cannot punch or shoot inside either.
- **Performance / size**: rooms are built in code only within 45 m of a door (dropped beyond 120 m);
  furniture = Kenney Furniture Kit (CC0, 41 models, meshopt 0.9 → 0.2 MB) downloaded after the start on
  Medium/High, code-built boxes on Low or if missing. Rooms sit under the street and while inside the
  camera draws only the room, Shoumik, the people and the lights: ~300 → ~130 draw calls. Low shows
  fewer people inside.
- Code: new feature `interiors` (index, room, doors, people, wardrobe); player deck `solids` + the new
  `game.player.indoor` safe flag; chase camera `room` clamp; shops / entrances switch their rings off on
  `interior:doors`; jail `bail:due` / `bail:atDesk` / `bail:paid`; police wait at the door; map groups
  Police HQ + Apartments. New data `data/interiors.json`, asset `model.furniture.kit`, strings
  `interior.*`. `tools/class-check.js` and `tools/crime-check.js` follow the new door / desk flow.
- Tests (headless): `tools/interior-check.js` passes on Medium and Low (12 doors + the owned home, no
  room built at the start, 6 rings off; walk in / out with the W key; wardrobe, bed = full health +
  spawn point, garage → next to the owned car; three counters open the shop panel; classroom desk →
  Class Mode, Bangla timer, সঠিক!, ৳450 for right answers, no iframe; busted → Police HQ desk → bail
  ৳2,000 → free in the lobby → out; walking into HQ with a star = busted; no damage + no star fading
  inside; apartment stairwell → flat → back → out; no console errors). Headless FPS (software GL,
  compare only): Medium 9.4–11.6 inside rooms; Low 36–53. Also passing: `tools/smoke-test.js`,
  `tools/hotel-check.js`, `tools/airport-check.js --only area,flight`, `tools/class-check.js`,
  `tools/crime-check.js`; `tools/camera-check.js` no console errors, worst frame 27 % dark pixels
  (S10: 26 %).

Known issues
- Rooms are reached through a fade (the building outside is not hollow); the room is the same size
  whatever the building looks like.
- Police never come inside (they wait at the door); a long stay keeps the stars.
- Only six shops are enterable; other shops keep their rings. The restaurants use the counter (the S4
  waiter + table service is only in the hotels).
- Real-phone FPS inside rooms still has to be measured by the owner (`?debug=1`).

## 2026-12-02 — Villa TV: YouTube Shorts, no search (owner request)
- The villa TV no longer has a search box, suggestion chips or pasted links — players only browse the
  tabs the game offers.
- New tabs: **Breaking School Shorts** and **Breaking Biology Shorts** (each channel's own Shorts list,
  1 quota unit) and **Popular Shorts** ("এই সপ্তাহে বাংলাদেশে জনপ্রিয়": short videos from the last 7
  days in Bangladesh, most viewed, safe search strict, picked by the game — 100 units, cached a day per
  phone, loaded only when the tab is opened, one page). The uploads, trending and category tabs stay.
- Shorts show as tall cards; while a Short plays, ▲ / ▼ (or the arrow keys) flip to the previous / next.
- CLAUDE.md YouTube exception updated (no player search). `tools/villa-check.js` checks the new TV.
- Known: YouTube has no official "Shorts" list for search, so Popular Shorts = popular short videos
  tagged #shorts (a few may be normal short clips); about 100 players a day can open Popular Shorts on
  the free quota (ask Google for more quota if the game grows).

## 2026-12-02 — Roadmap 2 G2: city buildings upgrade (Claude)
- **Real 3D buildings per district**: 60 Kenney City Kit models (Commercial 19, Suburban 21, Industrial 20;
  CC0, downloaded 2026-12-02) replace part of the code-built buildings near Shoumik, with a different mix
  in every district (`data/kitBuildings.json`): Gulshan glass towers, Motijheel office blocks + Karwan
  Bazar factories, Dhanmondi apartment blocks, Shahbag apartments + houses, Sher-e-Bangla blocks + a few
  houses, Old Dhaka small apartments, sheds and warehouses. Walls take the district colours, windows
  reflect the sky and some light up at night, walls darken in rain.
- **Streamed per district**: three packs (`assets/city/kenney-*.glb`, 4.6 → 1.3 MB meshopt), each
  district loading only what it uses when Shoumik comes near (`data/streaming.json` groups `buildings-*`,
  Medium/High). Not part of the first play (Medium first play: 7.3 MB). Low and missing files keep the
  code-built buildings.
- **Fitted to the old plots**: walls measured at ground-floor height sit on the collision box (S11 doors,
  camera, footbridges unchanged), the flat roof lands at the old height (tanks, billboards, helipads
  unchanged). Buildings with wall posters / roof billboards stay code-built.
- **Rooftop details** (Medium/High): AC units, dish antennas, rows of solar panels, water tanks on stands,
  on code-built and kit roofs near Shoumik, mixed per district.
- **Performance**: kit models only within 120 m (Medium) / 200 m (High) and at most 24k / 50k kit
  triangles per city chunk; further away the code walls show again. New quality keys `kitBuildings`,
  `kitDistance`, `kitChunkTriangles`, `roofDetails`; `data/world.json → chunk.kitHysteresis`.
- Code: `src/world/kitBuildings/` (index, pick, roofs); chunks build "near" chunks (`nearBuilt`, `kitDetail`,
  `refreshNear`); `meshBuilding` modes `shell` / `far`; `cityShading.patchKitGlass` + `addWetMaterial`;
  posters protect their buildings. Tools: `tools/building-kit/pack-buildings.js` (+ `buildings.json`) and
  the new check `tools/building-check.js`.
- Tests (headless, software GL — compare only): `tools/building-check.js` passes on Low / Medium / High
  (sizes, the start district streams its models by itself, every district has kit buildings + roof details
  on Medium/High and none on Low, kit roofs at the right height, every model has its wall part, doors
  unchanged, no console errors). Triangles in view (district centres): Low 132–169k; Medium 347–668k
  (kit 54–142k, roofs 15–41k); High (after the trim to 200 m / 50k) 829k–1.11M (kit 272–435k). Also passing: `tools/smoke-test.js`,
  `tools/interior-check.js` (all rooms, doors, bail, no errors), `tools/street-look-check.js`,
  `tools/camera-check.js` (no console errors, worst frame 27 % dark pixels, same as S11).

Known issues
- More triangles near Shoumik on Medium (about +150–180k in Motijheel / Old Dhaka): real-phone FPS must be
  checked by the owner (`?debug=1`); if a phone drops below 30 fps the automatic quality goes to Low.
- Kit buildings pop in a second or two after a district's pack arrives, and swap back to plain walls
  beyond 120 m (Medium).
- Kit models are stretched to fit the plots, so some windows look taller or wider than normal.
- Shops with S11 doors stand free on their landmark / junction spots as before (no change).

## 2026-12-02 — Roadmap 2 G3: ground + water look (Claude)
- **Road wear** (Medium/High): cracks, crack webs, darker asphalt patches, oil stains in the lanes and at
  junctions, manhole covers — more in Old Dhaka / Motijheel, fewer in Gulshan. Painted in code (decal
  picture `texture.groundDecals`, nothing to download).
- **Puddles** along the kerbs, in the lanes and on sidewalks: they appear as the roads get wet in the rain,
  mirror the sky, and dry up with the roads.
- **Black-and-yellow kerbs** near every street corner (face + top of the kerb), whole sides in busy districts.
- **Lake walkways** (Dhanmondi Lake, Hatirjheel, Gulshan Lake): 2.5 m brick-paved promenades along the banks,
  on the water side of the lake roads, at kerb height, with a green steel railing and white top rail;
  walkable; boats keep off them; they replace the old low wall at the road edge. Low: unchanged.
- **Better water**: own colour per lake and a muddy Buriganga (all qualities); on Medium/High moving waves
  break up the sky reflection, the sun sparkles, the river and sea flow, rain adds ripples; calmer far away.
- **Parks** (Medium/High): instanced grass tufts, shrubs and flower beds in the parks and on block lawns,
  water lilies near the lake banks. Kenney Nature Kit (CC0), `assets/nature/parks.glb` (76 → 28 KB meshopt),
  streamed after the start (`data/streaming.json` group `parks`); plain grass until it arrives and on Low.
- Settings `data/ground.json`; quality keys `groundWear`, `parkPlants` (Medium 0.4, High 1), `parkDistance`
  (Medium 70 m, High 110 m), `waterLook`. Code `src/world/groundLook/` (index, atlas, wear, parks, water);
  chunks / groundMesher / water / waterMap / world / cityShading hooks. First play (Medium) 7.4 MB.
- New tool `tools/ground-check.js` (size, look, per-quality FPS + triangles, photos day / night / rain).
- Tests (headless, software GL — compare only): `tools/ground-check.js` passes on Low / Medium / High
  (Low: no new meshes, plain water; Medium/High: marks, railings, rich water, plants stream by themselves,
  lilies, puddles hidden when dry and shown in the rain, no console errors). Triangles in view: Low
  102–156k (unchanged); Medium 406–680k (decals 18–45k, railings ≤ 5.5k, park plants ≤ 88k);
  High 565k–1.14M (park plants ≤ 220k).
  Also passing: `tools/smoke-test.js`, `tools/boat-check.js` (all 23 incl. the lake ghats), `tools/street-look-check.js`,
  `tools/building-check.js` (doors unchanged); `tools/poster-check.js` every poster kind shows and opens (its two
  old failures — LED rotation with one LED poster, the S11 walk-in school door — fail the same on main before G3);
  `tools/camera-check.js` no console errors,
  worst frame 27 % dark pixels (same as G2). `node tools/make-preload.js` run.

Known issues
- The Buriganga has no walkway (Sadarghat pontoon and ghats are in the way) — see NEXT.md.
- Nobody walks on the lake walkways yet (pedestrians only use block sidewalks).
- If the quality is changed from Low to Medium in-game, boats moored before the change may sit under the
  new walkway edge until they are moved.
- Real-phone FPS in the parks (Medium) must be checked by the owner (`?debug=1`).

## 2026-12-02 — Realistic people and cars (owner's Mixamo characters + Sketchfab cars)
The owner downloaded 10 Mixamo characters and 2 realistic Sketchfab cars (Google Drive folder
"3d human for breaking city"); they are now in the game on Medium / High.

People
- **10 Mixamo characters** (`assets/people/mixamo/`, 1.8 MB together): Remy (casual), The Boss
  (shopkeeper), Brute (labourer), worker in a hi-vis vest, SWAT officer, soldier, wrestler, Arissa,
  Kachujin, Medea. Each ~7,500 triangles with one 512 px texture (was 7k–55k triangles, 4K textures).
- They are drawn **instead of the painted Kenney body** for some archetypes
  (`realBodies: { share, ids }` in `data/pedestrians.json`, `police.json`, `army.json`): shirt-pant /
  office men and students → Remy / The Boss (35 %), hawkers and lungi men → worker / Brute (25 %),
  Gen-Z boys → Remy / wrestler (35 %), Gen-Z girls → Arissa / Kachujin / Medea (45 %), SWAT police →
  SWAT (100 %), soldiers → soldier (70 %). Saree, kameez, hijab, panjabi, rickshaw pullers and hotel
  staff keep the Dhaka-clothes body.
- They play **Shoumik's own Mixamo clips** (walk, run, sit, dance, fall, punch, aim, shoot, drive…),
  so no extra animation files. Ragdolls (Jolt extras) work on them too.
- New `src/entities/people/real/mixamoBodies.js`; `realPeople.js` now has two body kinds per slot.
  Settings: `data/people.json → mixamo` (`enabled:false` = old crowd only).
- New tool `tools/people-kit/pack-mixamo.js` (+ `mixamo-page.js`): FBX → one skinned mesh + atlas,
  props removed, bones re-oriented to Shoumik's rest frames so his clips fit, height 1.75 m. Then
  `gltf-transform simplify / resize / webp` and `tools/compress-models.js` (see HANDOFF §12w).

Cars
- **Classic sedan** (`classic`, ৳70,000, Oldsmobile Cutlass '71 by Barbo, CC BY) and **Retro sports
  car** (`retro_sports`, ৳180,000, 1975 911 Turbo by Lionsharp Studios, CC BY): real textures (grille,
  chrome, lights), recoloured per car, badges / plates / stickers removed, no brand names in the game.
  153 KB and 248 KB. In traffic (default, Gulshan-Banani, Dhanmondi), parked, and sold at the Gulshan
  car showroom.
- `realModels.js`: models with `"textured": true` keep their texture (one atlas = still one draw call
  per car); `vehicle.js` uses the model's own material. New tool `tools/car-kit/pack-textured.js`
  (+ `textured-page.js`, recipe `textured.json`).
- Credits added (credits page + `assets/CREDITS.md`), as CC BY requires.

Tests
- `tools/people-check.js` has a new `mixamo` section (one of each character walking / sitting /
  dancing / lying down): all pass, no console errors. Smoke test passes. The vehicle gallery shows both
  new cars. Ragdoll and wreck physics checks pass.

Known issues
- Already failing before this session (same result without these changes): `vehicle-shots.js`
  drive / drift / ramp / ride / explosion steps, `people-check.js` gallery counts and "medium:
  pedestrians walk around". The physics-check wreck test sometimes fails when a passing CNG pushes
  the exploding car down (random traffic).
- The 911 shape is recognisable; Porsche is known to defend its car shapes. Badges and the name are
  removed, but if the owner wants zero risk, set its traffic / shop weights to 0 (see NEXT.md).
- Fantasy outfits (Arissa, Kachujin, Medea, the wrestler) walk the streets as Gen-Z; set their share
  lower in `data/pedestrians.json` if they look out of place.

## 2026-12-02 — Roadmap 2 G4: effects (Claude)
All new effects are on **Medium / High only** — Low builds none of them and looks and runs as before. Everything
is made in code (no files, nothing downloaded, nothing new in `data/streaming.json`; first play stays 7.8 MB).
- **Moving clouds** over the painted sky: soft clouds drifting with the wind, white by day, orange-pink at sunset,
  dark blue at night (stars still between them), thick and grey in the rain. Medium 3 / High 5 noise layers.
- **Rain splashes**: rings that pop and spread on the ground around the camera in the rain (Medium 160, High 320);
  not on water (the lakes have their own ripples), not indoors.
- **Wet-road reflections**: street lamps, Bangla shop signs and car lamps leave long soft streaks on wet roads
  and puddles that point at the camera — at dusk, at night and in heavy rain (Medium 48, High 96 within 70 m).
  The shop signs now remember where they are (`SignAtlas.face` → chunk `userData.signSpots`).
- **Car lights**: after dark (and in rain by day) driven vehicles have glowing headlights + red tail lights
  (bloom), a headlight beam on the road and a red glow behind; braking makes the tail lights brighter. One
  headlight on CNGs and motorbikes, only a tail lamp on rickshaws, none on bicycles; parked cars and wrecks dark.
  Medium 90 m, High 140 m; on High the player's own car also has a real spot light.
- **Birds**: flocks circling over the city by day (Medium 3, High 5 flocks of 6–12), flapping and gliding; gone
  at dusk, at night and in the rain.
- Settings `data/effects.json`; quality keys `skyClouds`, `rainSplashes`, `wetReflections`, `carLights`,
  `carSpotLights`, `birds` (`data/quality.json`, all 0 on Low). Code `src/features/effects/` (index, clouds,
  splashes, reflections, carLights, birds, textures). `assets/CREDITS.md` notes that nothing third-party was used.
- New tool `tools/effects-check.js` (size, look per quality by day / night / rain, FPS + triangles, photos of
  the sky, wet roads at night, headlights and birds).
- Tests (headless, software GL — FPS for comparison only): `tools/effects-check.js` passes on Low / Medium / High
  (Low: no effect meshes, also in the rain). The effects add 1–2k triangles and at most 7 draw calls
  (Medium rain-night 586k tris / 381 calls, High 913k / 454). Also passing: `tools/smoke-test.js` (same FPS as
  before, 22), `tools/camera-check.js` (no console errors, worst frame 27 % dark pixels — same as G2/G3),
  `tools/street-look-check.js`, `tools/building-check.js`, `tools/boat-check.js`, `tools/ground-check.js`,
  `tools/vibe-check.js`; `tools/poster-check.js` only its two old failures (LED rotation, S11 school door note —
  the same on main before G4). `node tools/make-preload.js` run.

Known issues
- Reflections are streaks laid on the ground, not true mirror images: buildings and people are not reflected.
- Clouds are not in the sky reflection on water / cars (only the painted sky is).
- Birds can fly through the tallest towers (Motijheel) for a moment; they do not land anywhere.
- Real-phone FPS at night in the rain (Medium: clouds + splashes + streaks + car lights together) must be checked
  by the owner with `?debug=1`; if it is too slow, lower `rainSplashes` / `wetReflections` / `skyClouds` for
  Medium in `data/quality.json`.

## 2026-12-02 — Softer, brighter night lighting (owner request)
The night was too dark, and the entrances of Breaking Biology, Bengali Heritage (and the other hotels and
Breaking School) plus the MRT stations glared so much that nothing around them could be seen.
- **Brighter night**: `data/dayNight.json` night and dusk keys: stronger, lighter blue-lilac sky fill (hemi 1.7,
  ambient 0.7), moon 0.85–0.9, exposure 1.3, lighter fog. Streets, walls and people are readable at night.
- **No glare**: neon strength at night 1.3 → 0.95, bloom 0.8 → 0.42; `data/graphics.json → bloom` threshold
  1.05 → 1.15, radius 0.4 → 0.5 (a soft, wide glow instead of a hard white blow-out); entrance ring
  (`neon.marker`) 2.2 → 1.7.
- **New `glow: 'soft'` kind** for big lit panels (`src/world/landmarks/kit.js`, own material in
  `src/world/landmarks/index.js`, strength `data/graphics.json → neon.soft` = 0.9, under the bloom threshold).
  Used by: hotel canopy underside + front strip (`hotels.js`: Bengali Heritage, Breaking Hotel, Shoumik
  Culinary), Breaking School / Biology canopy underside + glass door (`modern.js`), MRT station light walls
  (`viaduct.js`). Neon edges and name boards still glow.
- **Street lamps**: bulbs 2.6 → 1.9; ground pools wider, much fainter (0.32 → 0.045), paler colour and a
  smoother fade (texture now linear, drawn with a polygon offset so the edge does not flicker); real lamp
  lights 9 → 6 with a gentler fall-off (`data/street.json`).
- New tool `tools/night-shots.js` (street-level photos at night: a street, Breaking School / Biology, Bengali
  Heritage, an MRT station in front, underneath and on the platform; `--hour` for other times).
- Tests: `tools/night-shots.js` (night + 13:00, no console errors), `tools/smoke-test.js` passed (FPS 22 as before).

Known issues
- Under the MRT line many lamps stand close together, so their pools add up to a light warm tint on the road.
- The sharp edge you may see on the road at night is a load-shedding district border (lights off there), as before.

## 2026-12-02 — Car radio plays real songs (owner's radio.js)
- The owner's `radio.js` was merged into the existing radio feature instead of added as a second
  radio (two would play at once). Its behaviour is kept: random first song, fade in/out (0.6 s),
  the same song continues on the next ride, next song when one ends, tap the "now playing" banner to skip.
- New first station **ব্রেকিং এফএম ৯৯.৯ / Breaking FM 99.9**: plays the songs listed in
  `data/radio.json → stations[breakingFm].songs` from the new folder `audio/radio/` (see its README).
  No songs are in the folder yet, so it plays code-made music until the owner adds some.
- Songs stream through one `<audio>` element routed into the game mixer (`src/features/radio/songs.js`):
  the Music slider, sound off, pause and TV ducking apply, and phones never decode a whole song into
  memory (the old track player did). Missing/broken files are skipped; if none plays, code music takes over.
- The radio now works in **every vehicle**: also boats, helicopters and planes (it only listened to
  road vehicles before). The rowing nouka joins rickshaws and bicycles in `noRadio`.
- `assets.define(id, entry)` in the asset registry: songs listed in `radio.json` are registered there.
- Existing saves: station numbers shift by one (old station 0 → Breaking FM). Harmless.

## 2026-12-02 — Roadmap 3, C1: cities as data + save
First step towards three cities (`docs/ROADMAP-3.md`). Breaking City looks and plays exactly as before.
- New `data/cities.json`: Breaking City (`breaking`), City 2 (`city2`, New York look) and City 3
  (`city3`, London look; both `ready: false` until built in C5 / C6). Names are data only.
- A city can replace any shared data file with its own copy in `data/cities/<id>/`
  (`config.applyCity`, `content.setCity`; how-to in `data/cities/README.md`).
- New `src/core/city.js`: picks the city at boot, parks a city's home / garage / position when
  Shoumik leaves it and brings them back when he returns; unlock check and unlock price.
- Save version 6 (`city`, `unlockedCities`, `cities`, `travel`). Old saves move to Breaking City
  with everything kept.
- Prices for travel (owner-approved, changeable in the **Products tab of the Google Sheet**, rows
  added today): unlock City 2 ৳15,000, City 3 ৳25,000; trips: plane ৳1,200, train ৳300, ship ৳250,
  helicopter ৳3,000, car toll ৳100. Defaults also in `data/economy.json` (`cityUnlock`, `fares`).
  Product kind `city` added to the Products validator.
- Test link `?debug=1&autostart=1&city=<id>`; players can only open unlocked cities this way.
- Tests: new `tools/city-check.js` passed (14 checks), `tools/smoke-test.js` passed.

Known issues
- No visible change yet: travel (C2) and the new cities (C5 / C6) come later.
- Games released before today skip the new `city` product rows in the sheet with a warning (harmless).

## 2026-12-02 — City names
- The owner named the new cities: City 2 = **Shoumik City** (সৌমিক সিটি, New York look),
  City 3 = **White Mountain City** (হোয়াইট মাউন্টেন সিটি, London look). Changed in
  `data/cities.json` and the unlock rows of the Products tab. Ids (`city2`, `city3`) stay the same.

## 2026-12-02 — Shoumik City in Bangla
- সৌমিক সিটি (was শৌমিক সিটি) in `data/cities.json` and the Products tab.

## 2026-12-02 — Roadmap 3, C2: travel between cities
- **Travel counters** in Breaking City (green rings, "Other cities" on the map): the airport, Kamalapur
  station, Sadarghat, the roof of Gulshan Heliport and a new **toll plaza** on the Northern Highway.
  On foot: ring → E. By car: stop under the toll plaza.
- **City menu**: unlock a city once with Taka (Shoumik City ৳15,000, White Mountain City ৳25,000),
  then go for the trip fare (plane ৳1,200, train ৳300, ship ৳250, helicopter ৳3,000, toll ৳100 — all
  in the Products tab). The new cities show "Coming soon" until they are built (C5 / C6).
  No trips with wanted stars, from jail or during a ride.
- **Travel scenes** while the next city loads: plane above clouds over fields, a river and desert;
  helicopter; intercity train through the fields; ship on the sea; car waiting at a toll plaza until
  the barrier opens, then driving on. The trip never ends before the city (and its extra models)
  has loaded; then "Tap to continue" (this tap also brings back full screen on phones).
- **Arrival** at the new city's counter of the same kind; by car he keeps driving the same car.
- New: `data/travel.json`, `src/features/travel/`, `src/core/trip.js`, `src/ui/travelScene/`,
  `src/ui/travel.css`; `streamer.drain()`; event `vehicle:arrive`; 29 strings (en + bn).
- Tests: new `tools/travel-check.js` passed (15 checks, photos of every counter and trip);
  `tools/city-check.js`, `tools/smoke-test.js`, `tools/airport-check.js` passed.

Known issues
- Shoumik City and White Mountain City are not built yet: only testers with `?debug=1` can visit them,
  and they are a copy of Breaking City for now.
- Leaving a city reloads the page: one short black fade, then the trip screen.
- Owned vehicles park at the new city's default garage (homes stay in their own city).

## 2026-12-02 — Roadmap 3, C3: Breaking City grows (map)
- **The city is about twice as big**: 20 × 22 blocks (was 14 × 16), about 1.9 × 2.1 km — corner to
  corner about 2.9 km, 3–4 minutes by car through the streets. It grew **6 columns east and 6 rows
  north** (not south, so the Buriganga still runs along Old Dhaka and Sadarghat stays on the river).
- **Nothing old moved.** `data/world.json → grid.origin` (rows now start at −6) and `grid.anchor` (the
  first city's size) keep every col/row and every position in metres the same: all 36 places, all
  3,273 first-city buildings, all 286 old poster slots, 162 bus stops, MRT stations, helipad towers and
  the Google Sheet's col/row values were checked against the old version (tools/grow-check.js).
- **Five new districts** (`data/districts.json`), each with its own look, traffic, crowd, parked cars,
  3D kit buildings (same packs, no new download), kerb paint, trees and roof details:
  - **Mirpur** (মিরপুর, north-west): dense colourful family flats and shops, Mirpur Stadium Grounds,
    National Botanical Garden, MRT Line 6 up its middle.
  - **Uttara** (উত্তরা, north): planned suburb by the airport — wide sectors, white buildings, many
    trees, Uttara Lake (with a bridge) and Uttara Sector Park.
  - **Baridhara / Badda** (বারিধারা / বাড্ডা, north-east): glass tech towers, embassy streets, Baridhara Lake.
  - **Rampura / Banasree** (রামপুরা / বনশ্রী, east): busy family blocks, Rampura Canal, Banasree Park.
  - **Jatrabari** (যাত্রাবাড়ী, south-east): bus terminal yard, markets, low dusty buildings, many trucks,
    cows and goats.
- **Ten empty plots for C4** (two per new district, `data/districts.json → reservedPlots`): sidewalk,
  poles and trees around, nothing inside — for hangout spots, live restaurants, bars, mosques and
  class buildings.
- **The land around moved with the city**: northern fields, Northern Highway, Cantonment, the
  airport and Airport Road, the lotus pond and the railway's north end 6 rows north; the coast, the
  sea, Marine Drive, Beach Road, the railway with Kamalapur and Coconut Coast stations, the launch's
  sea end and the beach boat ghat 6 columns east. The travel counters, the toll plaza, the army base
  and the airport follow by themselves. The river, bridge, char lands, desert and Sonali Town stay.
- **MRT Line 6** now starts at **Uttara North** and runs through **Mirpur 10** and **Kazipara** before
  Bijoy Sarani (7 stations). The elevated expressway runs from the airport road to Jatrabari.
- **New land gets posters too**: 30 more roof billboards, 12 LED screens, 36 wall posters, plus
  161 bus-stop and 184 pillar slots (`data/posterSlots.json → countNew`). 60 health packs (was 36).
- **Old saves**: save version 7. A saved spot in the old countryside (it was never restored) is
  dropped so nobody starts inside a new block; everything else is kept.
- Code: `layout.js` (data coordinates may be negative: `col0 / row0`, `jx / jz`, `inAnchor`), chunks,
  roads, terrain, ramps, viaduct, railway, ferry, docks, parked cars, health packs, poster slots,
  landmark plots (`reservedPlots`), save migration 6. New test `tools/grow-check.js`.
- Tests (headless, three@0.170.0 local): smoke-test PASSED (FPS 22 before / 22 after, triangles
  770k → 792k), grow-check PASSED (all 3,273 first-city buildings identical, every place, old poster
  slot, bus stop, MRT station and heli tower unchanged; moved things in their new spots), world-check,
  city-check (save v7), travel-check, airport-check, boat-check, ride-check and heli-check PASSED.
  army-check: all pass on their own; "low: residents" (1 of 2 trucks on Low) fails the same way on
  the old version — not caused by C3, noted in NEXT.md.

## 2026-12-02 — Roadmap 3, C4: Breaking City grows (things to do)
The ten empty plots of the new districts got their places (`data/places.json`, all on the map,
in the hired rickshaw / CNG menu and the GPS, with poster slots nearby):
- **Live-music restaurants**: **Uttara Live Kitchen** (pop) and **Banasree Music Café** (folk). Built
  with the hotel feature (style `live`: low two-floor building, big glowing music notes, rooftop
  string lights). Inside: waiter, menu, 3D food, eating heals — plus a **stage** with a code-built
  band of four (singer, guitar, keys, drums; new poses `sing / guitar / keys / drums`), instruments,
  a light truss and a dance floor with dancers (ঢোকো / E = dance). The band music is made in code
  (`data/audio.json → band.songs`, the boombox now plays songs with a melody); loud inside, quiet outside.
- **Baridhara Night Lounge**: purple-neon lounge (style `lounge`) with tables, a bar (mocktails and
  soft drinks only) and a dance floor with dancers, like Breaking Hotel's bar.
- **Hangout plazas**: **Mirpur 10 Hangout** and **Baridhara Lakeside Hangout** — colourful paving,
  neon gateway with the name, small stage with speakers and lights, graffiti wall (shapes only),
  food stalls, benches, string lights, and 10 Gen-Z dancers each (`data/hotspots.json`).
- **Class buildings**: **Breaking Biology Uttara Campus**, **Breaking School Banasree Campus** and
  **Breaking Coaching Centre Jatrabari** (a smaller campus building in gold and green). Door →
  classroom → sit at a desk → Class Mode for the place's institute (`data/places.json → institute`):
  the same lessons, money rules and Quiz Class, all in Bangla.
- **Mosques (scenery only)**: **Mirpur Mosque** and **Jatrabari Mosque** — white prayer hall with
  pointed arches, green dome, two minarets, walled courtyard with a pool. No inside, no text or
  symbols on the building, no sounds, nothing to press.
- `data/districts.json → reservedPlots.list` is now empty (the format stays for future plots).
- Fixes: data/places.json and data/hotspots.json now accept negative rows (the grown north side;
  the validator used to skip them); the load-shedding blackout rectangles use `layout.jx / jz`
  (they were 6 rows off since C3).
- **Full map**: the new campuses and the coaching centre get 🎓 pins, hangouts 🎉 and mosques 🏛️
  ("Sights") with their names (`data/mapView.json → placePins`). Fix: hotels and the new venues
  were never pinned on the map (the hotels feature sent its pins before the minimap started); they
  are sent again on `game:ready` now.
- Code: `src/world/landmarks/community.js` (mosque, hangout plaza), hotel styles `live` / `lounge`
  (`landmarks/hotels.js`), stage + band (`features/hotels/interior.js`, `staff.js`, `index.js`),
  band songs in `src/audio/boombox.js`, `institute` in `features/classes`, debug `BC.hotspots`,
  `BC.hotels.bands`. New test `tools/c4-check.js`; `tools/grow-check.js` counts the built places and
  expects the shift only for a baseline from a smaller grid (a C3 baseline: nothing may move).
- Tests (headless, three@0.170.0 local): c4-check PASSED (88 checks + map legend: every place
  built, named in English and Bangla, ride stand, GPS route, poster slots nearby; mosques without
  doors or sounds; hangouts with 10 dancers; the three class buildings open Class Mode for the right
  institute; band of four, music loud inside, dancing; lounge bar), hotel-check PASSED (the three new
  venues + Breaking Hotel: sit, order, pay, eat), grow-check PASSED against main (C3: all 3,273
  first-city buildings and every old place, poster slot, bus stop and station unchanged),
  smoke-test PASSED (FPS 22 before / 22 after, 792k triangles), class-check PASSED (it expected save
  v5; now any version from 5), world-check PASSED. No console errors. C4 adds ~50 KB of code and
  data and no new model or sound files.

## 2026-12-02 — Study to escape the police (owner request)
- **Class offer in a chase**: when the first wanted star appears, and again every time the stars go up
  (1★ → 2★ → … → 5★), a card under the stars says "পুলিশ তোমাকে ধাওয়া করছে!" and offers a class at
  each institute that has lessons. The player can take it (opens Class Mode; the game pauses there)
  or say no ("না, পালাবো"). No answer for 10 s = no. Desktop keys: Y = class, N = no. The game keeps
  running while the card is up.
- **Escape rule (owner chose option 2)**: finishing a Lesson Check or a Quiz Class round while wanted
  with at least 1 right answer sends every police unit, road block, the helicopter and the army away,
  clears the stars, and no crime adds stars for 60 s (same "free" as after bail). This also works for a
  class he walked into himself. 0 right answers: the chase goes on (a toast says so).
- Settings in `data/economy.json → studyEscape` (enabled, offerSeconds, minCorrect, freeSeconds,
  institutes, keys). New feature `src/features/studyEscape/` (+ `src/ui/studyEscape.css`); Class Mode
  now sends `class:finished` and listens to `class:open`. 7 strings (en + bn).
- Tests: new `tools/escape-check.js` passed (21 checks). `class-check` and `crime-check` show the same
  failures as before this change (save-version and blast tests, not related).

Known issues
- Breaking School has no lessons yet, so only Breaking Biology is offered for now (School appears by
  itself once it has lessons with questions).
- A long multi-line toast (the first-launch welcome) can sit partly behind the card.

## 2026-12-02 — Vehicles no longer sink into the ground or stand inside walls (owner bug report)
The owner's screenshots showed three problems; all three are fixed.
- **Hill roads** (black car sunk to its roof on the Northern Highway): the drawn highway is level
  across its width, but the ground the cars follow sloped with the hillside under the outer lanes
  (up to 2 m off on the Northern Highway, 15 m on Marine Drive near the hills, where the beach
  shaping came after the road). `src/world/terrain/field.js`: the road corridor is now flattened to
  the height of the nearest centre-line point, as the LAST shaping step (`afterRoads()`, `roadLevel()`).
  Every highway is now level within 10 cm across.
- **Railway** (yellow car sunk between the rails): the raised ballast bed was only drawn, not part of the
  ground. `railway.js → bedAt` + `landmarks.railBedAt` + `world.terrainAt`: cars, people and parked
  vehicles stand on the sleepers; the bed's side slopes are ramps; cars still drive over the level
  crossings at any speed.
- **Bridge walls** (red car half inside the Hatirjheel bridge wall): parked cars stood a fixed 6.35 m
  from the road's middle whatever their width, and the low wall along bridges / lakeside roads had no
  collision. Now `kerbSegment()` (`features/vehicles/parked.js`, also used for the garage) places each
  vehicle by its width (`data/vehicles.json → parked.kerbGap 0.12 m`, next to water `bridgeGap 0.5 m`),
  and `world.addWaterWallColliders()` makes those walls solid, so moving cars stop at them too.
- **Hills**: vehicles now also lean sideways with the land (not just nose up / down), so one side no
  longer digs into a slope or the railway when crossing at an angle (`fleet.js`, `vehicle.js syncVisual`).
- `parked.wideKerbOffset` / `wideAboveWidth` removed (replaced by the width-based spot).
- New test: `node tools/vehicle-ground-check.js --three <dir> [--out <folder>]`.

Known issues
- A car's square corners can still touch a wall by a few centimetres when it hits at an angle
  (collision uses circles along the car).
- At level crossings the track stands 0.45 m above the road, so cars bump over it.


## 2026-12-03 — Owner's Drive vehicles and characters; people behave more realistically (owner request)
People (4 fixes the owner asked for)
- **Cars no longer knock people flat by coming close**: a person in a car's path flinches (upper-body
  "hit") and steps aside on their feet (`pedestrians/brain.js → startDive`, `behaviour.vehicles.diveTime
  / diveRunSpeed / dodgeRecoverSeconds`). Only a real hit still knocks them down.
- **Shot police lie dead on the ground**: the painted crowd body's "fall" clip had lost its hip motion,
  so blue-uniform officers (and saree / lungi / panjabi people) died standing. `entities/people/real/
  hipsFix.js` copies the hips track from Shoumik's own `fallOver` clip (`data/people.json → hipsFrom`).
- **A carjacked driver wants his car back** (`pedestrians/carOwner.js`, `behaviour.carOwner`): he
  stumbles, shouts, runs to his door; if Shoumik sits in the stopped car he drags him out
  (`vehicle:pullOut` → the vehicles feature) and drives off; if Shoumik stands next to him he fights;
  if Shoumik drives away he chases and gives up after 25 s / 28 m. New shouts `ped.shout.reclaim1/2`.
- **Punched people hit back** (`behaviour.hitBack`: 75% fight at once, 70% fight again after getting up).

Vehicles: only the owner's models (Drive folders "3d model", "3d human for breaking city",
"3d car for breaking city")
- Removed all Quaternius and Kenney car GLBs (16 files). New in `assets/vehicles/` (24 files, 4.1 MB with
  the 2 earlier Sketchfab cars): the owner's rickshaw and CNG (replace the code-built ones on
  Medium/High), traffic pack (sedan, muscle car, supercar, SUV, police car, ambulance, city bus, school
  bus, garbage truck, van, service truck), RX-8-style and Essenza-style sports cars, "130" coupe,
  ZIS-101 classic, Carrera-style and Temerario-style luxury cars, AE86-style hatchback, Humvee-style
  police jeep, sport motorbike, BMX and mountain bike. Mapping: `data/vehicles.json → types.*.model`.
- Not used on purpose: the bikini character, the two Asphalt 8 packs and the KLR 650 (licences).
- Packer `tools/car-kit/pack-textured.js` now reads FBX, picks one vehicle out of a multi-vehicle pack
  (`keep`), turns models nose-forward (`up`, `turn`), takes a texture for FBX files (`map`), welds before
  simplifying, and reduces 2-million-triangle scans with `tools/car-kit/sloppy.mjs` (`sloppy`).
- Game: a packed model without a Wheel mesh keeps its own wheels (no extra spinning wheels drawn);
  wheels are found per axle (trucks with two rear axles, bikes with one column); `noseAt` can be per
  asset; baked-colour cars are repainted per paint colour (`src/entities/vehicles/recolor.js`,
  `realModels.recolor`, `model.recolor`) so sedans, SUVs, taxis and trucks still come in many colours.

Characters
- 7 new Mixamo crowd bodies from the Drive folder (`assets/people/mixamo/`): sweater_girl, hoodie_boy,
  office_woman, doctor, tee_boy, eve, peasant_girl (~170–220 KB each), used by the office, student,
  Gen-Z and kameez archetypes in `data/pedestrians.json → realBodies`.

Credits: `assets/CREDITS.md` and the Credits page (`data/pages.json`, en + bn) name every CC BY author;
the Carrera-style car is CC BY-SA (our changed copy is shared under the same licence).

Tests: smoke-test passed; people-check (mixamo) passed with all 17 bodies; vehicle-shots: gallery, jack,
ride and traffic fine — the ramp jump, "got out again", rickshaw pedalling and explosion steps fail
exactly the same on the previous commit (stale test, see NEXT.md).

Known issues
- The rickshaw and CNG scans had to be cut from ~2 million to 18k triangles; their textures look a bit
  smeared close up. Leguna and tank have no model in the folders (still code-built).
- Low quality still shows the code-built vehicles (for slow phones).
- The rickshaw, CNG, Humvee, AE86 and Temerario came without licence files (used as the owner's own).

## 2026-12-03 — Hands on the handlebars (Claude Opus 5.5)
Owner: "their hand is above the handle" — riders of rickshaws, bicycles and motorbikes held their hands
in the air above the handlebar. Now every rider grips it.
- `data/vehicles.json → types.<id>.grips`: where the LEFT hand holds the bar (vehicle space, the right
  hand is mirrored). Set for rickshaw, bicycle and motorbike.
- NPC riders and Low-quality Shoumik (code-built people): new `src/entities/people/reach.js` bends the
  arms (and leans the back forward when needed) so the palms sit on the grips. Solved once when a rider
  sits down (Shoumik: cached), measured 4–7 mm from the grips.
- Medium/High Shoumik (Mixamo model): new `src/entities/shoumik/armIk.js`, a two-bone arm IK run each
  frame after the animation; leans the upper body forward for low bars. Numbers in
  `data/player.json → model.glb.handlebar` (palm, maxLean, leanStep).
- `features/vehicles/boarding.js` sends the world grip points to the player model while he drives.

Known issues
- CNG has no grips (its handlebar is not modelled; the windscreen hides it).
- Shoumik on the motorbike / bicycle sits far back on the seat, so he leans forward a lot to reach.

## 2026-12-03 — Crosshair aiming and sniper scope (owner request)
The owner asked for aiming like mobile shooters (Arena Breakout / Call of Duty style, not a copy):
a marker that shows where you aim, a zooming sniper scope, and shots that hit anything — not only
people nearby.
- **Phones now aim with a crosshair** like computers: bullets go where the crosshair points —
  people, vehicles, walls and buildings, the ground, the helicopter. The old auto-lock on the nearest
  person is gone (kept as an option: `data/weapons.json → aim.touchMode: "lockOn"`).
- Gun in hand → crosshair + view to the right of Shoumik ("hip"). New touch button **নিশানা** (aim,
  tap on / off; desktop: hold right mouse): closer over-the-shoulder view, slight zoom, tighter spread,
  less recoil; you can look further up / down while aiming.
- **Sniper scope**: the sniper (4× / 8×) and marksman rifle (3×) look through a scope — first-person
  from his eye, black ring, thin reticle, zoom shown in Bangla digits; new touch button **জুম**
  (desktop: mouse wheel or Z) steps the zoom. Turning is slower when zoomed so aiming stays steady.
- **Dynamic crosshair**: four ticks that open up with the real shot spread (running, full-auto fire)
  and close again; red over an enemy. **Recoil**: each gun kicks the view up a little (`recoil`).
- **Phone aim assist** near the crosshair: a target within a few degrees and in clear view is hit
  (red ring), and the look speed slows a little while on it.
- Files: new `src/features/weapons/aiming.js`; `weapons/index.js`, `weapons/hud.js`,
  `weapons/firing.js` (spread from aiming), `src/entities/chaseCamera.js` (hip / aim / scope views,
  field-of-view zoom, look speed), `src/core/targets.js` (`nearRay`), `src/core/input.js` (`zoom`
  action, mouse wheel), touch controls (`gunOnly` / `scopeOnly` buttons, event `controls:gun`),
  `src/ui/combat.css`, `src/ui/vibe.css`. Data: `data/weapons.json` (`aim`, per-weapon `recoil`,
  `scope`), `data/camera.json → aim`, `data/controls.json` (two buttons, Z key), `data/strings.json`.
- New test `tools/aim-check.js` (crosshair, aim view, spread, scope 4×/8×, a sniper shot damaging a
  car, the crosshair on a wall, views reset). `tools/crime-check.js`, `smoke-test.js` and
  `session9-check.js` still pass.
- Known: walls are 2D in the game's collision, so a shot aimed just above a low building still stops
  at its wall line; small street props (lamp posts, trees) don't stop bullets.

## 2026-12-03 — Study to heal: class offer at low health (owner request)
The owner asked for a setting: when Shoumik's health drops by 50 % or 75 %, offer a quiz class that
brings his health back to 100 %.
- **New feature `healthQuiz`** (`src/features/healthQuiz/index.js`). Health falls to **50 %** → a green
  card slides in (game keeps running): "❤️ স্বাস্থ্য ৫০%! পড়ে সুস্থ হও" with one button per institute
  that has lessons and "না, দরকার নেই". Again at **25 %** (lost 75 %). Each level offers once on the way
  down; healing above it (health pack, clinic, rest, revive) re-arms it. 12 s with no answer = no.
  Desktop keys: **T** = class, **X** = no.
- Finish the Lesson Check or Quiz Class round opened from the card with at least 1 right answer →
  **health 100 %** + toast "📚 পড়াশোনা করেছ — স্বাস্থ্য আবার ১০০%!". Too few right answers → no heal
  (toast). A class he walks into himself does not heal (so classes stay classes).
- **Setting**: Settings → "স্বাস্থ্য কমলে ক্লাসের অফার" চালু / বন্ধ (on by default, saved).
- If the police-chase class card is up at the same time, the health card sits below it.
- Data: `data/economy.json → healthQuiz` (`thresholds: [0.5, 0.25]`, `offerSeconds`, `minCorrect`,
  `institutes`, `keys`, `enabled`), strings `healthQuiz.*` + `settings.healthQuiz`, save default
  `settings.healthQuiz: true` (old saves get it automatically). Styles in `src/ui/studyEscape.css`.
- New test `tools/health-quiz-check.js` (all checks pass); `tools/escape-check.js` still passes.


## 2026-12-04 — Run people over, buildings on fire, roof landings, villa tower + tank + attack helicopter (owner request)
The owner asked for: running people over with heavy bleeding (no dodging), buildings that catch fire
from grenades / molotovs / gunfire, helicopters landing on any roof, and Shoumik Villa as a big
multi-storey building with a garage + tank and an army attack helicopter on the roof.

Run over (pedestrians, police, army)
- Shoumik's vehicle now **kills anyone it hits** at any real speed (`data/combat.json → runOver.
  playerKillSpeed` 3.2 m/s; AI traffic still needs 14 m/s) and people **no longer jump out of his
  way** (`dodgePlayer: false`; they still dodge AI cars). Driving over someone lying on the road
  (knocked down / getting up / dead) **crushes** him (`roadSense.checkLying`, new event `ped:crushed`).
- **Heavy bleeding** — new `src/entities/effects/gore.js` (part of the shared combat effects,
  `fx.gore`): blood bursts, a big pool + splashes where the body stops, smears while it slides, red
  tyre tracks behind the car for 2.5 s. `fx.pool()` can now draw long smears (rotation + stretch);
  blood decals 24 → 96. Bodies of run-over people lie 30 s (was 9). Blood Off hides all of it.
- Police officers and soldiers use the same kill speed and bleed the same way.

Buildings on fire — new feature `buildingFire` (`src/features/buildingFire/`, `data/fire.json`)
- Explosions (grenade, launcher, tank shell, rocket, car), molotovs (new event `molotov:burst`) and
  25 bullets into a wall (new event `bullet:wall` from `weapons/firing.js`) set an ordinary city
  building alight. Flames from 6–12 window / roof hot spots that spread as it grows, a black smoke
  column, a soot shell that blackens it, spreading to the next building, heat damage next to it,
  people flee. New crime `arson` (120 heat). Its own particle system (2 draw calls). `BC.fires`.

Helicopters land on any roof
- `obstacles.roofExtra` 2.5 → 0.3 so a helicopter sits ON a flat roof; E there steps out onto the
  roof (`roofUnder()` makes a walkable deck from the building box); E on the roof away from the
  helicopter = stairs down (new prompt `heli.roofDown`). `enter.roofTolerance` in data.

Shoumik Villa: tower, helipad, lift, garage, tank, attack helicopter
- `src/world/landmarks/villa.js`: 7 more floors (8 in all, ~28 m) with floor bands; roof helipad
  with two H pads, corner lights, lift house + water tank; a lift door on the right wall; a garage
  in the right of the yard and a wide side gate in the boundary wall (`VILLA_TOWER`, `VILLA_ROOF`,
  `VILLA_GARAGE`, `VILLA_YARD.sideGate`). New colours in `data/landmarks.json → types.shoumikVilla`.
- The villa roof is a helipad for the helicopters feature (`towers.js → villaPad`, `own: true`): pad 1
  = his **Army Attack Helicopter** (new type `apache` in `data/helicopters.json`, code-built gunship
  in `helicopters/model.js` build `attack`; no crime to fly it; returns home if lost), pad 2 = a
  bought helicopter.
- New feature `arsenal` (`src/features/arsenal/`, `data/villa.json → arsenal`): the **tank** in the
  garage (fleet vehicle, owned, boardable; turret follows the camera; Attack = shell) and the attack
  helicopter's **rockets** (hold Attack). Shots: `arsenal/projectiles.js`. Crosshair while armed;
  event `controls:armed` shows the touch Attack button in the helicopter (`vibe.css`).
- `vehicles/index.js`: the villa tank is not moved to the street garage (`tags.villaTank`).

Tests (headless Chromium, swiftshader): villa outside / roof / garage photos, lift up, Apache spawned
on the roof → enter (no crime) → climb → rockets fired and exploded; tank spawned → entered →
armed → drove out through the side gate → shell fired and exploded; helicopter landed on an ordinary
roof → stepped out on the roof → stairs down to a free street spot; 25 bullets → fire, explosion →
fire, heat damage; a 5 m/s player car kills (was a knock-down), nobody dives, a lying person is
crushed, blood pools + tyre tracks. `tools/smoke-test.js` passes.

Known issues
- (Fixed the same day: the villa tank and the attack helicopter now use real 3D models, see below.)
- Helicopter roofs: water tanks / stair rooms on a roof can poke through a landed helicopter.
- Fires are on ordinary buildings only (landmarks never burn); no fire brigade yet.
- The rockets fly to the middle of the screen: aim the camera (drag) to aim.

## 2026-12-04 — Citizens, new police, the Drive tank, no leguna (owner request)
The owner added people, police and a tank to the Drive file "3D model".
- **14 everyday citizens** (8 men, 6 women) from the citizen pack now walk the streets as real 3D
  people: about 80 % of the 3D crowd (`data/people.json → mixamo.citizens`). They walk to work, stand,
  sit, run away and drive the traffic like everyone else. The pack had no skeleton, so a new tool
  rigs static models for Mixamo animations (`tools/people-kit/autorig.js` + `autorig.json`).
- **Police**: every police officer and SWAT member is now the new police man or police woman
  (`data/police.json`).
- **Fewer code-built people**: more real 3D people (Medium 20 / High 30, farther out) and half as many
  code-built walkers (`data/pedestrians.json`). Hawkers, rickshaw pullers, waiters and soldiers keep
  their own look. People picked before their body loaded now switch to it.
- **Tank**: the army tank is the owner's Drive model on every quality, hull + a separate turret that
  turns and fires from the real gun tip (`assets/vehicles/tank*.glb`, `src/features/army/realTurret.js`).
  The code-built tank is only a fallback if the file fails.
- **Leguna removed** from the game (traffic, travel, sounds, effects, code builders).
- Not used: the bikini models in the file (fan models of characters from existing anime/games — see
  docs/NEXT.md).
- Tests: `smoke-test.js` passes; `people-check.js` passes; `army-check.js` turret / shell / no-error
  checks pass (its 4 star-count checks fail the same way on the code before this change).

## 2026-12-04 — Real trees and real animals from the owner's Drive (owner request)
The owner asked to replace every tree with the models in the Drive file "trees" and every animal
with the models in "animals" (all of them).
- **Trees**: new `assets/nature/trees.glb` (2.3 MB, was Kenney) with 40 kinds: the 27 summer trees
  of the gravel-rally pack, a maple (CC BY 4.0, atrodler), a coconut palm and the low-poly oak,
  sakura and spruce of "Nature Library 1087". Leaves alpha-cut, textures 512 px webp, leaf cards
  thinned and meshes simplified so phones cope. Read by the new `src/world/treeLibrary.js` (one
  instanced mesh per kind, a draw call per material) and used by city streets, the countryside and
  the army base. New mixes in `data/world.json` (palms, plane, oak, fruit trees...; per district),
  `data/terrain.json` (scrub and dead trees in the desert, pines on mountains, palms on the coast),
  `data/army.json`. Real trees only within 70 m on Medium/High (`data/quality.json →
  realTreeDistance`, `data/terrain.json → treeNearDistance`); further away the simple tree.
- **Animals**: new `assets/animals/animals.glb` (2.2 MB, `model.animals`, streamed after the
  start) with all 19 animals of the two packs (17-animal collection + realistic cow). New
  `src/features/animals/rig.js` animates them in the vertex shader (no skeleton in the files).
  New homes: whales in the sea (`spots.js` "sea"), seagulls on lakes, desert and coast animals.
  The old code-built animals remain as the fallback. `data/animals.json` rewritten.
- Tool: `tools/nature-kit/` (build.mjs + trees.json + animals.json recipes) to repack the packs.
- Credits: `assets/CREDITS.md` (licences of the Drive packs still to be confirmed by the owner).
- Tests: `tools/people-check.js --only animals` (19 models ready, every home found, animals flee a
  gunshot), `tools/smoke-test.js` pass, no console errors.
- Known: about 30 % more triangles near trees than before on Medium (High is heavier); trees pop at
  70 m; the procedural rig is approximate (small shards on the cow); the travel cut-scene still
  shows the abstract trees.

## 2026-12-04 — Phone aiming split + everybody can be killed (owner requests)
1. **Aiming on phones**: while aiming (নিশানা on), touching the **lower left** still moves Shoumik
   (joystick), touching the **upper left** now turns the aim (like the right side), so the right
   thumb can stay on আঘাত to shoot. Not aiming = the whole left side moves, as before. Each look area
   follows its own finger. Setting: `data/controls.json → touch.aimLookTop` (0.5 = upper half).
   Code: `src/features/touchControls/index.js`, `src/ui/vibe.css`.
2. **Anyone anywhere can be killed** (the owner shot people in a music club and they did not die):
   - Cause: the people in hotels / clubs / bars / cafés, in rooms and at hotspots were never on the
     game's target list, so bullets went through them; and inside rooms (shops, schools, Police HQ,
     apartments) fighting was switched off completely (S11 rule).
   - New `src/entities/people/shootable.js` (`Shootables`): makes any crowd person a target with
     life, hit / death animation, blood pool on the right floor, `ped:killed` + murder / assault
     crimes, melee (punch, bat, machete) and the rest of the place ducking. Used by
     `hotels/staff.js` (waiter, bartender, receptionist, diners, dancers, band), `interiors/people.js`
     (everyone in a room) and `hotspots/index.js` (dancers).
   - Weapons and punches now work inside rooms (`weapons/index.js`, `player/actions.js`); inside a
     room bullets ignore the city walls above it (`weapons/firing.js`). Molotovs and the grenade
     launcher stay outdoor-only (a room sits under the city, the blast would hit the street).
     Punches from inside a room no longer reach street people / police / soldiers above it.
     He is still safe from damage indoors and the police still wait at the door.
   - `combatFx.pool(x, z, size, y)` takes a floor height. New data `data/interiors.json → scareSeconds`.
- Tested headless (phone layout): zones split / restore, upper-left drag turns the aim without
  moving, lower-left drag walks; shop-room person, lounge / music café / hotel dancers, band,
  diners, waiters and hotspot dancers all die when shot; the gun fires indoors; no console errors.

### Same day — passengers can be killed too (owner: "Yes do")
- `src/entities/transit/passengers.js` (shared by buses, MRT, railway, launch, planes): every
  passenger is a target. `target.inVehicle` = the bus he sits in, and `weapons/firing.js` lets a
  bullet aimed at him pass that bus's body (shot through the window). The dead stay slumped in
  their seat (never get off at a stop; Shoumik taking that seat clears the body); someone shot on
  the way to / from a door lies there for `people.deadSeconds`.
- `Shootables` now also listens to `explosion`: inside `people.explosionKillShare` of the radius
  people die, further out they flinch; only people near the blast's height (a blast on the street
  never reaches a room under it). So an exploding bus kills its passengers and a grenade in a club
  kills the dancers near it.
- Tested headless: a bus called to a stop, 5 passengers are targets, a bullet through the window
  kills one, the body stays at the next stop, blowing up the bus kills all 5, a grenade in the
  lounge kills dancers; `tools/ride-check.js` (bus, metro, train) still passes; no console errors.
- Known: MRT, train, launch and plane passengers only exist while Shoumik rides that vehicle, and
  he cannot shoot from a seat, so in practice only bus passengers (and the people at bus stops'
  doors) can be shot from outside.

## 2026-12-04 — Villa attack helicopter = the real Apache model (owner request)
- The army attack helicopter on Shoumik Villa's roof is now drawn with the SAME real 3D model as
  the 5-star police helicopter (`assets/helicopters/police.glb`, the "Apache AH-64" model), painted
  olive (`data/helicopters.json → types.apache.model / seatGlb / colors`). The code-built gunship only
  shows until the file has loaded, or if it fails. Shoumik sits in the cockpit (`seatGlb` [0, 0.95, 1.9]);
  rockets leave from the model's wing pods (`data/villa.json → arsenal.apache.pods` [±1.45, 1.0, 0.95]).
- The villa tank already uses the owner's Drive tank (hull + turning turret) since the merge with main.
- Tested headless: the real model loads on the roof, enter (no crime), fly, rockets fire and explode.

## 2026-12-04 — Animals can be killed and bleed (owner request)
- New `src/features/animals/combat.js`: every animal is in `game.targets` (kind `animal`), so
  bullets, fire, thrown bottles and rockets hit it. Punches / bats / machetes (`player:attack`),
  explosions and Shoumik's vehicle at `runOverSpeed` or faster also hurt / kill animals.
- Hit: blood spray (only with Settings → Blood On), the animal runs off and leaves small blood
  drips for `bleedSeconds`. Killed: it tips onto its side in a blood pool sized to the animal;
  birds fall out of the sky or off their wire first; swimmers float. Bodies sink away after
  `deadSeconds`. Other animals within `panicRadius` flee.
- Life = height × `lifePerMetre` (15–300): a dog ≈ one pistol shot, a cow 3, an elephant 5.
- Killing animals is not a crime (no wanted stars). Aim lock prefers people over animals
  (`aimPriority`). Sends `animal:killed { kind, x, z, by }`.
- All numbers: `data/animals.json → combat` (the old "animals are never hurt" note is replaced).

## 2026-12-04 — Wanted stars by crime count, Apache camera + aim, Police HQ fight (owner request)
- **Wanted stars = number of crimes** (owner rule). Every crime now counts once
  (`data/economy.json → wanted.crimes`, almost all 1): 10 crimes = ★, 20 = ★★, 30 = ★★★, 40 = ★★★★,
  50 = ★★★★★ (`wanted.starAt`). Kept as special rules: army trespass = 10 (★ at once), attacking the army
  = 50 (★★★★★ at once), attacking an officer inside Police HQ = 10 (★ at once).
- **The police helicopter no longer comes with the 5th star**: only after **50 more crimes** at 5 stars
  (`wanted.helicopterAfter`). `src/features/crime/` sends `wanted:changed { stars, seen, helicopter,
  crimes }`; `src/features/police/` only sends the helicopter when `helicopter` is true (and sends it home
  if a star fades). `wanted:set { crimes }` sets an exact count (debug / tests).
- Save v8 (`src/core/save.js`, migration 7): a chase saved in the old heat points keeps its stars.
- **Apache camera** (`data/camera.json → gunship`, `data/helicopters.json → types.apache.cameraMode`):
  further back and higher so the whole helicopter is on screen, and tilted up by `lookUp` (new in
  `src/entities/chaseCamera.js`) so the helicopter sits low on the screen and the yellow crosshair in the
  middle is in FRONT of it, on the target, instead of on the cockpit. Rockets land on the crosshair
  (tested: blast at 0.50, 0.50 of the screen). Other helicopters keep the old view.
- **Police HQ fight** (`src/features/interiors/hqFight.js`, `data/interiors.json → police.hqFight`):
  hurting or killing an officer inside Police HQ = alarm: ★ at once, the officers in the lobby shoot
  back (`player:damage { indoor: true }` is the only damage that reaches him indoors), black-uniform
  officers run in through the door; the stars no longer fade while he hides inside (before, a kill in
  the HQ faded away inside and nobody came). Killing a room officer now counts as killing police
  (`police:killed`, police stats); shooting one is `assaultPolice` (`src/entities/people/shootable.js`).
- New string `interior.hqAlarm`. Bullet tracers and blood pools are now also drawn inside rooms.
- Tools: `tools/crime-check.js` (10 crimes = 1 star, no helicopter at 50, helicopter at 100), `army-check.js`,
  `heli-check.js` / `airport-check.js` (thefts are crimes, no longer 2 stars).
- Tested headless: crime-check, interior-check, army-check (attack), heli-check (steal, fly),
  villa-check and smoke-test pass with no console errors. army-check "counts" (medium trucks 1/3)
  also failed before this change: it is an older, separate issue.

## 2026-12-05 — Fix: stacked / sunken tyres on real car models (owner report)
- Some cars (muscle car, supercar, SUV, school bus, garbage / army truck) showed 3-5 thin tyres
  merged into each wheel arch, too small, so the car looked sunk half into the road.
- Cause: `src/entities/vehicles/realModels.js → wheelsFrom()` cut a model's Wheel mesh at every
  6 cm gap between vertices, which sliced low-poly tyres into slices (up to 20 "wheels" per car).
- Now tyre triangles that touch are one piece, and pieces that overlap along the car are one wheel
  (tyre + rim, dual tyres). Every car gets 4 wheels at the model's real tyre size; the 3-axle
  truck 6. Tested headless: all 28 models checked, side-on photos, vehicle + smoke tests pass,
  no console errors.

## 2026-12-05 — Police woman removed (owner report)
- The female police officer's legs looked broken: her model was sculpted mid-stride, so every
  animation (idle, walk, sit) stretched her thighs into a web. A clean fix would need her legs
  re-modelled, so she is removed as the owner allowed: every officer and SWAT member is now the
  police man (`data/police.json`, `data/people.json → mixamo.ids`, `data/assets.json`;
  `assets/people/mixamo/police_woman.glb` deleted, 350 KB less to download).
- `tools/people-check.js`: `--ids a,b` photographs only those bodies, `--dist` = camera distance,
  plus an idle row.
- Tested headless: people-check (mixamo, police) and smoke-test pass with no console errors.

## 2026-12-09 — Missions allowed (rules only, no code)
- Owner approved missions. `CLAUDE.md`: "Free-roam, no missions" replaced by optional missions,
  and a new "Missions" rules section: story missions (campaign + cutscenes) and storyboard
  missions (template side jobs) built from the same step templates in `data/missions.json`;
  unlocked by lessons; small Taka + unique rewards so studying stays the main income; no
  political, religious, emotional or romantic content; mosques kept out of missions completely;
  real institutions never attack targets; all mission text in Bangla by default.
- New plan `docs/ROADMAP-4.md` (sessions M1–M7). `GAME_SPEC.md`, `SESSIONS.md`, `NEXT.md` point to it.
- No game code changed; the game plays exactly as before.

## 2026-12-09 — Roadmap 3 C5: Shoumik City (City 2, New York look)
- **A second city you can travel to.** Shoumik City (সৌমিক সিটি) is built: an original New-York-style
  city, 14 × 16 blocks, no real names, logos or brands. Unlock it for ৳15,000 at any travel counter,
  then fly, take the train, the ship, a helicopter or drive through the toll plaza.
- **What it looks like**: long straight avenues; glass towers in Midtown and the Financial District,
  brick walk-ups with wooden **water towers** on the roofs in Uptown; the big **Grand Green Park** with
  a reservoir; the **Skyline Elevated** train on pillars (5 stations); **subway entrances** on the
  sidewalks; **steam** rising from street vents and striped stacks; **yellow cabs** everywhere (no company
  name); English shop signs; a cooler night-neon colour grade; no electric poles or tangled wires.
- **The harbour**: the **Statue of Learning** (a robed graduate raising a glowing open book, code-built)
  on its own island, the Harbour Ferry, piers, the Harbour Bridge and the Shoumik Railway.
- **Places**: Breaking School and Breaking Biology Institution (enter → classroom → Class Mode in
  Bangla, same lessons and money rules), Neon Square (Gen-Z dancers at night), Skyline Hotel, the
  Harbour Jazz Kitchen (live band), three helipad towers, Police HQ, City Hospital, Museum Mile.
  Hired rides here are yellow cabs (৳150 to any place). Three homes to buy (৳15,000 / ৳90,000 / ৳250,000).
- **Arrival points**: airport, Central Station, Harbour Ferry Terminal, Financial Heliport tower and
  the toll plaza on the Northern Turnpike.
- **Posters** can now be limited to cities (`data/posters.json → cities`); the current three posters
  show in every city.
- **For future missions** (data only, no mission code): Grand Avenue (race), Grand Green Park (chase on
  foot), Harbour Ferry Terminal (boat chase) and Financial Heliport (helicopter pickup) are tagged
  `missionSpot` in City 2's places.
- **Breaking City is unchanged** (checked against main: every place, slot, station and building in the
  same spot). City 2's files (~90 KB) download only on the first trip there.
- Code: city **patches** (`data/cities.json → patches`, `config.js → mergePatch`), landmarks off the
  grid (`at`), `landmarks/statue.js`, feature `streetExtras` (subways + steam), water-tower roofs,
  `poles: false` districts, English-only signs, `posters → cities`. New check `tools/city2-check.js`;
  `city-check` / `grow-check` no longer expect an old save version.
- Tested headless: city2-check (45 checks), smoke-test, city-check, travel-check (plane, train and
  helicopter into City 2, car and ship back), grow-check against main, c4-check — all pass with no
  console errors. City 2 draws ~245 draw calls / 415k triangles a frame (Breaking City ~430).

## 2026-12-09 — Roadmap 3 C6: White Mountain City (City 3, London look)
- **The third city is built.** White Mountain City (হোয়াইট মাউন্টেন সিটি) is an original London-style
  city, 14 × 16 blocks. It uses no real names, logos, crests or brands. Unlock it for ৳25,000 at any travel
  counter in Breaking City or Shoumik City, then fly, take the train, the ship or a helicopter, or drive
  through the toll plaza. You can travel back the same ways.
- **The Silverbourne**: a wide river right through the middle of the city with four road bridges that
  cars and people cross, embankment roads with lamps, and a boat dock. It flows on west into the hills
  and east into the sea.
- **Landmarks** (all original and code-built): a **clock tower** with a long gothic hall by the river (glowing
  clock faces at night, scenery only), the **Silverbourne Wheel** (a big observation wheel that slowly
  turns, one turn in 4 minutes), **Lantern Market** (striped stalls and string lights), Lantern Circus
  (Gen-Z dancers at night), Greenwood Park with Swan Lake, Brickfields Common with a stunt ramp, the
  Docklands Light Line on pillars and the White Mountain Railway.
- **Streets**: white stucco rows in Westgate, terraced brick houses in Brickfields, glass towers on
  Ledger Hill. Red **double-decker buses** and **black cabs** have no company names. Cabs are the hired
  rides (৳150), and there are no rickshaws or CNGs here. Red **phone boxes**, **UNDERGROUND** entrances, English
  shop signs, no electric poles. The UI stays Bangla.
- **Weather**: a grey overcast London sky and frequent **drizzle**. A first visit starts in the rain.
- **Places**: Breaking School and Breaking Biology Institution, with enterable classrooms and Class Mode in
  Bangla. Also the Riverside Grand Hotel, Southbank Music Hall (live band), three helipad towers, Police HQ
  and City Hospital. Three homes are for sale: ৳20,000, ৳120,000 and ৳280,000. There are no churches or
  other religious buildings among the places.
- **Arrival points**: the airport, Kingsgate Station, Docklands Pier, the Docklands Heliport tower and
  the toll plaza on the northern motorway.
- **Posters**: the three current posters (Breaking City, School and Biology) show here too. There is no
  City 3 poster yet, because no suitable image exists.
- **For future missions** (data only, no mission code): North Embankment (race), Silverbourne (boat chase),
  Lantern Market (chase on foot) and Docklands Heliport (helicopter pickup).
- **Breaking City and Shoumik City are unchanged**: `grow-check` was compared against main and
  `city2-check` photos were compared before and after. City 3's files (~105 KB) download only on the
  first trip there.
- New code:
  - `landmarks/london.js`: clock tower, observation wheel and market stalls.
  - Turning landmark parts (`ctx.spinner`).
  - Terrain `river.channels`, so a river can cross the city and carry on into the countryside.
  - The code-built double-decker (`types.bus.decks: 2`).
  - Phone boxes (`streetExtras/phoneBoxes.js`).
  - New check `tools/city3-check.js`. `travel-check` now also travels City 2 → City 3 (unlock and
    plane), City 3 → City 2, Breaking City → City 3 and City 3 → Breaking City.
- Tested headless:
  - city3-check (63 checks), smoke-test, city-check, travel-check (with the City 3 trips),
    grow-check against a baseline from main, c4-check and city2-check all pass with no console errors.
  - City 2 photos before and after are the same scenes (only clouds, lit windows and traffic differ).
  - City 3 draws ~310 draw calls at the start, against ~420 for Breaking City.

## 2026-12-09 — Roadmap 3 C7: Polish + release (Roadmap 3 complete)
- **Per-city map**: the big map's title now names the city you are in ("শোমিক সিটি — ম্যাপ"), and the
  countryside pins come from each city's `mapView` patch (`countryside` in `data/mapView.json`). No
  city shows another city's pins. City 3's bridge id and farm name no longer repeat City 2's.
- **Travel-scene variety**: 6 trip looks in `data/travel.json → scene.variants`: fields at dawn, desert at
  noon, sea at sunset, mountains by day, river at dusk and city lights at night (lit windows, stars).
  Each mode lists the looks it can use, and the same look never comes twice in a row. `?tripScene=<id>`
  forces one for screenshots.
- **"New city unlocked" moment** (`src/features/cityUnlock/`): a full-screen Bangla card with the city
  name, a drifting postcard of its landmarks, confetti and a fanfare. It shows once per city, closes by
  itself after 8 seconds, has a Skip button and never stops play. `?celebrate=city2` replays it
  for screen recording. Settings are in `data/cities.json → unlockMoment` and each city's `postcard`.
- **Posters from the Google Sheet**: the sheet (CSV or the Apps Script) now has a `Posters` tab. Its
  `cities` column takes `all` or a list such as `breaking, city2`. The validator accepts any case and
  `;` as well as `,`. Rows with an unknown or empty list are skipped. `tools/sheets/Code.gs` serves the tab.
  `data/posters.json` uses `sheetApi` and falls back to the local list when there is no tab yet. A
  sample tab is in `tools/sheets/posters-sample.csv`, and CONTENT_GUIDE §2a explains it.
- **City 3 clear mornings**: from 06:30 to 08:30 game time there is no drizzle and you can see 1.5× farther.
  The drizzle fog is a bit lighter all day. Settings are in `data/cities/city3/weather.json → clearHours`.
- **Phone performance pass** (`tools/c7-check.js --only perf`, the table goes to `perf.md`). The start point and 3
  busy spots in every city were measured on Low/Medium/High. Most draw calls at the busiest spot:

  | Quality | Breaking City | City 2 | City 3 |
  |---|---|---|---|
  | Low    | 128 | 124 | 122 |
  | Medium | 398 | 355 | 315 |
  | High   | 527 | 477 | 435 |

  Fixes:
  - The real 3D gun in Shoumik's hand is now merged per material: 47 draw calls → 5, in every city.
  - City 2 Low draws posters to 45 m and the city to 165 m (`data/cities/city2/quality.json`).
  - City 2's street steam uses 1 puff on Low.
  - Before the fixes, Low was 170 / 208 / 162.
- New check `tools/c7-check.js` (travel, maps, posters, unlock, fog and perf sections).
- Breaking City, City 2 and City 3 are unchanged apart from the polish above:
  - grow-check against a baseline from main passes.
  - city2-check and city3-check photos show the same scenes. Traffic, clouds and the random
    drizzle strength differ, and City 3's fog is lighter.
- Tested headless: smoke-test, city-check, travel-check, grow-check, c4-check, city2-check,
  city3-check and c7-check all pass with no console errors.
  - poster-check still fails the same 2 old checks it fails on main (LED screen and entrance note;
    see NEXT.md).
- Known issues:
  - Breaking City on Medium/High still has ~1.5–2.5 M triangles near the campus because of the real
    3D trees.
  - FPS in the sandbox comes from a software GPU, so real-phone FPS still has to be checked by hand.
  - The Posters tab needs the new `Code.gs` deployed.

## 2026-12-09 — Roadmap 4 M1: Mission core (Breaking City only)
- **Optional missions** (CLAUDE.md → Missions): new feature `src/features/missions/` (switch
  `missions` in `data/features.json`; City 2 and City 3 switch it off in their `features` patch, so
  they play exactly as before). Free-roam is unchanged: a mission only starts when you choose it.
- **Start rings**: a gold turning ring with a light beam at each mission's start place (grey and 🔒 on
  the map while locked), ❗ pins on the minimap and the big map (new map group "মিশন"). Walking or
  driving into one shows a card that does not pause the game: title, a short Bangla briefing, the
  reward, **▶ মিশন শুরু করো** / **এখন না** (E also starts on foot). Locked: "📚 আগে পড়াশোনা!"
  with a **ক্লাসে যাও** button (opens the class landing page). Cooldown / done notes too.
- **During a mission**: objective line at the bottom (Bangla, Bangla font) with the mission title,
  a ⏱ timer in Bangla digits that blinks red in the last 10 s, and a ✕ quit button. Each step that has
  a place gets a pink ring (bigger while driving), a blinking 🎯 pin and the GPS line.
- **Result screen**: "মিশন সফল!" with the Taka won (৳ in Bangla digits) and new items, or
  "মিশন ব্যর্থ" with the reason (time up, hurt, busted, quit) and **↻ আবার চেষ্টা** (retry from the last
  checkpoint step). A busted / wasted fail waits until the jail / hospital screens are closed.
- **Step types**: `goto`, `enterVehicle`, `driveTo`, `pickup`, `dropoff`, `wait`, `loseWanted`
  (one file each in `steps/`), per-step and per-mission time limits, checkpoints.
- **Study comes first**: a mission opens after `unlock.lessonsPassed` lessons are passed (best Lesson
  Check ≥ 2 right; every 2 Quiz Class rounds count as one more). A toast announces each newly opened
  mission. Rewards are small (repeat runs pay less, 10–15 min cooldown) plus one-time items money can't
  buy: a title, a golden retro sports car. All numbers in `data/missions.json → settings`.
- **Data + validator**: `data/missions.json` through the Content Service, validator
  `src/content/missionValidator.js` (bad rows skipped + logged). Guards: no start / step / spot at or
  within 0.8 junction of a mosque (or any religious place), real institutions never targets of attack
  steps, banned political / religious / romantic / sad words refused. Rows carry a `city` (default
  `breaking`); other cities' rows are left out.
- **Two test side jobs**: "নীলক্ষেতের বই ডেলিভারি" (Nilkhet → Farmgate coaching centre, 150 s, ৳120 +
  title "বই-কুরিয়ার") and "শুটিং না সত্যি?" (a TV drama at Karwan Bazar mistakes Shoumik for the
  villain: get a car, lose 2 stars, lie low at Hatirjheel; ৳150 + the golden car).
- **Save v9** (`src/core/save.js`, migration 8): `missions = { done, lastAt, items, titles, story,
  active, lastRunPaid, unlockedSeen }`. A running mission is saved and goes on after a reload.
- New check `tools/missions-check.js`: part A (Node: data, every bad-row kind, the mosque and
  institution guards, both missions to success and failure, retry, rewards once, save mid-mission,
  v8 → v9, Bangla text), part A2 (the feature itself in Node with a stub three.js + fake DOM: rings,
  card, pins, GPS, objective, timer, result, busted → retry, quit, reload) and part B (the real game
  in a headless browser with screenshots; needs `--three`).
- **Not run in this session**: the sandbox could not download three.js (CDN and npm blocked), so
  part B and the browser tools (smoke-test, city-check, travel-check, grow-check, c4-check,
  city2-check, city3-check) were NOT run, and no screenshots were taken. Parts A + A2 pass (112 checks).

## 2026-12-09 — M1 browser-tested and merged (PR #38)
- M1 passed every browser check once the sandbox could download three.js: missions-check
  (parts A, A2, B), smoke-test, city-check, travel-check, grow-check (baseline from main: nothing
  moved), c4-check, city2-check, city3-check. The only failure in every tool: one console error
  because the sandbox blocks Google Fonts (`fonts.googleapis.com`), not a game error.
- Fixed from the screenshots: the result screen now sits above the police "study escape" card, which
  could cover it. The start card moved down so a two-line toast never overlaps it.
- Fixed: a `steps/*.js` in a code comment made `tools/make-preload.js` skip every missions file
  (slower first load, no errors).

## 2026-12-09 — Roadmap 4 M2: Storyboard templates (Breaking City only)
- **Seven new step types** (`src/features/missions/steps/`): `race` (checkpoints in order, 0–4 AI
  rivals that drive the same checkpoints and win if they finish first), `chase` (a runaway vehicle:
  stay next to it or wreck it; it escapes if you fall too far behind), `follow` (tail a vehicle to
  its destination: not too far, not too close), `escort` (a passenger waits at the kerb, gets in,
  ride him there; too much damage or a wreck fails it), `eliminate` (wreck the gang cars), `survive`
  (last N seconds, police come), `photo` (stand in the spot, face the landmark, tap 📷 or press P).
- **Mission cars and people** (`actors.js`): spawned from the shared fleet / crowd. They drive with
  the traffic AI; racers and runaways go through red lights. Shoumik can't take them, and they are
  cleared when the step ends. Wrecks disappear once he is out of sight.
- **New fail rules**: mission area (warning on a red blinking objective line, then fail after 12 s
  away from the route), lost race, escaped, lost sight, spotted, wrecked, passenger hurt. All have
  Bangla result texts.
- **Eight templates** in `data/missions.json → templates`: delivery, race, chase, escape, fare,
  takedown, photo, escort. A side job names one and fills its blanks (`src/content/missionTemplates.js`).
- **12 new side jobs** (14 in all, every one in Bangla): Fuchka Express (TSC → Dhanmondi Lake),
  rush-hour passenger (Farmgate → Banani), Lalbagh tourist fare, Old Dhaka rickshaw race (2 AI
  rickshaws, prize: golden rickshaw), King of the Jam (90 s time trial), catch the phone snatcher
  (Shahbag), the fake guide-book gang takedown (Dhanmondi), Curzon Hall magazine photo, Ahsan Manzil
  postcard photo, the nervous food vlogger escort (Gulshan → Bengali Heritage), tail the mystery
  biryani van (Shapla Chattar → Hatirjheel), the viral stunt (survive 60 s with 3★, then lose
  them). Unlocks from 1 to 5 lessons, ৳80–৳170 first win, about half on repeats, 10–20 min
  cooldowns, titles and one vehicle.
- **Guards** for the new steps: race checkpoints, escort / follow destinations and photo subjects
  pass the mosque check. Chase and eliminate are attack steps and can never be at a real
  institution.
- Unlock toasts: at most 2, then one "…and N more" toast.
- `src/entities/vehicles/driver.js`: new opt-in `ignoreSignals` flag (traffic unchanged).
- Tests: `tools/missions-check.js` adds part A3 (`missions-check/m2.mjs`: templates, bad template
  rows, guards, every side job played to MISSION PASSED with fake cars, every new fail rule) and
  part B2 (`missions-check/browser-m2.js`: map with all pins, a race against 2 AI rickshaws, the
  chase, the photo button, the area warning, the takedown, with screenshots).
- Tested headless: `missions-check` 250 checks pass (Node parts A / A2 / A3 + browser parts B / B2).
  smoke-test, city-check, travel-check, grow-check (baseline from main before M1: nothing moved),
  c4-check, city2-check and city3-check give exactly the same results as on M1. The only failure in
  every tool is the console error from the sandbox blocking Google Fonts (not a game error).
- Known issues: rival racers start behind Shoumik, so they are off camera at the start. Gang cars
  don't fight back yet. The passenger disappears when he gets in (no seated figure on rickshaws / CNGs).

## 2026-12-09 — Roadmap 4 M3: Cutscenes (Breaking City only)
- **Two new mission step types**, both pure data in `data/missions.json`:
  - `cutscene`: black letterbox bars slide in, and the HUD, joystick, buttons and objective line hide.
    Shoumik can't move. The camera eases in from the normal chase camera and plays its shots: `fixed`,
    `orbit`, `follow` (behind / beside / in front of a person or vehicle) and `pan` (A → B, eased). Shots
    change with a hard cut, or blend over `blend` seconds. At the end the camera eases back to the chase
    camera behind Shoumik.
  - `dialogue`: subtitles only, while the player keeps playing. With `"wait": false` the next step starts
    at once and the talk goes on.
- **Bangla subtitles**: speaker name + line, each with en / bn text, in the Bangla font from the font
  loader. A line is either timed or "tap to go on"; tapping the screen jumps to the next line.
- **Skip**: an "এড়িয়ে যাও ⏭" button, or Esc / Space on desktop. Skipping puts every actor on its end mark
  and Shoumik on his end spot, and the mission moves to the next step.
- **Actors**: Shoumik, adults from the crowd and vehicles from the fleet. People walk to a mark, turn,
  wave, talk or clap (new `wave` and `talk` poses). Vehicles drive to a mark, and Shoumik can ride one as
  a passenger. They are cleared after the scene unless `end.keep` names them for the next step.
- **Rules**: mission timers and the mission-area rule stop during a scene. Every scene position passes
  the mosque guard (offsets are capped), and every subtitle and speaker name passes the banned-words
  check. Bad scene rows are skipped and logged.
- **Phones**: nothing extra is drawn (no lights, shadows or effects), so Low quality is unaffected. A paused
  game (tab hidden, phone turned upright) pauses the scene, and it goes on afterwards.
- **Save**: closing the game in the middle of a scene resumes the mission after the scene. The camera,
  bars and controls are never left stuck.
- **Test demo** (only with `?debug=1`): "ডেমো: টিএসসির ফুচকা" at TSC. Shoumik arrives on a rickshaw, gets
  a comic line from the rickshaw driver and one from a fuchka seller, there is a short talk, then he goes
  to Curzon Hall. This is not the real chapter 1.
- Engine changes: `input.block()`, a director hook on the chase camera, the `vehicle:board` event, and
  people in `actors.js` now use the Animator.
- Tests: `tools/missions-check.js` part A4 (Node, `missions-check/m3.mjs`) and part B3 (browser,
  `missions-check/browser-m3.js`; `--only cutscene` runs it alone).
- Fixed during testing: the invisible cutscene layer caught every tap on the HUD (`#ui > *` turns
  pointer events on). It now lets taps through unless a scene is playing. Also fixed: a stale ⏱
  timer could stay on the objective line for a mission with no clock after the line was hidden.
- Tested headless: missions-check 339 checks pass (Node parts A / A2 / A3 / A4 + browser B / B2 / B3,
  0 console errors). smoke-test, city-check, travel-check, c4-check, city2-check and city3-check have
  0 FAIL. grow-check against a baseline from main (before M3) shows nothing in Breaking City moved.
- Known issues: cutscene cameras don't avoid trees or walls (the TSC orbit passes behind trees).
  Shoumik is placed on his marks rather than walking to them. The rickshaw passenger seat shows him
  sitting, but there is no special riding pose.
