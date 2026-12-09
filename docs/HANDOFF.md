# Handoff — how Breaking City is built (v28, after Roadmap 4 · M2 — Storyboard templates)

For the next Claude session. Read `/CLAUDE.md` first (rules), then this file, then
`docs/GAME_SPEC.md` (what exists) and `docs/CHANGELOG.md` (what changed last).

All eight build sessions are done. From now on the owner sends **daily update prompts**
(`docs/SESSIONS.md → Daily update prompts`): one feature, one fix, a poster or a lesson at a
time. Quick map of this file:
- Run and test → §1 · boot → §2 · folders → §3 · gotchas → §4 · events → §5
- **Add a feature → §6 · a content type → §7 · a poster → §8 + `posters/README.md` ·
  a lesson → §7b + `docs/CONTENT_GUIDE.md` · an asset → §9 · change the save → §10**
- Release: offline app, automatic quality, privacy/credits pages, publishing → §12f, `docs/DEPLOY.md`
- **Update 9: accounts, the Google Sheet, full map + GPS, earn offer, health packs → §12g**
- **Roadmap 2 (current plan: `docs/ROADMAP-2.md`) · S1 street look: lamps, benches, bins,
  transformers, construction sites, footbridges, more signs → §12h**
- **G1 fast start: boot prefetch, streaming, compressed models, preload list, real trees → §12i**
- **S3 bigger world: terrain around the city, sea, desert, fields, hills, bridge, ponds → §12k**
- **S4 hotels: enterable ground floors, waiter + menu + 3D food, bar + dance floor → §12l**
- **S5 real 3D people (streamed, near the player) + animals (code-built, instanced) → §12m**
- **S6 riding buses / MRT / railway with passengers → §12n**
- **S7 boats (lakes, river, sea), ghats, boat club, Buriganga launch → §12o**
- **S8 cantonment, soldiers, army trucks, tanks, army wanted rules → §12p**
- **Jolt Physics extras: debris, flying wrecks, real ragdolls (Medium/High) → §12q**
- **S9 helipad towers, flyable helicopters, roof decks, far view while flying → §12r**
- **S10 airport + Sonali Town (built when near), flyable planes, passenger flights → §12s**
- **S11 walk into buildings: homes, shops, classrooms, Police HQ (bail desk), apartments → §12t**
- **Shoumik Villa: house landmark, interior, rest / sleep, safe house, in-game YouTube TV → §12t**
- **G2 city buildings: Kenney kit buildings streamed per district + rooftop details → §12u**
- **Roadmap 3: cities as data → §12y · travel → §12z · C3 grown map (grid origin, new districts) → §12z2 · C4 new places (live-music restaurants, lounge, hangouts, campuses, mosques) → §12z3 · C5 Shoumik City → §12z6 · C6 White Mountain City → §12z7 · C7 polish (map per city, trip variants, unlock moment, poster sheet, perf) → §12z8**
- **Roadmap 4 (missions, `docs/ROADMAP-4.md`): M1 mission core (runner, step types, start rings, objective + timer, result, unlocks, rewards, save v9, validator guards) → §12z9**
- **M2 storyboard templates: 7 more step types, mission cars / people (actors.js), area + new fail rules, 8 templates, 14 side jobs → §12z9**
- **Next: Roadmap 4 session M3 (cutscenes), Breaking City only.**
- Roadmap → §14

## 1. Run and test
- No build step. Any static server from the repo root works: `python3 -m http.server 8000`
  → `http://localhost:8000/?debug=1`.
- URL flags: `?debug=1` (FPS panel, logs, `window.BC` = the Game object), `?autostart=1`
  (skip the Tap-to-start button; Update 9: also a local test player, no live Google Sheet unless `&sheet=1`), `?quality=low|medium|high` (also switches automatic quality
  off), `?touch=1` (show touch controls on a computer). Session 8: `?sw=0` (no service worker),
  `?sw=1` (service worker even in a test browser), `?autoquality=1` (automatic quality even in a
  test browser). Automated browsers (`navigator.webdriver`) get neither by default, so the older
  tools behave exactly as before.
- **Service worker while developing:** after the first visit the browser is controlled by `sw.js`.
  Code is network-first, so edits show on a normal reload; but big files (GLB, JPG, PNG, sounds)
  come from the offline copy first and only refresh in the background — reload twice after
  replacing one, or use `?sw=0`, or DevTools → Application → "Update on reload".
- Automated check: `node tools/smoke-test.js --three <path to an npm copy of three@0.170.0>
  --shot out.png`. It boots the game headless under the GitHub Pages sub-path, walks forward,
  and fails on any console error or if no pedestrians appear.
- Vehicles: `node tools/vehicle-shots.js --three <dir> --out <folder>` photographs every vehicle
  type and tests driving, the ramp jump, drifting, carjacking, a hired ride, an explosion and a
  minute of traffic (`--only gallery,drive,jack,ride,boom,traffic`). Run it after touching
  anything in `src/entities/vehicles/`, `src/world/roads.js` or the two features.
- Vehicles on the ground (2026-12-02): `node tools/vehicle-ground-check.js --three <dir> [--out <folder>]`
  checks highways are level across, the railway bed is ground (+ level crossings), the bridge walls
  stop cars and parked spots stay inside them. Run it after touching `terrain/field.js`, railways,
  `world.terrainAt`, the parked spots or wall colliders.
- Night light: `node tools/night-shots.js --three <dir> --out <folder> [--hour 22] [--only metro]` street-level
  photos at night (glare check at Breaking Biology, Bengali Heritage, MRT station).
- Landmarks: `node tools/landmark-shots.js --three <dir> --out <folder> [--only tsc,sadarghat]`
  photographs every landmark, MRT station, viaduct, lake and a billboard/LED screen.
- Posters + gameplay: `node tools/poster-check.js --three <dir> --out <folder>` stands Shoumik
  at one slot of each kind, tests tap-to-open (F), LED rotation, the MRT train, the Breaking
  School entrance and the bus/rickshaw adverts.
- Crime + police (Session 6): `node tools/crime-check.js --three <dir> --out <folder> [--quality low]`
  buys a pistol / ammo / armour, shoots a pedestrian dead (phone aim assist), checks wanted stars,
  police on foot / pickups / helicopter, a star fading out of sight, BUSTED with and without cash
  (jail → study → released, jail kept after a reload), desktop free aim, the bat, a molotov, a
  blown-up car, WASTED (hospital bill, weapons lost) and Blood Off. Run it after touching weapons,
  crime, police, jail, player health or pedestrians.
- Session 7: `node tools/vibe-check.js --three <dir> --out <folder> [--quality medium] [--only times,rain,power,signs,sound,ui]`
  photographs six times of day, rain (day, night, lightning), load-shedding and the Bangla shop
  signs; plays guns / explosion / crow / hawker, the radio (R changes station, none in a
  rickshaw); clicks through Settings (English, sound off, big buttons, reset asks twice), unlocks a
  reward code, opens the profile card (Copy), takes a watermarked screenshot, and tests the 17+
  screen on a fresh save (`&agegate=1`; `?autostart=1` skips it so the other tools keep working).
  Run it after touching sky, graphics, audio, settings or any Session 7 feature.
- Release (Session 8): `node tools/release-check.js --three <dir> --out <folder> [--only pwa,pages,auto,lost]`
  registers the service worker (`?sw=1`), checks the offline copy and boots the game again with the
  network OFF; renders privacy/credits in both languages and the Settings → App row; checks the
  automatic quality (`?autoquality=1`) and the "graphics paused" screen after a lost WebGL context.
  Run it after touching `sw.js`, `src/core/pwa.js`, `data/pwa.json`, the pages or the boot.
- Ground + water (Roadmap 2 G3): `node tools/ground-check.js --three <dir> --out <folder>` (see §12v).
- **Grown city (Roadmap 3 C3)**: `node tools/grow-check.js --three <dir> --out <folder> --baseline <old.json>`
  compares the position of every place, poster slot, bus stop, station, ghat, heli tower, counter,
  pad and a fingerprint of the first city's buildings with a snapshot of the old version
  (`--root <old checkout> --write <old.json>`; make the checkout with `git worktree add <dir> <commit>`),
  checks the new districts, the MRT extension and old-save migration, and photographs the new
  districts from the street and from above (see §12z2).
- **New places of the grown city (Roadmap 3 C4)**: `node tools/c4-check.js --three <dir> --out <folder>
  [--only places,mosque,hangout,class,live]` — every C4 place: landmark, ride stand, GPS route, poster
  slots; mosques scenery only; hangout dancers; campus / coaching centre → Class Mode with the right
  institute; the band, its music and the dance floor in the live-music restaurants; photos (see §12z3).
  Ordering food in the new venues is `tools/hotel-check.js` (it runs every hotel of data/hotels.json).
- **Shoumik City (Roadmap 3 C5)**: `node tools/city2-check.js --three <dir> --out <folder>` — Breaking City
  downloads none of City 2's files; City 2's own seed / grid / districts; every landmark built; mission
  spots tagged, none religious; subway entrances, steam, water towers, cab-heavy traffic with no
  rickshaws; poster `cities` filter; the five travel counters = `arrival`; both classrooms → Class Mode
  in Bangla; photos (skyline, park, school, statue at dusk, Neon Square / subway / steam at night).
  Breaking City unchanged = `grow-check.js --baseline` with a snapshot of main (§12z3). Trips there
  and back = `travel-check.js`.
- **Missions (Roadmap 4 M1)**: `node tools/missions-check.js [--three <dir>] [--out <folder>] [--only unit|game]`
  — part A + A2 run in plain Node (no browser, no three.js: data + validator guards, both missions to
  success / failure, retry, rewards once, save mid-mission, v8 → v9, Bangla text, and the feature glue
  with a stub three.js + fake DOM in `tools/missions-check/`); part B boots the game (needs `--three`)
  and plays both missions with screenshots (start ring, card, objective, timer, map, result, reload).
  Run it after touching `src/features/missions/`, `data/missions.json`, the validator or `save.js`.
- **After adding/removing a code file**: `node tools/make-preload.js` (updates the modulepreload
  list in index.html; `--check` tells if it is stale — a stale entry is a 404 in the console).
- **After adding a GLB**: `node tools/compress-models.js --cli <node_modules/.bin/gltf-transform>`
  (meshopt; `npm i @gltf-transform/cli@4` in a scratch folder). Already-compressed files are skipped.
- Boats (Roadmap 2 S7): `node tools/boat-check.js --three <dir> --out <folder> [--only ghats,drive,buy,ferry,night]`
  (ghats, drive a country boat on the river and into the bank, buy a speedboat + yacht, sea run,
  the Sadarghat launch to the Sea Mouth Ghat, night photos). Run it after touching boats, ferry,
  water, `data/boats.json`.
- Jolt extras: `node tools/physics-check.js --three <dir> --jolt <dir of jolt-physics@1.1.1> --out <folder> [--only low,blast,wreck,clean]`
  (`npm i jolt-physics@1.1.1` in a scratch folder; --jolt = its node_modules/jolt-physics). Low never
  downloads Jolt; Medium loads it after the start; debris lands on the ground; a blast next to a 3D
  person makes a ragdoll (11 pieces, joints stay joined, lies on the ground, cap per quality; close-up
  photos); an exploding car flies and lies where it lands; everything is cleaned up. Test browsers
  skip Jolt unless the URL has `?jolt=1` (so the other tools behave as before).
- Army (Roadmap 2 S8): `node tools/army-check.js --three <dir> --out <folder> [--quality medium] [--only base,pass,gate,attack,counts,night]`
  (the base is built only when near; flat ground, solid walls, map + zone name; residents; a tank
  and a truck driving inside; visitor pass; warning → 1 star → arrested (busted); shooting a soldier
  → 5 stars, extra soldiers, trucks, a tank that fires shells; stars stay in a car; wasted; counts per
  quality; day/night photos). Run it after touching `src/features/army/`, police officers/pursuit,
  crime, `data/army.json` or the terrain pads. ~10 minutes headless.
