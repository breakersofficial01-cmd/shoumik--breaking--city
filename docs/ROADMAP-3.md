# Roadmap 3 — three cities and travel between them

Agreed with the owner on 2026-12-02. Work through it ONE session at a time (CLAUDE.md working
rule 1). Each session: build, test (a tool in `tools/`), update CHANGELOG / GAME_SPEC / HANDOFF,
commit + push, then tell the owner how to test on a phone. Tick the box when a session is done.

## Owner's decisions (2026-12-02)
- **Three cities.** City 1 = **Breaking City** (today's compressed Dhaka). City 2 = **Shoumik City**, looks
  like **New York**; City 3 = **White Mountain City**, looks like **London** (names given
  2026-12-02). Names live only in data (`data/cities.json`), never in code.
- **Breaking City grows 1.5–2×**: from 14×16 blocks to about **20×22 blocks**, so driving
  across takes roughly 3–4 minutes. The new space is filled with things to do: **hangout spots,
  live restaurants, bars, mosques and class buildings**. City 2 and City 3 are each about the
  size of today's Breaking City (14×16).
- **Separate maps, one loaded at a time.** You travel between cities by **car (highway toll
  plaza), train, boat/ship, plane and helicopter**.
- **Long, smooth travel scenes.** During the trip the player sees the journey (fields, desert,
  rivers, sea, clouds) and it **keeps going until the next city has fully loaded**. Each trip
  has a minimum length so it never feels like a flash. By car, the player stops at a toll plaza.
  The next city loads while they wait there, and they drive out on the other city's highway.
- **Unlocked with Taka.** Each new city costs a one-time unlock, paid in Taka earned from
  classes and exams (Lesson Check / Quiz Class), plus a normal ticket or toll per trip.
  Breaking City is always open. All prices are in `data/economy.json` and can be changed from
  the Products sheet tab.
- **Same rules everywhere**: classes, Lesson Checks, Quiz Class, shops, police and wanted stars,
  bail and jail, homes, hotels. Cash, weapons, outfits and lesson progress travel with the
  player. Homes and parked cars belong to the city they are in.
- **A Breaking School and a Breaking Biology Institution in every city** (enterable classrooms),
  plus billboards and posters promoting **Breaking City, Breaking School and Breaking Biology**
  in every city (`data/posters.json` gains a `cities` filter).

## Rules for the new cities and buildings
- "Looks like New York / London" means the *feel*: street grid, skyline, materials, vehicle
  shapes, weather and mood. No real logos, crests or brand names (no NYPD, MTA, TfL roundel,
  yellow-cab company names, real shop brands). Famous-looking landmarks are code-built,
  simplified and original, with names from the data.
- **Mosques** are part of the city's look and streets (Dhaka is the "City of Mosques"). They are
  scenery only: no interiors, no religious activities or text, and no game actions aimed at them.
  Explosions don't damage them and no crimes, shoot-outs or police scenes take place inside them.
  This keeps CLAUDE.md's "no religious content" rule.
- **Bars** follow the hotel bar rule: soft drinks / mocktails / borhani / lassi, adults only,
  dancing without sexual content. **Live restaurants** = enterable restaurants with a small stage
  where a band plays (code-built band, audio from `data/audio.json`). Eating heals, like hotels.
- English signboards fit New York / London. The UI stays Bangla by default, and the Quiz-language
  rule (all quizzes in Bangla, Bangla digits) applies in every city.
- Performance as before: first play under ~15 MB (Medium). City 2 / City 3 files download only
  the first time the player travels there (shown as part of the travel scene). Each city must
  keep 30+ fps on a mid-range Android.

## How it works (technical plan)
- **City = data.** `data/cities.json` lists the cities: id, name (en/bn), unlock price, arrival
  points per travel mode, and which data files the city overrides. City-specific files sit in
  `data/cities/<id>/` (world grid + seed, districts, landmarks, places, terrain, signboards,
  posterSlots, airport, hotels, heroBuildings, kitBuildings, streaming areas, graphics mood).
  `src/core/config.js` loads the shared files, then lays the current city's files over them.
  Breaking City uses today's files, so nothing changes for it.
- **Travel = a light travel scene + a fresh city load.** Leaving a city saves the game, writes
  `save.travel = { from, to, mode, startedAt }` and reloads the page. Thanks to the service
  worker cache, this is fast. On boot, if `save.travel` is set, a small travel scene (its own
  Three.js scene: plane over clouds, train through fields/desert, ship on the sea, helicopter
  over hills, car on a highway) plays instead of the normal loading screen. It keeps playing
  until the new city's world, features and streamed areas are ready and the minimum trip time
  has passed. Then it fades straight into the arrival point (airport gate, station platform,
  port, helipad, toll plaza). This avoids tearing down ~45 running features in place, which
  would risk memory leaks on phones.
- **Save**: new save version with `city` (current city), `unlockedCities`, `travel`, and
  per-city state `cities[<id>] = { home, garage, parked, position }`. A migration moves today's
  home/garage under `cities.breaking`, so existing players keep everything.
- **Coordinates**: when Breaking City grows, the new blocks are added on the east and south side
  (or the whole grid is shifted by a fixed offset written in `data/world.json`), so existing
  places, posters and rides keep their positions.

## Sessions

- [x] **C1 — City as data + save.** (done 2026-12-02, see CHANGELOG; prices added to the Products tab) `data/cities.json`, `data/cities/breaking/`, the config
  overlay, save migration (current city, unlocked cities, per-city state), `world.cityId`
  available to features. Breaking City looks and plays exactly the same. Test tool
  `tools/city-check.js`.
- [x] **C2 — Travel system.** (done 2026-12-02, see CHANGELOG; counters at the airport, Kamalapur, Sadarghat, Gulshan Heliport roof and a toll plaza on the Northern Highway) Travel counters at the airport, railway station, Sadarghat
  (ship), rooftop helipads, and a **toll plaza** on the highway out of the city. Destination
  menu with lock/unlock in Taka. No travel with wanted stars. The **travel scenes** (plane,
  helicopter, train, ship, car) keep going until the next city is loaded. Arrival points.
  Tested with a temporary copy of Breaking City (different seed) as the "other city".
- [x] **C3 — Breaking City grows (map).** (done 2026-12-02, see CHANGELOG; 20 × 22 blocks, grew north + east, five new districts, ten empty plots for C4) Grid to about 20×22 blocks. New districts and roads,
  countryside, airport, rail line and highways moved to the new edges. The MRT is extended.
  Existing places stay where they are.
- [x] **C4 — Breaking City grows (things to do).** (done 2026-12-02, see CHANGELOG; two live-music restaurants with a band, a night lounge, two hangout plazas, two second campuses + a coaching centre, two mosques as scenery — all ten C3 plots used) New hangout spots, **live restaurants**,
  **bars**, **mosques** (scenery), extra **class buildings** (a second Breaking School /
  Breaking Biology campus, coaching centres), more posters and billboards, on the map and with
  rides.
- [x] **C5 — Shoumik City (City 2, New York look).** (done 2026-12-09, see CHANGELOG; data in
  `data/cities/city2/`, statue `landmarks/statue.js`, subways + steam `features/streetExtras/`, check `tools/city2-check.js`) Long straight avenues, tall glass and brick skyscrapers,
  water towers on roofs, a big central park, yellow taxis (no branding), elevated train and
  subway entrances, a harbour with a large statue landmark, steam from street vents, night neon.
  Breaking School + Breaking Biology buildings, posters. Its airport, station, port, helipads
  and toll plaza.
- [x] **C6 — White Mountain City (City 3, London look).** (done 2026-12-09, see CHANGELOG; data in
  `data/cities/city3/`, landmarks `landmarks/london.js`, phone boxes `streetExtras/phoneBoxes.js`, check `tools/city3-check.js`) A river through the middle with bridges, a clock-tower
  parliament-style landmark, a big observation wheel, terraced brick houses, red double-decker
  buses and black cabs (no branding), red phone boxes, underground entrances, frequent drizzle
  and fog. Breaking School + Breaking Biology buildings, posters. Its airport, station, port,
  helipads and toll plaza.
- [x] **C7 — Polish + release.** (done 2026-12-09, see CHANGELOG; map per city, six trip variants
  `data/travel.json → scene.variants`, unlock moment `features/cityUnlock/`, Posters tab with `cities`,
  City 3 clear mornings, perf table `tools/c7-check.js`. **Roadmap 3 is complete** — next: `docs/ROADMAP-4.md` M1.) Per-city world map and minimap, travel-scene variety (fields,
  desert, sea, mountains at different times of day), a phone performance pass in every city,
  poster `cities` filter in the Google Sheet, and a "New city unlocked" moment that's easy to
  screen-record for social media.

Order can change if the owner asks. C1 → C2 must come first, and C3 must come before C4.

## Open questions for the owner (answer any time)
- Prices: approved 2026-12-02 as suggested (City 2 ৳15,000, City 3 ৳25,000; plane ৳1,200,
  train ৳300, ship ৳250, helicopter ৳3,000, car toll ৳100). The owner changes them in the
  Products tab of the Google Sheet (kind `city` / `fare`).