- Helicopters (Roadmap 2 S9): `node tools/heli-check.js --three <dir> --out <folder> [--quality medium] [--only towers,lift,steal,fly,crash,land,ground,buy]`
  (towers + pads + map, lift up / down, stealing = 2 stars, take off / fly / turn / far view + simple
  chunks + FPS, the 5-star police helicopter above him, crash into a building, land on another
  tower's pad and get out on the roof, land on a road, buying). Run it after touching
  `src/features/helicopters/`, `heliTower.js`, chunks / far view, the chase camera or the player deck.
- Airport + planes (Roadmap 2 S10): `node tools/airport-check.js --three <dir> --out <folder> [--quality medium] [--only area,steal,fly,stall,land,crash,buy,flight,heli]`
  (not built at the start, built when near + map + GPS + photos day/night, stealing a plane = 2 stars,
  take off / climb / bank + turn / far view + FPS, stall, a soft landing + brake + get out, crash into
  the terminal, buying in the plane shop, the passenger flight to Sonali Town and back, a helicopter
  landing on the apron). Run it after touching `src/features/airport/`, `src/features/planes/`,
  `src/entities/aircraft/`, chunks / far view, `data/airport.json` / `data/planes.json` or the pads.
  The flight parts are slow headless (~15 minutes for everything); use `--only`.
- Study escape (2026-12-02): `node tools/escape-check.js --three <dir> --out <folder>` (class offer on
  every new star, no / timeout / Y / N, 0 right answers = still wanted, right answers = police leave and
  the 60 s free time). Run it after touching `src/features/studyEscape/`, Class Mode or crime / police.
- Study to heal (2026-12-03): `node tools/health-quiz-check.js --three <dir> --out <folder>` (class offer
  at 50 % / 25 % health, passing = 100 %, Settings On/Off).
- Interiors (Roadmap 2 S11): `node tools/interior-check.js --three <dir> --out <folder> [--quality medium] [--only doors,home,shop,class,police,stars,apartment]`
  (doors placed + no room built at the start + replaced rings off; buys a home and walks IN with the W
  key, wardrobe, bed = full health + spawn point, garage door → next to the owned car, walks OUT; the
  counters of a weapon shop / restaurant / clothes shop open the shop panel; classroom desk → Class Mode
  → a Lesson Check in Bangla that pays; busted → Police HQ desk → bail → free inside → out; walking into
  HQ with a star = busted; stars inside a shop: no damage, no fading; apartment stairwell → flat → back
  → out; FPS per room). Run it after touching `src/features/interiors/`, `data/interiors.json`, the
  player deck, jail / shops / entrances / classes events or the chase camera. ~8 minutes headless.
- Villa (2026-12-01): `node tools/villa-check.js --three <dir> --out <folder> [--quality medium] [--only outside,enter,rest,tv,sleep]`
  (photos outside day/night, walk in + stars cleared, sofa heals, TV app over the TV picture, tabs,
  no search box, play, Shorts tabs (UUSH playlist, tall cards, ▲ / ▼), Popular Shorts (strict short
  search, cached), quota message, full screen, power, bed sleep +8 h / full health /
  home). All YouTube requests are faked by the tool — it never spends the owner's quota. Run it after
  touching `src/features/villa/`, `villa.js`, `data/villa.json` or the chase camera's inside view.
- Riding (Roadmap 2 S6): `node tools/ride-check.js --three <dir> --out <folder> [--only bus,metro,train,counts,night]`
  (bus 2 stops + police stop, MRT with a map-picked station, train, fares, passengers per quality,
  night photos). Run it after touching `src/entities/transit/`, buses, metro, railway, the map or
  `data/transit.json`.
- Bigger world (Roadmap 2 S3): `node tools/world-check.js --three <dir> --out <folder> [--quality medium] [--only stream,shots,ground,drive,map]`
  checks that the countryside models are only downloaded near the edge, photographs fields,
  desert, beach, bridge (day/night), hills, oasis, a city pond, Gulshan Lake and the city edge,
  compares the gameplay height with the drawn ground, tests sea/river/pond/edge collisions,
  drives a car over the bridge (slow headless: up to 3 minutes) and checks the map + GPS. Run it
  after touching `src/world/terrain/`, `data/terrain.json`, water, vehicle ground following or the map.
- Street look (Roadmap 2 S1): `node tools/street-look-check.js --three <dir> --out <folder> [--quality medium] [--only street,site,bridge,park,props]`
  photographs a lamp-lined street by day and night, a construction site, a footbridge (day/night),
  a park at night, a transformer and a bench; checks counts, lamps off by day / glowing at night,
  real lights on Medium/High (none on Low) and that the footbridge stairs are solid. Run it after
  touching `src/world/street/`, `src/features/streetLights/`, `data/street.json` or the signboards.
- Class Mode + shops (Session 5): `node tools/class-check.js --three <dir> --out <folder> [--quality low]`
  walks into the Breaking Biology ring, runs two Lesson Checks, two Quiz Class rounds and a
  time-out, buys food / a bicycle / an outfit / a pistol / a home, sleeps at home, opens the
  admin panel and reloads. Checks every Taka amount. Run it after touching classes, shops,
  economy, save or lessons.
- See what you changed: `node tools/character-shots.js --three <dir> --out <folder>` saves
  close-ups of Shoumik in every outfit and animation (`--only front,punch,doctor`). (Cloud sandboxes usually cannot reach the CDN, hence
  `--three`.) Run it before every commit.
- Useful in the console with `?debug=1`:
  `BC.player.position`, `BC.economy.addCash(1000)`, `BC.setQuality('low')`,
  `BC.events.emit('wanted:changed', { stars: 3 })`, `BC.world.layout`, `BC.save.flush()`,
  `BC.events.emit('outfit:set', { id: 'doctor' })`, `BC.events.emit('player:action', { name: 'aim' })`,
  `BC.debugPeds` (the pedestrian pool), `BC.crowd.people`. Number keys 1–0 play animations.
  Vehicles: `BC.fleet.vehicles`, `BC.player.vehicle`, `BC.fleet.create('bus', { x, z, heading })`,
  `BC.fleet.damage(v, 100)`, `BC.events.emit('vehicle:grant', { type: 'sports' })`, `BC.world.roads`.
  Session 4: `BC.world.landmarks` (sites, markers, viaducts), `BC.posters.slots`, `BC.metro.trains`.
  Session 5: `BC.features.get('classes').open({ id: 'breaking-biology' })`,
  `BC.events.emit('shop:open', { id: 'car-showroom' })`, `BC.features.get('shops').spots`,
  `BC.player.health`, `BC.save.data.lessons`, `?admin=1` (content report button).
  Session 6: `BC.events.emit('wanted:set', { stars: 3 })`, `BC.events.emit('wanted:clear')`,
  `BC.events.emit('weapon:owned', { id: 'smg' })`, `BC.events.emit('player:busted', { stars: 2 })`,
  `BC.events.emit('player:damage', { amount: 50 })`, `BC.targets.list`, `BC.debugPolice.officers()`,
  `BC.combatFx`, `BC.save.data.stats`.
  Session 7: `?hour=21` (start time), `?rain=1`, `BC.events.emit('time:set', { hour: 12 })`,
  `BC.clock.hour`, `BC.events.emit('weather:set', { rain: true })`, `BC.weather.rain`,
  `BC.events.emit('weather:thunder')`, `BC.events.emit('power:cutNow', { district: 'old-dhaka' })`,
  `BC.audio.play('crow')`, `BC.audio.ctx`, `BC.events.emit('radio:set', { station: 2 })`,
  `BC.events.emit('profile:open')`, `BC.rewards.list()`, `BC.world.cityShading`, `&agegate=1`.

## 2. Boot order (`src/main.js`)
1. `config.loadSome` (ui, strings, game, economy) → `save.load` → `initI18n`
2. `loadFonts` + `config.loadAll` (all other `data/*.json`)
3. `assets.configure` + procedural placeholder textures registered
4. `content.loadAll()` (lessons AND places through the Content Service — the layout needs places)
5. `new Game(canvas).init()` → renderer, `World` (layout with landmark plots, ramps, landmark
   plan, roads, materials, sky, water, chunks, collision, then landmark meshes — async, they
   wait for the fonts), `Input`, `ChaseCamera`, features, first chunks built
6. autosave starts → "Tap to start" → `game.start()` (frame loop)
7. Session 8: `registerServiceWorker(config.get('pwa'))` — after the start, so it never slows
   the first load. `Game.pickQuality()` runs inside step 5 (device check, see §12f).

Feature order (`src/features/index.js`): traffic → vehicles → player → pedestrians → hotspots →
posters → metro → entrances → classes → shops → weapons → crime → police → jail → dayNight →
weather → sound → radio → rewardCodes → profileCard → screenshot → ageGate → the rest.
`game.audio` (Session 7) is created in `Game.init` right before the features. The
`vehicles` feature steps the shared fleet (physics) and then puts Shoumik on his seat, so it must
run before `player` draws him; `traffic` only sets the AI's pedals and wheel before that.

Frame order (`Game.frame`): input → camera look → `features.update(dt)` → `crowd.update()` → `combatFx.update()` → camera →
`world.update` (chunks, water, sky) → render → input end-of-frame → debug panel.

## 3. Folder map
```
index.html                 import map (three@0.170.0 pinned), canvas, loading + rotate screens,
                           manifest + icon links (Session 8)
manifest.webmanifest       installable app: name, icons, landscape, fullscreen, relative start_url
sw.js                      service worker (offline + updates), settings from data/pwa.json via its URL
privacy.html credits.html  static pages drawn by src/pages/page.js from data/pages.json
src/pages/page.js          Session 8 pages (fonts + strings + links, no 3D)
src/main.js                boot
src/core/   events.js      event bus            config.js   loads data/*.json
            save.js        versioned save       economy.js  wallet → cash:changed
            game.js        renderer + loop      input.js    keyboard/mouse/touch state
            rng.js         seeded random        debug.js    ?debug=1 panel + log
            targets.js     everything that can be shot (game.targets)
            pwa.js         service worker registration + install prompt (Session 8)
            deviceCheck.js weak-device guess for the first quality (Session 8)
src/content/ ContentService.js, validators.js, csv.js, adapters/{LocalJson,GoogleSheetCsv}Adapter.js
src/assets/  registry.js (asset ids + overrides), proceduralTextures.js (atlases)
src/audio/   audio.js (AudioManager = game.audio: one context, buses, play/loop, file overrides),
             synth.js (every code-made sound: SYNTH one-shots, LOOPS beds)
src/world/   layout.js (piece grid) → blockgen.js (buildings/poles/trees DATA)
  street/    Roadmap 2 S1: index.js (StreetDressing = world.street: load, merge per chunk, materials),
             plan.js (what stands where: lamps, benches, bins, transformers, sites — DATA),
             footbridgePlan.js + footbridges.js, meshes.js (code-built benches, bins, transformers,
             bamboo scaffolding, nets, fallbacks)
             geoBuilder.js, buildingMesher.js, groundMesher.js, props.js  (DATA → geometry)
             chunks.js (build/show/hide/unload), collision.js, water.js, sky.js, world.js (glue)
             roads.js (road graph: junctions, lanes, signals, routes, bus stops), ramps.js
             cityShading.js (lit windows / sign glow / wet roads / load-shedding cut: shader patches),
             signboards.js (Bangla shop-name atlas + sign faces)
  landmarks/ index.js (plan + build + cull), kit.js (modelling toolbox), signs.js (name-board
             atlas), civic.js campus.js oldDhaka.js modern.js (one builder per landmark),
             viaduct.js (MRT / flyover deck, pillars, stations, ViaductPath)
src/entities/ chaseCamera.js
  vehicles/  fleet.js (all vehicles; step + draw) vehicle.js physics.js damage.js driver.js (AI)
             models.js modelsCars.js modelsSmall.js shapes.js (VBuilder)
  effects/   particles.js (smoke / fire puffs), combatFx.js (blood, tracers, flashes: game.combatFx)
  people/    skeleton.js (pose format, bones) animLocomotion.js animActions.js animator.js
             shapes.js (loft/ellipsoid helpers) partGeometry.js looks.js crowd.js (instancing)
  shoumik/   model.js head.js body.js faceTexture.js
src/features/ index.js (registry) + player/ (index.js, actions.js) pedestrians/ (index.js,
             navigation.js, brain.js, bubbles.js) hotspots/ (index.js, props.js, boombox.js)
             touchControls/ hud/ minimap/ settings/
             vehicles/ (index.js, boarding.js, rides.js, parked.js, horn.js) traffic/ (index.js, shelters.js)
             posters/ (index.js, slots.js, frames.js, library.js, schedule.js, vehicles.js)
             metro/ (MRT trains)  entrances/ (glowing markers at Breaking School / Biology)
             classes/ (index.js Class Mode controller, screens.js HTML, quiz.js engine,
               progress.js money rules + save, admin.js ?admin=1 report)
             shops/ (index.js rings + panels + homes, catalog.js what is sold / buy effects,
               markers.js ring + name sign + corner finder)
             pedestrians/roadSense.js (people vs vehicles)
             weapons/ (index.js inventory + attack, firing.js bullets, throwing.js molotovs,
               models.js gun/bat models, hud.js badge + crosshair + lock-on)
             crime/ (heat → wanted stars, fading, stats)
             police/ (index.js levels + sight + arrest, officers.js, pursuit.js pickups,
               roadblock.js, helicopter.js)
             jail/ (busted → bail / jail study, wasted → hospital; screens.js)
             dayNight/ (index.js clock + look, clock.js key blending + sun path, loadShedding.js)
             weather/ (rain drops, wetness, thunder)   sound/ (events + street → game.audio)
             radio/ (index.js stations + DJ banner, music.js code-made music)
             rewardCodes/  profileCard/  screenshot/  ageGate/  settings/ (rewritten in Session 7)
             autoQuality/ (Session 8: FPS watchdog that lowers quality / resolution)
             streetLights/ (Roadmap 2 S1: lamps glow at night, light pools, real lights nearby)
             helicopters/ (Roadmap 2 S9: index, heli.js flight, towers.js, model.js)
             planes/ (Roadmap 2 S10: index spawn / steal / buy / fly / HUD, plane.js arcade flight)
             airport/ (Roadmap 2 S10: index build-when-near + tickets + rides, site.js, airport.js,
               town.js, runway.js, boards.js, flight.js airliner + route)
src/entities/aircraft/ (S10, shared by helicopters / planes / airport): obstacles.js (top(x, z),
             incl. world.skyBoxes), farView.js, frame.js (PadFrame: pad-local metres), planeModels.js
src/ui/      fonts.js, i18n.js (t, tl = fixed language, numIn/moneyIn), loading.js, overlay.js
             (createOverlay: pause + Esc + save on close, esc()), styles.css, panels.css (Session 5),
             combat.css (Session 6), vibe.css (Session 7), quiz.js + quizScreens.js (quiz engine + question screens, shared
             by classes and jail), bubbles.js (speech bubbles, shared by pedestrians and police),
             release.css + contextLost.js (Session 8), pages.css (privacy / credits pages)
data/        every tunable number and all content
tools/       street-look-check.js + street-kit/ (Roadmap 2 S1), release-check.js, make-icons.js (Session 8), smoke-test.js, vibe-check.js, crime-check.js, class-check.js, character-shots.js, vehicle-shots.js, landmark-shots.js, poster-check.js
posters/     poster pictures + README.md (how to add one)
```

## 4. Conventions that are easy to get wrong
- **Axes:** x = east, y = up, z = **south**. Grid row 0 / col 0 = north-west corner.
- **Heading / yaw:** radians, 0 faces +z, `forward = (sin a, cos a)`. A model that faces +z
  with `rotation.y = heading` is correct. Shoumik's left is +x.
- **Colours:** vertex colours are linear floats — always `hexToLinear('#rrggbb')`.
- **Walls:** `GeoBuilder.wall(a → b)` takes the two ground points left-to-right as seen from
  outside; the face then points at the viewer. `box()` shows the order for each side.
- **Atlases:** one row of 64 px tiles; a tile repeats vertically only. Tile ids are
  `FACADE.*` / `GROUND.*` in `proceduralTextures.js`. Large floors use `gb.tiled()`.
- **The piece grid** (`layout.js`): `(2*cols+1) × (2*rows+1)` pieces; even index = road,
  odd = block. `layout.pieceAt(x, z)`, `layout.piece(i, j)`, `layout.crossingCentre(col, row)`.
  Each block piece has `content = { buildings, patches, poles, wires, tanks, trees }`.
- **Never fetch content directly.** Tunables: `config.get('name')`. Content:
  `content.get('lessons')`.
- **No font names** outside `src/ui/fonts.js`. CSS uses `var(--font-ui|--font-bn|--font-en)`;
  canvas text uses `fontStack(lang)` after `await fontsReady()`.
- **No magic numbers** — add a key to the right `data/*.json` (and to `config.js → FILES`
  if it is a new file).
- Files stay under ~400 lines; split when they grow.

## 5. Events (the only way features talk)
| Event | Payload | Sent by |
|---|---|---|
| `game:ready`, `game:started` | – | Game |
| `game:paused` | `{ paused }` | Game (`setPaused(reason, bool)`) |
| `quality:changed` | `{ quality, auto }` (`auto` = lowered by the autoQuality watchdog) | Game |
| `pwa:installable` | `{ can }` the browser offers (or stopped offering) "install app" | `src/core/pwa.js` → settings |
| `screen:resized` | `{ width, height }` | Game |
| `cash:changed` | `{ cash, delta, reason }` | `economy.addCash / spend` |
| `save:written`, `save:reset` | `{ at }` / – | save |
| `content:loaded` | report `{ type, source, count, skipped }` | ContentService |
| `language:changed` | `{ language }` | i18n `setLanguage` |
| `player:spawned` | `{ x, z }` | player |
| `district:entered` | `{ district }` | player |
| `input:<action>` | – (jump, sprint, action, attack, weapon, horn) | Input |
| `profile:open` | – | hud (portrait tapped) |
| `player:action` | `{ name, on?, side?, beat?, variant?, duration? }` play/stop an animation on Shoumik | anyone → player |
| `player:actionChanged` | `{ name, on }` | player |
| `player:attack` | `{ x, z, heading, range, arc, kind, power }` a punch lands | player |
| `player:hit` | `{ x, z, power }` somebody hit Shoumik from (x, z) | pedestrians (later police) → player |
| `outfit:set` / `outfit:changed` | `{ id }` | settings (later clothes shop) → player / player |
| `ped:hit` | `{ x, z, down, byVehicle?, byExplosion? }` | pedestrians |
| `ped:struck` | `{ person, x, z, vx, vz, speed, side, killed, byPlayer, handled }` a vehicle hit someone; physicsFx sets `handled` when a ragdoll takes over (2026-12-01) | pedestrians → physicsFx, sound |
| `ped:killed` / `police:killed` | `{ x, z, by }` (`by` = 'player', 'police', 'traffic', null) | pedestrians / police → crime (stats, wanted) |
| `player:damage` | `{ amount, by?, x?, z? }` bullets, fire, blasts — armour takes `armourShare` first | police, weapons (fire) → player |
| `player:armour` / `armour:changed` | `{ amount \| full }` / `{ value, max }` | shops → player / player → hud |
| `player:died` | `{ x, z, by }` health reached 0 | player → jail, crime |
| `player:busted` | `{ stars }` | police → jail, crime |
| `player:teleport` / `player:revive` / `player:freeze` | `{ x, z, heading }` / – / `{ on }` | jail → player |
| `vehicle:forceExit` | – throw him out of any vehicle now | jail → vehicles |
| `crime:committed` | `{ type, x, z }` types: see `data/economy.json → wanted.crimes` | weapons, pedestrians, vehicles, police → crime |
| `wanted:set` / `wanted:clear` | `{ stars }` / – | debug, tests / jail → crime |
| `police:sight` | `{ seen }` can any police unit see him | police → crime |
| `combat:hit` | `{ kind, by, police, killed }` something was hit | weapons, pedestrians, police → crime |
| `weapon:changed` / `weapon:fired` | `{ id, ammo }` / `{ id, x, z }` | weapons |
| `weapon:ammo` / `weapons:lose` | `{ id, amount? }` an ammo box / – (wasted) | shops / jail → weapons |
| `settings:blood` | `{ on }` | settings → combatFx |
| `stats:changed` | `{ stats }` | crime |
| `jail:entered` / `jail:released` | `{ owed }` / `{ paid }` | jail |
| `danger:raised` | `{ x, z, radius, source }` people nearby flee — **send this for gunshots, crashes, explosions** | pedestrians (later crime/vehicles) |
| `prompt:show` / `prompt:hide` | `{ id, key, vars? }` / `{ id }` one-line hint at the bottom of the HUD | anyone → hud |
| `hotspot:entered` / `hotspot:left` | `{ id }` | hotspots |
| `vehicle:entered` / `vehicle:exited` | `{ id, type, jacked?, passenger }` | vehicles |
| `vehicle:driverEjected` | `{ x, z, heading, archetype, angry, flee, police? }` a driver is now on foot (police: true → the police feature makes him an officer) | vehicles, traffic → pedestrians, police |
| `vehicle:crashed` | `{ id, x, z, speed }` | fleet |
| `vehicle:burning` / `vehicle:exploded` | `{ id, x, z }` / `{ id, type, x, z, radius, by, police }` | fleet |
| `explosion` | `{ x, z, radius, power, by }` — **send this for any blast** (people nearby fall or die, Shoumik is hurt) | fleet, police (helicopter) |
| `vehicle:horn` | `{ id, x, z, kind, ai }` | vehicles, AI drivers → vehicles (plays it) |
| `vehicle:grant` | `{ type, color? }` Shoumik now owns a vehicle | *shops (Session 5)* → vehicles |
| `ride:started` / `ride:ended` | `{ type, place, fare }` / `{ type, place, arrived }` | vehicles |
| `traffic:adopt` | `{ id }` take over a vehicle that has a driver | vehicles → traffic |
| `controls:mode` | `{ mode: 'driving' \| 'onFoot' }` | vehicles → touchControls |
| `wanted:changed` | `{ stars, seen }` (stars blink while `seen` is false) | crime → hud, police |
| `lesson:completed` | `{ id, institute, correct, total, earned, attempt }` a Lesson Check finished | classes |
| `class:opened` / `class:closed` / `class:quizStarted` | `{ institute }` | classes |
| `player:heal` | `{ amount }` or `{ full: true }` | shops (food, sleeping) → player |
| `health:changed` | `{ value, max, delta }` | player → hud |
| `shop:open` | `{ id }` open a shop panel (tools / console) | anyone → shops |
| `shop:opened` / `shop:purchased` | `{ id, kind }` / `{ shop, kind, item, price }` | shops |
| `outfit:owned` | `{ id }` an outfit was bought (settings rebuilds its list) | shops → settings |
| `weapon:owned` | `{ id }` a weapon was bought (molotov: every purchase) | shops → weapons |
| `home:owned` / `home:changed` / `home:slept` | `{ id }` | shops |
| `garage:changed` | `{ col, row, dir }` owned vehicles move to the new home's garage | shops → vehicles |
| `map:blips` | `{ id, points: [{ x, z, color }] }` coloured dots on the minimap ([] removes) | shops (anyone) → minimap |
| `input:open` | – (F key) open the poster being looked at | Input → posters |
| `poster:opened` | `{ id, slot, link }` | posters |
| `metro:arrived` | `{ line, station }` a train stopped at a station | metro |
| `entrance:enter` | `{ id, place }` Shoumik pressed ঢোকো in a Breaking School / Biology marker | entrances → *classes (Session 5)* |
| `time:changed` / `time:night` | `{ hour, night }` once per game minute / `{ night }` when it flips | dayNight |
| `time:set` | `{ hour }` jump to a time (debug, tools) | anyone → dayNight |
| `weather:changed` | `{ rain }` 0..1 | weather → dayNight |
| `weather:set` / `weather:thunder` | `{ rain: bool }` / – | debug, tools → weather |
| `power:cut` | `{ district, rect: {x0,z0,x1,z1}, on }` load-shedding starts / ends | dayNight → posters, sound |
| `power:cutNow` | `{ district? }` start one now | debug, tools → dayNight |
| `toast:show` | `{ key, vars?, text?, seconds? }` short message under the top of the screen | anyone → hud |
| `police:fired` | `{ x, z, rifle }` an officer / gunner fired | police → sound |
| `input:radio` / `input:photo` | – (R / P keys, রেডিও touch button) | Input |
| `radio:available` / `radio:changed` / `radio:set` | `{ on }` / `{ station }` (-1 = off) / `{ station }` | radio / radio / anyone → radio |
| `settings:controls` | – control size or layout changed (save.data.settings) | settings → touchControls |
| `reward:unlocked` | `{ id }` | rewardCodes → profileCard |
| `screenshot:taken` | `{ width, height }` | screenshot |
| `police:standDown` | – every police unit, road block and the helicopter leave now (Update 9b) | jail, studyEscape → police, army |
| `wanted:amnesty` | `{ seconds }` clear the stars; no crime adds heat for that long (Update 9b) | jail, studyEscape → crime |
| `earn:offer` | `{ reason: 'money'\|'ammo', need?, price?, item?, target? }` show the "earn Taka" panel | shops → earn |
| `earn:landing` | `{ mode?: 'watch'\|'quiz', need? }` open the class landing page | anyone → earn |
| `class:start` | `{ lesson }` open Class Mode on that lesson's Lesson Check | earn (landing) → classes |
| `class:open` | `{ institute }` open that institute's Class Mode from anywhere (2026-12-02) | studyEscape → classes |
| `class:finished` | `{ institute, kind: 'lesson'\|'quiz', correct, total }` a check / round was played to the end | classes → studyEscape |
| `stream:loaded` | `{ group }` an `areas` group of data/streaming.json finished downloading (S3: zone ids → countryside props) | streaming → terrain |
| `route:set` / `route:clear` | `{ x, z, label?, icon? }` / – GPS line on both maps | earn, shops, big map → minimap |
| `map:open` / `input:map` | – open the full map (M key) | earn / Input → minimap |
| `weapon:empty` | `{ id }` the gun in his hand has no bullets | weapons → shops (way to the nearest weapon shop) |
| `map:blips` (Update 9) | points may also have `icon, label {en,bn}, group, big, small, pin, blink, routeable, id` | shops, healthPacks, police, minimap (institutes) |

| `interior:changed` | `{ inside, id }` Shoumik walked into / out of a hotel (S4) | hotels → dayNight (indoor light), weather (no drops) |
| `hotel:ate` | `{ hotel, items }` a meal was finished | hotels |
| `airport:built` | `{ id: 'airport'\|'town' }` that field was built near Shoumik (S10) | airport → planes (park the planes) |
| `plane:grant` | `{ type }` he bought a plane (S10) | shops → planes |
| `plane:entered` / `plane:exited` | `{ id, type, stolen? }` (S10) | planes |
| `plane:crash` / `plane:exploded` | `{ id, speed }` / `{ x, z }` (S10) | planes |
| `controls:mode` | `{ mode: 'onFoot'\|'driving'\|'flying'\|'plane' }` ('plane' = S10: ▲ / ▼ are throttle + / −) | vehicles, helicopters, planes, Rider → touchControls |

Roadmap 2 S11 (interiors):

| Event | Payload | Sent by |
|---|---|---|
| `interior:doors` | `{ shops: [ids], homes: bool, entrances: [ids] }` these rings became doors — switch them off | interiors → shops, entrances |
| `shops:placed` | `{ spots: [{ id, kind, homeId, x, z, name, icon }] }` where the switched-off rings are (and every new home) | shops → interiors |
| `home:sleep` | `{ id }` sleep in this home (bed inside) — same as the old home ring | interiors → shops |
| `bail:due` | `{ stars, bail, handled }` busted: the bail is paid at the Police HQ desk; set `handled = true` to take him there | jail → interiors |
| `bail:atDesk` / `bail:paid` | – he stands at the front desk (open the bail screen) / bail paid or jail done, free inside | interiors → jail / jail → interiors |
| `interior:changed` | `{ inside, id }` also sent for S11 rooms (dayNight indoor light, weather no rain) | interiors (and hotels) |

S5 animals only LISTEN (weapon:fired, police:fired, explosion, danger:raised, vehicle:crashed); no new events.

Roadmap 2 S8 (army):

| Event | Payload | Sent by |
|---|---|---|
| `army:sight` | `{ seen }` a soldier, army truck or tank can see him (crime ORs it with police:sight) | army → crime |
| `army:killed` | `{ x, z, by }` a soldier died (kills stat) | army → crime |
| `army:alert` | `{ on }` the army level started / ended (attacking the army) | army |
| crimes `trespassArmy` / `attackArmy` | 1 star / straight to 5 stars (`data/economy.json → wanted.crimes`) | army → crime |

Roadmap 4 M1 (missions):

| Event | Payload | Sent by |
|---|---|---|
| `mission:started` | `{ id, retry? }` a mission began (or began again from its checkpoint) | missions |
| `mission:step` | `{ id, index, type }` the next step began | missions |
| `mission:passed` | `{ id, cash, items: [ids] }` passed and paid (once per run) | missions |
| `mission:failed` | `{ id, reason: 'time'\|'died'\|'busted'\|'quit' }` | missions |
| `mission:unlocked` | `{ id }` studying opened this mission (toast shown) | missions |
| `map:blips` ids `missions` / `missionTarget` | start pins (group `missions`) / the current step's blinking 🎯 pin | missions → minimap |
| uses `wanted:set`, `vehicle:grant`, `outfit:owned`, `weapon:owned`, `earn:landing`, `route:set` / `route:clear`, `toast:show` | | missions → crime, vehicles, settings, weapons, earn, minimap, hud |

Add new events to this table.

## 6. How to add a feature
1. Create `src/features/<id>/index.js`:
   ```js
   let game = null;
   export default {
     id: 'myFeature',
     async init(g) { game = g; /* build meshes / DOM, subscribe to g.events */ },
     update(dt) { /* every frame */ },
     dispose() { /* remove everything you added, unsubscribe */ },
   };
   ```
2. Add one line to `LOADERS` in `src/features/index.js` (order = init and update order).
3. Add `"myFeature": true` to `data/features.json`.
4. Put its numbers in `data/<something>.json`, its text in `data/strings.json`.
5. Read shared state from `game.player`, `game.world`, `game.input`; talk to other features
   with `game.events` only. HUD/overlay DOM goes inside `game.ui`. Pause the game with
   `game.setPaused('myFeature', true)` while a full-screen overlay is open.

`data/features.json` already lists later features (vehicles, police…); they are skipped
with a debug log until their folder and loader exist.

## 7. How to add a content type (e.g. posters, hotspots, reward codes)
1. Create `data/<type>.json` with a `source` block like `data/lessons.json`.
2. Write `validate<Type>(raw)` in `src/content/validators.js` returning
   `{ items, defaults, skipped: [{ id, reason }] }`. Skip bad rows, never throw.
3. Register it (in the feature's `init`, or next to lessons in the ContentService
   constructor): `content.registerType('posters', { localPath: 'data/posters.json', validate: validatePosters })`
   then `await content.load('posters')` and use `content.get('posters')`.
4. For a Google Sheet source, add a mapper like `mapSheetRowsToLessons` and an adapter (or
   extend `GoogleSheetCsvAdapter`); caching and fallback are already handled by
   `ContentService.loadRemote`.
5. Document the columns in `docs/CONTENT_GUIDE.md`.

## 7b. How to add a lesson (the most common daily task)
1. Owner prompt: `Add a lesson to data/lessons.json: title …, institute …, chapter …, YouTube …,
   reward …, questions: …`. Format and every field: `docs/CONTENT_GUIDE.md`.
2. Questions, options and explanations in **Bangla** (CLAUDE.md quiz rule); `language: "bn"`.
3. The YouTube link only opens externally — never embed it (CLAUDE.md YouTube rule).
4. Check: `?admin=1` → content report shows the lesson with 0 skipped rows, and
   `node tools/class-check.js` still passes. No service-worker step is needed: content is
   network-first, players get it on their next online launch.
5. Google Sheet instead of JSON: `data/lessons.json → source` (adapter already written, §7).

## 7c. How to add a poster
Owner prompt: `Add poster posters/<file>, shape <wide|16:9|tall>, link <url>, from <date> to
<date>, districts <all|names>.` → add a row to `data/posters.json` exactly as
`posters/README.md` describes (picture in `posters/`, size per shape as in that README, .jpg under ~150 KB).
Check with `node tools/poster-check.js`. Like lessons, no release step is needed.

## 8. Posters and landmarks: how it fits together
**Posters** (`src/features/posters/`):
- Content: `data/posters.json` (validator `validatePosters`, loaded in the feature's `init`).
  Where slots are: `data/posterSlots.json` (tunables, loaded by config).
- `slots.js` plans 480+ static slots once: roof billboards (2:1) and wall posters (2:3) on
  buildings facing main roads, LED screens (16:9) on junction corners, a poster on every bus
  shelter and on both sides of every viaduct pillar. A slot = `{ id, kind, shape, x, y, z,
  heading (direction it faces), w, h, district, tap }`.
- `frames.js` merges billboard legs / LED housings / wall borders into one mesh per 192 m cell.
- Each slot is one plane mesh, made lazily and drawn only within `quality.posterDistance`
  (billboards and LEDs: the full view distance). `schedule.js` picks one poster per slot per
  day (weighted, date + district filtered); LED screens rotate every `ledRotateSeconds`.
- `library.js` loads pictures lazily through the asset registry (`texture.poster.<id>`); until
  then the default picture of that shape is shown.
- `vehicles.js` gives buses a back panel and some rickshaws a poster on their art panel.
- Tap-to-open: look at a poster with a link within its `tap` distance → button + hint; F,
  the button, or a quick tap on the poster itself calls `window.open(link, '_blank')`.
- Owner's guide: `posters/README.md`.

**Landmarks** (`src/world/landmarks/`, part of the world, not a feature):
- `data/places.json` rows with a `landmark` block reserve a city block (layout.js keeps its
  sidewalk, poles, wires and street trees and leaves the inside empty) or use a plaza area.
- `Kit` is the modelling toolbox: local space +z = front, `box`, `prism`, `dome`, `vault`,
  `gable`, `arch`/`arcade` (painted openings), `columns`, `steps`, `beam`, `sign` (name board
  from the sign atlas), `solid` (collider), `platform` (walkable raised floor — part of
  `world.heightAt` via `ramps.surface`), `marker` (entrance). Three builders per landmark:
  lit (facade material), glow (unlit), sign (name-board atlas) → ≤3 draw calls each, culled by
  distance in `Landmarks.update`.
- New landmark: write a builder in one of the group files, add it to `BUILDERS` in
  `landmarks/index.js`, colours in `data/landmarks.json → types`, a `landmark` on a place.
- Viaducts (`viaduct.js`): `path` = junction list → rounded `ViaductPath` (`at(s, out, side)`,
  `nearest(x, z)`); deck sections of `sectionLength` m; pillars only on straight road pieces,
  on the centre line, with colliders (AI drivers keep their lanes); stations add platforms and
  legs on the sidewalks. The `metro` feature runs trains on `path` with `side` = track offset.

## 9. How to add or swap an asset
- Code asks for ids: `assets.registerDefault('model.player', factory)` then
  `await assets.load(id)` / `assets.instance(id)`.
- To replace a placeholder with a real file, add it to `data/assets.json`:
  `"model.player": { "type": "model", "url": "assets/shoumik/shoumik.glb" }` (types: image,
  texture, model, sound). If the file fails, the placeholder is used.
- Current ids: `texture.facades`, `texture.ground`, `texture.water`, `texture.glow`,
  `geometry.pole`, `geometry.tank`, `geometry.tree`, `model.player`,
  `image.shoumik.portrait`, `image.shoumik.face`, `texture.shoumik.face`,
  `geometry.person.<shape>` (tube, torso, skirt, head, hairShort, hairLong, hairBun, hijab,
  cap, bucket, box).
- **All GLBs are meshopt-compressed.** The registry's shared `gltfLoader()` reads them, and
  `plainAttributes()` turns the quantised vertex data back into Float32 at load time, so code that
  bakes node transforms into geometry (vehicles, metro, street props, trees) keeps working. Load
  GLBs ONLY through the registry (`assets.load(id)`), never with your own GLTFLoader.
- S2: `model.vehicle.kenney{Pickup,Van,Delivery,Flatbed,Luxury,Hatchback,Jeep}` = `assets/vehicles/kenney-*.glb`
  (Kenney Car Kit). Pack with `node tools/car-kit/pack-cars.js --three <dir> --kit "<Car Kit>/Models/GLB format"`
  (recipes `tools/car-kit/cars.json`), then `tools/compress-models.js`. Materials are ROLES
  (Paint, Windows, Headlight, Taillight, Trim, Dark, Light) — use them in `data/vehicles.json →
  types.<id>.model.paint / colors`. Wheels stay separate meshes named `wheel-…`.
- G1: `model.nature.trees` = `assets/nature/trees.glb` (child meshes oak, round, detailed, fat,
  palm, palmBend, palmDetailed; 1 m tall; repack with `pack-props.js --recipes tools/street-kit/trees.json`).
- Roadmap 2 S1: `model.street.props` = `assets/street/street-props.glb` (one GLB, child meshes
  `lamp`, `lamp.glow`, `lampDouble`, `lampDouble.glow`, `cone`, `barrier`, `fence`, `dumpster`;
  vertex colours, metres, +z = front). Code stand-ins in `src/world/street/meshes.js →
  makeFallbackKit`. Repack: `node tools/street-kit/pack-props.js --three <dir> --kit
  "<City Kit Roads>/Models/GLB format" [--shot props.png]` (models + sizes in
  `tools/street-kit/recipes.json`; Kenney download: see ROADMAP-2 "Downloading the free packs").
- Session 4: `texture.poster.<poster id>` (and `texture.poster.default-<shape>`) for every poster
  picture — an override in `data/assets.json` replaces the file without touching posters.json.
- Real 3D models should use MeshStandardMaterial (GLB default) so they pick up the sky
  reflections and tone mapping; they get shadows automatically.
- `model.player.glb` (Session 4.5 B) is the real rigged Shoumik. `src/features/player/index.js`
  loads it on the qualities in `data/player.json → model.glb.useOn` and wraps it in
  `GlbShoumikModel` (`src/entities/shoumik/glbModel.js`), which keeps the procedural Animator as
  the brain and turns its state (move, air, current action and its fade weight) into
  AnimationMixer weights; upper-body actions use split upper/lower copies of each clip. New
  game action → add it to `model.glb.actions`. Rebuild the GLB with `tools/shoumik-pipeline/`.
  Check it with `node tools/shoumik-shots.js --three <dir> --out shots --quality medium`.
- `model.player` is a factory object `{ create(outfit) }` returning a `ShoumikModel`. A
  rigged .glb cannot simply be dropped in: it would need a small adapter that maps our pose
  (see `skeleton.js`) onto its bones.

- Session 4.5 C: `model.vehicle.*` (assets/vehicles), `model.train.*` (assets/trains),
  `model.weapon.*` (assets/weapons). Licences in `assets/CREDITS.md` — only CC0 / clearly
  licensed packs; never game rips.
- MRT: `src/features/metro/model.js` merges the front/wagon train models into one recoloured
  geometry each (`data/landmarks.json → viaducts[].line.train.model`); photo check:
  `node tools/metro-shots.js --three <dir> --out shots`.
- Guns: `data/weapons.json → grips` place a gun on the right-hand bone (metres, degrees).
  Rotation was computed so the barrel points ahead in the `shoot` clip; check with
  `node tools/weapon-grip.js --three <dir> --out shots --clip shoot`.

- City look (Session 4.5 C2): `texture.facades` and `texture.ground` are files baked from the
  Downtown City MegaKit. Same tile layout as `proceduralTextures.js` (FACADE / GROUND columns),
  just 256 px per tile; the code-painted atlases are the fallback. To change a wall tile, edit
  `tools/city-kit/facade-recipes.json` (kit piece names and positions), run
  `node tools/city-kit/bake-facades.js --three <dir> --kit "<kit>/Exports/glTF (Godot)" --out <png>`,
  save it as `assets/city/facades.jpg`, and check with `node tools/street-shots.js`. Keep wall
  materials grey (they are tinted per building). The kit download is needed to rebake.

- 3D hero buildings (`src/world/hero/`): `world.loadHero()` loads `model.city.kitPieces` during
  loading (Medium/High), marks chosen buildings `b.hero = zoneId` (nearest first within each
  zone's triangle budget); `buildingMesher.js` then draws only roof, stair room and shop signs
  for them. Zone meshes are merged per kit material and built/dropped by distance. Add a zone or
  change a style in `data/heroBuildings.json`; new kit pieces must be added to its `pieces` list
  and repacked with `tools/city-kit/pack-pieces.js`. Check with `node tools/hero-shots.js`.

## 10. How to change the save format
See the header of `src/core/save.js`: bump `SAVE_VERSION`, add a migration from the old
version, add the field to `defaults()`. Features store live state with
`save.onBeforeSave((data) => { ... })`.

## 11. People: how it fits together
- **Pose** = `Float32Array(25)` of joint angles (`skeleton.js`, sign rules at the top).
  Animations are pure functions that fill a pose. `Animator` blends idle/walk/run/air and one
  action on top. `computeBones()` turns a pose into 11 matrices.
- **Shoumik** (`ShoumikModel`) has one mesh per bone that copies those matrices.
- **Everyone else** is drawn by `Crowd` (`game.crowd`, get it with `acquireCrowd(game)`):
  `crowd.add(look, pose)` returns a person `{ x, y, z, heading, far, visible }` you move
  yourself; `crowd.remove(person)`. A `look` comes from `buildLook(archetype, palettes, rng)`.
- **New animation**: add a function + entry in `animActions.js → ACTIONS`; it is then
  available to `animator.play(name)`, to `player:action`, and to the debug keys.
- **New kind of person**: add an archetype in `data/pedestrians.json` and put it in a
  district `mix`. New clothing kind: a case in `looks.js` (and maybe a shape in
  `partGeometry.js` + its `PER_PERSON` count).
- **New outfit for Shoumik**: add an entry to `data/outfits.json` using an existing `style`
  (tee, polo, panjabi, doctor); a new style needs cases in `entities/shoumik/body.js`.
- **New hangout spot**: one row in `data/hotspots.json` (see `docs/CONTENT_GUIDE.md`).
- **Moving obstacles**: `world.collision.dynamic.add({ x, z, r, owner })`, update x/z
  yourself, `.delete()` when gone; `resolveDynamic(pos, radius, self)` pushes out of them.
  Vehicles should use this and send `danger:raised`.

## 12. Vehicles: how it fits together
- **Fleet** (`game.fleet`, get it with `await acquireFleet(game)`): every vehicle in the world.
  `fleet.create(type, { x, z, heading, color? })`, `fleet.remove(v)`, `fleet.nearest(x, z, range, filter)`,
  `fleet.damage(v, hp)`, `fleet.setRider(v, look)`. `fleet.update(dt)` is called once a frame by the
  `vehicles` feature: physics → vehicle-vs-vehicle → damage/fire → meshes, wheels, riders, particles.
- **A vehicle** (`vehicle.js`): `x y z heading vx vz speed forwardSpeed`, `input { throttle, steer
  (+ = left), handbrake }`, `driver` (`null` parked | `'player'` | `'ai'` | `'ride'`), `state`
  (`ok` | `burning` | `wreck`), `health`, `T` (its type from `data/vehicles.json`), `tags` (notes
  for features: `owned`, `stand`, `slot`, `seg`, `riderArchetype`), `brain` (AI data). Whoever
  drives only writes `vehicle.input`.
- **Physics** (`physics.js`): engine/brake along the heading, steering by wheel angle limited by
  `lateralAccel`, then sideways speed decays by *grip* — handbrake = tiny grip = drift. A vehicle
  collides as 1–3 circles; the same circles are in `world.collision.dynamic` (marked
  `kind: 'vehicle'`, with `vx vz speed owner`) so people and Shoumik bump into vehicles and
  pedestrians can read traffic without importing anything.
- **Roads** (`game.world.roads`): junction `(c, r)`, direction `d` 0=N 1=E 2=S 3=W.
  `exits(c, r)`, `segment(c, r, d, offsetLeft)`, `signalGreen(c, r, d)`, `route(c0, r0, c1, r1)`,
  `nearestSegment(x, z)`, `nearestJunction(x, z)`, `jamAt(x, z)`, `busStops`. Left-hand traffic:
  a lane is `offset` metres to the LEFT of the direction of travel.
- **AI** (`driver.js`): `driver.attach(v, c, r, d, { route?, stopU?, cruise? })` then
  `driver.update(v, dt)` every frame → `'ok' | 'arrived' | 'stuck'`. Without a route it wanders.
  The path is a list of straight "legs" (segments + sampled junction curves) followed by
  aiming at a point a little ahead.
- **New vehicle type**: add a block to `data/vehicles.json → types` with an existing `style`,
  then add it to a `mix` in `data/traffic.json` / `parked.mix`. A new `style` = a builder
  function in `modelsCars.js` / `modelsSmall.js` + one line in `BUILDERS` (`models.js`).
- **Real 3D bodies** (`realModels.js`): types with `model` in `data/vehicles.json` get a GLB body
  on the qualities in `realModels.useOn`. `acquireFleet` waits for them (`loadVehicleModels`),
  then `VehicleLibrary.get()` builds body + wheel layout per paint colour: meshes named *Wheel*
  are dropped and become the wheel layout; the rest is merged with vertex colours (`paint`,
  `second`, `colors` per material name), turned so the 'Headlights' are at +z, and fitted to
  `size` (width and length exactly). New model = file in `assets/vehicles/`, id in
  `data/assets.json`, `model` block on the type. Check with `node tools/vehicle-shots.js --only gallery`.
- **Ramps** are part of the ground: `world.heightAt()` already includes them.
- **Particles**: `game.fleet.fx.emit('smoke' | 'fire', { x, y, z, vx, vy, vz, life, size: [from, to], color })`.

## 12b. Graphics: how the look is made (Session 4.5)
- `src/world/graphics/index.js` — `Graphics` (owned by `Game` as `game.graphics`). Sets tone
  mapping, overrides sun/sky light strength, builds the sky reflection map
  (`scene.environment`, used by every MeshStandardMaterial: the water now, GLB models later),
  and each frame calls `update(dt, focus)` + `render(dt)`. **Never call
  `renderer.render(scene, camera)` directly** for the main view — use `game.graphics.render()`
  so bloom and grading run. (Tools do the same.)
- `postfx.js` — EffectComposer: RenderPass → UnrealBloomPass → OutputPass (tone mapping +
  sRGB) → grade ShaderPass. Only on qualities with `postfx: true`.
- `shadows.js` — one shadow map that follows the player, snapped to texels. Every lit,
  opaque mesh is flagged automatically twice a second; ground and water only receive. Set
  `mesh.userData.noCastShadow = true` to stop something casting. The shadow sun is never lower
  than `shadows.minElevation` (the visible sun can be lower).
- `glow.js` — `markGlow(material, 'glow'|'sign'|'marker')` makes an unlit material brighter
  than white so it blooms. Use it for any new neon, lamp or screen material.
- Renderer counters (`renderer.info`) are reset once per frame by Graphics (several passes).
- Look check: `node tools/look-shots.js --three <three dir> --out shots --quality medium`.

## 12c. Classes, money and shops (Session 5)
- **Class Mode** opens on `entrance:enter { id }` (id = institute). Screens are HTML strings
  (`classes/screens.js`) with `data-act` buttons handled in one click handler (`classes/index.js`).
  Language is FIXED per screen: `L = lesson.language || ui.questionLanguage` and every text goes
  through `tl(L, key)`, numbers through `numIn(L, n)` / `moneyIn(L, n)` — never `t()` or
  `formatMoney()` there (they follow the game language). Font: `.class-mode .panel` uses
  `var(--font-bn)`.
- **Money rules** are all in `classes/progress.js`: per-question pay-once (`paid` ids), attempts
  counted at start (`beginLesson`), Quiz Class streak/daily/cap. Change numbers in
  `data/lessons.json → defaults` and `data/economy.json → quizClass`, not in code.
- **Timer** uses real time (`setInterval` + `performance.now`) because the game loop is paused
  while an overlay is open.
- **Shops**: `data/shops.json` (places, stock, food heal, homes) + `data/economy.json → prices`.
  `catalog.js` turns a buy into events (see the table). New shop kind = a case in
  `Catalog.nameOf / stateOf / buy` + a colour in `shops.json → kinds`.
- **Health** lives in the player feature (`game.player.health`, `save.data.health`, null = full);
  `player:hit` lowers it but never below `data/player.json → health.minFromHits` — Session 6
  should drop that floor and add knock-out / hospital.
- **Homes**: `save.data.home = { id, x, z }` (set when sleeping) and `save.data.garage` (used by
  `spawnOwned` in the vehicles feature). The player spawns at home only when the saved position
  is unusable — Session 6 should use `save.data.home` after being busted / knocked out.

## 12d. Weapons, crime, police, jail (Session 6)
- **Targets** (`src/core/targets.js`, `game.targets`): anything shootable registers
  `{ kind, x, y, z, r, h, police?, bleeds?, priority?, onHit(info) }` and moves it itself;
  `onHit` returns `'killed'` or `'hit'`. Pedestrians, officers and the helicopter do this.
  Weapons find hits with `targets.raycast()` (bullets), `bestInCone()` (phone aim assist) and
  `within()` (molotov fire). Vehicles are hit through `game.fleet` (their collision circles).
- **Combat effects** (`game.combatFx`, `acquireCombatFx(game)`): `blood`, `pool`, `tracer`,
  `flash`, `spark`, `fire`; blood obeys `save.data.settings.blood`.
- **Weapons feature** owns `save.data.ammo` and `save.data.weapon`, sets `game.player.weapon`
  (`null` = fists, the player's own punch code then runs) and `game.player.aimHeading` (he faces
  that way while aiming). Models go in his hand with `game.player.hand.attach(obj, grip)`
  (`hand.kind` = 'glb' uses `weapons.json → grips`, 'low' uses `lowGrips`). New weapon = an entry in
  `data/weapons.json → weapons` (+ `order`, + a price) with an existing `type`; a code-built model =
  a builder in `weapons/models.js → BUILDERS`. Melee swings reuse `player:attack` (with `damage`,
  `weapon`, `power` 3 = knock down).
- **Crime feature**: heat → stars; `wanted:changed { stars, seen }`; stats in `save.data.stats`.
  New crime = a key in `data/economy.json → wanted.crimes` + `crime:committed { type }`.
- **Police feature**: per star level `data/police.json → levels` (foot, armed, swat, cars,
  roadblocks, helicopter). Officers are drawn by the shared crowd (archetypes in police.json, extras
  `gun`, `vest` in `looks.js`). Police pickups have `driver = 'police'` and `tags.police` (traffic
  ignores them; boarding treats them like jacking). Sight (`police:sight`) 4× a second with
  `collision.raycast`. Busted = `player:busted`.
- **Jail feature**: `createOverlay(..., { escape: false })` (Esc cannot leave jail); questions come
  from every active lesson; the jail screen is drawn in a fixed language with Bangla digits
  (CLAUDE.md quiz rule). Release spot = a free sidewalk corner of a place's junction (`placeSpot`).
- **Player**: health has no floor any more; 0 → `player:died`. Armour in `game.player.armour`.
- Headless tests run game time slower than real time (frame time is capped at 50 ms): wait for
  events (e.g. `waitForFunction`) instead of fixed sleeps when checking timers.

## 12e. Day/night, rain, sound and the polish features (Session 7)
- **Sky** (`world/sky.js`): `enableCycle(renderer, skies)` paints the day and night skies (same
  painter as the sunset) and patches the dome material to blend 3 textures (`setSkyMix(day, sunset,
  night)`, `setTint(colour, mix)` for rain). `setSunDirection()` moves the disc, `setSunScale()`
  (moon). **Graphics** gained `setSunDirection` (shadows: `SunShadows.setDirection`),
  `refreshEnvironment()` (re-render the reflection map — dayNight does it every 25 s),
  `setBloomStrength`, `setExposure`. `glow.js → setGlowLevel(k)` scales every `markGlow` material.
- **dayNight** owns the lights/fog/exposure every frame. Others must NOT set `sky.sunLight`,
  `hemi`, `ambient`, `scene.fog` or exposure directly — send an event to dayNight instead (rain
  does: `weather:changed`). Its look is all in `data/dayNight.json → keys` (blended with smoothstep).
- **City shading** (`world/cityShading.js`, `game.world.cityShading`): `onBeforeCompile` patches on
  the shared facade, ground and sign materials (world position varyings). Windows: the lit areas
  per facade tile are `WINDOW_RECTS` (UV rectangles measured on `assets/city/facades.jpg` — update
  them if the facade atlas is re-baked with different window positions). `setWindows`,
  `setSigns`, `setWet`, `setCut(rect)`, `patchCut(material)` for any other glowing material that
  must go dark during load-shedding.
- **Signboards** (`world/signboards.js`): `SignAtlas` (one canvas for all names, an emissive copy
  with just the letters). `meshBuilding(…, signs)` adds a face per shop board into a 3rd GeoBuilder
  per chunk (one extra draw call per chunk). The sign choice is a hash of building seed/bay/side,
  so the city's Rng sequence (and look) is unchanged.
- **Audio** (`src/audio/`): use `game.audio.play(id, { x, z })` for one-shots (positional = level +
  stereo pan from the camera) and `game.audio.loop(id, bus)` → `{ set(level, pan), setRate, stop }`
  for beds. New sound = an entry in `data/audio.json → sounds/loops` with an existing `kind`, or a
  new recipe in `synth.js`. A real file = `data/assets.json → "sound.<id>"` (type sound) — played
  instead of the recipe, no code change (horns: `sound.horn.<kind>`). The boombox and horns now use
  the shared context (music / sfx buses). Settings → `audio.applySettings()`.
- **Radio**: `RadioMusic` is a 16-step sequencer per style (pop / folk / synth). Real tracks:
  add sound assets and list their ids in `data/radio.json → stations[].tracks`.
- **Shared read-only state** added: `game.clock { hour, night }`, `game.weather { rain, wet }`,
  `game.rewards { list(), lessonsDone(), copy() }`.
- **Settings → reset** calls `save.wipe()` (keeps settings + `flags.ageOk`, blocks later writes) and
  reloads the page.
- **Age gate** skips itself with `?autostart=1` (all test tools) unless `&agegate=1`.

## 12f. Release: offline app, automatic quality, pages (Session 8)
- **Service worker** (`sw.js`, registered by `src/core/pwa.js`): its settings are passed in its own
  URL (`sw.js?cfg=<data/pwa.json as JSON>`), so any change to `data/pwa.json` makes browsers
  install the new worker; `skipWaiting` + `clients.claim` → it takes over at once. Strategies:
  our HTML/JS/CSS/JSON = **network first** (8 s timeout → offline copy); our big files
  (`heavyExtensions`) = offline copy first + background refresh; `cacheFirstHosts` (three.js CDN,
  version-pinned) = offline copy only; `staleHosts` (Google Fonts) = copy first + refresh;
  everything else (YouTube, Google Sheets) is not touched. Old caches (other `cacheVersion`) are
  deleted on activate. **Releasing needs no version bump** — merge to main and players get the
  new code on their next online launch. Bump `cacheVersion` only to wipe every offline copy.
  A file that a Low player never loads (e.g. a Medium-only GLB) is not in their offline copy; the
  game's normal fallbacks (code-built models) cover that offline.
- **Install**: `beforeinstallprompt` is caught in `pwa.js` (imported at boot) → Settings → App
  shows the Install button (`pwa.install()`), else an iPhone hint (Share → Add to Home Screen) or
  the Chrome-menu hint. Icons: `assets/icons/*` from `tools/make-icons.js` (replace freely,
  same names/sizes). Manifest: fullscreen, landscape.
- **Automatic quality**: `Game.pickQuality()` → `?quality` > saved quality > device guess
  (`src/core/deviceCheck.js`, rules in `data/performance.json → weakDevice`: RAM, cores, slow GPU
  names) > `quality.json → default`. `save.data.settings.qualityAuto` is true while the game chose;
  only then does the `autoQuality` feature measure real FPS (after `warmupSeconds`, every
  `sampleSeconds`) and step High → Medium → Low, then lower `settings.resolutionScale` on Low
  (multiplies the pixel ratio in `Game.applyQuality`). A player's choice in Settings
  (`setQuality(name)` without `{auto:true}`) switches this off and resets the resolution.
  Both settings fields are filled in by `save.load()` defaults (no save-format bump needed).
- **Performance knobs added**: `quality.json → environmentRefreshSeconds` (Low 75 s: the PMREM
  sky-reflection refresh is the biggest periodic hitch). Everything else per level was already
  in `quality.json` (see its `_comment`).
- **Lost WebGL context** (phone reclaimed GPU memory): `Game.watchContextLoss()` saves, pauses and
  shows `src/ui/contextLost.js` (Reload button; optional auto reload:
  `data/performance.json → contextLostReloadSeconds`).
- **Privacy / Credits**: `privacy.html`, `credits.html` → `src/pages/page.js` loads `ui`,
  `strings`, `links`, `pages` (+ the save, read-only, for the language), fonts through `fonts.js`,
  and draws `data/pages.json`. `?lang=bn|en`. Linked from Settings → App. When the game starts
  collecting anything (leaderboards, analytics) update `data/pages.json → privacy` FIRST.
- **Publishing**: `docs/DEPLOY.md` (GitHub Pages from `main`, root folder; merge the session
  branch with a pull request).

## 12g. Accounts, the Google Sheet, map, earn, health (Update 9)
- **Boot** (`src/main.js`): `loadSome(ui, strings, game, economy, sheet, accounts)` → `account.init`
  → fonts → if nobody is signed in: `showSignIn()` (or the test account with `?autostart=1`) →
  `prepareSave()` (first account adopts the old `breakingCity.save`; a newer save from the sheet
  wins) → `save.load(gameCfg, economyCfg, account.saveKey(...))` → `content.configureSheet()` →
  content → `game.account = account` → Game.init → `account.startSync(save, game)`.
- **`src/core/account.js`** (`game.account`): `current { phone, name, classLevel, token }`,
  `signUp / signIn / signOut / syncNow / startSync`, local store `breakingCity.accounts` (salted
  SHA-256 of the PIN). With `data/sheet.json → apiUrl` it POSTs `text/plain` JSON (no CORS
  pre-flight) to the Apps Script: `signup`, `signin`, `save`. Error codes → `account.error.*` strings.
- **Apps Script** `tools/sheets/Code.gs` (owner deploys; steps `tools/sheets/README.md`). Test it
  without Google: `node tools/sheets/test-code-gs.js tools/sheets/Code.gs` (fake SpreadsheetApp) —
  run it after any change to the script. Players tab columns are `PLAYER_COLS` in the script.
- **Content from the sheet**: `src/content/adapters/SheetApiAdapter.js` (one GET `?action=content`
  for all types, memoised). A content file opts in with `"source": { "type": "sheetApi" }`
  (`lessons.json`, `products.json`); the URL lives only in `data/sheet.json`. Column mapping:
  `mapClassRows` (Classes + Questions → lessons with `thumbnail`, `description`, question `topic`)
  and `mapProductRows`. New tab = add it to `doGet` in Code.gs + a mapper + a content type.
- **Products** (`validateProducts`): `catalog.price(kind, id)` / `nameOf()` use the sheet row first.
  A brand-new item id still needs code/data (vehicles.json, weapons.json…) before its row works.
- **Map** (`src/features/minimap/`): `cityMap.js` paints the city once (shared), `index.js` = the
  minimap + blips + institutes, `bigMap.js` = full map overlay (own rAF loop because the game is
  paused), `route.js` = BFS route over `roads.route()` junctions. Look: `data/mapView.json`.
- **Shops** (`src/features/shops/`): `preview.js` price card; `itemButton` shows "need ৳X more"
  (`data-earn`); `onWeaponEmpty` → `route:set` + `earn:offer`. A shop can have its own `icon`.
  Kind `health` heals `share` of max health (`data/shops.json → health`).
- **earn** (`src/features/earn/`): offer panel + `landing.js` (fixed Bangla, Bangla digits;
  YouTube is a plain `<a target=_blank>` — never an iframe).
- **healthPacks**: two InstancedMeshes, seeded placement on junction corners, `player:heal { share }`.
- **Update 9b**: death = new session (`jail/index.js → newSession`, `economy.wasted.fee/respawn`);
  after bail / jail / death `setFree()` sends `police:standDown` + `wanted:amnesty { bail.freeSeconds }`.
- **Starter**: `data/economy.json → starter { weapon, ammo }` is put into `defaults()` in `save.js`.
- **Tests**: `node tools/session9-check.js --three <dir> --out <folder>` (mocks the web app). Run it
  after touching accounts, sheet, map, shops, earn, health packs or the HUD/profile.
- Privacy text (`data/pages.json → privacy`) now describes accounts — update it before collecting
  anything new.

## 12h. Street look (Roadmap 2, Session 1)
- **Plan first, meshes later.** `World.init` creates `world.street = new StreetDressing(world)`
  right after the shared materials and BEFORE `buildColliders` and any chunk: `StreetPlan`
  (`street/plan.js`) adds `piece.street = { lamp, lampDouble, bench, bin, dumpster, transformer,
  cone, barrier, fence, scaffold, net }` lists (items `{x, y, z, rot, sx?, sy?, tint?}`, `rot` =
  heading, model +z faces that way), pushes extra street trees into `piece.content.trees`, marks
  `building.construction = true`, plans footbridges and collects `plan.colliders`. It uses its own
  `Rng(hashInts(seed, i, j, 7001))` — never the block's Rng, so the city does not change.
- **Drawing** (`chunks.js` → `street.buildChunk(pieces, quality)`): all small kinds are baked into
  ONE merged geometry per chunk with the shared prop material (`mergeItems`), lamp bulbs into one
  more with `street.materials.bulb`, light pools are one InstancedMesh (`materials.pool`, additive,
  no fog), scaffold cells and nets are InstancedMeshes (nets: see-through `netMaterial`).
  `quality.propDensity` thins benches, bins and containers. Footbridges are Kit-built groups
  (`footbridges.js`) hidden beyond view distance + `viewMargin`.
- **Night** (`features/streetLights/`): every frame reads `world.cityShading.windows` (0 day → 1
  night, set by dayNight) and sets the bulb / pool intensity; on Medium/High it moves
  `quality.streetLights` PointLights to the nearest bulbs (`street.heads`, a flat xyz array)
  twice a second. The lights always exist (intensity 0 by day) so shaders compile once.
  Bulb and pool materials are `cityShading.patchCut` → dark during load-shedding.
- **Footbridges** (`footbridgePlan.js`): roads between two ordinary blocks, not under a viaduct
  path (`data/landmarks.json → viaducts[].path`), not at a stunt ramp or bus stop; the deck starts
  `fromPole` m after the middle electric pole so the stairs (along the kerb, 0.1–1.3 m from it)
  end before the next pole; small props and trees in that strip are removed; stairs are solid
  colliders. They are decoration for now — `heightAt` does not know them (a car under the deck
  would otherwise be lifted onto it). Making them walkable needs a height that depends on the
  current height (see NEXT.md).
- **More signboards** (`buildingMesher.js → extraSigns`): upper-floor and rooftop boards use
  `signs.atlas.pick(seed, 200|300 + bit, bit)` and `hashInts` chances (no Rng calls).
  Settings: `data/signboards.json → upper, roof`.

## 12i. Fast start + streaming (Roadmap 2, G1)
- **Boot prefetch** (`src/core/streamer.js`, made in `main.js`): the moment `config.loadAll()`
  finishes — before sign-in — `assets.configure()` runs and `streamer.prefetchBoot(quality)`
  starts every `data/streaming.json → boot` download (quality guessed from `?quality=` or the
  weak-device check). Later `assets.load(id)` calls get the same promise, so nothing downloads
  twice and nothing waits in a queue.
- **Features load in parallel**: `features/index.js` imports every feature module at once, then
  runs `init()` in the LOADERS order (order still matters for init and update).
- **modulepreload**: `index.html` lists every code file + the three.js add-ons used at boot
  (generated by `tools/make-preload.js`).
- **After the start** (`features/streaming/`): `afterStart` ids are fetched one or two at a time
  while FPS ≥ `idleFps`; `areas` groups `{ id, at:[col,row], radius, assets:[ids] }` are fetched
  when Shoumik is within `radius`, then `stream:loaded { group }` is sent. **New areas from
  Roadmap 2 S3/S7–S10 must register their models as an `areas` group** and build their meshes
  when that event arrives (or show a code-built stand-in until then).
- **Real trees** (`world/props.js → buildRealTrees`): per chunk one InstancedMesh per tree kind
  (kind = hash of the spot, weights per district, `data/world.json → props.tree.models`), only on
  qualities with `realTrees`; `chunks.js → treeDetail()` shows them in chunks closer than
  `nearDistance` and the simple trees elsewhere. `treeShadows` (High only) lets them cast shadows.
- Measured with `tools`-style throttling (8 Mbps, 80 ms): start → playing Low 11.7 → 7.5 s,
  Medium 20.5 → 13.0 s (headless software rendering; real phones draw faster).

## 12j. More cars and weapons (Roadmap 2, Session 2)
- New vehicle types (data/vehicles.json): `hatchback`, `pickup`, `microbus`, `truck`, `luxury`,
  `police_jeep`, `army_truck` — Kenney models on Medium/High, code-built bodies (style car /
  pickup / van) on Low. Prices `data/economy.json → prices.vehicles`; showroom stock
  `data/shops.json`; traffic weights per district `data/traffic.json → mix`.
- Police cars are picked from `data/police.json → car.types` (pickups and jeeps).
- Weapons (data/weapons.json): `knife` (melee, code-built), `heavyPistol`, `uzi`, `combatShotgun`,
  `carbine`, `bullpup`, `marksman` (Ultimate Gun Pack models already in assets/weapons),
  `grenade` (type throw, `fuse` seconds) and `launcher` (type gun with `projectile: true`: fires a
  shell through `throwing.js → launch()` that explodes on contact). Blast numbers:
  `blastRadius / blastDamage / blastVehicleDamage`.
- Explosions: `throwing.js → explode()` calls `fleet.blast(x, y, z, radius, damage, by)` (new:
  `damage.js → fireball() + blast()`, also used by exploding vehicles), sends `explosion { by:
  'player' }` (people / police / Shoumik react as before) and `crime:committed { type:
  'explosion' }` (heat in `data/economy.json → wanted.crimes.explosion`).
- Products tab rows for the new items: `tools/sheets/products-roadmap2-s2.csv` (paste into the
  sheet; the game sells them anyway — the sheet only overrides names / prices / pictures).
- Test: `tools/crime-check.js` now buys a knife, throws a grenade and fires the launcher.

## 12k. Bigger world (Roadmap 2, Session 3)
- **`world.terrain`** (`src/world/terrain/index.js`, made in `World.init` right after the road
  net, only when `data/terrain.json → enabled`). It sets `layout.openCity` (no city-limit
  walls; `groundMesher.js` draws a kerb face instead) and `layout.openEdges` (`"i,j,S"` = the
  bridge gap in the river railing). `Terrain.init(collision)` builds tiles, props, highways,
  bridge, backdrop and colliders (edge of the land, sea strips, river with the bridge gap,
  bridge parapets, ponds); `World.buildColliders` skips the old city-limit / river boxes.
- **`TerrainField`** (`field.js`, pure maths): `sample(x, z)` = height + colour + plot weight +
  prop class; layers: zones (fields / desert / coast, blended) → flat near the city → outer
  mountains → highways (flattened to the smooth mountain height) → ponds → beach + sea → river.
  `groundAt` interpolates the SAME grid as the mesh (cell 8 m, diagonal b–c), so feet and
  wheels sit exactly on the drawn ground. `deckAt` = the bridge deck. `zoneAt` names,
  `mapColor` for the map, `routeVia` for the GPS, `X(col)/Z(row)` junction units → metres.
- **Heights**: `world.heightAt` = layout + ramps + `terrain.heightAt` (0 inside the city).
  `world.terrainAt` = the land only: vehicles add it UNSMOOTHED next to the ramp height and it
  never launches them (`physics.js → followGround`); `fleet.js` tilts cars with it outside the city.
- **Tiles** (`tiles.js`): 192 m tiles, fine grid within `farDistance`, coarse beyond, skirts
  hide cracks, built in a 4 ms budget per frame. Shared material = Lambert + `onBeforeCompile`
  patch: per-pixel paddy plots with bunds where the `aField` attribute is > 0.
- **Props** (`props.js`): seeded per tile, only tiles within `props.nearDistance`; one
  InstancedMesh per kind for all near tiles; kinds = child meshes of `assets/nature/outskirts.glb`
  (repack: `pack-props.js --recipes tools/terrain-kit/outskirts.json --kit "<Nature Kit>/Models/GLTF format" --out assets/nature/outskirts.glb`,
  then `compress-models.js`), `tree:<kind>` from trees.glb, and `umbrella` (code). New kind =
  recipe + an entry in a zone list of `data/terrain.json → props`. Colliders for the kinds in
  `props.colliders`, added once per tile.
- **Streaming**: the props wait for `stream:loaded` of a group whose id is a zone id
  (`data/streaming.json → areas`). New countryside model files: add them to those groups.
- **Water** (`water.js`): `extra` from `terrain.waterShapes()` (sea quad, river x range, pond discs).
  City pond parks: `p.pond` rect (layout.js) → water quad, collider, grass ring + stone rim.
- **Far mountains** (`backdrop.js`): a ring centred on the camera (like the sky dome), low over
  the sea; coloured from `scene.fog.color` each time it changes.
- **Map**: `paintCityMap(layout, cfg, terrain)` covers the whole land; the canvas origin is
  `city.ox / city.oz` (no more `L.minX + margin`). Countryside blips: `minimap/index.js →
  countrysideBlips` (group `outskirts`).
- For S7 (boats): the sea collider strips are in `Terrain.addColliders`; water level
  `data/world.json → water.level`; `field.shoreX(z)`, `field.river`, `field.ponds`. Boats should
  ignore those colliders and use `field.sample(x, z).h < water.level` as "deep enough".

## 12l. Hotels (Roadmap 2, Session 4)
- **Outside** = landmark builder `hotel` (`src/world/landmarks/hotels.js`, three styles). The
  podium is a hollow room `HOTEL_SHELL` (x −30…30, z −32…16 local, 7 m high, thin wall
  colliders, door gap ±2.6 m at the front, bollards so cars cannot get in). Change one number
  there and the feature follows (it imports `HOTEL_SHELL`).
- **Inside** (`src/features/hotels/`): `interior.js` builds lobby / restaurant / bar with the
  landmark Kit into 3 meshes (indoor material = facade Lambert + a `selfLit` emission patch,
  landmark glow + sign materials) and adds colliders once. Built on `stream:loaded` of
  `hotel-<id>` (data/streaming.json, brings `model.food.kit`); until then a door collider
  blocks the door (`collision.setFlags(id, 0)` opens it). Sliding door leaves are feature meshes.
- **Inside detection** = Shoumik's local position inside the room → fade, `cameraRig` mode
  `indoor` (cfg injected from `data/hotels.json → camera`), `sky.indoorLight` (dayNight adds it to
  the ambient), `interior:changed`.
- **People** (`staff.js`): `Server` (waiter / bartender, walks waypoints, `tray` group follows
  him), diners (crowd `sit`), dancers (crowd `dance` on the boombox beat, now
  `src/audio/boombox.js`), receptionist. Woken within `diners.wakeDistance`; diners' dishes are
  ONE merged mesh (2 draw calls).
- **Meal** (`order.js`): state machine calling → choosing (MenuCard, `menu.js`, game paused) →
  cooking → serving → eating → done. Seat = table chair or bar stool. `standUp()` heals food not
  eaten yet. Waypoints use the lane `waiter.laneOffset` m south of the table row, then the table
  corner on the player's side.
- **Dishes** (`dishes.js`): `DishMaker.get(id)` → cached `{ base, food, glass }` geometries from
  `menu.json → model` parts; `food` shrinks while eating. Kit models from
  `assets/food/food.glb` (repack: `node tools/food-kit/pack-food.js --three <dir> --kenney
  "<Food Kit>/Models/GLB format" --quat "<Ultimate Food Pack>/OBJ"`, then compress-models).
- **Prices**: `menuBook(game)` = Products-sheet row (kind food / drink: price, heal, active,
  names) → `data/economy.json` / `data/menu.json`.
- **Test**: `node tools/hotel-check.js --three <dir> --out <folder> [--only gallery,breaking-hotel]`
  (speeds the waiter up; checks Taka paid + health gained; photographs everything incl. food.png).
  Debug: `BC.hotels` (list, inside, seat, meal, build(id), doorOf(id), standUp()).

## 12m. Real 3D people and animals (Roadmap 2, Session 5)
**People** (`src/entities/people/real/`, settings `data/people.json`):
- Nothing changed for the features: everybody still goes through the shared `Crowd`
  (`crowd.add(look, pose, animator)` — the 3rd argument is NEW and is what makes a person
  eligible for 3D; vehicle riders pass none and stay code-built). `Crowd.update()` calls
  `RealPeople.update(dt, people)`: every `assignSeconds` the nearest `count[quality]` people
  within `distance[quality]` get a SLOT (cloned skinned body + one skinned attachment mesh + an
  AnimationMixer); the crowd then skips their instanced parts (`person.real` = the slot) but keeps
  the soft contact shadow. Low: count 0, nothing downloaded.
- Loading: `model.people` + `image.people.skins` are the first `afterStart` items of
  `data/streaming.json` (Medium/High). `Crowd.checkReal()` (every 30 frames) waits until the
  streamer has both, then builds `RealPeople`. Until then the code-built crowd is shown.
  Tests force it with `BC.streamer.start('model.people')` (+ the skins).
- The Animator stays the brain (like `GlbShoumikModel`): `animator.speed` (new field) / `move`
  pick idle ↔ walk ↔ run (time-scaled to the speed); `animator.action` (name, fade, variant)
  picks a clip from `people.json → actions` (sit, dance/dance2, clap, cower, down → fall (held),
  hit, punch/melee, aim, shoot, shout, enter/exitVehicle → drive). New Animator action → add a
  line there (or it plays the base clip).
- **Waiter tray**: `Server` (hotels/staff.js) sets `person.carryObject = tray`. A real person
  with a carryObject plays `carryIdle` / `carryWalk` (both forearms forward, palms up) and the
  tray is moved between the hands every frame. Carriers get the first 3D slot (×0.3 distance) and
  twice the distance.
- **Looks**: `buildLook()` now also returns `look.desc` (sex, top, bottom, head kind, hex colours,
  extras; recorded without extra rng calls, so the code-built looks did not change).
  `skinPainter.js` paints a 256 px texture per look: `assets/people/skins.png` holds the Kenney
  texture in grey (R; left half man, right half woman) + a region id (G/16: 1 face, 2 hair, 3
  shirt, 4 upper arm, 5 forearm, 6 hands, 7 thigh, 8 shin, 9 shoes); texel = grey × region colour
  (sleeves follow `top`, bare shins for lungi, sandals = skin + strap colour, police vest dark).
  LRU of `textures` (40), at most `paintPerFrame` new ones per assignment. `attachments.js` adds
  one merged, skinned mesh per person: long hair / bun, hijab (own hood + cape shape), cap, bucket
  hat, lungi / saree (+ anchal) / kameez / panjabi skirts (blended hips → thighs so they swing),
  orna, tie, chain, gamcha, backpack, hand bag, basket, police gun.
- **Units gotcha**: the compressed GLB stores the body squeezed into −1…1 (meshopt
  quantisation; the bind matrices undo it). `measureBody(body, modelHeight)` returns `k`
  (geometry units per metre) and `floor`; every size in metres must be multiplied by k.
- **Rebuild the model** (new clips, other body): `node tools/people-kit/pack-people.js --three
  <dir> --kenney "<Animated Characters 3 folder>" [--shot sheet.png]`, then `node
  tools/compress-models.js --cli <gltf-transform> --only people`. Recipe `tools/people-kit/people.json`
  (clip list, posed clips). Retarget = bend the Mixamo rest into the Kenney T-pose, copy world
  rotation changes per bone; hips height = ankles-to-hips of the clip (measured on the idle clip's
  first frame) × leg-length ratio. To use the Quaternius packs later: same idea, a new MAP of bone
  names in `page.js` + their texture/regions (see docs/NEXT.md).
- Debug: `BC.crowd.real.report()`, `BC.crowd.realState`, `BC.config.get('people').count.medium = 20`.

**Animals** (`src/features/animals/`, settings `data/animals.json`): code-built (no download),
instanced per kind (body, head, legs, wings → ≤ 4 draw calls per kind that is near; a kind with
nobody near is not drawn). Spawned / removed around Shoumik like pedestrians (`spots.js`: street =
sidewalk, herd = Old Dhaka sidewalks + countryside zones, perch = wire spans and roof edges,
water = lake pieces, park ponds, countryside ponds), `brain.js` = idle (lie, graze, look around,
bob) / walk / flee / fly. A car faster than `carSpeed` within `carRadius` scares them; driving
through one = a hop and it runs (never hurt). Counts per quality (`trim()` removes extras when the
quality goes down). New kind = a builder in `models.js` + a `kinds` entry + `quality` numbers.
Debug: `BC.animals.report()`, `.nearest(['dog'])`, `.testSpots()`.

**Test**: `node tools/people-check.js --three <dir> --out <folder> [--quality medium] [--only
counts,gallery,actions,street,hotel,police,animals]` (feet on the ground per clip, real 3D counts
per quality, the waiter's tray in his hands, police in 3D, animals per quality / place, day and
night photos, a gunshot scares them).

## 12n. Riding buses, the MRT and trains (Roadmap 2, Session 6)
Settings `data/transit.json` (camera, ride, passengers, cabins, bus, metro, train); fares
`data/economy.json → fares` (override: Products tab rows kind `fare`, ids bus / metro / train,
`src/entities/transit/fares.js`); the railway line `data/landmarks.json → railways`.
- **Shared code** `src/entities/transit/`:
  - `lineTrain.js` — `LineTrain` (shuttles a path, stops at stations, `hold`, `skipToNext`, `etaTo`,
    `carPose(i)`) + `buildCarGeometry(T)`. Used by the MRT and the railway.
  - `lineRide.js` — riding a line: `entry: 'stairs'` (MRT: E at the stair foot → fade → waiting on the
    platform, mode 'vehicle') or `'walk'` (railway: walkable platform). E with a train standing
    there → `payFare` → `Rider.board`. Gets off at `dest` (map) or the next station when `offQueued`.
    Stations need `{ id, name, s, x, z, feet[], platform(sign), doorSide(train), onPlatform(x, z) }`.
  - `rider.js` — ONE shared `Rider` (`acquireRider(game)`, `game.rider`; `game.ride` while riding):
    seats Shoumik (mode 'vehicle', `player.vehicle` = the bus or null, 'sit' action,
    `wanted:hold`), the ride HUD (`#ride-hud`), the cabin mesh, inside/outside camera
    (`cameraRig.setInside(eye)` / chase cam on a proxy), `fadeThen(fn)`.
  - `cabin.js` — cabin insides per kind (seats rows / benches, standing spots, doors, eye, driver).
    Local frame: x = LEFT, y up, z forward (same as vehicles and the landmark Kit).
  - `passengers.js` — `Passengers.setUnits([unit…])`, `stop(unit, side)`, `reserve(unit, seat)`. A
    UNIT = { id, kind, cabin, pose(out), outsideY(), forward(), speed() } (a bus or one train car).
- **Buses** (`src/features/buses/`): the service bus is a fleet vehicle with `driver = 'transit'`,
  `tags.transit` (traffic ignores it, it cannot be carjacked), driven by `Driver` with an explicit
  route (`stops.js → routeTo`); `svc.state` coming → atStop → boarding → riding → (policeStop) →
  leaving (handed to traffic with `traffic:adopt`). Its line is extended before the route runs out
  (`lineJunctions`). ⏩ teleports it ~40 m before the next stop on its route.
- **MRT** (`features/metro`): stations get stair feet from the viaduct station layout
  (local x = ±legOffset, z = 0.72 L + 0.8). **Railway** (`features/railway`): one LineTrain on
  `rl.path` with `heightAt = rl.heightAt` (smoothed ground), `side: 0`; platforms are
  `Kit.platform` rects (axis-aligned stations only!). Countryside props avoid the track via
  `terrain.props.clearAt = landmarks.nearRailway`.
- **E key**: features set `game.transitPrompt` while their prompt shows; the vehicles feature
  then ignores E. **Map**: points may carry `action: { key, when(), run() }` (bigMap shows a button).
- Debug: `BC.buses.service` (state, bus, segs), `BC.buses.call(stop)`, `BC.buses.upcoming(3)`,
  `BC.metro.rides[0]`, `BC.railway.rides[0]` (state, station, train), `BC.rider`, `BC.ride`.
- **Test**: `node tools/ride-check.js --three <dir> --out <folder> [--quality medium] [--only
  bus,metro,train,counts,night]`. Headless runs ~4× slow-motion (5 fps, 0.05 s frame cap): a full
  run takes ~15–25 minutes.

## 12o. Boats and the river launch (Roadmap 2, Session 7)
Settings `data/boats.json` (types, physics, blocked, wake, enter, docks, ferry); prices
`data/economy.json → prices.boats`, `fares.launch`; strings `boat.*`, `transit.*.launch`.
- **Water map** `src/world/waterMap.js` → `world.waterAt(x, z, margin)` = 'lake' | 'river' | 'sea' |
  null. Lakes = city WATER pieces (road bridges split them into basins — Hatirjheel is several
  small basins), river = terrain field river band, sea = east of `field.shoreX(z)`.
- **boats feature** (`src/features/boats/`): `boat.js` (arcade physics; hull tested at 6 points
  with `physics.margin`; bounces off land; bob/pitch/roll), `docks.js` (`planDock` finds a dry
  spot — sidewalk/park first, else the road edge by the water — with open water 4–12 m away, and
  mooring spots every 12 m along the bank; `findShore` for getting out), `wake.js` (one
  InstancedMesh of foam discs). Owned boats: `save.data.owned.boats` [{ type }] (new field, default
  []); each waits at the ghat Shoumik walks to (`docks.owned` at most). The boat he drives is
  `player.vehicle` (mode 'vehicle'): Boat has x/z/y/heading/speed/vx/vz/position/distanceTo so the
  camera and police treat it like a vehicle. `cfg.blocked.list` = water rects boats avoid (the
  Sadarghat pontoon with its static launches).
- **Models**: `assets/boats/boats.glb` (Kenney Watercraft Kit, packed with
  `node tools/food-kit/pack-food.js --three <dir> --kenney "<Watercraft Kit>/Models/GLB format"
  --recipes tools/boat-kit/boats.json --name boats --out assets/boats/boats.glb`, then
  compress-models). `src/entities/boats/models.js`: code-built boats/launch + `loadBoatKit`. The
  file is an `afterStart` stream item; features swap models when `streamer.started` says 'done'.
- **ferry feature** (`src/features/ferry/`): a LineTrain on a river ViaductPath (`ferry.path`),
  ridden with LineRide 'stairs' entry (ghat on the bank → pontoon). Pontoons sit on the LEFT of
  the +s direction (north, the city bank) with a gangway to `river.z0`. Real model = boats.glb
  'launch' scaled to `carLength`/`carWidth`, `heightScale`. LineRide prompts look for
  `<key>.<kind>` strings first (e.g. `transit.board.launch`).
- **Shop**: shops kind `boats` → `boat:grant { type }` (catalog.js); `boat-shop` at Hatirjheel.
- Debug: `BC.boats` (list, docks, driving, spawn(type, at), enter(b), shore()), `BC.ferry`
  (ride, trains, ghats, passengers), `BC.world.waterAt(x, z)`.
- **Test**: `node tools/boat-check.js --three <dir> --out <folder> [--only ghats,drive,buy,ferry,night]`.

## 12p. Cantonment and army (Roadmap 2, Session 8)
Settings `data/army.json` (base layout, routes, posts, parked, quality counts, rules, soldier,
truck, tank, looks); crimes `data/economy.json → wanted.crimes` (trespassArmy, attackArmy); tank
type `data/vehicles.json → types.tank`; strings `army.*`.
- **Ground**: `data/terrain.json → pads` (NEW layer in `TerrainField`: flat rectangle + blend
  margin, its own colour; no props or ponds on it; `field.padAt`, `zoneAt` names it, `mapColor`
  paints it). The S10 airport can use another pad. Cantonment Road = a highway in terrain.json.
  The base stands west of the Northern Highway because the S6 railway runs along row −5.5 east of it.
- **Base** (`src/features/army/base.js`, `CantonmentBase`): built with the landmark Kit on
  `stream:loaded { group: 'cantonment' }` (no files; fallback: when near if streaming is off) into a
  lit + a glow mesh (landmark materials), instanced trees (world shared tree models), the barrier
  (own mesh, lifts when any vehicle is near the gate) and the name board (canvas, after the fonts).
  Its own frame: origin = pad centre, gate on −x; `base.angle` (data) turns it (180° = gate east).
  Use `base.toWorld / toLocal / heading / inside / gatePoints` — never add pad.cx by hand.
- **Soldiers** (`soldier.js`): `Soldier extends Officer` (police brain: chase / shoot / arrest /
  down / dead / retreat) + calm states `guard`, `patrol`, `home`. Officer ctx gets
  `soldierCfg = police.json with officer = army.soldier numbers, archetypes = army archetypes`.
  Targets are kind `soldier` (not police); `onHit` by the player → `ctx.onAttack()`.
- **Vehicles**: `ArmyDriver` (`drive.js`, driver `'army'`, tags `army` + `noBoard`) drives by writing
  `vehicle.input`; `aimPoint` goes through the gate when only one of (vehicle, target) is inside and
  follows the road grid in the city. `TankUnit extends ArmyDriver` (`tank.js`): turret + gun meshes
  hang on `v.mesh` (geometry from `modelsMilitary.js → buildTurretGeometry`), modes parked / loop /
  chase / home, fires through `shells.js` (fleet.blast + `explosion { by: 'army' }`). Chasing trucks
  reuse the police `PoliceCar` (driver 'police' while chasing, `tags.police` removed, `tags.army` set).
  `tags.noBoard` = the vehicles feature will not let him get in (tanks always; trucks while driven).
- **Units** (`units.js`): `wake()` / `sleep()` by distance (wakeDistance / sleepDistance), counts per
  quality, `alertAll()`, `staff()` (extra soldiers, trucks, tanks at the army level), `standDown()`,
  clean-up, map blips (group police while alert), `report()`.
- **Rules** (`rules.js`): warning → trespass (1 star) → repeat; the pass prompt sets
  `game.transitPrompt = 'army'` so E is ours.
- Busted by a soldier = `player:busted` from the army feature (same check as police). Busted /
  wasted / bail → `wanted:changed 0` / `police:standDown` → `standDown()`.
- Debug: `BC.army.report()`, `BC.army.units` (soldiers, tanks, drivers, chasers), `BC.army.rules`
  (pass, warnings), `BC.army.shells`, `BC.army.attack()` (start the alert), `BC.army.toWorld(x, z)`.

## 12q. Jolt Physics extras (owner-approved 2026-12-01)
Settings `data/physics.json`. Jolt = `jolt-physics@1.1.1` (MIT, WebAssembly) in index.html's import
map (`dist/jolt-physics.wasm.js` + its `.wasm` next to it on the CDN; ~0.9 MB compressed; the
service worker caches the CDN, so it works offline after the first load). NOT in the modulepreload list.
- **Only visual extras.** The game's own arcade physics still drives vehicles, people and
  collisions. Jolt is loaded `loadDelaySeconds` after the start on `qualities` (Medium/High), never on
  Low, never in automated browsers unless `?jolt=1`. If it fails: a warning, explosions as before.
- `src/entities/physics/joltWorld.js` — the ONLY file that talks to Jolt (`JoltWorld`: addStatic,
  addBox, addCapsule, setVelocity, pose, active, remove, step). Add new Jolt uses through it.
- `src/features/physicsFx/` — `index.js` (load, Jolt walls around a blast from world.collision +
  a ground slab, fixed-step stepping only while something moves, clean-up), `debris.js` (one
  InstancedMesh of chunks), `flights.js` (flying wrecks + the ragdoll list), `ragdoll.js` (one ragdoll).
- **Ragdolls**: only 3D people (realPeople slots: Medium/High, near the camera) whose Animator plays
  'down' after the blast (the people / police / army features knocked them down or killed them —
  they handle `explosion` before physicsFx). 11 capsules from `data/physics.json → ragdoll.parts`
  (bone → tip bone of the Kenney skeleton: Hips, Spine, Neck, Left/RightArm, ForeArm, UpLeg, Leg),
  joints `ragdoll.joints` (hinges around the person's LEFT axis: knee 0…140°, elbow −140…0°; cone
  joints for neck, shoulders, hips), one collision group per ragdoll (no self-collision). `max` moving
  at once per quality; a resting ragdoll drops its Jolt bodies but keeps its pose until the person
  gets up (Animator leaves 'down' → back to the animations at the person's real spot) or is removed.
  `person.ragdoll` → realPeople.js keeps that person's 3D slot, skips the mixer and calls
  `ragdoll.apply()`; the root and the contact shadow follow `ragdoll.anchor`.
- **Hooks in the old code** (small, safe when Jolt is off): `vehicle.flight` (fleet skips its physics)
  and `vehicle.flightQuat` (syncVisual uses the full rotation; the fleet drops it when the wreck is
  pushed again); `person.ragdoll` (realPeople.js; crowd.js puts the shadow under it).
- Ideas: breakable street props, tumbling boats, crates in the vehicle yard, ragdolls for gunshot
  deaths / car hits too (docs/NEXT.md).
- Debug: `BC.physicsFx.report()`, `BC.physicsFx.blast(x, z)` (harmless blast with flames).

## 12r. Helicopters and helipad towers (Roadmap 2, Session 9)
Settings `data/helicopters.json` (tower roof layout, types, physics, obstacles, enter, farView);
tower look `data/landmarks.json → types.heliTower` (floors × floorHeight = roof height); where the
towers stand `data/places.json` (4 places with `landmark.type = "heliTower"`); prices
`data/economy.json → prices.helicopters`; crime `wanted.crimes.stealHelicopter`; shop `heli-shop`
(kind `helicopters`) in `data/shops.json`; camera `data/camera.json → flying`, `wallsBelow`;
controls `data/controls.json` (`up` / `down` actions + flyingOnly buttons); police helicopter
`data/police.json → helicopter.aboveFlying / flyingSpeed`; strings `heli.*`, `controls.up/down`.
- **Towers**: a landmark builder (`src/world/landmarks/heliTower.js`, Kit; built with the other
  landmarks at loading, code only, ~3k triangles each). `towerHeight(C)` and `TOWER` (footprint) are
  exported so the feature agrees with the building. Solid on the street only.
- **Roof deck** (NEW, player feature): `game.player.deck = { x0, z0, x1, z1, y, exit }` — a raised
  floor he stands on. While set, the ground is `deck.y`, he is clamped inside the rectangle (street
  walls do not apply) and the save stores `deck.exit` (the lift door downstairs) instead of the roof.
  Set it with `player:teleport { x, z, heading, deck }`; any teleport without `deck` clears it.
- **Feature** `src/features/helicopters/` (runs BEFORE `player` in LOADERS so Shoumik is drawn in
  the moved seat): `index.js` (spawn / tidy / enter / exit / lift / prompts / HUD / blips / damage),
  `heli.js` (`Helicopter`: arcade flight, 9 hull probes against `top(x, z)`, landing, tilt, rotors),
  `towers.js` (world positions of pads, lifts, decks; lift rings), `model.js` (code-built
  helicopter). Since S10 `obstacles.js` (`makeTop`: ground, world.skyBoxes, building roofs from the
  layout, tower roofs, other landmarks and props as fixed heights — the collision world is 2D) and
  `farView.js` live in `src/entities/aircraft/` (shared with the planes and the passenger flights).
- A helicopter looks like a vehicle (`x y z heading speed vx vz position distanceTo`) and is
  `player.vehicle` while flown (mode 'vehicle'); `controls:mode { mode: 'flying' }` shows ▲/▼ and
  hides attack / sprint / jump / weapon. Residents: pad 1 of every tower within `showDistance`
  (`tags.resident`, taking one = `crime:committed stealHelicopter` once). Owned:
  `save.data.owned.helicopters` [{ type }] (new field, default []), the first one not out waits on
  pad 2 of the nearest tower. A landed one on a street adds a `collision.dynamic` circle. They are
  `game.targets` (bullets hurt them); 0 health = burning → `fleet.blast` explosion.
- **Exit rule**: only when grounded and slow, on a helipad tower roof (→ deck) or on the ground
  (`|y − heightAt| < enter.groundTolerance`); any other roof → toast `heli.notHere`.
- **Far view** (`farView.js` → `world.setViewBoost(k)` NEW): `world.viewDistance` = quality view ×
  boost; fog (dayNight now reads `world.viewDistance`), camera far plane, landmarks, hero zones and
  terrain use it; `chunks.js` builds chunks beyond the normal view **simple** (ground + walls, no
  signs/props/street/wires/balconies, `node.userData.simple`) and rebuilds them in full when they
  come within the normal view; they unload as usual when the boost ends. `cameraRig.pull` (NEW)
  multiplies the chase distance; the chase camera ignores its 2D walls when the target is more
  than `camera.json → wallsBelow` metres above the ground (helicopter, roof).
- **Real models** (owner's upload, CGTrader royalty-free — temporary exception, `assets/CREDITS.md`):
  `assets/helicopters/utility.glb` (all flyable types) and `police.glb` (police helicopter), made by
  `node tools/heli-kit/pack-heli.mjs --three <dir> --gt <@gltf-transform/core dir> --dir <obj folder> --recipe utility|police`
  then `gltf-transform simplify` + `tools/compress-models.js`. Nodes body / rotor / tail, ROLE materials
  repainted by `src/entities/helicopters/glbHeli.js` (`loadHeliGlb(game, id, colors, key)`), used by the
  helicopters feature (`types.<id>.model`, `seatGlb`) and police/helicopter.js (`police.json → helicopter.model`).
  To swap in a new model: same node names and role material names, or change the recipe.
- Debug: `BC.helicopters` (list, towers, driving, farView, top(x, z), spawn(type, {x,y,z,heading}),
  enter(h), exitSpot(), damage(h, hp)); `BC.world.setViewBoost(2)`; debug panel lines `heli`, `chunks
  … simple N view M m`.
- **Test**: `node tools/heli-check.js --three <dir> --out <folder> [--quality medium] [--only towers,lift,steal,fly,crash,land,ground,buy]`.

## 12s. Airport, planes and passenger flights (Roadmap 2, Session 10)
Settings `data/airport.json` (both fields' layouts in pad-local metres, the airliner, flights + the
`via` loop over the city), `data/planes.json` (types, physics, obstacles, enter, farView); pads
`airport` / `town` + highways `airport-road` / `sonali-road` in `data/terrain.json` (the S3 lotus pond
moved to [5.6, −1.4] to make room); streaming areas `airport` / `town` (no files: code-built);
prices `economy.json → prices.planes`, fare `fares.plane`, crime `wanted.crimes.stealPlane`; shop
`plane-shop` (kind `planes`, NEW: `pad` + `at` instead of col/row/corner) in `data/shops.json`; cabin
`transit.json → cabins.plane` + `passengers.count.*.plane` + `camera.outsideScale.plane`; camera
`camera.json → plane`; touch labels `controls.json → planeLabel`; strings `plane.*`, `airport.*`,
`controls.throttleUp/Down`, `map.group.airports / planes`.
- **Pad frame** (`src/entities/aircraft/frame.js`): `padFrame(world, padId, angle)` → `toWorld(x, z)`,
  `toLocal`, `heading(deg)` (0 = facing +z/south, 90 = east). Every airport/town number is local metres
  from the pad centre. The shops feature uses it for a shop with `pad` + `at`.
- **Sky boxes** (NEW, `world.skyBoxes`): groups `{ x0, z0, x1, z1, boxes: [{ x0, z0, x1, z1, y }] }` of
  tall solid things OUTSIDE the city grid; `obstacles.js → makeTop` checks them first, so helicopters
  and planes crash into the airport buildings, the fence (2.4 m: wheels stop at it, flying over is fine)
  and the town. `Site.solid(x0, z0, x1, z1, h)` adds a walking collider + a sky box in one call.
- **Feature `airport`** (`src/features/airport/`): builds each field on `stream:loaded { group }`
  (fallback: within 700 m when the streamer is off) with `Site` (Kit → lit + glow meshes, colliders,
  sky boxes; name boards = canvas textures after the fonts, one-sided with a backing box), then parks
  the airliners (stand A = the one that flies, stand B decoration; a collider each) and the ticket ring,
  and sends `airport:built { id }`. Map blips `airports` (gate / town entrance, routeable).
- **Passenger flight** (`flight.js`): `Airliner` is a transit unit (kind `plane`; `pose`, `cabin` =
  `getCabin('plane')`, `outsideY`, `forward`, `speed`) so the shared `Rider` (HUD, views, fade, ⏩) and
  `Passengers` work unchanged; the feature calls `rider.update` itself after moving the plane.
  `makeRoute(from, to, F, toWorldCR)` = taxiOut → takeoff.from (roll `rollLength`) → climb-out →
  `flights.via["from-to"]` (junction units, cruiseAltitude) → approach point (`approachDistance` before
  the destination's `landing.touchdown`) → touchdown → rollout → taxiIn; corners rounded (`groundCorner`
  / `airCorner`), a speed per point. `Flight` moves along it (pitch from the slope, bank from the turn
  rate) and has `phase` / `arrived` / `skip()` / `secondsLeft()`. On arrival the plane parked at the
  destination gate is removed (the arriving one takes its place); after he gets off the origin gets a
  new parked airliner. A FarView (planes' numbers) runs during the ride. Busted / died on board =
  the ride ends at the origin's exit (jail / hospital then move him).
- **Feature `planes`** (`src/features/planes/`, runs BEFORE `player` like the helicopters):
  `plane.js` (`Plane`: arcade physics — throttle, rolling friction / brake, nose-wheel steering,
  rotate + lift-off, pitch with auto-level, bank → turn, stall, 5 probes against `top(x, z)`, landing
  damage from sink speed / bank / nose-down, wall crash), `index.js` (parking spots from
  `airport.json → <field>.parking` once `airport:built`; residents / owned (`save.data.owned.planes`
  [{ type }], new field) / tidy by distance; enter (fade, `crime:committed stealPlane` for residents),
  exit only stopped on the ground, `controls:mode { mode: 'plane' }`, camera mode `plane`, HUD
  `#plane-hud`, the player model is hidden in the cockpit, targets + `fleet.blast` explosion, dynamic
  collider when parked). Input: stick y → pitch (`invertPitch`), x → turn, `held.sprint`/`up` = throttle
  up, `held.down` (Ctrl / ▼) = throttle down (= brake at 0), `held.jump` (Space) = brake.
- **Models** (`src/entities/aircraft/planeModels.js`): `buildPlaneModel(id, T)` by `T.style`
  (`highwing`, `lowwing`, `airliner`) — VBuilder lofts (`loft`), wing panels, octagon wheels; one shared
  body geometry per type (never dispose it), prop + blur disc, nav lights + beacon (glow).
  `loadPlaneGlb(game, T.model)` swaps in a GLB later (nose +z, wheels on y = 0, child `prop` spins):
  add the file to `data/assets.json`, set `types.<id>.model`, compress it.
- **Chunks for fast flying** (`chunks.js`): `chunks.detail` (share of the normal view built in full
  while boosted) and `chunks.lead` (queue sorted by distance from the point the craft will reach);
  `world.setViewBoost(k, simpleFar, detail)`. `FarView.update(dt, null)` does nothing once back at
  normal, so the three FarViews (helicopters, planes, passenger flight) never fight.
- Debug: `BC.planes` (list, fields, driving, farView, top(x, z), spawn(type, {x, z, heading}),
  enter(p), exitSpot(), damage(p, hp)), `BC.airport` (fields, ride, passengers, build(id), fly(id),
  skip(), getOff(), ticket(id), report()); debug panel lines `plane` and `airport`.
## 12t. Shoumik Villa (2026-12-01)
- Outside = landmark builder `src/world/landmarks/villa.js` (exports `VILLA_SHELL`, `VILLA_YARD`, shared
  with the feature). Inside = feature `villa` (`src/features/villa/`):
  `interior.js` (Kit geometry: rooms, furniture, colliders; `INNER`, `PARTITION`), `screens.js` (TV
  pictures + logo plates as CanvasTextures from `image.brand.*`; `corners(id)` for the DOM overlay),
  `life.js` (seats, healing, seat bar, sleep), `tvApp.js` (the DOM YouTube app), `youtube.js` (Data API
  client + localStorage cache; row types uploads / shorts (channel UC → UUSH playlist) / playlist /
  popular / popularShorts (the game's fixed search, 100 units, cached `cacheHours.popularShorts`);
  players cannot search since 2026-12-02), `index.js` (inside detection,
  safe house, door, watch mode).
- Watch mode: `cameraRig.setInside(eye)` with the eye on the TV axis at the distance where the picture
  fills `tv.screenFill` of the width; every frame the four picture corners are projected and the app's
  `.tv-screen` is placed on that rectangle (CSS container units scale the text). While watching, the app
  root covers the screen so game controls get no touches; `audio.setDuck()` turns game sound down.
- YouTube: browser key in `data/villa.json → tv.apiKey` (Google Cloud project "breaking city 01",
  restricted to `https://breakersofficial01-cmd.github.io/*` + YouTube Data API v3 only). Local tests
  from `localhost` get 403 from the real API (wrong referrer) — use `tools/villa-check.js`, which fakes
  it. Channel ids: Breaking School `UCILQlqjO8kLwSV-n_QiG-uQ`, Breaking Biology `UCgP3f1m1yArq_47D9tNnOlA`
  (uploads playlist = UC→UU). Add the owner's playlists as rows `{ type: "playlist", playlistId }`.
- Sign atlas (`signs.js`) now grows in height (was a fixed square that overflowed with 9 big signs).

## 12t. Walking into buildings (Roadmap 2, Session 11)
Settings `data/interiors.json` (rooms, doors, homes, door look, indoor camera, light, police rule,
garage exit, signs); furniture `assets/interiors/furniture.glb` (`model.furniture.kit`, streaming
afterStart Medium/High; recipes `tools/interior-kit/furniture.json`, packed with
`tools/food-kit/pack-food.js`); strings `interior.*`, `map.group.policehq / apartments`.
- **Feature `src/features/interiors/`** (after hotels in LOADERS): `index.js` (doors, enter / leave with
  a fade, spots, prompts, police / bail, camera layers), `room.js` (`buildRoom(def, frame, ctx)` →
  `{ group, deck, solids, spots, entry, camRoom, toWorld, toLocal }`, `brandRoom` fills BRAND1/2/3),
  `doors.js` (`findWall`, `cornerSpot`, `makeDoorMarker`), `people.js` (`RoomPeople`: crowd stayers,
  adults only, `min` + `peopleShare`), `wardrobe.js` (outfit panel).
- **Where doors stand**: shops / homes come from the shops feature (`interior:doors` → it switches the
  rings off and answers `shops:placed`); Breaking School / Biology from `world.landmarks.markers`;
  Police HQ and apartments from a junction corner (`place` + `corner` or `col`/`row`/`corner`).
  `findWall` casts 4 axis rays (COLLIDE.CAMERA = buildings, not benches) up to `maxWallDistance` and
  puts the door on the nearest wall with the OUTWARD normal (nx, nz); door.angle = atan2(nx, nz).
- **Rooms live under the block**: room space z = 0 at the door wall, −d at the back; the frame origin
  is `inset` m behind the street wall and `depth` m below the ground (`roomGap` deeper per extra room).
  Nothing on the street is close enough to touch him (punch range, rings, cars). He stands on a
  **deck** (`player:teleport { deck }` — S9 feature, extended): `deck.solids` = the room's furniture
  rectangles (the player pushes out of them), `deck.exit` = the outside door spot (the save stores
  that, so a reload starts on the street). Any teleport without that deck (jail, wasted, debug) =
  he is outside again (the feature notices and cleans up).
- **Camera**: mode `interior` (cfg injected), `cameraRig.room` (NEW in chaseCamera: the camera stays
  inside the room box, the city's 2D walls are ignored, height clamped below the ceiling). While inside
  the camera uses **layer 5** only: the room group, Shoumik (`shoumik`), the crowd (`crowd`,
  `real-people`) and the lights get layer 5 (re-applied every 0.5 s for new meshes) — the city is not
  drawn and its shadows are not rendered; the old mask comes back on leaving.
- **Safe inside**: `game.player.indoor = { id, door }` (NEW). Player `hurt()` ignores everything,
  `actions.js` does not punch, weapons do not fire, police `playerPos()` returns the door (officers wait
  there), police do not shoot / bust while indoor; the feature sends `wanted:hold { on }` (stars do not
  fade) and `game.transitPrompt = 'interior'` (E is not a car door).
- **Spots** (`rooms.<id>.spots`, classroom `desks`): `counter` → `shop:open { id }`; `bed` → fade +
  `home:sleep`; `wardrobe` → Wardrobe panel; `garage` → leave to `garageExit()` (save.data.garage road
  segment, sidewalk offset, before the first parked car); `desk` → sit (teleport to the chair, freeze,
  'sit') + `entrance:enter { id, place }` (classes), `class:closed` → stand up; `bail` → `bail:atDesk`
  when due, else a toast; `link` → another room of the same building (`to` = index); a room with
  `exitTo` = its door leads to that room instead of the street.
- **Bail flow**: jail `toDesk(stars)` emits `bail:due`; interiors (Police HQ door exists) sets `handled`,
  fades him to the desk spot and sends `bail:atDesk` → jail opens the normal bail screen; `release()`
  then does NOT teleport (he is free in the lobby) and sends `bail:paid`; the HQ door says "pay first"
  until then. Without the feature the bail screen opens at once (old behaviour).
- **Add a room**: a new entry in `rooms` (size, height, colors, pieces, spots, people), then a door in
  `doors` (`rooms: [id, …]`, `kind` for the colour, and `shop` / `entrance` / `place` / `col,row,corner`).
  A new furniture model: add it to `tools/interior-kit/furniture.json`, repack, compress, then use its
  `name` in `pieces[].model` (always give an `fb` fallback box).
- Debug: `BC.interiors` (doors, inside, sitting, busy, enter(id), leave(), use(kind), spot(kind),
  build(id), report()); debug panel line `interior`.

## 12u. City buildings upgrade (Roadmap 2, G2)
Settings `data/kitBuildings.json` (packs, model sets, per-district mix + share + floors, fit limits, glass,
roof details); per quality `data/quality.json → kitBuildings, kitDistance, kitChunkTriangles, roofDetails`
(Low: all off); `data/world.json → chunk.kitHysteresis`. Models `assets/city/kenney-{commercial,suburban,
industrial}.glb` (`model.city.kenney*`), streamed by `data/streaming.json → areas` groups `buildings-*`
(Medium/High only; NOT in boot). Code `src/world/kitBuildings/` (index.js, pick.js, roofs.js).
- **Packing** (`tools/building-kit/pack-buildings.js --three <dir> --kits <Kenney downloads> [--shot <dir>]`,
  recipes `tools/building-kit/buildings.json`, then `tools/compress-models.js`): palette → vertex colours,
  each model split into `<name>` (body), `<name>__wall` (light plaster, tinted with the building's district
  wall colour in game) and `<name>__glass`. Rays measure the WALL box at ground-floor height (`probe.wallY`)
  and the flat roof (`roofY`, `flat`, free roof `spots`) → GLB extras. The model is centred on that wall box.
- **Choosing** (`pick.js → choose`): only READY districts (their stream group arrived → `loadDistrict`),
  never `b.hero` / `b.construction` / protected buildings; `share` by hash, floors range, a weighted set,
  then the best-fitting models (stretch/squash limits in `fit`; pitched roofs only ≤ 3 floors). The model
  turns so its door faces the street side (`frontOf`) and is scaled so its wall box = the footprint and its
  flat roof = `b.h` → walls on the collision box (S11 doors, camera, posters) and roof tanks still fit.
  Cached as `b.kitChoice`. All hashes, no Rng: the city never changes.
- **Chunks** (`chunks.js`): chunks within `kitDistance` are built *near* (`userData.nearBuilt`): kit
  buildings get `meshBuilding(..., 'shell')` (signboards only) + one merged `kit-buildings` mesh (Lambert,
  vertex colours) + `kit-glass` (Standard, sky reflections, `lit` attribute → `cityShading.patchKitGlass`
  lights random panes at night) + `roof-details`; their plain walls go to `kit-far-walls`
  (`meshBuilding(..., 'far')`, no boards). `kitDetail()` shows the models near and the far walls beyond
  `kitDistance + kitHysteresis`. Far-built chunks are rebuilt near when Shoumik comes close; `refreshNear()`
  rebuilds near chunks when a district becomes ready. Budget per chunk: `kitChunkTriangles`.
- **Roof details** (`roofs.js`): code-built AC, dish, solar row, tank; per roof a hash-placed set (district
  mix), clear of the stair room (`b.stairRoom`, set by buildingMesher) and the black tanks; kit roofs use the
  measured free spots. One merged mesh per chunk with the prop material.
- **Posters**: `features/posters` calls `world.kit.protect(x, z)` for wall posters and roof billboards, so
  those buildings stay code-built (a kit wall could hide a poster).
- Rain darkens kit walls (`cityShading.addWetMaterial`). Quality switch Low → Medium loads the districts
  already streamed (`kit.setQuality`).
- Check: `node tools/building-check.js --three <dir> --out <folder> [--qualities low,medium,high]
  [--photos medium]` (sizes, streaming, photos per district day/night/street, FPS, triangles, doors on walls).
  Debug: `BC.world.kit.report()`, debug line `kit`.

## 12v. Ground + water look (Roadmap 2, G3)
Settings `data/ground.json`; per quality `data/quality.json → groundWear, parkPlants, parkDistance, waterLook`
(Low: all off). Code `src/world/groundLook/` (index, atlas, wear, parks, water). `world.groundLook`.
- **Decal picture** `texture.groundDecals` (atlas.js, painted in code, 4 × 2 tiles: crack, web, patch, oil,
  puddle, kerb, pavers, manhole; `decalUV(tile)`). Swap in a real picture with the same layout via
  `data/assets.json`.
- **Plan per piece** (wear.js → `planPiece`, cached `p.groundMarks`, own `hashInts(seed,i,j,8101)` Rng —
  the city never changes): road pieces get wear + gutter/lane puddles, blocks sidewalk puddles + kerb paint
  (corners always, whole side by `fullShare` × district), lake pieces their walkway pavers, kerb paint and
  railing line. Chunks (`chunks.js → buildChunk`) call `groundLook.buildChunk(pieces, quality, near)`:
  one `ground-decals` mesh (Lambert, transparent, polygonOffset, `cityShading.patchGround` + `addWetGround`
  → wet sheen/darkening), one `ground-puddles` mesh (Standard, sky reflections; opacity = `game.weather.wet`
  in `groundLook.update`), one `lake-railings` mesh (prop material).
- **Lake walkways** (`planWalkways`, at world start): lakes in `walkways.lakes` get strips `width` m inside
  each lake piece along banks that are not bridges → `p.walkStrips`, `p.walkSides`. Collision: world
  `buildColliders` → `groundLook.addWaterColliders` (rest of the lake solid, each strip its own box);
  `setQuality → setWalkways(groundWear)` makes strips walkable (flags 0) or solid. `world.heightAt` adds
  `walkHeight` (kerb), `waterAt` (waterMap.js) treats a strip as land (boats, docks). groundMesher draws the
  strip slab + faces and skips the old road-edge wall when `opts.walkway` (`groundLook.edgeOptions`).
- **Plants** (parks.js → `planPlants`, cached `p.groundPlants`): PARK pieces (not the pond rim), lawn patches
  of non-landmark blocks, lilies on `lilies.lakes` (beyond the walkway). Nothing where `collision.isBlocked`.
  `plantMeshes` = one InstancedMesh per kind per chunk; item kept when its hash `h < quality.parkPlants`.
  Only in *near* chunks (`wantNear` also counts `parkPlants`/`parkDistance`), marked `userData.nearGround`,
  hidden beyond `parkDistance` (`chunks.groundDetail`). Models `model.nature.parks` (`assets/nature/parks.glb`,
  `tools/park-kit/parks.json`, packed with `tools/street-kit/pack-props.js`) arrive with the stream group
  `parks` (radius covers the city) → `loadPlants` → `chunks.refreshNear`.
- **Water** (`water.js`): per-area colours (`water.colors`), vertex attribute `waterKind` (0 lake, 1 river,
  2 sea); `setLook(quality.waterLook)` swaps to `makeRichWater` (groundLook/water.js: four moving waves +
  rain ripples bend the normal, river/sea flow, fade with distance). The water mesh never casts shadows.
- Check: `node tools/ground-check.js --three <dir> --out <folder> [--qualities low,medium,high]
  [--photos medium] [--only size,look,perf,photos]`. Debug: `BC.world.groundLook.report()`.

## 12w. Realistic Mixamo people and textured cars (2026-12-02)
**People.** `src/entities/people/real/mixamoBodies.js` loads `model.people.mixamo.<id>` (ids in
`data/people.json → mixamo.ids`, files `assets/people/mixamo/<id>.glb`, streamed after the start on
Medium/High) and Shoumik's clips (`model.player.glb`). `prepare()` strips the `mixamorig` prefix from
bone names (→ `Hips`, `LeftHand`… like the Kenney body, so ragdolls / hands / tests work), swaps in a
Lambert material, and fits each clip in `mixamo.clipMap` (game name → Shoumik clip) with the body's
`userData.hipsScale`. `RealPeople` slots have `kind` ('kenney' or an id) and `clips`; `kindFor(p)`
decides once per person (`p.realBody`) from `p.look.bodies` (= the archetype's `realBodies`);
carriers (hotel trays) stay Kenney. `freeSlot()` reuses a free slot of the same kind or drops an idle
one of another kind.
- **Add a Mixamo character**: owner downloads FBX (T-pose, With Skin) →
  `node tools/people-kit/pack-mixamo.js --three <three> --fbx <dir> --out <work> --mode export --tex 1024`
  (`--mode info` first: triangles / textures) → per file
  `gltf-transform simplify <in> <a> --ratio <7500/tris> --error 0.01`, `resize --width 512 --height 512`,
  `webp --quality 85` → copy to `assets/people/mixamo/<id>.glb` → `node tools/compress-models.js
  --cli <gltf-transform> --only mixamo` → id in `data/people.json → mixamo.ids` + `data/assets.json`
  (`model.people.mixamo.<id>`) → add it to some archetype's `realBodies.ids`. Check with
  `node tools/people-check.js --three <three> --only mixamo`.
- Why the pack tool re-orients bones: Shoumik's rest pose is NOT a clean T-pose, so each bone gets
  Shoumik's rest rotation turned (shortest arc) to point at the body's own next joint; joints and mesh
  stay put. Without it the arms stay out sideways. FBXLoader can nest duplicate `Hips` copies: the
  tool rebuilds the bone tree by name and prunes props hanging off bones (`DROP` regex).
**Cars.** A type's `model.textured: true` (data/vehicles.json) makes `realModels.buildTextured()`
keep the model's UVs and atlas: meshes `Body` (texture × vertex colour), `Paint` (vehicle paint
colour), `Wheel` (positions → wheel layout, game wheels drawn). The entry carries `material`
(one per model file); `vehicle.js` uses `model.material || lib.material`. `noseAt: "-z"` if the
car faces backwards in `tools/vehicle-shots.js --only gallery`.
- **Add a textured car** (CC0 / CC BY only, never ShareAlike / NonCommercial / Editorial; record
  author + link in `assets/CREDITS.md` AND `data/pages.json → credits`): add a recipe to
  `tools/car-kit/textured.json` (drop badges / plates / clear-coat shells; wheels; paint; flat
  colours — find names with `gltf-transform inspect`) → `node tools/car-kit/pack-textured.js --three
  <three> --src <downloads> --cli <gltf-transform> --only <id>` → asset id in `data/assets.json`
  (`model.vehicle.*` streams at boot) → type in `data/vehicles.json` (+ traffic / parked mix,
  `economy.json → prices.vehicles`, a shop's stock).
- **Many vehicles in one file / FBX** (2026-12-03): recipe `keep`, `src` may be an `.fbx` (see §12z4).
  A parallel session's version (13 extra car types, `cover`, a 90 / 10 old/new car mix) was replaced at
  the owner's request by this branch's version: ALL car types use the owner's Drive models (§12z4).
- **Riders' hands** (2026-12-03): a vehicle type with `grips: [x, y, z]` (LEFT hand, vehicle space
  [left, up, forward]) gets its riders' hands pulled onto the bar: `fleet.setRider` → `reachPose`
  (`entities/people/reach.js`, once per rider), Shoumik → `boarding.afterPhysics` sets `player.grips`
  (world) → `model.js` (cached `reachPose`) or `glbModel.js` → `ArmIk.apply` every frame.

## 12x. Effects (Roadmap 2, G4)
Feature `src/features/effects/` (registered after `weather`; needs `game.weather`, `game.clock`,
`world.cityShading.windows`). Settings `data/effects.json`; per quality `data/quality.json → skyClouds`
(noise layers), `rainSplashes` (count), `wetReflections` (count), `carLights` (metres), `carSpotLights`
(0/1), `birds` (flocks). Low = all 0 → `build()` makes nothing, no mesh is added (Low unchanged).
`quality:changed` rebuilds; `interior:changed` hides everything indoors. No files: the streak / beam / pool
pictures are painted on canvases (`textures.js`), so nothing goes in `data/streaming.json`.
- `index.js` — builds the parts, `step(dt)` gives each `ctx = { hour, dark (= cityShading.windows, 0 day ..
  1 night), rain, wet, indoors }`. Part order matters: carLights before reflections. Shares `game.effects =
  { parts, step, report() }`; tools call `BC.effects.step(dt)` while the game is paused.
- `clouds.js` — half sphere around the camera (onBeforeRender follows whatever camera renders it, so the
  sky reflection / other cameras are fine), `renderOrder -9` right after the sky dome (-10), **opaque pass with
  CustomBlending + depthTest off** (so the city always draws over it). Value noise repeating every 289 cells;
  the wind offset is wrapped on the CPU (no precision loss on phones). Colour keys by hour; rain → cover,
  opacity, grey. Not in the environment map (only the sky dome is).
- `splashes.js` — InstancedMesh of flat squares, ring drawn in the shader from `aPhase`; when a splash's
  cycle wraps the CPU moves it to a random spot within `radius` of the camera (`world.heightAt`), hidden
  (scale 0) on water (`world.waterAt`) or inside a building (`collision.isBlocked`).
- `reflections.js` — InstancedMesh of flat squares with the `streak` picture (additive, fogged). Every
  `refreshSeconds` it picks the nearest sources: lamp bulbs (`world.street.heads`) and shop signs
  (`chunk.node.userData.signSpots`, recorded by `SignAtlas.face` → `gb.signSpots` and kept by `chunks.js`);
  every frame it adds up to a third of its budget of car lamps (`carLights.sources`) and lays each streak
  from under the light towards the camera (length = height × `lengthPerMetre`), on the ground under the
  streak's middle. Brightness = `weather.wet` × darkness (night, or `rain × rainDark`).
- `carLights.js` — per frame the nearest driven vehicles (`fleet.vehicles`, `driver` set, `state 'ok'`,
  `mesh.visible`) within `carLights` m: flares (InstancedMesh, billboard ShaderMaterial, colour from
  `instanceColor`, ×3 to bloom, pushed 0.35 m towards the camera so the body does not hide them), beams
  and tail pools (InstancedMesh, MeshBasic additive). Lamp layout `styles[type] || styles[T.style] ||
  default`. Brake = `input.throttle < -0.1` while moving forward. `carSpotLights` SpotLights exist always on
  that quality (intensity 0 when off: shaders compile once) and follow `driver === 'player'`.
- `birds.js` — InstancedMesh of a 3-triangle bird; flapping in `onBeforeCompile` (`aWing` 1 at the tips,
  instance `aPhase`, glide = step on a slow sine). Flocks circle a point near the player; beyond
  `maxDistance` a flock moves to a new point behind the camera. `presence()` = day hours × no rain;
  at dawn/dusk only part of the birds show (scale 0 for the rest).
- Check: `node tools/effects-check.js --three <dir> --out <folder> [--qualities low,medium,high]
  [--photos medium] [--only size,look,perf,photos]` (Low has no effect meshes; per quality day / night /
  rain looks + counts; FPS and triangles; photos of the sky, wet roads at night, headlights, birds).
  Debug line `fx:` with `?debug=1`; `BC.effects.report()`.

## 12y. Cities (Roadmap 3, C1)
- `data/cities.json` lists the cities; `src/core/city.js` decides which one boots
  (`resolveStartCity`: the save's `city`, or `?city=<id>` — any city with `?autostart=1`, else
  only unlocked ones) and parks / restores the city-bound save fields `CITY_KEYS`
  (`player`, `home`, `garage`) in `save.data.cities[<id>]` (`switchCityState`). Features keep
  reading `save.data.home` etc. as before and need no city code. A new city-bound field = add
  it to `CITY_KEYS`.
- Boot (`src/main.js` step 2c): after the save is loaded, `config.applyCity(id)` replaces the
  data files in the city's `files` list with `data/cities/<id>/<name>.json`;
  `content.setCity(id, city.content)` does the same for content types (e.g. `places`). If a city
  replaces `streaming` / `assets`, the streamer is made again from its lists.
- `game.cityId`, `game.city` (the entry), `world.cityId`, `config.cityId`.
- Prices: `cityUnlockPrice(game, id)` (Products kind `city` → `economy.cityUnlock`); trip fares
  through `fareFor(game, 'cityPlane' | 'cityTrain' | 'cityShip' | 'cityHeli' | 'cityToll')`.
  Rows added to the live Products tab on 2026-12-02 (copy in `tools/sheets/products-roadmap3-c1.csv`).
- Test: `node tools/city-check.js --three <local three@0.170.0>` (save v5 → v6, a test city2 with
  its own world.json served by the tool, home parked and restored, locked city refused).

## 12z. Travel between cities (Roadmap 3, C2)
- Feature `src/features/travel/` (after `airport` in features/index.js): `anchors.js` resolves each
  counter of `data/travel.json → counters` from another feature's handle (`game.airport.ticket`,
  `game.railway.rides[].stations[].platform()`, `game.ferry.ghats[].feet[0]`,
  `game.helicopters.towers[].liftRoof/roofY/deck`, `world.terrain.field.highways[].pts`) plus an
  offset [sideways, forward]. Unresolved counters are retried every second (the airport one on
  `airport:built`). `tollPlaza.js` = code-built plaza + booth colliders; `menu.js` = overlay.
- Leaving: `startTrip()` (`src/core/trip.js`) writes `save.data.travel`, calls
  `switchCityState`, flushes, blocks further writes and reloads without `?city=`.
- Arriving (`src/main.js` 2d / 4b): `currentTrip()` → `TravelScene` (`src/ui/travelScene/`: own
  WebGL renderer over the loading screen; `crafts.js` models, `scenery.js` endless biome chunks) →
  `game.init` (the travel feature's `init` teleports Shoumik / emits `vehicle:arrive` BEFORE
  `buildAround`, so the city is built around the arrival point) → `waitForCity()` (drains the
  streamer's after-start queue, `streamer.drain()`) → tap → `endTrip()` → `game.start()`.
  `?autostart=1` continues without the tap.
- New events: `city:unlocked { id, price }`, `vehicle:arrive { type, color, x, z, heading }`
  (vehicles feature: creates the car, `boarding.enterNow`).
- Test: `node tools/travel-check.js --three <dir> [--out <dir>]` (counters, menu, unlock, wanted
  block, plane and car trips, train/ship/heli trip screens + arrivals, photos).

## 12z2. Breaking City grows (Roadmap 3, C3)
- **Grid units never move.** `data/world.json → grid`: `cols 20, rows 22`, `origin { col 0, row -6 }`
  (the data coordinate of the north-west block), `anchor { cols 14, rows 16 }` (the first city: its
  centre stays at x = z = 0, so `layout.ox / oz` = metres of junction (0, 0)'s road edge never change).
  The city grew 6 cols east and 6 rows NORTH (not south: the Buriganga must stay at Old Dhaka).
- **CityLayout** (`src/world/layout.js`): `col0 / row0 / col1 / row1` = data ranges (blocks col0 ..
  col1 − 1, junctions col0 .. col1); `i0 / j0` = first piece index. **Piece indices are data indices**
  (`p.i = 2 * col + 1`, negative in the north): `layout.piece(2 * c + 1, 2 * r + 1)` keeps working
  with data col/row everywhere; loops over all pieces go `i0 .. i0 + nI - 1`. Junction metres:
  `layout.jx(c) / jz(r)` (= `crossingCentre`) — never `minX + c * P` again: `minX / minZ / maxX /
  maxZ` are the real (grown) edges. `layout.inAnchor(c, r)` = block of the first city;
  `layout.hasBlock(c, r)`.
- Changed for this: `chunks.js` (chunk piece ranges start at `i0 / j0`), `roads.js` (junction loops
  and `nearestJunction` over `col0..col1 / row0..row1`; `key()` + 32 so negative rows stay unique),
  `terrain/field.js` (`X / Z` = `jx / jz`, bridge route uses `row1`), `ramps.js`, `landmarks/railway.js`,
  `landmarks/viaduct.js`, `boats/docks.js`, `ferry/index.js` (all `jx / jz`), `vehicles/parked.js`,
  `healthPacks` (whole grid; count 60), `posters/slots.js` (see below).
- **Same seed → same old city**: every first-city block keeps its buildings (`hashInts(seed, i, j)`
  with the same i, j). Only the street furniture of blocks on the OLD edge can differ a little (a
  wire may now cross to the new block across the road).
- **Poster slots**: candidates in the first city and in the new land are spread separately, the old
  ones with the old counts and seeds (identical slots), the new land with `countNew`
  (`data/posterSlots.json`: billboard 30, LED 12, wall 36). Bus-stop and pillar slots follow the
  bus stops / pillars (the new land gets its own automatically).
- **New districts** (`data/districts.json`): `mirpur`, `uttara`, `baridhara-badda`, `rampura-banasree`,
  `jatrabari`, each with traffic (`traffic.json → mix`), pedestrians (`pedestrians.json → districts`),
  parked cars (`vehicles.json`), kerb paint / wear (`ground.json`), kit buildings + roof mix
  (`kitBuildings.json`, streaming groups `buildings-mirpur / -uttara / -baridhara / -rampura /
  -jatrabari` with the same three packs → no new download), trees (`world.json → props.tree.models`),
  cows / goats in Jatrabari / Mirpur (`animals.json`). New areas: National Botanical Garden (park),
  Mirpur Stadium Grounds (plaza), Uttara Lake, Uttara Sector Park (pond), Baridhara Lake, Rampura
  Canal, Banasree Park (pond), Jatrabari Bus Terminal (plaza).
- **Empty plots for C4**: `data/districts.json → reservedPlots.list` ({ id, block, ground, for }).
  `landmarkBlocks(places, cfg, reserved)` (`landmarks/index.js`) makes them landmark plots with
  `p.reserved = true` (sidewalk + poles, nothing inside; no posters or kit buildings). When C4 builds
  something on one, give the place a `landmark.block` there (a place wins over a plot) and delete the plot.
- **Moved with the land** (all junction units): north things −6 rows (terrain zones / bounds, Northern
  Highway, Cantonment Road, Airport Road, lotus pond, pads `cantonment` + `airport`, the railway's north
  part + Sobujpur station, streaming areas `northern-fields`, `cantonment`, `airport`), east things +6
  cols (coast zone, `sea.shoreCol` 25.6, Marine Drive, Beach Road, Fields Link Road redrawn from the
  new edge, the railway + Kamalapur + Coconut Coast stations, the expressway's east end, the launch
  path's sea end + `ghat-sea`, the beach boat ghat, streaming `coconut-coast`). Unchanged: the river,
  bridge, char lands, desert, oasis, Sonali Town (west of the city) and its road. Travel counters,
  airport, army base, helipads follow their features automatically.
- **MRT Line 6** now starts at Uttara North [9, −6.7] → along row −4 → down col 4 (stations Uttara
  North, Mirpur 10, Kazipara + the old four). The expressway runs from row −6.7 to col 20.7.
- **Save v7** (`src/core/save.js`, migration 6): a saved `player` spot outside the first city (old
  countryside; the game never restored those) is dropped, so nobody wakes up inside a new block;
  spots inside keep their exact metres. Homes / garage are city places and did not move.
- Old-version numbers in data are still right: places, posters, ramps, hotspots, jams, LED
  junctions, landmarks and the Google Sheet use the same col/row as before.

## 12z3. Things to do in the grown city (Roadmap 3, C4)
- **Places** (`data/places.json`, rows may be NEGATIVE): mirpur-hangout [3,−5], mirpur-mosque [5,−2],
  uttara-campus [9,−5], uttara-live-kitchen [12,−2], baridhara-lounge [17,−5], baridhara-hangout
  [18,0], banasree-campus [15,3], banasree-music-cafe [18,7], jatrabari-mosque [17,10],
  jatrabari-coaching [14,14] (landmark blocks; `reservedPlots.list` is empty). The content
  validator used to skip negative col/row — `validatePlaces` / `validateHotspots` now allow them.
- **Landmark types** (`data/landmarks.json → types`, `landmarks/index.js → BUILDERS`): `mosque` and
  `hangoutPlaza` in `landmarks/community.js`; `liveKitchen`, `musicCafe` (hotel style `live`) and
  `nightLounge` (style `lounge`) use the hotel builder (`landmarks/hotels.js → tower()`, the same
  60 × 48 m hollow podium); `coachingCentre` = `breakingCampus` with fewer floors and its own colours.
- **Mosque rule** (ROADMAP-3): scenery only. No door / marker / hotel / sound / text on it; only the
  place name board by the gate. Do not add game actions there.
- **Class buildings**: a place may carry `institute` (`breaking-school | breaking-biology`). The
  campus builder puts an entrance marker; `data/interiors.json → doors` has one classroom door per
  building (`entrance: <place id>`); `features/classes/index.js → open()` uses `place.institute || id`
  as the institute, so the lessons, money (once per lesson per player) and Enroll link are that
  institute's. Lesson progress is per lesson, so it is shared between the campuses.
- **Live-music restaurants** (`data/hotels.json`, entries with `stage` instead of `bar`): the hotels
  feature builds a stage against the right wall (`hotels.json → stage`: depth, z0, z1, height,
  musicVolume, hearDistance), instruments, a light truss, a dance floor in front of it (from
  `stage.x0`; `stage.dancers` dancers) and the band (`stage.band` = archetypes for singer, guitar,
  keys, drums → actions `sing / guitar / keys / drums` in `entities/people/animActions.js`; the 3D
  bodies map them to near clips in `data/people.json → actions`). Music: one `Boombox` per song
  (`data/audio.json → band.songs.<id>`: kick / snare / bass / lead patterns), `stage.bpm` per
  restaurant; `BC.hotels.bands` shows the levels. Streaming groups `hotel-<id>` like the hotels.
- **Night lounge**: a normal hotel entry with `bar` (Breaking Hotel's bar menu, waitress at the bar).
- **Hangouts**: `data/hotspots.json` spots at the plaza blocks (side = the stage side, inset 30 —
  the validator caps inset at 30), so the dancers face the plaza stage. `BC.hotspots.spots` (debug).
- Every new place gets a ride stand at its `col/row` junction (front side of the block).
- **Map pins**: `features/minimap/index.js → instituteBlips()` pins `mapView.json → institutes`
  plus every place with `institute`; `placeBlips()` pins places by landmark type
  (`mapView.json → placePins`: group / icon / color; legend icons `groupIcons`, names
  `map.group.<group>` in strings). Features that start BEFORE the minimap must send their
  `map:blips` again on `game:ready` (the hotels feature does now; it was never pinned before C4).
- **grow-check** expects the C3 shift only when the baseline's grid is smaller than now; with a
  baseline from main (same 20 × 22 grid) nothing may move.

## 12z4. Owner's Drive vehicles + characters, people behaviour (2026-12-03)
- Vehicles: ONLY the owner's Drive models. Raw files are NOT in the repo; to repack, download the
  Drive folders, then `node tools/car-kit/pack-textured.js --three <three> --src <downloads> --cli
  <gltf-transform> --only <id>` (recipes in `tools/car-kit/textured.json`; the rickshaw / CNG / bicycle
  read `small/<file>.glb` = the raw file after `gltf-transform weld` + `simplify --ratio 0.02 --error 0.01`).
  Check orientation by rendering the output: the nose must point to +Z (fix with `turn`).
  `tools/car-kit/pack-cars.js` + `cars.json` are the OLD Quaternius/Kenney packer (kept only for reference).
- Game side: `realModels.js` (no Wheel mesh = own wheels; per-axle wheel finding; per-asset `noseAt`),
  `recolor.js` (baked-colour cars repainted; key colour per asset in `model.recolor`).
- Characters: 7 more Mixamo bodies via `tools/people-kit/pack-mixamo.js --mode export --tex 1024`, then
  simplify to ~7.5k tris, resize 512, webp, `tools/compress-models.js --only mixamo` (§12w).
- People: `pedestrians/carOwner.js` (state 'reclaim'), `brain.js` (dodge without falling, `afterDown`
  hit-back), `entities/people/real/hipsFix.js` (crowd body's fall clip gets Shoumik's hips motion).
  Events: `vehicle:driverEjected` carries `vehicleId`; new `vehicle:pullOut { id, x, z }`.

## 12z5. Citizens, new police, Drive tank, no leguna (2026-12-04)
- **Auto-rig for static (unrigged) people**: `node tools/people-kit/autorig.js --three <three> --src <dir>
  --out <dir> [--only id]`, recipes `tools/people-kit/autorig.json` (source file + node name, sex,
  height, texSize, optional joint overrides in metres, `legs: "nearest"` + `splitBelow` for crossed
  legs). The page (`autorig-page.js`) places Mixamo joints from Shoumik's proportions + mesh slices,
  skins by distance to bone segments (1/d⁴, top 4) and exports with `mixamo-page.js → exportGlb`.
  Then simplify / resize / webp / `tools/compress-models.js --only mixamo` as in §12w. Check every new
  body with `tools/people-check.js` and a posed render.
- `pack-mixamo.js --textures 'police_{mat}_diffuse.png'` = textures by material name when the FBX's own
  texture paths are broken (the police man).
- Game: `mixamoBodies.js → kindFor` picks a citizen first (`mixamo.citizens`, by `p.look.desc.sex`,
  skipped when the archetype has `citizens: false`), then `realBodies`. `fit()` drops tracks for bones
  a body lacks (auto-rigged bodies have no fingers). `realPeople.js` swaps a Kenney body for the
  person's Mixamo body once it has streamed in.
- Tank: `tools/car-kit/textured.json` recipes `tank` + `tank-turret` cut one Sketchfab model in two
  (`split { part, y, dropAbove }`, `textured-page.js → splitPiece`). `realModels.js` loads
  `model.turret.asset` as `'<type>#turret'`, per-type `model.useOn`; `src/entities/vehicles/realTurret.js`
  fits the turret like the hull and puts its pivot at `ringZ`; `tank.js` falls back to the code turret.
- Leguna removed from vehicles / traffic / travel / effects / audio and the code builders. Old saves
  that own one simply don't spawn it (`spawnOwned` skips unknown types).

## 12z6. Shoumik City — City 2, New York look (Roadmap 3, C5)
- **Data**: `data/cities/city2/` (~90 KB, fetched only when City 2 is loaded = on the first trip).
  `data/cities.json → city2`: `files` [districts, terrain] (whole files), `content` [places, hotspots],
  `patches` [world, landmarks, boats, airport, travel, streaming, kitBuildings, heroBuildings,
  graphics, features, player, economy, dayNight, signboards, posterSlots, hotels, traffic,
  pedestrians, vehicles, ground, streetExtras, shops, interiors, mapView] and `arrival`
  (travel mode → counter id). Grid 14 × 16, anchor 14 × 16 (jx(0) = −672, jz(16) = +768), seed 20261209.
- **Patches** (`src/core/config.js → mergePatch`, used by `applyCity`): objects merge key by key,
  lists / values replace, `null` deletes. Watch out: a weight table merges, so to remove a shared
  type write it with weight 0 (City 2's `traffic.mix.default` has `rickshaw: 0, cng: 0`).
- **Content Service**: `setCity` keeps `cityPaths`, and `registerType` uses them, so content types
  registered later by features (hotspots, posters) also read the city's file. A city's hotspots
  file must carry the `settings` block too (it replaces the whole file).
- **Places**: a landmark may stand OFF the grid: `landmark.at: [col, row]` (junction units, may be
  fractional / outside the city) + `half` (`validators.js`, `landmarks/index.js` → site at jx/jz).
  The statue uses it: island at [6.5, 18.4] in the harbour; `boats.json → blocked` keeps boats off it.
  `missionSpot: true` + `missionKinds` (+ optional `missionRoute`) = data for Roadmap 4; NO code
  reads it yet. Never tag religious places.
- **Statue of Learning**: `src/world/landmarks/statue.js` (type `statue`, settings
  `data/landmarks.json → types.statue`, colours/sizes overridden in City 2's landmarks patch).
- **Street extras**: feature `src/features/streetExtras/` (+ shared `data/streetExtras.json`, off by
  default: empty subway list, steam count 0). Subway entrances = `subways.list` ([col, row, corner]
  via `shops/markers.js → cornerPoint`), merged meshes, collision, map blips id `subways`. Steam =
  seeded vents in road pieces near junctions (some striped stacks), one sprite pool per quality,
  only the `active` nearest vents puff. Debug: `BC.features.get('streetExtras').entrances / vents / puffs`.
- **Look switches** used by City 2: `world.props.tank.style: "tower"` (wooden water towers on roofs
  of buildings with ≥ `minFloors`; `props.js → makeTankGeometry`), `districts[].poles: false` (no
  electric poles or wires; `blockgen.js`), tree weights without palms, English-only signboard names
  (`signboards.js`: a name with no `bn` is painted in the English font).
- **Rides**: in City 2 the hire vehicle is the yellow cab (`vehicles.rides.standsPerPlace: [taxi]`,
  `types.taxi.ride + passengerSeat`, `economy.rides.taxi` ৳150).
- **Posters**: `posters.json → cities` ('all' | list | "a,b"), `posters/schedule.js → inCity()`;
  `BC.posters.live` = today's posters of this city.
- **Homes**: `shops.json` patch (uptown-walkup, harbour-loft, park-penthouse); prices in the shared
  `economy.json → prices.homes` (Breaking City's shop list doesn't show them).
- **Checks**: `tools/city2-check.js` (below). `city-check.js` swaps City 2's files for its test world;
  `city-check` / `grow-check` read the save version from `save.js` now (they said 7, the save is 8).

## 12z7. White Mountain City — City 3, London look (Roadmap 3, C6)
- **Data**: `data/cities/city3/` (~105 KB, fetched only on the first trip there), built exactly like
  City 2: `data/cities.json → city3` has `files` [districts, terrain], `content` [places, hotspots],
  `patches` (City 2's list + `weather`), `arrival` (plane airport, train kingsgate-station, ship
  docklands-pier, heli docklands-heliport, car toll-north) and `ready: true`. Grid 14 × 16, seed 20261216.
  The files were generated by a one-off Python script in the session scratchpad. It is gone now:
  edit the JSON directly.
- **Districts**: westgate (white stucco rows), market-lanes, riverside-central, ledger-hill (glass
  towers), southbank, docklands, brickfields (terraced brick, narrow lots). All `poles: false`,
  `tankChance 0`.
- **The river through the middle** (the Silverbourne): a city `water` area over block rows 7–8, all
  columns, with `bridges` at junction columns 3, 5, 8, 11. The bridges are road pieces kept by the area.
  Area water is `'lake'` in `waterAt`, and the roads on the bridges are land. To make it flow past the
  city edges, the terrain got **`river.channels`** (NEW, `data/cities/city3/terrain.json`): rects in
  junction units [c0, r0, c1, r1]. `terrain/field.js` carves them like the river (bed + banks, river
  colour on the map, `channelAt(x, z)`). `terrain/index.js` adds a solid collider per channel and passes
  `channels` to `water.js` (river-coloured quads). `waterMap.js` answers `'river'` there. The terrain's
  usual south river stays as the "Docklands Reach" (ferry pier, ship counter). Highways were moved so none
  crosses a channel.
- **Landmarks** (`src/world/landmarks/london.js`): `clockTower` (an original gothic hall plus a clock
  tower with four glowing faces; a backdrop only, no actions), `observationWheel` (A-frame legs and
  a rim of 48 lit beams with round glass pods), `marketStalls` (striped stalls and string lights).
  Settings in City 3's `landmarks` patch → `types`.
- **Turning parts** (`landmarks/index.js`, NEW, generic): a builder gets `ctx.spinner(hub, seconds)`.
  It returns a second Kit whose meshes go into a pivot group at `hub`, turning about the local z axis
  once every `seconds`. Only spinners whose unit is visible are updated. Debug:
  `BC.world.landmarks.spinners`.
- **Vehicles**: `types.bus.decks: 2` → `modelsCars.js → buildDoubleDecker` (code-built red
  double-decker with a cream band and a back platform). The patch sets `bus.model: null` so no real
  model replaces it (`null` deletes the key). The taxi is recoloured black (black cab) and is the hired
  ride (`standsPerPlace: [taxi]`). Rickshaws and CNGs have weight 0 in every traffic mix.
- **Phone boxes** (`src/features/streetExtras/phoneBoxes.js`, NEW): `streetExtras.phoneBoxes.count`
  red boxes on block sidewalks, placed by seed, at least `minGap` apart, with glass, a crown roof, a
  lit "TELEPHONE" strip and colliders. Off in the shared file (count 0). The **underground
  entrances** reuse `subways` with City 3's text and colours (UNDERGROUND, navy sign, white globes).
  Debug: `BC.features.get('streetExtras').phones`.
- **Weather / look**: `weather` patch = drizzle (fine slow drops, short dry spells, starts raining on
  the first visit, rare thunder). The `dayNight` patch gives a grey overcast `skies.day` and greyer fog
  colours in `keys`. `keys` is a list, so the whole list is copied and changed. `world` has a grey sky
  and cool light. `graphics` has less bloom and a cooler grade.
- **Places**: Breaking School (block 3,5) and Breaking Biology (10,11) with classrooms. Also the clock
  tower, wheel, Lantern Market and Lantern Circus (Gen-Z dancers), Riverside Grand Hotel,
  Southbank Music Hall, three heliport towers, Police HQ, City Hospital, parks, the station, the pier and
  district names. Mission spots (data only): lantern-market footChase, docklands-heliport heliPickup,
  north-embankment race, silverbourne-river boatChase. No religious building is a place.
- **Homes**: terrace-house ৳20,000, stucco-mews ৳120,000, docklands-penthouse ৳280,000
  (`economy.json → prices.homes`, City 3's `shops` patch).
- **Checks**: `tools/city3-check.js` (river and bridges, landmarks, spinning wheel, buses and cabs,
  phone boxes, underground, drizzle, mission spots, travel counters, classrooms, draw calls compared
  with Breaking City, photos). `travel-check` step 6 unlocks City 3 from City 2 and makes trips
  City 2 ↔ City 3 and Breaking City ↔ City 3.

## 12z8. Polish + release (Roadmap 3, C7)
- **Map per city** (`src/features/minimap/`): the map was already painted from the running city's
  layout + terrain, and every pin comes from that city's features. New: the big map's title names the
  city (`map.title` = "{city} — ম্যাপ", `game.city.name`), and the countryside pins read
  `data/mapView.json → countryside` (zone icons, `oasis` name, `hillsAt` [col, row]) instead of code,
  so a city's mapView patch can change them. City 3's terrain had City 2's bridge id
  (`harbour-bridge` → `reach-bridge`) and City 2's "Northfield Farms" name (→ "Kingsmead Farms").
  `c7-check → maps` fails if a pin carries another city's place / land name or lies outside the land.
- **Trip variants** (`src/ui/travelScene/variants.js`, `data/travel.json → scene.variants`): each trip
  picks one variant allowed for its mode (`modes`, none = all), never the previous one
  (localStorage `breakingCity.travelScene.last`); `?tripScene=<id>` forces one. A variant sets sky,
  fog, sun [colour, strength] + `sunAt`, `hemi`, `night` (+ `stars`: one Points cloud; craft windows
  and lamps become unlit `lights`-coloured materials, `crafts.js → glassMat`), `biomes` and `land`
  colour overrides. New biome types in `scenery.js`: `mountains` (instanced rock + snow cones, kept
  clear of the flight path), `sea` (a coast on the left for road / rail; ships see islands shaped by
  the biome), `city` (instanced towers; at night one shared canvas window texture as map + emissive
  map). All per 150 m chunk, ~15–105 draw calls. `TravelScene.variant` /
  `#travel-scene[data-variant]` tell tools which one shows.
- **Unlock moment** (feature `src/features/cityUnlock/`, `src/ui/cityUnlock.css`): on
  `city:unlocked { id, price }` a full-screen layer (z-index 70, `pointer-events: none` except the
  Skip button, so the menu under it still works and the game is never paused) shows a Bangla title,
  the city name, an animated 2D-canvas postcard (`postcard.js`: zoom/pan drift, far + near skyline
  with twinkling windows, landmark silhouettes `statue | spire | clockTower | wheel | bridge`, water
  with the sun's reflection), confetti per quality and the synth `fanfare` (`data/audio.json →
  cityUnlock`). Settings `data/cities.json → unlockMoment`, picture `cities[].postcard`. Seen ids in
  `save.data.flags.cityCelebrated` (no save-version change). `?celebrate=<id>` replays it at start
  (for the owner's screen recordings). Debug: `BC.features.get('cityUnlock').show('city3', { force: true })`.
- **Posters from the sheet**: `src/content/posterRows.js → mapPosterRows` (column names any case,
  `cities` / `districts` as "all" or "a, b" / "a; b", `active` TRUE/FALSE) used by
  `GoogleSheetCsvAdapter` (`source.googleSheet.postersCsvUrl`) and `SheetApiAdapter` (the Apps Script
  answer's `posters`; `tools/sheets/Code.gs` now sends the optional **Posters** tab). The validator
  takes `cities` case-insensitively, `;` too, and skips a row whose `cities` lists nothing.
  `data/posters.json → source` is now `sheetApi`: with no tab / an old script it falls back to the
  local file with one warning. Sample tab: `tools/sheets/posters-sample.csv`. The owner must redeploy
  Code.gs (CONTENT_GUIDE §2a).
- **City 3 clear morning**: `weather.json → clearHours` (shared null). City 3: 6:30–8:30 game time is
  dry (the rain clock waits) and `game.weather.fogBoost` (1 → `fogFactor` 1.5, eased over
  `fadeHours`) multiplies the view distance used for the fog in `dayNight → apply`. Drizzle fog is a
  bit lighter (`wet.fogFactor` 0.88, `fogMix` 0.6).
- **Perf pass**: `data/performance.json → spots` (3 busy places per city). `c7-check → perf` boots
  every city on Low / Medium / High at 19:00, stands at the start + each spot, and writes a table
  (draw calls, triangles, frame ms, geometries, textures) to `<out>/perf.md`. The sandbox GPU is
  software: only calls / triangles are meaningful. Results and fixes: CHANGELOG 2026-12-09 C7.
  Fixes made: `weapons/models.js → mergeByMaterial` merges a GLB gun into one mesh per material
  (47 → 5 calls); `data/cities/city2/quality.json` (a city patch over `data/quality.json`, Low:
  posterDistance 45, viewDistance 165); City 2 `streetExtras.steam.puffs.low` 1. Busiest spot
  now: Low 128 / 124 / 122, Medium 398 / 355 / 315, High 527 / 477 / 435 (Breaking / City 2 / City 3).
- **Check**: `node tools/c7-check.js --three <dir> --out <dir> [--only travel,maps,posters,unlock,fog,perf]`
  (sections in `tools/c7-check/sections.mjs`; `C7_QUALITIES=low` env narrows the perf run).

## 12z9. Missions (Roadmap 4, M1 — mission core)
- **Rules first**: `CLAUDE.md → Missions` (optional, study first, small Taka, no mosques, institutions
  never attacked, no political / religious / emotional / romantic / sexual content, Bangla text).
- **Feature** `src/features/missions/` (LOADERS after `healthQuiz`; `data/features.json → missions`;
  City 2 / City 3 `features` patches set it false — Breaking City only until M7):
  - `index.js` glue: registers content type `missions` (validator closure gets the city's places + the
    step list), builds givers + the target ring + UI, keeps `drive` (vehicle:entered / exited,
    controls:mode for boats / helis / planes) and `stars` (wanted:changed), makes the per-frame
    `snapshot()` { x, z, onFoot, inVehicle, driver, vehicleType, speed, stars } (vehicle x/z when
    driving), ticks the runner, shows target pin + `route:set` on each new step, pays on `done`,
    queues the result screen until `game.paused` is false (jail / hospital first). Resumes
    `save.data.missions.active` at init (toast on `game:ready`). Debug: `BC.features.get('missions')`
    → `.runner`, `.givers.list`, `.missions`, `.start(id)`, `.state()`.
  - `runner.js` `MissionRunner` — pure logic (no three / DOM): `start(mission, { from })`, `tick(dt,
    state)` → step / done / fail, `fail(reason)`, `retry(state)` from the last checkpoint (step 0 or
    `checkpoint: true`) with the items carried then, `snapshot()` for the save, `objective()`, `timeLeft()`.
  - `steps/<type>.js` one per type + `steps/index.js` (`STEPS`, `STEP_TYPES` — also what the validator
    accepts). A step = `{ type, marker, driving?, start?(ctx), update(ctx, dt) → done, objective(ctx) }`;
    `ctx` gives `at(r)`, `hold(dt, ok)` (holdSec), `run.carried`, `state`, `emit`, `placeName`, `num`.
    **Add a step type (M2)** = a new file + one line in `steps/index.js` + its strings
    `mission.obj.<type>` + a validator branch if it has its own fields.
  - `giver.js` start rings + `map:blips { id: 'missions' }` (re-made when locked ↔ open: `markGlow`
    colours are fixed at creation). `markers.js` ring + beam. `places.js` `spotPosition(world, spot,
    settings)`: place junction → sidewalk corner (`corner` / `defaultCorner`, `cornerOffset` past the
    road edge, skips water / blocked corners); `at: [col, row]` = exact junction units.
  - `progress.js` `missionSave`, `lessonsPassed`, `missionStatus` (open / locked {need} / cooldown
    {minutes} / done), `payReward` (first `cash`, repeats `repeatCash`, items once ever, a `runId` never
    paid twice). `ui.js` bar / brief card / result overlay (`createOverlay`, reason `missionResult`),
    `clock()` m:ss in the language's digits. Styles `src/ui/missions.css`.
- **Data** `data/missions.json` (`settings` + `missions[]`), validator `src/content/missionValidator.js`
  (`validateMissions(raw, { places, stepTypes, cityId })`). Guard lists in `settings.guard`:
  `forbiddenTypes` / `forbiddenPlaces` / `forbiddenNameWords` (a place matching any = forbidden),
  `minJunctions` (0.8: the 4 junctions around a mosque block are refused), `attackSteps` +
  `noAttackPlaces` / `noAttackTypes` (checked BEFORE the unknown-type check, so M2's attack steps
  are guarded from day one), `bannedWords` (en + bn, scanned in every text). `city` per row (default
  `breaking`) — rows of another city are left out silently. M6 adds a Sheet tab: the validator takes
  the same raw shape, so only an adapter mapping is needed.
- **Save v9** (migration 8): `missions = { done, lastAt, items, titles, story: { chapter, step },
  active, lastRunPaid, unlockedSeen }`; `load()` merges `missions` with the defaults.
- **M2 — storyboard templates:**
  - New step types `race`, `chase`, `follow`, `escort`, `eliminate`, `survive`, `photo` (headers of
    each `steps/<type>.js` list their fields; defaults `settings.steps.<type>`). A step's `update()` may
    return `{ fail: '<reason>' }` (strings `mission.fail.<reason>`); `ctx.setTarget(pos, moving)` moves
    the marker (moving = follows a car: ring every frame, pin every `map.movingEvery` s, no GPS line,
    icon `map.movingIcon`). `action: 'photo'` on a step type shows the 📷 button (`.mission-act`,
    `onAction`), and `input:photo` (P) sets `state.photo` for one frame.
  - `actors.js` (`createActors(game, fleet, crowd, settings)`, passed to the runner as `actors`):
    `spawnVehicle / drive / wander / info / spawnPerson / removePerson / update / clear / dispose`.
    Vehicles get `driver = 'mission'` (traffic ignores them), `tags.noBoard`, `tags.mission`; routes via
    `roads.route` junction to junction, the stop like a hired ride; `ignoreSignals` = new opt-in flag of
    `entities/vehicles/driver.js`. The runner calls `actors.clear()` at every step start, finish and
    fail; wrecks stay until Shoumik is `actors.cleanupDistance` away. Debug: mission cars =
    `BC.fleet.vehicles.filter((v) => v.tags.mission)`.
  - `runner.js`: `mission.area` (`{ radius, warnSec }` or null; validator `cleanArea`) — distance to the
    route polyline (giver + every step spot, `to`, checkpoints), `a.outside` seconds, objective
    `{ key: 'mission.warn.area', warn: true }` (red blinking bar), fail `left`. `state` now also has
    `heading`, `health` + `vehicleOk` (his vehicle), `photo`.
  - Templates: `src/content/missionTemplates.js → expandTemplate(row, templates)` runs inside the
    validator before anything else; rows with their own `steps` keep `template` only as a label.
  - Unlock toasts: at most `settings.unlockToasts`, then one `mission.unlockedMore`.
  - Tests: part A3 `tools/missions-check/m2.mjs` (fake actors; a scripted player that plays every
    side job), part B2 `tools/missions-check/browser-m2.js`. The glue test (A2) stubs the fleet /
    crowd modules (`hooks.mjs` → `stub-fleet.mjs`), so actors is null there.
- **Not done yet** (planned): story chapters (M4), gang members on foot
  for `eliminate` (only cars now), titles on the profile card (NEXT.md).

## 12z10. Cutscenes (Roadmap 4, M3)
- **Two step types** `steps/cutscene.js` (`cinematic: true`) and `steps/dialogue.js`. They hold no logic:
  they call the **director** through `ctx.cutscene` (`play(step, { instant })` / `say(step, { instant })` /
  `isDone(scene)`), passed to `MissionRunner` as `cutscene`. While a cinematic step runs the runner stops
  the step + mission clocks and the area rule; `finish()` / `fail()` call `cutscene.stop()` (a last
  `wait: false` dialogue may finish its lines) and `actors.clear(true)`.
- **Director** `src/features/missions/cutscene.js` (`createDirector(game, settings, { actors, resolve })`,
  made in `index.js`, `.director` in the debug API). One scene at a time; a cutscene replaces a running
  dialogue. First frame of a scene (`enter`): spawn the cast, `game.input.block('cutscene', true)`,
  `player:freeze`, `body.cutscene-on` (CSS hides everything in `#ui` except `.cutscene-layer` and
  `.overlay`), bars, Skip, `game.cameraRig.director = applyCamera`. `finish(skipped)`: the remaining shot
  actions run **instant** (walks / drives snap to their marks), `end.player` (teleport; if he sits in a
  vehicle → `vehicle:forceExit` first, the rest waits until he is on foot: `onFoot(fn)`), `end.keep`
  → `actors.keep(h)`, then everything is given back and the camera eases out (`blendOut`) to the chase
  view (the rig's yaw is reset behind him). `stop()` = no end positions. Events: `cutscene:started
  { id }`, `cutscene:ended { id, skipped }`.
- **Camera hook** `src/entities/chaseCamera.js`: `update()` = `updateChase()` (the old update) then
  `this.director?.(camera, dt)`. The director reads the chase pose the chase camera just set, so it can
  blend in (`blendIn`) and out from it. Shot change = hard cut unless `shot.blend`.
- **Pure maths** `cutsceneShots.js` (Node-tested): `resolvePos(spec, env)` (place / at / actor +
  offset, y above ground; place offsets are [east, north], actor offsets [right, forward]),
  `shotPose(camera, t, sec, env, C)` for fixed / orbit / follow / pan, `SceneClock` (shots, timed lines,
  `tap` lines wait, `tap()` = next line / end of shot), `lineSeconds` (from the text length).
- **Screen** `cutsceneUi.js`: bars, subtitle box (speaker + line via `pickName`, font `var(--font-ui)`),
  Skip (`cutscene.skip`), tap hint (`cutscene.tap`); tapping the layer = next line. Styles at the end of
  `src/ui/missions.css`. Esc / Space skip (window keydown in the director).
- **Actors** (`actors.js`): people now have an `Animator` (so real 3D bodies on Medium/High, walking);
  new `walkTo / face / act / place / placeVehicle / vehicleId / personInfo / keep`, `info()` has
  `heading`, `clear(all)`. A whole cutscene vehicle he sat in is removed as soon as he is on foot.
  New poses `wave` + `talk` (`animActions.js`; 3D: `data/people.json → actions`, Shoumik's GLB:
  `data/player.json`).
- **Engine bits:** `Input.block(reason, on)` / `.blocked` (stick, buttons, look and input:* events off);
  `vehicle:board { id, passenger }` → `boarding.boardNow(v, passenger)` (sit at once).
- **Validator** `src/content/cutsceneValidator.js` (`cleanScene`, `sceneTexts`), called from
  `missionValidator.cleanStep`. Every place / junction position goes through `cleanSpot` (mosque guard);
  offsets capped by `settings.cutscene.maxOffset`; subtitles + speaker names in the banned-words check.
  Rows with `"debugOnly": true` are kept only with `validateMissions(…, { debug: true })` (index.js passes
  `debug.enabled`).
- **Save / resume:** nothing of a scene is saved. A reload with the mission on a cutscene / dialogue step
  starts it with `ctx.resumed` → `instant`: the end state is applied on the first frame and the mission
  goes on (no camera, bars or blocked input).
- **Data:** `settings.cutscene` (blend times, default heights / distances, line timing, limits, poses),
  `settings.actors.walkSpeed / runSpeed`; demo row `story.demo.cutscene` (debugOnly). Strings
  `cutscene.skip`, `cutscene.tap`, `mission.obj.cutscene`, `mission.obj.dialogue`.
- **Tests:** part A4 `tools/missions-check/m3.mjs` (Node), part B3 `tools/missions-check/browser-m3.js`
  (browser; `--only cutscene` runs B3 alone).
- **Writing a scene (M4):** keep actor marks within a block of the step's `place`; use `follow` for
  moving vehicles, `fixed` with actor-relative spots for faces (`{ actor, offset: [1.5, 4], y: 1.9 }` looks
  at a person from the front); give every line `sec` or let the length decide; end with `end.player` so
  the player never ends up inside a shop.

## 13. Notes for the next sessions (historical)
- **Session 4 is done** (the old notes below are kept for reference).
- **Session 5 is done** (notes below kept for reference).
- **Links (2026-11-19):** `data/links.json` now has both brands' YouTube, Facebook and Instagram
  (`breakingSchool*` = SSC, `breakingBiology*` = HSC); TikTok and enroll links are still empty.
  Use them on the Session 8 credits page.
- **Session 7 is done.** For Session 8: the service worker must cache `src/audio/`, `src/ui/vibe.css`
  and the new data files (`audio`, `dayNight`, `weather`, `radio`, `profile`, `signboards`,
  `rewards` — rewards is content: network-first like lessons/posters). The painted day/night skies
  cost two 1024×512 textures + one PMREM refresh every 25 s — on weak phones (auto Low) consider
  `environmentRefreshSeconds` 60+ and fewer rain drops. The age gate already blocks the game until
  answered; the privacy page should mention that nothing is sent anywhere (save is local).
- **Session 6 is done.** For Session 7 (done, kept for reference): the profile card can read `save.data.stats`
  (kills, policeKilled, carsDestroyed, longestChase seconds, busted, wasted, shotsFired) and should
  listen to `stats:changed`; Blood On/Off already exists in settings (keep it there); gunshot,
  siren and explosion sounds should listen to `weapon:fired`, `vehicle:horn { kind: 'siren' }`,
  `explosion`; the 17+ age screen should appear before the first gun is used too.
- **Session 6 (weapons):** owned guns are in `save.data.owned.weapons` (ids from
  `data/weapons.json`); the weapon shop already sells them (`weapon:owned`). Give them names in
  strings and use the `Q` / অস্ত্র button to cycle owned guns. Jail: Lesson Check/Quiz Class can be
  reused for "study to earn bail" — open Class Mode with `classes.open({ id })`.
- **Session 5 (classes, historical):** listen to `entrance:enter { id }` (`breaking-school` /
  `breaking-biology`) to open Class Mode; the entrances feature shows a "coming soon" note only
  while `game.features.get('classes')` is null. Markers are in `world.landmarks.markers`.
  Shops can be landmark blocks too (a new builder + a `landmark` on a place).
- **Session 4 (landmarks, historical):** reserve space by adding an entry to `areas` in
  `data/districts.json` (type `plaza`/`park`), exactly like `sangsad-grounds`. `data/places.json`
  already exists (id, name, junction col/row, ride) and is loaded by the vehicles feature through
  the Content Service — extend those rows with landmark fields rather than starting a new file,
  and move a place's junction if the landmark ends up elsewhere (ride stands follow). Two ramps
  stand on the Sangsad plaza edges (`data/world.json → ramps`): move them if the building needs
  the room. Poster slots: bus shelters are in `world.roads.busStops` (`sx, sz, heading`), a
  rickshaw's back panel is the child mesh named `art-panel`, buses have `T.backPanel`. MRT
  pillars / flyovers in the middle of a road must leave the lanes (1.7 m and 4.4 m from the
  centre line, vehicles up to 2.5 m wide) clear, or add colliders — AI drivers do not look for
  static obstacles.
- **Session 5 (shops):** sell a vehicle by sending `vehicle:grant { type, color }` after the
  payment; owned vehicles park at `data/vehicles.json → garage` — when homes exist, make that
  the home's garage position (see `spawnOwned` in `features/vehicles/index.js`).
- **Session 5 (shops):** sell outfits by setting `unlocked: false` in `data/outfits.json`
  and pushing ids into `save.data.owned.outfits`; then `outfit:set`.
- **Session 6 (police, weapons):** listen to `crime:committed` (carjack, hitPedestrian) for wanted
  stars. Police vehicles: `fleet.create('police_pickup', …)`, then drive them by writing
  `vehicle.input` (chase = steer at the player; `driver.js` only follows roads). Bullets and
  blasts hurt vehicles with `fleet.damage(v, hp)`; send `explosion` for molotovs. Shoumik's health
  should also listen to `vehicle:exploded` and to `player:hit` (power up to 3 from vehicles).
  `melee`, `aim`, `shoot`, `down`, `hit` animations are ready;
  pedestrians have `hp` and a `knockDown` — add death and blood there. Player health should
  listen to `player:hit`.
- **Session 7:** replace `hotspots/boombox.js` with real tracks; it already obeys
  `save.data.settings.sound === false`. `Sky` already holds every light/fog/sky colour in one place for day/night;
  `setLanguage()` and the `language:changed` event already work; settings panel lives in
  `src/features/settings/`.
- Known rough edges are listed at the end of `docs/CHANGELOG.md`'s Session 1 entry.

## 14. Roadmap (after the release)
Ordered by value for the owner. Each is one or a few daily prompts.
1. **Lessons from a Google Sheet** — `GoogleSheetCsvAdapter` + `mapSheetRowsToLessons` already
   exist and are tested; the owner publishes two tabs as CSV and sends
   `Connect lessons to the Google Sheet. Lessons CSV: <url>. Questions CSV: <url>.` Then set
   `data/lessons.json → source.type` to `"googleSheet"` and fill in the two CSV URLs. Same pattern later for posters
   (add a poster mapper) and reward codes.
2. **Real phone tuning** — once the owner reports FPS from their phone (`?debug=1`), tune
   `data/quality.json` / `data/performance.json` (weak GPU list, thresholds). Ideas: a
   "Medium-lite" level (bloom, no shadows), simpler far chunks, compressing `shoumik.glb`
   (meshopt/quantised keys, 4.2 MB → ~1.5 MB), hosting three.js in `/vendor/` (needs the
   owner's OK — tech rule says CDN).
3. **Android app (Capacitor)** — wrap the same static files: `npm create @capacitor/app`, copy the
   repo into `www/`, `npx cap add android`, set landscape + fullscreen in `AndroidManifest.xml`,
   open external links with the Browser plugin (keep the YouTube rule), build an AAB for the Play
   Store (17+ rating: violence). The service worker is not needed inside the app (files are local).
4. **PC polish** — key rebinding menu, gamepad support, mouse sensitivity slider, a pause menu
   on Esc, higher "Ultra" quality level for desktop GPUs.
5. **Better models** — Shoumik outfits on the GLB (texture recolour per outfit), rigged NPCs that
   share Mixamo clips, real rickshaw/CNG models from a licensed pack (record in
   `assets/CREDITS.md`), landmark details.
6. **Online save + leaderboards** — Update 9 added accounts + online save through the Google
   Sheet (§12g). Leaderboards can read the Players tab (cash, lessons_done). For many thousands of
   players move to Supabase (free tier): anonymous auth, a `saves` table keyed by
   user, a weekly "Top student" board from Lesson Check results (server-side checks before any
   real prize). Needs: a privacy page update first, a consent screen, and an owner-approved
   data plan. Keep localStorage as the offline save and sync on top (merge by `updatedAt`).
7. Smaller ideas live in `docs/NEXT.md`.

