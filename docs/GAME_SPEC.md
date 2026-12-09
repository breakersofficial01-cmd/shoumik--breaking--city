# Breaking City — Game Spec (living document)

What the game is and what exists **right now**. Updated at the end of every session.
Rules live in `/CLAUDE.md`; the build plan in `docs/SESSIONS.md`; how the code is organised
in `docs/HANDOFF.md`.

Status: **all 8 sessions done — release 1.0** (+ Session 4.5 visual upgrade) (engine, city, foundations, Shoumik, people,
vehicles, traffic, landmarks, MRT, posters; upgraded lighting, shadows, neon glow; classes, money,
shops; weapons, wanted stars, police, busted / jail / wasted; day/night, monsoon rain,
load-shedding, sound, radio, Bangla signboards, profile card, reward codes, screenshots, full
settings, 17+ screen; installable offline app, automatic quality, privacy and credits pages).
Live at https://breakersofficial01-cmd.github.io/shoumik--breaking--city/ once `main` is published
(`docs/DEPLOY.md`).

---

## 1. The idea
A free-roam, Vice-City-flavoured open world set in a compressed Dhaka, made for
**Breaking School** and **Breaking Biology**. You play **Shoumik**. The loop:

> study (Lesson Check / Quiz Class) → earn Taka → buy vehicles, homes, weapons, clothes →
> cause trouble → wanted stars → busted → pay bail, or study in jail to earn it.

Money mainly comes from answering lesson questions. YouTube links open outside the game.

**Missions (rule added 2026-12-09; M1–M3 built: core, side jobs, cutscenes):** optional story missions (a Shoumik campaign
with cutscenes) and storyboard missions (template side jobs), unlocked by passing lessons, paying
small Taka plus unique items. No political, religious, emotional or romantic content; mosques are
kept out of missions. Rules: `/CLAUDE.md → Missions`; plan: `docs/ROADMAP-4.md`.

## 2. What you can do today (after Roadmap 2 · Session 10, 2026-12-01)
- **Roadmap 3 C4 — things to do in the new districts (2026-12-02):** two live-music restaurants
  with a band on stage (Uttara Live Kitchen, Banasree Music Café), the Baridhara Night Lounge (bar +
  dance floor, mocktails only), two hangout plazas with dancers (Mirpur 10, Baridhara Lakeside), a
  second Breaking Biology campus (Uttara), a second Breaking School campus (Banasree), a coaching
  centre (Jatrabari) where Lesson Check / Quiz Class open, and two mosques as scenery (Mirpur,
  Jatrabari). Section 10t.
- **War machines, fires and run-overs (owner request 2026-12-04):** Shoumik Villa is now an
  8-floor tower with a **roof helipad** (lift on the right side of the house) where his **army attack
  helicopter** waits (hold Attack = rockets), and a **garage with his tank** (drive it out of the
  side gate; the turret follows the camera, Attack = shell). Helicopters can land on **any flat city
  roof** and he can step out (stairs down with E). **Buildings catch fire** from grenades, molotovs,
  shells, rockets or ~25 bullets. Shoumik's car **kills anyone it runs over** (people no longer jump
  out of his way) with heavy bleeding. Sections 10l, 10n, 10p, 10u.
- **Shoumik Villa (2026-12-01):** his own house by Dhanmondi Lake (🏡 on the map). Walk in = safe
  (all wanted stars cleared). Sit on the sofa or bed to heal; sleep in the bed (+8 h, full health,
  saved, wake up here). **Watch TV**: a YouTube app inside the game on the TV — Breaking School /
  Breaking Biology videos and Shorts, Popular Shorts in Bangladesh, trending, categories (no search). Section 10p.
- **S10 — airport and planes:** **Breaking City International Airport** (✈️ on the map) stands in
  the fields north-east of the city (Airport Road leads from the Northern Highway to its gate): a
  544 m runway (09 / 27) with markings and edge lights, a taxiway, the apron, a glass terminal with
  its name board, a control tower, three hangars, a windsock, a fence with a gate. Planes wait by
  the hangars — taking one is a crime (1 crime; 10 crimes = 1 star) — or buy your own at **Breaking Air Planes** by the
  hangars (Sparrow ৳5,50,000, Falcon ৳9,50,000). Arcade flying: ▲ / ▼ = throttle, stick = nose up /
  down + bank, take off from the runway, land gently, stall when too slow. **Passenger flight**:
  the ring in front of the terminal → ticket ৳১,২০০ → sit in the airliner with other passengers →
  a loop over the city → **Sonali Town airstrip** in the north-west desert (and back). Section 10o.
- **S9 — helicopters:** four glass **sky towers** (24 floors, 84 m) with two glowing **H helipads**
  on the roof — **Banani Sky Tower**, **Gulshan Heliport Tower** (next to Breaking Hotel),
  **Hatirjheel Sky Tower** (next to Shoumik's Culinary) and **Motijheel Trade Tower** (🚁 on the
  map). The yellow ring at the lobby is the lift: E → up on the roof (and back down). A helicopter
  waits on every tower — taking it is a crime (1 crime; 10 crimes = 1 star) — or buy your own at **Banani Sky
  Helicopters** (Skybird ৳3,00,000, Orange Rescue ৳4,20,000, Executive ৳7,00,000); it then waits on
  the second pad of whichever tower you go up. Arcade flying (stick = forward / back + turn, ▲ / ▼
  buttons = up / down), crash damage, get out only on the ground or a helipad. Flying high pulls the
  camera back and shows much more of the city. Section 10n.
- **S8 — cantonment and army:** **Dhaka Cantonment** (🪖 on the map) stands in the fields north of
  the city, west of the Northern Highway (Cantonment Road leads to its gate). Walled base with a
  gate, barrier and guard post, barracks, office, mess, parade ground, vehicle yard, watchtowers.
  Soldiers guard the gate and patrol; trucks and a tank drive round inside. Without a visitor pass
  (৳500 at the guard post) the guards warn him, then entering = 1 star. Attacking a soldier or an
  army vehicle = 5 stars: soldiers shoot, army trucks and **tanks** chase him and fire shells.
  Section 10j.
- **S6 / S7 — riding and water:** buses, the MRT, trains, boats and the river launch (10h, 10i).
- **S5 — 3D people and animals:** on Medium/High the people near Shoumik are real animated 3D
  people in Dhaka clothes (lungi, panjabi, saree, salwar-kameez, hijab, shirt-pant, uniforms,
  Gen-Z streetwear) who walk, run, flee, cower, fall, dance, sit, fight and aim; the hotel waiter
  carries his tray in both hands. Stray dogs and cats, cows and goats (Old Dhaka + fields), crows
  on wires and roofs, ducks on lakes and ponds — they run or fly away from gunshots and cars.
  Section 5b.
- **S4 — hotels:** three big hotels — **Breaking Hotel** (Gulshan, with a bar + dance lounge),
  **Shoumik's Culinary** (Hatirjheel) and **Bengali Heritage** (Old Dhaka). Walk in through the
  sliding doors, sit at a free table, the waiter walks over, choose from a 58-item menu
  (Bangladeshi food, fast food, sweets, drinks, mocktails), pay, he brings the 3D dishes on a
  tray, eat to heal. Dance on the bar's glowing floor. Section 10g.
- **S3 — bigger world:** walk or drive out of the city into the **Northern Paddy Fields**
  (rice plots, ponds), the **Golden Sand Desert** (dunes, cacti, rock spires, an oasis), the
  **Coconut Coast** with a beach (umbrellas, canoes) and the **sea**, over the 9 m high
  **Buriganga Bridge** to the **Char Lands**, and up into the **Green Hills** at the edge (far
  mountains on the horizon). Six highways lead out. In the city: **Gulshan Lake** and pond
  parks (Ramna, Banani, Dhanmondi). Everything is on the map; the GPS leads along the highways;
  rickshaw/CNG rides go to the four city exits.
- **S2 — more cars and weapons:** 7 new vehicles — hatchback (৳25,000), pickup (৳45,000),
  microbus (৳55,000), box truck (৳80,000), luxury car (৳1,20,000) at the car showroom; police jeeps
  join chases next to the pickups; plain olive army trucks drive around Sher-e-Bangla Nagar.
  9 new weapons in every weapon shop: knife, heavy pistol, mini SMG, combat shotgun, carbine,
  bullpup rifle, marksman rifle, **grenades** (explode 2 s after the throw) and a **grenade
  launcher** (explodes on contact). Explosions throw and burn cars and are a crime.
- **G1 — faster start, real trees:** the game starts about 40 % faster on mobile data (models
  download while you sign in and while the city is built; all 3D models are compressed to half
  their size); the rest (trains, guns, later new areas) downloads gradually while you play.
  Real 3D trees near you on Medium/High: round trees, oaks and **coconut palms** (more palms in
  Gulshan and around the Dhanmondi / Hatirjheel lakes).
- **Roadmap 2 S1 — street look:** grey street lamps along every block that light up at night
  (glowing bulbs, warm light pools, real light near you on Medium/High), double lamps in the
  parks, benches, dustbins, green waste containers in the lanes, pole transformers, 17
  construction sites wrapped in bamboo scaffolding (some with a green net, fence, cones),
  14 steel foot overbridges over main roads, more street trees, and more Bangla signboards
  (upper-floor coaching / doctor boards, rooftop name boards). Section 3d.
- **Update 9:** sign up with your name, Bangladeshi phone number, class and a 4-digit PIN (one
  account per number), or sign in. New players start with **৳১,০০০ and a pistol with ৩০ bullets**.
  Your name is top-left (tap → your profile: health, money, vehicles, weapons, homes, lessons,
  Sign out). Tap the minimap (M) → **full map** with every shop, hospital, health pack and the two
  institutes; "show the way" draws a yellow GPS line. Police show on the maps while you are wanted.
  44 shops (16 weapon shops, restaurants, clothes, clinics); a price card at each shop; not enough
  money → YouTube classes / quiz offer + the way to Breaking School / Biology; class landing page;
  health packs (+25 %). Content and players live in the Google Sheet (section 12).

- Open the game → loading screen → "শুরু করতে ট্যাপ করুন" → you are Shoumik on a street corner
  in Shahbag at sunset.
- Walk, run, sprint and jump around the whole city. Buildings, poles, trees, lake edges and
  the city limits are solid.
- Look around with the chase camera; it swings back behind you when you let go.
- HUD: the player's name (Update 9; was Shoumik's portrait), cash (starts at **৳১,০০০**), 5 empty wanted stars, a rotating
  minimap, and the district name when you enter a new district.
- Gear button → graphics quality কম / মাঝারি / বেশি.
- Punch with আঘাত / mouse click. People fall, run, shout — and some hit back.
- Stand still and Shoumik folds his arms (his signature pose).
- Gear button → পোশাক: change between his 5 outfits.
- Find a hangout spot (TSC is one block east of the start, in the park) and press ঢোকো / E
  to dance with the crowd.
- Walk up to any vehicle and press ঢোকো / E to get in — a parked one, or one somebody is
  driving (the driver is thrown out). Drive, drift with the handbrake, reverse, crash, jump the
  yellow-and-black ramps in the parks. Press ঢোকো / E again to get out.
- Hire a waiting rickshaw (৳২০) or CNG (৳১০০) and be driven to any of 21 named places.
- Watch the traffic: rickshaws, CNGs, buses stopping at bus stops, jams at Shahbag and Farmgate.
- Progress (cash, position, quality, outfit, owned vehicles) saves itself every 30 seconds and
  when you leave.

- Visit 18 real Dhaka landmarks (section 3b) — hire a rickshaw/CNG to any of them.
- Watch MRT Line 6 trains run on the viaduct from Uttara North → Mirpur 10 → Kazipara → Bijoy
  Sarani → Shahbag → Karwan Bazar → Motijheel and stop at its 7 stations; the elevated expressway
  runs from the airport road down the east side and across to Jatrabari.
- Breaking School (campus, Shahbag) and Breaking Biology Institution (Dhanmondi) glow in neon
  with their names in English and Bangla. Step into the pink ring at the door and press ঢোকো to
  open **Class Mode** (section 10b).
- Earn Taka in Class Mode (Lesson Check, Quiz Class) and spend it in 11 shops (section 10c):
  cars, bikes, homes, weapons (used from Session 6), clothes, tea and fuchka (heal).
- Health bar under the stars: punches, crashes, bullets, fire and blasts lower it; food and
  sleeping at home fill it. A blue armour bar appears under it after buying body armour.
- Weapons (section 10d): fists, cricket bat, machete, 7 guns and molotovs from the weapon shop.
  People bleed and die; vehicles can be shot until they burn and explode.
- Crimes give wanted stars; police come on foot, in pickups, with road blocks and a helicopter
  (section 10e). BUSTED → pay bail or study your way out of jail; WASTED → wake up at Dhaka
  Medical College.
- Posters everywhere (section 3c). Look at one that has a link and tap it (or the
  "পোস্টার খুলুন ↗" button, or F) to open the link.

- Session 7 (section 4b): the first launch shows a **17+ screen**. Time passes (1 game day = 24
  real minutes): golden sunset → purple dusk → neon night with lit windows and glowing Bangla shop
  signs → sunrise → blue day. Monsoon rain comes and goes (wet shiny roads, thunder). Now and then
  a district has **load-shedding** for 30 s (lights, signs and LED screens go dark, generators hum).
- Sound everywhere: guns, explosions, engines, horns and rickshaw bells, crowds, hawkers, crows,
  rain, thunder, police sirens. Volumes in Settings.
- In any vehicle with a radio (car, CNG, bus, boat, helicopter, plane): **radio** with 4 stations and DJ lines
  (R or the রেডিও button changes it). Breaking FM plays real songs from `audio/radio/`; tap its banner to skip a song.
- Tap Shoumik's portrait → **profile card** (name, colleges, stats, reward codes with Copy).
- Camera button (or P) → **screenshot** with a "Breaking City" watermark → Save / Share.
- Settings: graphics, sound + 4 volume sliders, বাংলা / English, button size, left-handed layout,
  blood, outfit, reset save.

- Settings → অ্যাপ: **install the game** on the home screen (Chrome/Edge; iPhone: Share → Add to
  Home Screen), open the **Privacy** and **Credits** pages.
- Installed or not, after one online visit the game **plays offline**; new versions and new
  lessons arrive by themselves on the next online launch.

What comes next: daily update prompts and the roadmap in `docs/HANDOFF.md §14`.

## 3. The city
A fixed-seed grid: **20 × 22 big blocks** (Roadmap 3 C3; it was 14 × 16), each 82 m with 14 m roads
(about 1.93 × 2.13 km; corner to corner about 2.9 km, 3–4 minutes by car through the streets).
The city grew by 6 columns on the **east** and 6 rows on the **north**, so the Buriganga still runs
along Old Dhaka. Grid units never moved: rows now start at **−6** (`data/world.json → grid.origin`),
every col/row and position from before C3 is the same spot. North is up on this sketch:

```
        col 0 ............ 6 | 7 ............ 13 | 14 ........ 19
row -6  Mirpur               |  Uttara            | Baridhara /
 ..     (stadium grounds,    |  (lake, sector     |  Badda
row -1   botanical garden)   |   park, MRT end)   | (lake, towers)
        ---------------------+--------------------+    ...
row 0   Sher-e-Bangla Nagar  |  Gulshan / Banani  |  row 1
 ..     (Sangsad grounds,    |  (glass towers,    | -------------
row 4    Chandrima Udyan)    |   wide plots)      | Rampura /
        ---------------------+--------------------+  Banasree
row 5   Dhanmondi / Hatirjheel  (cols 0..13)      | (canal, park)
 ..     Dhanmondi Lake (west)      Hatirjheel water (east, 2 bridges)
row 8                                             | -------------
        ---------------------+--------------------+ Jatrabari
row 9   Shahbag / Campus     |  Motijheel / Central (bus terminal,
 ..     (red brick, green,   |  (tall offices)    |  markets,
row 12   Suhrawardy Udyan)   |                    |  trucks)
        ---------------------+--------------------+
row 13  Old Dhaka (cols 0..13): narrow lanes, shutters, tangled wires
row 15
        ~~~~~~~~~~~~~~ Buriganga river ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
 ..     (Sangsad grounds,    |  (glass towers,
row 4    Chandrima Udyan)    |   wide plots)
        ---------------------+-------------------
row 5   Dhanmondi / Hatirjheel  (full width)
 ..     Dhanmondi Lake (west)      Hatirjheel water (east, 2 bridges)
row 8
        ---------------------+-------------------
row 9   Shahbag / Campus     |  Motijheel / Central
 ..     (red brick, green,   |  (tall offices)
row 12   Suhrawardy Udyan)   |
        ---------------------+-------------------
row 13  Old Dhaka (full width): narrow lanes, shutters, tangled wires
row 15
        ~~~~~~~~~~~~~~ Buriganga river ~~~~~~~~~~~~~~
```

| District | Feel | Lanes per block | Floors |
|---|---|---|---|
| Sher-e-Bangla Nagar | open, leafy, government | none | 3–9 |
| Gulshan / Banani | posh, glass towers | 1 | 5–18 (+towers) |
| Dhanmondi / Hatirjheel | apartments with balconies, lakes | 2×2 | 4–9 |
| Shahbag / Campus | red brick, trees, parks | 1 | 2–6 |
| Motijheel / Central | office canyon | 1 | 6–22 (+towers) |
| Old Dhaka | dense, narrow lanes, shops everywhere | 3×3 | 2–6 |
| Mirpur (C3) | dense colourful family flats and shops, cricket stadium grounds, MRT | 2×2 | 4–10 |
| Uttara (C3) | planned suburb by the airport: wide sectors, white buildings, trees, lake | 1 | 4–12 |
| Baridhara / Badda (C3) | glass tech towers, embassy streets, Baridhara Lake | 1 | 5–20 (+towers) |
| Rampura / Banasree (C3) | busy family blocks along a canal, Banasree Park | 2×2 | 4–11 |
| Jatrabari (C3) | gateway to the south-east: bus terminal, markets, trucks, low dusty buildings | 3×2 | 2–7 |

**New places (Roadmap 3 C4)** — the ten plots C3 kept free are built (two per new district, all
`ride: true`, on the map, GPS works, poster slots nearby; section 10t):

| Block [col, row] | Place | What |
|---|---|---|
| [3, −5] Mirpur | Mirpur 10 Hangout (মিরপুর ১০ আড্ডা) | hangout plaza, 10 dancers |
| [5, −2] Mirpur | Mirpur Mosque (মিরপুর মসজিদ) | mosque, scenery only |
| [9, −5] Uttara | Breaking Biology Uttara Campus | second Breaking Biology campus (classroom → Class Mode) |
| [12, −2] Uttara | Uttara Live Kitchen | live-music restaurant (band, pop) |
| [17, −5] Baridhara | Baridhara Night Lounge | night lounge: bar + dance floor (mocktails only) |
| [18, 0] Baridhara | Baridhara Lakeside Hangout | hangout plaza, 10 dancers |
| [15, 3] Banasree | Breaking School Banasree Campus | second Breaking School campus |
| [18, 7] Banasree | Banasree Music Café | live-music restaurant (band, folk) |
| [17, 10] Jatrabari | Jatrabari Mosque (যাত্রাবাড়ী মসজিদ) | mosque, scenery only |
| [14, 14] Jatrabari | Breaking Coaching Centre Jatrabari | coaching centre (Breaking School lessons) |

`data/districts.json → reservedPlots.list` is empty now; new empty plots can be added the same way.

Building walls and streets use the look of the Downtown City MegaKit (CC0): real kit windows,
brick, trim, doors and asphalt baked into the facade and ground textures
(`assets/city/`, rebuilt with `tools/city-kit/`), tinted per building.

On Medium/High, four zones (start area, Breaking Biology, Shapla Chattar, Ahsan Manzil) have
real 3D kit buildings (`data/heroBuildings.json`).

**Around the city (Roadmap 2 S3, `data/terrain.json`, `src/world/terrain/`):** the land runs
from col −13 to 29 and row −18 to 27 (junction units; about 4.0 × 4.3 km). Roadmap 3 C3 moved
everything that stood north of the old city 6 rows north (fields, Northern Highway, cantonment,
airport, railway, lotus pond) and everything east of it 6 cols east (coast, sea, Marine Drive,
railway, the sea ghat); Sonali Town (west) and the river stayed:

```
            Green Hills (north edge) ~~~~~~~~~~~~~~~~~~~~~~~~~~~~
 Golden     |   Northern Paddy Fields (rows -18..-6)  | coast | sea
 Sand       |   Northern Highway (col 7), lotus pond  | Marine Drive
 Desert     +--------- THE CITY (col 0..20) ----------+ beach |  Bay
 (cols      |  Desert Road (row 8) → oasis             Beach Road (row 6)
  -13..0)   +~~~~~~ Buriganga river ~~~ (bridge at col 3) ~~~~~~→ sea
            |   Char Lands (south bank) + Char Road
            Green Hills (south edge)
```
Zones, heights, colours, highways, the bridge, ponds, props per zone and the far mountains
are all in `data/terrain.json`. The countryside models are streamed (`data/streaming.json →
areas`). City water/park areas added: Gulshan Lake, Ramna Park, Banani Lake Park,
Dhanmondi Pond (`data/districts.json`, type `pond` = park with a stone-edged pond).

Totals: about 6,500 buildings since C3 (3,800 before; poles, trees and roof tanks roughly doubled too).
Everything about districts (size, colours, density, heights, lakes, parks, bridges) is in
`data/districts.json`; grid, sky, fog, props in `data/world.json`.

## 3b. Landmarks (Session 4)
Low-poly look-alikes, no official logos or crests. Where: `data/places.json → landmark`;
colours: `data/landmarks.json`. Block = (col, row) on the map above.

| Landmark | Block | Notes |
|---|---|---|
| Jatiya Sangsad Bhaban | Sangsad grounds (2–3, 1–2) | octagon + round towers, big circle/triangle openings, its lake, red-brick plaza with steps |
| Shaheed Minar | 3, 11 | five white frames (middle one bowed), red sun, red stepped platform |
| TSC | 3, 10 | vaulted auditorium, colonnade, cafeteria, little shrine, lawn |
| **Breaking School** | 2, 11 | 9-floor neon glass block, pink/cyan, sign on 4 sides, entrance ring |
| Dhaka University | 4, 12 | long white arts building, three-figure sculpture on a plinth |
| Curzon Hall | 5, 12 | red brick, pointed arches, domed kiosks |
| Dhaka Medical College | 6, 12 | cream colonial hospital, verandas, porch, red emergency canopy |
| BUET | 6, 11 | red-brick blocks with white bands, brick gate with name |
| Nilkhet | 1, 12 | rows of tin-roofed book stalls with colourful book piles |
| **Breaking Biology Institution** | 5, 7 | 8-floor neon glass block, green/yellow, entrance ring |
| Gulshan towers | 10, 2 | four glass towers (one round) on a shopping podium |
| Karwan Bazar | 9, 10 | open market sheds with crates and sacks, media tower |
| Shapla Chattar | 11, 11 | white water-lily fountain, bank towers |
| Notre Dame College | 12, 12 | cream arcaded college round a playing field |
| Sir Salimullah Medical College | 9, 15 | old ochre hospital with red tiled roofs + new ward block |
| Ahsan Manzil | 5, 15 | the pink palace: dome, arched verandas, grand stair |
| Lalbagh Fort | 2, 14 | red walls, gate, white tomb, three-domed mosque, hall, water channel |
| Sadarghat | 7, 15 | launch terminal, pontoons on the Buriganga, 3 river launches, country boats |

Also: paddle boats + lamp posts with fairy lights on the Dhanmondi Lake bridge; white arches
and coloured lights on the Hatirjheel bridges. **MRT Line 6** on pillars (path in
`data/landmarks.json → viaducts`), 4 stations with name boards, 2 trains that stop 7 s at each
station. **Elevated expressway** on pillars along column 13 and row 9 (scenery for now).
Landmark blocks keep their sidewalks, poles and wires, so people, ride stands and bus stops work
as before. Steps at the Sangsad plaza and Shaheed Minar can be walked and driven up.

## 3c. Posters (Session 4)
487 fixed slots + adverts on buses and some rickshaws (`data/posterSlots.json`):

| Kind | Shape | How many | Where |
|---|---|---|---|
| Roof billboard | wide 2:1 | 34 | roofs of 2–8-floor buildings facing a main road |
| LED screen | 16:9 | 16 | on a pole at busy junction corners; changes every 10 s |
| Wall poster | tall 2:3 | 40 | first floor of buildings facing a main road |
| Bus stop | tall 2:3 | 165 | back board of every bus shelter |
| Metro / flyover pillar | tall 2:3 | 232 | both sides of every pillar |
| Bus back panel | wide | every bus | above the rear window |
| Rickshaw back panel | wide (cropped) | ~45% of rickshaws | replaces the painted art |

Posters come from `data/posters.json` (dates, districts, weights, links; guide in
`posters/README.md`). Pictures load only near the player; small posters are drawn within
75 / 160 / 220 m (Low / Medium / High). Empty slots show "এখানে আপনার বিজ্ঞাপন".

## 3d. Street look (Roadmap 2, Session 1)
All placed by `src/world/street/` from `data/street.json`, with their own random numbers (the
buildings and old trees did not move). Count for the current city:

| Thing | How many | Where / notes |
|---|---|---|
| Street lamps | ~1,590 | every gap between two electric poles, arm over the road (Kenney model, grey) |
| Park double lamps | ~70 | grid in the parks (not the Sangsad grounds) |
| Benches | ~290 | inner side of the sidewalk facing the road, and in parks |
| Dustbins | ~340 | next to benches or at the kerb (green / yellow / blue) |
| Waste containers | ~240 | in the small lanes inside blocks |
| Pole transformers | ~180 | on some electric poles (2nd pole, platform, grey tank) |
| Construction sites | 17 | bamboo scaffolding on the road sides, half with a green net, site fence, cones, barriers |
| Foot overbridges | 14 | across main roads (never under the MRT / flyover, at landmarks or bus stops); stairs along the kerb are solid |
| Extra street trees | ~55 % of the gaps | where blockgen left none |

Night: bulbs glow and warm light pools appear on the ground as the windows light up; on
Medium 2 and High 6 real lights sit on the lamps nearest to Shoumik (`data/quality.json →
streetLights`, 0 on Low). Load-shedding turns the lamps off in the dark district.
Signboards: upper-floor boards on ~40 % of street walls without balconies (3+ floors) and big
rooftop name boards on ~12 % of 5+ floor buildings; 16 new names (`data/signboards.json`).
The footbridges cannot be climbed yet (NEXT.md).

## 4. Look
Sky: our own painted 360° sunset (`data/world.json → sky.painted`, `src/world/skyPainter.js`): orange horizon, gold-lit streaky clouds, purple top with faint stars.
- Target since Session 4.5 (owner-approved): **Gangstar Vegas-level mobile open world**.
  Models are still the code-built low-poly ones until real 3D art arrives (Parts B and C).
- Part A (done): filmic ACES tone mapping; strong warm sun with real shadows that follow the
  player (Medium 1024 px map, High 2048 soft; Low has none); neon strips, entrance rings and
  landmark name boards glow (bloom); colour grade (saturation, contrast, warmth, vignette);
  lakes and the river reflect the sunset sky. Every value is in `data/graphics.json`.
- Two 512×64 texture atlases painted in code, nearest filtering up close, distance fog, blob
  shadow under Shoumik and people (kept for contact shadows).
- Day and night since Session 7 (section 4b). A new game starts at the golden sunset (17:12).
- Buildings: window bays on street sides, blank plaster side walls, ground-floor shutters with
  Bangla shop signboards (Session 7), balconies, roof stair rooms, black water tanks, poles with
  sagging wire bundles, wires zig-zagging across Old Dhaka lanes.

## 4b. Day, night, rain, load-shedding and sound (Session 7)
- **Clock**: 1 game day = 24 real minutes (`data/dayNight.json → dayMinutes`), saved. Three painted
  skies (blue day, the sunset, purple night with stars and moon) blend into each other; the sun
  rises in the east and sets on the painted sunset side; at night a weak blue moon light.
- Every hour has a look key (sky blend, sun/moon colour, sky light, fog, exposure, neon strength,
  lit windows, shop-sign glow, bloom, reflections) — change them in `data/dayNight.json → keys`.
- **Night**: 40 % of the windows on code-built buildings glow warm (random per window), shops
  behind open shutters glow, Bangla shop-sign letters glow; 3D kit towers' glass glows softly.
  Since 2026-12-02 (owner: night too dark, glare at landmarks) the night is brighter and soft: a
  strong blue-lilac sky fill (hemi/ambient), exposure 1.3, neon 0.95 and bloom 0.42, bloom threshold
  1.15 with a wider radius. Big lit panels (hotel / school canopy undersides, glass doors, MRT station
  light walls) use the new `glow: 'soft'` kind (`data/graphics.json → neon.soft` 0.9, below the bloom
  threshold) so they look lit but never wash the screen white. Street-lamp pools are wide, faint and
  soft-edged (`data/street.json → night`).
- **Bangla signboards**: 40 shop names (`data/signboards.json`) painted once after the Bangla font
  loads; each shop board in the city shows one (some with a small English line), same every visit.
- **Monsoon rain** (`data/weather.json`): dry 3–7 min, rain 1.5–3.5 min, 14 s fade. Drops around
  the camera (900 / 2200 / 4000 by quality, one draw call), roads and walls darken, roads shine
  when looked along, grey fog closes in, weaker sun, thunder + lightning in heavy rain. Roads dry
  over a minute.
- **Load-shedding** (`data/dayNight.json → loadShedding`): every 2.5–6 min one district (half the
  time the one you are in) loses power for 30 s: windows, shop signs, LED screens, billboards and
  tower glass go dark there, a toast says "লোডশেডিং!", generators hum while you are inside.
- **Sound** (`data/audio.json`, all made in code — no files, nothing to license): 6 gun sounds,
  explosions, molotov glass, punches, crashes, engine of the vehicle you drive (pitch = speed),
  horns and random rickshaw bells, crowd murmur (louder near people), distant traffic, hawkers'
  calls, crows by day, rain, thunder, police sirens, fire, generators, UI clicks and a reward chime.
  Any sound can be replaced by a real recording: `data/assets.json → "sound.<id>"`.
- **Radio** (`data/radio.json`): in every vehicle with a radio — cars, CNGs, bikes, buses,
  boats, helicopters and planes (not rickshaws, bicycles or the rowing nouka; `noRadio` lists types or
  styles): ব্রেকিং এফএম ৯৯.৯ (real songs from `audio/radio/`), ঢাকা বিটস ১০১.৫ (pop), নদী এফএম ৯২.০
  (folk), নিয়ন নাইট ৮৮.৮ (synthwave). A station plays real song files when it lists `songs`
  (`folder` + file, title, credit) or `tracks` (asset ids); otherwise its music is generated in code.
  Songs stream (`src/features/radio/songs.js`, not decoded whole), fade in/out (`fadeSeconds`),
  continue from the same spot on the next ride, and the banner shows "station — song · credit ⏭";
  tapping it skips the song. Missing files are skipped; if none plays, the code music takes over.
  A DJ line slides in every 22–40 s.
- Volumes: 4 buses (all, effects, music & radio, city sounds) in Settings; the game's sound pauses
  with the game.

## 5. Shoumik
**Medium/High (since Session 4.5 Part B): the real 3D Shoumik** — the owner's Rodin/Mixamo model
(maroon camp-collar shirt, beige trousers, cream loafers, black watch, quiff and full beard),
reduced from 618,812 to 20,000 triangles with a 1024² texture, rigged on the Mixamo skeleton,
32 animation clips, 4.2 MB (`assets/shoumik/shoumik.glb`). His idle is the **signature
arms-crossed pose** (built on Mixamo's breathing idle). Height 1.76 m. Rebuild tools:
`tools/shoumik-pipeline/`.
**Low (and if the file fails to load):** low-poly model made in code from `docs/CHARACTER.md`:
stocky, round face with his photo as a small face texture, black quiff, full beard, black watch
on the left wrist. About 2,000 triangles. Movement numbers in `data/player.json`: walk 1.9, run 4.6, sprint 8.2 m/s, jump
5.4 m/s.

| Outfit id | What | Unlocked |
|---|---|---|
| `casual_maroon` (default) | maroon oversized tee, khaki chinos, white sneakers | yes |
| `panjabi_navy` | navy panjabi, maroon cuffs, white pajama | yes |
| `panjabi_grey` | grey printed panjabi, black-and-white collar | yes |
| `doctor` | white apron, light shirt, stethoscope | yes |
| `polo_black` | black polo, cream-striped collar and sleeves | yes |

Free: `casual_maroon` and `panjabi_navy`. Sold in the clothes shop (Session 5): black polo ৳800,
grey panjabi ৳1,500, doctor's apron ৳2,500. Players who already wore one keep it (save v3).
Note: outfits only change the code-built model (Low); the 3D model on Medium/High has one outfit.

Animations of the code-built model (shared with every pedestrian): idle, arms-crossed idle,
walk, run, jump, fall, punch, melee swing, aim, shoot, enter/exit vehicle, sit, dance, knocked
down, cower, shout, hit, clap. Guns, melee weapons and vehicles that use them arrive in Sessions 3 and 6.

Clips in the real 3D model (Mixamo, owner-supplied): idleCrossed (signature), idle, walk, run,
sprint, jump, fall, land, fallOver, turnLeft/Right, punch, hit, hitWalking, batSwing,
pistolIdle, pistolAim, gunplay, shoot, throw, death, enterCar, exitCar, drive, sit, sitIdle,
dance, dance2, talk, dismiss, wave, victory. Which clip plays for each game action:
`data/player.json → model.glb.actions`. Outfits only change the code-built model for now.

## 5b. People
- **Pedestrians**: lungi, panjabi, shirt-pant, office wear, saree, salwar kameez, hijab,
  hawkers, rickshaw pullers, students, Gen-Z streetwear. Mix and crowd size per district in
  `data/pedestrians.json` (Old Dhaka and Motijheel are the busiest). 16 / 28 / 40 people around
  you on Low / Medium / High. All adults.
- **Behaviour**: walk sidewalks, wait and cross at corners, pause, make way for Shoumik. When
  somebody is hit nearby they run, cower or shout (Bangla speech bubbles). Brave ones fight
  back (3 punches to drop them). 2026-12-03: a car coming at somebody makes them flinch and
  step aside, never lie down; most people Shoumik punches hit back (`behaviour.hitBack`); a
  driver he drags out of a car runs back to his door, pulls Shoumik out if he sits in the stopped
  car, fights him if he stands nearby, or chases on foot and gives up (`behaviour.carOwner`).
  Dead police officers (and every other crowd body) now lie flat on the ground.
- **Hangout spots** (`data/hotspots.json`): TSC (park, 8 dancers), Dhanmondi lakeside,
  Hatirjheel, Gulshan café. Dance mat, boombox, neon posts, Gen-Z dancers in time with the
  beat. Shoumik can join. No sexual content, no romance.
- **Real 3D people (Roadmap 2 S5)**: on Medium / High the 10 / 18 people nearest to Shoumik
  (within 30 / 42 m) are rigged 3D people (Kenney CC0 body + Mixamo animations: idle, walk, run,
  sit, dance ×2, clap, cower, fall down, hit, punch, aim, shoot, drive, shout, tray carrying);
  the rest and everyone on Low are code-built. Same looks as the code crowd (colours and clothing
  kinds of `data/pedestrians.json`, painted per person + added hair / hijab / lungi / saree /
  kameez / panjabi / bags / basket / gun pieces). The model streams in right after the start
  (602 KB, Medium/High). Settings `data/people.json`.
- **Realistic Mixamo people (2026-12-02, +7 on 2026-12-03)**: some of those real people use one of
  the owner's 17 Mixamo characters instead (Remy, The Boss, Brute, worker, SWAT, soldier, wrestler,
  Arissa, Kachujin, Medea, and new: sweater girl, hoodie boy, office woman, doctor in scrubs, tee boy,
  Eve, peasant-dress woman; `assets/people/mixamo/`, 3.2 MB, Medium/High) — chosen per archetype by
  `realBodies` in `data/pedestrians.json` / `police.json` / `army.json`; they play Shoumik's own
  clips. Settings `data/people.json → mixamo`.
- **Citizens + new police (2026-12-04, owner's Drive "3D model" file)**: 14 everyday Dhaka citizens
  (8 men, 6 women, `citizen01–14`) and a police officer (`police_man`; the police woman was removed
  2026-12-05 because her legs broke in every animation). About 80 %
  of the real 3D people are citizens (`data/people.json → mixamo.citizens.share` 0.85 of ordinary
  walkers, picked by sex), every police officer and SWAT member is the new police body
  (`data/police.json`). Hawkers, rickshaw pullers, waiters and soldiers keep their own look
  (`"citizens": false`). More real 3D people (Medium 20, High 30 within 56 / 66 m) and half as many
  code-built people (`data/pedestrians.json` densities ×0.5). They walk to work, wait, sit, flee and
  drive the traffic like the rest of the crowd.
- **Animals (real models, 2026-12-04; first added Roadmap 2 S5)**: 19 real 3D animals from the
  owner's packs (`assets/animals/animals.glb`, 2.2 MB, loaded after the start). Street: stray dogs,
  raccoons and roosters. Herds: cows (Old Dhaka, Jatrabari, fields), horses and ponies (Old Dhaka,
  Mirpur, fields), pigs and elephants (Northern Fields), giraffes, lions and ostriches (Golden
  Desert), tigers and penguins (Coconut Coast). Birds on wires and roofs that fly off: pigeons,
  sparrows, tits, parrots. Seagulls on the lakes, **whales** in the sea. The models have no
  skeleton, so a procedural vertex-shader rig moves them (legs trot, heads graze and look, they lie
  down, wings flap, the whale's tail beats; `src/features/animals/rig.js`). Gunshots / explosions /
  crashes make them run or fly; cars make them jump aside. **Owner request 2026-12-04: animals can
  be killed** (`src/features/animals/combat.js`): every animal is a target (`kind: 'animal'`), guns,
  melee, fire, explosions and Shoumik's own car at speed hurt them; hit = blood spray (Blood On) and
  it runs off dripping blood, dead = falls on its side in a blood pool (birds drop from the sky /
  wire, whales float), the body sinks away after 40 s. Life grows with size (a dog ≈ 1 pistol
  shot, an elephant ≈ 5). Not a crime (no stars); aim lock prefers people. Numbers:
  `data/animals.json → combat`. At
  most 10 / 22 / 32 (Low / Medium / High), one draw call per kind. If the file fails to load, the
  old code-built animals appear instead. Settings `data/animals.json` (per kind: size, speed,
  homes, rig numbers).
- **Trees (real models, 2026-12-04)**: `assets/nature/trees.glb` (2.3 MB) holds 40 kinds from the
  owner's tree packs: 27 summer trees and shrubs (pines, oak, beech, birch, plane, willow, cypress,
  bushes, brambles, dead trees...), a maple, a coconut palm and low-poly oak / sakura / spruce.
  Medium/High: real trees within 70 m (`data/quality.json → realTreeDistance`), the simple
  code-built tree further away; Low: code-built only. City mix and per-district mixes in
  `data/world.json → props.tree.models`; the countryside (fields, desert, coast, beach, mountains,
  oasis) in `data/terrain.json → props`. Packed by `tools/nature-kit/build.mjs`.

## 5c. Vehicles and traffic
| Vehicle | Top speed | Notes |
|---|---|---|
| Rickshaw | 22 km/h | the owner's own 3D rickshaw (painted hood and seat); can be hired (৳20) |
| Bicycle | 31 km/h | BMX or mountain bike |
| CNG | 50 km/h | the owner's own 3D green CNG; can be hired (৳100) |
| Motorbike | 112 km/h | sport bike, leans into corners |
| Sedan | 108 km/h | sedan or muscle car, repainted in many colours |
| Yellow cab | 104 km/h | yellow sedan |
| SUV | 101 km/h | heavy, tough |
| Sports car | 155 km/h | fastest, best grip; 3 shapes |
| Local bus | 61 km/h | city bus or yellow school bus; stops at bus stops |
| Police car | 126 km/h | black-and-white police sedan; no logos |
| Ambulance | 108 km/h | |
| Classic sedan | 112 km/h | two classic shapes; ৳70,000 |
| Retro sports car | 151 km/h | two retro coupes, no brand names; ৳180,000 |
| Pickup / microbus / truck / army truck | | service truck, van, garbage truck (olive for the army) |
| Luxury car / hatchback / police jeep | | two supercars / 80s hatchback / Humvee-style jeep |

**Riders' hands (2026-12-03):** rickshaw, bicycle and motorbike riders (NPCs and Shoumik) hold the
handlebar: `types.<id>.grips` in `data/vehicles.json`, arms solved by `entities/people/reach.js`
(code-built people) and `entities/shoumik/armIk.js` (Mixamo Shoumik, `data/player.json → model.glb.handlebar`).

2026-12-03: every real 3D vehicle is one of the owner's Drive models (`assets/vehicles/`, 4.1 MB,
licences in `assets/CREDITS.md`); the old Quaternius / Kenney cars are gone. They show on
Medium/High (`data/vehicles.json → realModels.useOn`); Low uses code-built bodies. 2026-12-04: the
leguna is gone (owner) and the army tank is the owner's Drive model on every quality (hull + turning
turret, `types.tank.model`). Cars whose colour is baked into their texture are repainted in game
(`src/entities/vehicles/recolor.js`). The MRT Line 6 trains also use a real 3D model on
Medium/High. Gun models are ready for Session 6 (`data/weapons.json`).

- **Driving**: arcade physics made for this game (no physics engine). Handbrake = drift.
  Buildings, poles, trees, lake edges and the low walls along bridges / lakeside roads are solid;
  kerbs are not. Kerb-high steps are driven over, anything taller is a wall. Outside the city cars
  follow the land and lean with it (along and across); highways are level across their width;
  the railway's raised bed is ground (cars drive over level crossings and along the track).
  Parked cars stand by their width just inside the kerb (further in next to water).
- **Damage**: health per vehicle; crashes above 16 km/h cost health; under 50% smoke, under
  20% fire, at 0 it burns for 5 s and explodes (9 m blast).
- **Traffic**: left-hand driving, 2 lanes each way on the main roads (inner 1.7 m and outer
  4.4 m from the centre line). 7 / 12 / 18 AI vehicles around you on Low / Medium / High (more
  near a jam), plus 5 / 8 / 12 parked ones. Junctions alternate north-south and east-west
  traffic every 9 s. Jams: Shahbag (junction 3,10) and Farmgate (junction 8,9).
- **Rides**: a stand (rickshaw + CNG with waiting drivers) at each of the 21 places in
  `data/places.json`. Fares in `data/economy.json`.
- **Owned vehicles**: listed in the save; they appear on the road south of the Shahbag start
  junction (`data/vehicles.json → garage`) until homes exist.
- **Ramps**: Suhrawardy Udyan (2), Sangsad plaza (2), Chandrima Udyan (1) — `data/world.json → ramps`.

Junctions are numbered like the blocks on the map in section 3: junction (col, row) is the
north-west corner of block (col, row).

## 6. Controls
On foot:

| Action | Phone | Computer |
|---|---|---|
| Move | left joystick (appears where you touch) | W A S D / arrows |
| Camera | drag on the right side (while aiming also the **upper half of the left side**; the lower half keeps the joystick) | click the game, then move the mouse (Esc frees it) |
| Sprint | দৌড় | Shift |
| Jump | লাফ | Space |
| Punch / swing / shoot / throw | আঘাত (guns fire at the crosshair; light aim assist near it) | click (after clicking into the game); guns fire at the crosshair |
| Aim (closer, tighter shots; sniper / marksman: look through the scope) | নিশানা (tap on, tap off; only with a gun) | hold the right mouse button |
| Scope zoom step (sniper 4× / 8×) | জুম (only in the scope) | mouse wheel or Z |
| Dance at a hangout spot | ঢোকো | E |
| Get into a vehicle / hire a ride | ঢোকো | E |
| Next weapon | অস্ত্র | Q |
| Open the poster you look at | tap it, or the পোস্টার খুলুন button | F |
| Enter Breaking School / Biology (in the ring) | ঢোকো | E |

In a vehicle (the same buttons, with new labels):

| Action | Phone | Computer |
|---|---|---|
| Steer | left joystick left / right | A / D |
| Accelerate | গ্যাস, or joystick forward | W |
| Brake, then reverse | joystick back | S |
| Handbrake (drift) | ব্রেক | Space |
| Horn | হর্ন | H |
| Get out (brakes first if moving) | নামো | E |
| Radio: next station / off | রেডিও (only while driving) | R |

Anywhere: screenshot = camera button (left, under the gear) or P. Settings can make the touch
buttons small / normal / large and mirror them for left-handed players (buttons left, joystick right).

In a helicopter (Roadmap 2 S9):

| Action | Phone | Computer |
|---|---|---|
| Forward / back | left joystick up / down | W / S |
| Turn | left joystick left / right | A / D |
| Up (climb, take off) | ▲ ওপরে | Space |
| Down (sink, land) | ▼ নিচে | Shift or Ctrl |
| Get out (landed on the ground or a helipad) | নামো | E |
| Lift up to / down from a helipad (yellow ring) | ঢোকো | E |

In a plane (Roadmap 2 S10):

| Action | Phone | Computer |
|---|---|---|
| Throttle up (go faster) | ▲ গতি + | Shift |
| Throttle down (slower; at 0 = brake on the ground) | ▼ গতি − | Ctrl |
| Nose up (pull back: take off, climb) | left joystick DOWN | S |
| Nose down (dive, land) | left joystick UP | W |
| Bank + turn (steer on the ground) | left joystick left / right | A / D |
| Wheel brake | ▼ at zero throttle | Space |
| Get out (stopped on the ground) | নামো | E |

Phones must be in landscape; in portrait a "rotate your phone" screen shows and the game
pauses.

## 7. Language and fonts
- Default language Bangla. All UI text is in `data/strings.json` (`en` + `bn`). HUD numbers use
  Bangla digits when the game is in Bangla (`data/ui.json → hud.digits`).
- Bangla font: Li Ador Noirrit when its licensed file is installed
  (`data/ui.json → fonts.bn.fileInstalled`); until then Hind Siliguri (Google Fonts), then
  the device's Bangla font.
- Settings → ভাষা: বাংলা / English (saved). The 17+ screen has its own switch. Class Mode and the
  jail quiz stay in Bangla whatever the game language is (CLAUDE.md quiz rule).
- Shop signboards are always Bangla (with a small English line on some), like real Dhaka.

## 8. Performance budget
Target: 30+ fps on a mid-range Android (4 GB RAM), landscape, Chrome.

**Roadmap 2 S5 (3D people + animals).** Each real 3D person = 2 draw calls (body + clothes pieces;
High: ×2 with sun shadows) and one small skinned skeleton (32 bones, 17 clips shared); people
beyond 18 m animate every 2nd frame. Medium: ≤ 10 real people, no person shadows; High: ≤ 18 with
shadows; Low: none (nothing downloaded). Animals: ≤ 4 instanced draw calls per kind that is near
(dog, cat, cow, goat, crow, duck), ~20 matrices per animal per frame. Download: +602 KB after the
start on Medium/High. Measured (headless, Shahbag start corner, `tools/people-check.js --only counts`):
Medium 356 → 360 draw calls with 8 real people (triangles about the same: the Kenney body is ~1.6k
triangles, about as many as a code-built person), High 436 → 453 with 14 real people and their
shadows; Low unchanged (157 calls). **Real-phone FPS still to be measured by the owner.**

**Size and start time (G1, 2026-11-21).** All game files ≈ 16 MB (was 26 MB) (models 9.4 MB, meshopt-
compressed). Downloaded before playing: Low ≈ 3.5 MB, Medium ≈ 7.7 MB (+ three.js 0.7 MB from
the CDN). Start → playing at 8 Mbps mobile data (headless test, includes software drawing):
Low 7.5 s, Medium 13 s (before G1: 11.7 s / 20.5 s). Budget from now on: first play under ~15 MB,
whole game 150–250 MB, new areas load when you get near (`data/streaming.json`).
Real trees (Medium, start corner): +16 draw calls, +64k triangles (no tree shadows on Medium).

**Automatic quality (Session 8).** Until the player picks a quality in Settings, the game chooses:
weak devices (≤2 GB RAM, ≤4 CPU cores, or a known slow graphics chip — `data/performance.json`)
start on কম (Low), others on মাঝারি (Medium). While playing, a watchdog measures the real frame
rate every 6 s (after 8 s of warm-up); under 26 fps it steps down one level (High → Medium →
Low) and then lowers the picture resolution on Low in 10 % steps down to 60 %, each time with a
short toast. On Low the sky reflections are refreshed every 75 s instead of 25 s. A lost
graphics context (phone short on memory) shows a "Graphics paused — Reload" screen; the game is
saved first.

| Quality | Sharpness cap | View distance | Notes |
|---|---|---|---|
| কম (low) | 0.8× | 210 m | no balconies, fewer props and wires; tone mapping only (no shadows, no bloom) |
| মাঝারি (medium, default) | 1.25× | 300 m | sun shadows (1024), bloom, colour grade |
| বেশি (high) | 2× | 430 m | soft sun shadows (2048), bloom, colour grade, 4× anti-aliasing |

Roadmap 2 S9 (flying, headless 1100×620, software GL — compare only): Medium 6.3 fps on a helipad and
6.3 flying 110 m high with the view at 523 m (11 of 22 chunks simple), Low 17.9 → 16.5 (view 303 m).
Far chunks are ground + walls only (no props, signs, wires, street furniture); they unload after
landing. **Real-phone FPS while flying still to be measured by the owner.**

Roadmap 2 S1 (street look, headless 915×412, start corner, night): Low 143 → 162 draw calls, 70k → 94k
triangles; Medium 284 → 322 draw calls (shadow pass included), 474k → 560k triangles. Small street
props are merged into ONE mesh per chunk (+ 1 for the bulbs, + 1 for the light pools; scaffolding
and nets are instanced, only on chunks with a site); 2 or 6 real lights on Medium / High.

Session 7 (headless, software rendering, Medium, Shahbag start corner): ~217 draw calls (+10: one
Bangla-sign mesh per chunk), rain adds 1 draw call, the day/night look costs nothing per object
(uniforms on shared materials) plus one small reflection-map refresh every 25 s. Sound runs on the
browser's audio thread. **Real-phone FPS still to be measured by the owner.**

Session 4.5 Part A (headless, software rendering): Shahbag start corner about 89 draw calls on
Low, ~190 on Medium, ~210 on High (shadows draw nearby things a second time). In the software
renderer Medium/High are too slow for the time-based vehicle/poster tests, which pass on Low;
**real-phone FPS on Medium must be checked** — if it is under 30, use কম or tune
`data/quality.json`.

With landmarks and posters (Session 4) the headless test (software rendering, 915×412) shows about
84 draw calls / 64k triangles on Low and ~127 / 122k on Medium at the Shahbag start corner, the
busiest landmark area (Session 3: 57 on Low, ~100 on Medium);
each landmark is ≤3 draw calls and is only drawn within view distance; each visible poster is one.
All landmark geometry together is ~120k triangles but only a few landmarks are in view at once.
With traffic (Session 3) the headless test shows 57 draw calls / 72k triangles on Low and about 100 / 140k
on Medium at Shahbag; all vehicle code together takes about 0.4 ms per frame on a desktop CPU.
Each vehicle is one draw call, all wheels together are one, smoke and fire are two.
With people (Session 2) the headless test showed 54 draw calls / 43k triangles on Low and
96 / 143k on High at the start corner. Before people, measured in the headless test: 30–75 draw calls, 50–190k triangles in view (Old Dhaka is the
heaviest), about 9,700 collision boxes, whole-city layout generated in ~25 ms, a chunk meshed
in ~3 ms on a desktop CPU. Real-phone numbers still need to be measured by the owner.

## 9. Save
`localStorage["breakingCity.save"]`, version 6: cash, player position, outfit, settings (quality,
`qualityAuto` + `resolutionScale` (Session 8, automatic quality), language, blood, sound, volumes, control size, control layout, radio station), `clock` (time of
day), `rewards` (unlocked reward codes), `playSeconds`, `flags.ageOk` (17+ accepted), owned vehicles (`owned.vehicles` = list of `{ type, color }`), owned homes /
weapons / outfits, `health`, `home` (spawn point), `garage`, Lesson Check results per lesson
(`lessons[id] = { attempts, paid: [question ids], earned, best }`), Quiz Class stats (`classes`),
`ammo` (bullets per weapon), `weapon` (in his hand), `armour`, `wanted` (`heat` = the crime count — a chase goes on
after a reload), `jail` (`{ owed, paid }` while in jail), `stats` (kills, policeKilled,
carsDestroyed, longestChase, busted, wasted, shotsFired) and flags. Migrations in
`src/core/save.js`. Unreadable saves are backed up to `breakingCity.save.broken`.
Version 6 (Roadmap 3 C1) adds `city` (the city being played), `unlockedCities`, `cities`
(the parked `player` / `home` / `garage` of the cities Shoumik is not in) and `travel` (C2).

## 9b. Cities (Roadmap 3, C1 — 2026-12-02)
The game has room for **three cities**, one loaded at a time (`data/cities.json`):
**Breaking City** (`breaking`, today's Dhaka, always open), **Shoumik City** (`city2`, সৌমিক সিটি, New York look)
and **White Mountain City** (`city3`, হোয়াইট মাউন্টেন সিটি, London look). Shoumik City is built (C5, 2026-12-09),
White Mountain City too (C6, 2026-12-09). Renaming = change the name in `data/cities.json` only.
- A city can replace any shared data file with its own (`data/cities/<id>/<name>.json`, listed in
  its `files` / `content`), or only change parts of it (`patches`: merged over the shared file); see
  `data/cities/README.md`. Rules, prices, lessons and quizzes are shared.
- Money, weapons, outfits, vehicles owned and lesson progress travel with Shoumik. His home,
  garage and position belong to the city they are in.
- Prices (Taka; Products tab of the Google Sheet, or `data/economy.json`):
  unlock Shoumik City ৳15,000 (`city2`, kind `city`), White Mountain City ৳25,000 (`city3`); one trip:
  plane ৳1,200 (`cityPlane`), train ৳300 (`cityTrain`), ship ৳250 (`cityShip`),
  helicopter ৳3,000 (`cityHeli`), car toll ৳100 (`cityToll`) (kind `fare`). Travel itself comes in C2.
- Test link: `?debug=1&autostart=1&city=<id>` opens any city with the test player; players can
  only use `?city=` for a city they unlocked.

### Travel between cities (Roadmap 3, C2)
- **Counters** (green ring, map icon "Other cities"): airport (✈️ next to the flight ring),
  Kamalapur station platform (🚆), Sadarghat bank (🚢), Gulshan Heliport roof (🚁, take the lift up)
  and a **toll plaza** on the Northern Highway (🚗). On foot: stand in the ring → E. By car: stop
  under the toll plaza → the menu opens (rickshaws and bicycles may not use it).
- **Menu**: one row per other city. Locked → "Unlock ৳…" (paid once, with Taka from classes and
  exams). Unlocked → "Go — fare". Cities not built yet show "Coming soon" (with `?debug=1` they can be
  visited as a test copy of Breaking City). No trips with wanted stars, from jail or during a ride.
- **The trip**: the screen fades, the page reloads into the new city and a travel scene plays
  (plane over clouds, fields, river and desert; helicopter lower down; train through the fields;
  ship on the sea with islands; car: waits at a toll plaza with the barrier down until the city is
  loaded, then drives on). It lasts at least `minSeconds` and keeps going until the new city and
  its after-start files are loaded (`maxWaitSeconds` = 75 s at most), then "Tap to continue".
- **Arriving**: at the new city's counter of the same kind; by car he drives a copy of his car just
  past that city's toll plaza. Settings: `data/travel.json` (a city may have its own copy).


### Shoumik City (City 2, Roadmap 3 C5 — 2026-12-09)
An original New-York-style city (no real names, logos or brands), 14 × 16 blocks like the first
Breaking City, all data in `data/cities/city2/` (it downloads only on the first trip there, ~90 KB).
- **Districts**: Uptown (brick walk-ups with wooden water towers on the roofs), West Side, East Side
  (along the Grand Green Park), Midtown (glass towers, Neon Square), Financial District by the harbour.
  Long straight avenues, no electric poles or tangled wires, cooler night-neon colour grade.
- **Landmarks**: Grand Green Park (with a reservoir), the **Statue of Learning** on its own island in
  Shoumik Harbour (a robed graduate raising a glowing open book; code-built), Neon Square (Gen-Z
  dancers at night), the Skyline Elevated train (5 stations), the Shoumik Railway, Skyline Hotel and
  the Harbour Jazz Kitchen (live band), three helipad towers, the Harbour Ferry.
- **Breaking School** and **Breaking Biology Institution**: same classrooms and Class Mode (Bangla)
  as in Breaking City; the lessons, money (once per lesson) and progress are shared.
- **Streets**: yellow cabs (no company name) are most of the traffic and the hired rides (৳150 to any
  place; no rickshaws or CNGs here), English shop signs, subway entrances on the sidewalks
  (scenery + map icon 🚇), steam rising from street vents and striped stacks. The UI stays Bangla.
- **Posters**: `data/posters.json → cities` ('all' or a list of city ids); today's three posters show
  in every city.
- **Travel**: airport, Central Station, Harbour Ferry Terminal, Financial Heliport tower and a toll
  plaza on the Northern Turnpike (`data/cities.json → arrival`).
- **Homes**: Uptown walk-up ৳15,000, Harbour loft ৳90,000, Park penthouse ৳250,000.
- **Mission spots** (data only, for Roadmap 4): Grand Avenue (race), Grand Green Park (chase on foot),
  Harbour Ferry Terminal (boat chase), Financial Heliport (helicopter pickup) — `missionSpot` in places.

### White Mountain City (City 3, Roadmap 3 C6 — 2026-12-09)
An original London-style city (no real names, logos, crests or brands), 14 × 16 blocks, all data in
`data/cities/city3/` (it downloads only on the first trip there, ~105 KB). Unlock ৳25,000.
- **The Silverbourne**: a wide river across the middle of the city with four road bridges (cars and
  people cross), riverside embankments, a boat dock; it flows on west into the hills and east to the
  sea. The Docklands Reach at the south edge has the ferry pier and the ship counter.
- **Districts**: Westgate (white stucco rows), Market Lanes, Riverside Central, Ledger Hill (glass
  towers), Southbank, Docklands, Brickfields (terraced brick houses). No electric poles, no roof tanks.
- **Landmarks**: the **clock tower** with its long gothic hall by the river (original, code-built,
  glowing clock faces at night; a backdrop only), the **Silverbourne Wheel** (a big observation wheel
  that turns slowly, one turn in 4 minutes), **Lantern Market** (striped stalls, string lights),
  Lantern Circus (Gen-Z dancers at night), Greenwood Park with Swan Lake, Brickfields Common (stunt
  ramp), the Docklands Light Line on pillars, the White Mountain Railway, Riverside Grand Hotel,
  Southbank Music Hall, three helipad towers.
- **Breaking School** and **Breaking Biology Institution**: same classrooms and Class Mode (Bangla).
- **Streets**: red **double-decker buses** and **black cabs** (no company names; cabs are the hired
  rides, ৳150; no rickshaws or CNGs), red **phone boxes**, **UNDERGROUND** entrances (map icon),
  English shop signs. The UI stays Bangla.
- **Weather**: grey overcast sky and frequent **drizzle** (a first visit starts in the rain), grey fog.
  C7: every morning 6:30–8:30 (game time) is dry and clearer (fog 50 % farther), and the drizzle fog
  is a little lighter, so the clock tower and the wheel show well in screenshots.
- **Travel**: airport, Kingsgate Station, Docklands Pier, Docklands Heliport tower and the toll plaza
  on the northern motorway.
- **Homes**: terrace house ৳20,000, stucco mews ৳120,000, Docklands penthouse ৳280,000.
- **Mission spots** (data only, for Roadmap 4): North Embankment (race), Silverbourne (boat chase),
  Lantern Market (chase on foot), Docklands Heliport (helicopter pickup).

### Polish + release (Roadmap 3 C7 — 2026-12-09)
- **A map per city**: the minimap and the full map show only the city you are in — its streets,
  land, places and names. The full map's title names the city ("সৌমিক সিটি — ম্যাপ").
- **Different trips**: the travel screen shows one of six journeys, never the same twice in a row:
  fields at dawn, desert at noon, a sea coast at sunset, snowy mountains by day, a river at dusk,
  city lights at night (stars, lit windows, lit train / plane windows). From `data/travel.json`.
- **"New city unlocked!"**: unlocking a city plays an 8-second celebration once: Bangla title, the
  city's name, an animated postcard of its skyline and landmarks, confetti and a fanfare. Skip
  button; the game keeps running. `?celebrate=city2` (or `city3`) replays it for screen recordings.
- **Posters per city from the Google Sheet**: a "Posters" tab with a `cities` column (`all` or
  `city2, city3`…), see `docs/CONTENT_GUIDE.md → 2a`.
- **Performance**: every city measured on Low / Medium / High at the start and three busy spots
  (`tools/c7-check.js`); Shoumik City and White Mountain City draw fewer calls than Breaking City.

## 10. Content
- Lessons: `data/lessons.json`, loaded and validated by the Content Service. One test lesson
  (`bio-bone-cartilage-01`, 3 Bangla questions). Google Sheet adapter is written and tested
  but switched off (`source.type: "local"`).
- Hangout spots: `data/hotspots.json`, also loaded and validated by the Content Service.
- Places (ride destinations + landmark plots): `data/places.json`, loaded at boot.
- Posters: `data/posters.json` through the Content Service (local now, Google Sheet later).
- Everything else that is tunable: `data/*.json` (each file starts with a `_comment`).

## 10b. Class Mode (Session 5)
At the pink ring of **Breaking School** (Shahbag) or **Breaking Biology Institution** (Dhanmondi):
ঢোকো → a full-screen panel, always in Bangla with Bangla digits and the Bangla font; the game pauses.

| Choice | What happens |
|---|---|
| লেসন চেক | Lessons of that institute grouped by subject · chapter, badge নতুন / আবার চেষ্টা করো / সম্পন্ন. Lesson screen: reward, earned so far, **ইউটিউবে দেখো** (opens YouTube outside the game), চেক শুরু করো: 3 random questions, options shuffled (ক খ গ ঘ), 30 s each, instant সঠিক!/ভুল! with the right answer and explanation. ৳150 per right answer, each question pays once per player; 2 tries per lesson (a try counts when it starts). |
| কুইজ ক্লাস | Practice rounds of up to 10 questions from all that institute's lessons: ৳50 per right answer, ৳200 every 5 in a row, ৳300 for the first round of the day (`data/economy.json → quizClass`, optional daily cap). |
| ভর্তি হও | Opens `data/links.json → enrollBreakingSchool / enrollBreakingBiology` (empty now → "coming soon"). |

Today: one lesson (Breaking Biology, bone and cartilage, 3 questions); Breaking School has none
yet and says so. Hidden check: add `?admin=1` to the address → red **অ্যাডমিন** button → lesson /
question counts per institute, content sources, skipped rows with reasons.

## 10c. Shops and homes (Session 5)
Glowing rings with a floating name sign on sidewalk corners, coloured dots on the minimap
(edge dots point the way). Stand in a ring, press ঢোকো. Places: `data/shops.json`; prices:
`data/economy.json → prices`.

| Shop | Where (junction) | Sells |
|---|---|---|
| গুলশান কার শোরুম | Gulshan (9,1) | yellow cab ৳30,000 · sedan ৳40,000 · SUV ৳65,000 · sports car ৳1,50,000 |
| বাইক ও সাইকেলের দোকান | Karwan Bazar side (7,10) | bicycle ৳2,500 · motorbike ৳18,000 |
| প্রপার্টি অফিস | Motijheel (11,10) | Old Dhaka mess ৳12,000 · Dhanmondi flat ৳60,000 · Gulshan house ৳2,00,000 |
| গলির অস্ত্রের দোকান | Old Dhaka (6,14) | cricket bat ৳1,200 · machete ৳2,500 · pistol ৳5,000 … sniper ৳50,000 (7 guns) · molotov ×3 ৳3,000 · body armour ৳2,000 · ammo boxes ৳600–2,500 |
| পোশাকের দোকান | Nilkhet side (2,10) | the 3 locked outfits |
| চায়ের দোকান ×3 | TSC (4,10), Dhanmondi lake (1,6), Old Dhaka (8,14) | tea ৳10 (+15 health), tea + biscuit ৳15 (+25) |
| ফুচকার দোকান ×3 | Shahbag start (3,10), Dhanmondi (4,7), Motijheel (10,9) | fuchka ৳50 (+45), chotpoti ৳40 (+35) |

Bought vehicles appear at the garage of your home (or south of the Shahbag start corner when you
have none). A bought home gets a white ring: ঢোকো there = sleep (full health, game saved) and it
becomes your home (spawn point if the saved spot is unusable, garage for your vehicles). With
several homes, choose with "এখানে থাকো" in the property office or by sleeping there. Food is
refused at full health so you never pay for nothing.

## 10d. Weapons (Session 6)
All numbers in `data/weapons.json` (prices in `data/economy.json → prices.weapons`). Q / অস্ত্র
switches between the weapons he owns; the badge next to the minimap shows the weapon and bullets.

| Weapon | Kind | Damage | Notes |
|---|---|---|---|
| ঘুষি fists | melee | knock-down | always there; only kills someone already lying down |
| ক্রিকেট ব্যাট cricket bat | melee | 45 | knocks people down, dents cars |
| রামদা machete | melee | 75 | |
| পিস্তল pistol / রিভলভার revolver | gun | 34 / 70 | one shot per tap |
| এসএমজি SMG / রাইফেল assault rifle | gun | 22 / 38 | automatic while held |
| কাটা শটগান sawed-off / শটগান shotgun | gun | 8–9 pellets × 20–22 | short range |
| স্নাইপার sniper | gun | 160 | long range |
| মলোটভ molotov | throw | fire 45/s for 7 s | sets cars alight; 3 bottles per purchase |

- People have 100 life (police 120, the black-uniform unit 180, `data/combat.json`). Dead people lie
  in a spreading blood pool for 35 s. Running someone over faster than ~50 km/h kills.
- **Crosshair aiming (2026-12-03, phones and computers)**: with a gun in hand a crosshair sits in
  the middle of the screen and the view moves to the right of Shoumik. Bullets go where it points —
  people, police, the helicopter, vehicles, walls, the ground: anything. The crosshair's four ticks
  open up while running and shooting (spread) and close again; it turns red over an enemy.
  Aim (নিশানা / right mouse): closer over-the-shoulder view, a little zoom, tighter spread, less
  recoil. Sniper (4× / 8×) and marksman rifle (3×) look through a **scope** (first-person, black
  ring, জুম = next zoom step); looking is slower when zoomed in. Every shot kicks the view up a
  little (recoil, per weapon). Phones get light **aim assist**: a target within a few degrees of the
  crosshair and in clear view is hit (red ring), and the look speed slows a little on it. All numbers
  in `data/weapons.json → aim` and `data/camera.json → aim`; `aim.touchMode: "lockOn"` brings back
  the old phone lock-on. Test: `node tools/aim-check.js --three <three dir> --out shots`.
- **Everybody can be killed (2026-12-04, owner)**: not only street people and police — hotel,
  club, bar and café people (waiter, bartender, receptionist, diners, dancers, the band), people in
  rooms (shopkeepers, cashier, teacher, Police HQ officers, apartment guard and resident) and the
  hotspot dancers. Same life as a pedestrian (`data/combat.json → people.life`, officers
  `policeLife`); shot / punched / burnt they get hurt, at 0 they fall and lie still in a blood pool,
  the others duck (`data/interiors.json → scareSeconds` in rooms). A kill is a murder (wanted stars)
  like on the street. Bodies stay until the room / venue is unloaded; a dead waiter stops serving.
  Passengers too (bus, MRT, train, launch, plane — `src/entities/transit/passengers.js`): a bullet
  at a passenger goes through the bus window, the dead stay slumped in their seat (they don't get
  off; taking that seat clears the body), and an exploding bus kills everyone inside. Blasts
  (grenades, exploding vehicles) kill people within `people.explosionKillShare` of the radius in
  venues, rooms and vehicles as on the street.
  Code: `src/entities/people/shootable.js` (used by hotels, interiors, hotspots, transit passengers).
- **Phone aiming split (2026-12-04, owner)**: while aiming (নিশানা on) the left side splits — the
  lower part is still the joystick, the upper part turns the aim (`data/controls.json →
  touch.aimLookTop`, 0.5 = upper half), so the right thumb stays on আঘাত.
- Bullets stop at walls; vehicles take damage and explode; the guns are real 3D models in his hand
  (code-built bat, machete and bottle).
- Settings → রক্ত (Blood) চালু / বন্ধ switches all blood off (pools and spray).

## 10e. Wanted stars and police (Session 6)
**Owner rule (2026-12-04): stars come from the NUMBER of crimes.** Every crime counts once
(`data/economy.json → wanted.crimes`, 1 each: punching or shooting someone, hitting someone with a
vehicle, carjacking, shots fired (at most once every 3 s), murder, molotov, explosion, destroying a
vehicle, attacking / killing police, destroying / stealing a police vehicle, stealing a helicopter or a
plane, arson). **10 crimes = ★, 20 = ★★, 30 = ★★★, 40 = ★★★★, 50 = ★★★★★** (`wanted.starAt`).
Kept as special rules: entering the cantonment without a pass = 10 (★ at once), attacking the army =
50 (★★★★★ at once, section 10j), attacking an officer inside Police HQ = 10 (★ at once + the HQ fight,
section 11). When no police unit has seen him for 14 s the stars blink and one star fades (the count
drops back to the start of the star below). Save v8 turned old saved heat into the same stars.

| Stars | Police (`data/police.json → levels`) |
|---|---|
| ★ | 2 officers on foot with batons — they run up and arrest him |
| ★★ | 4 officers with pistols |
| ★★★ | + 2 police pickups that chase and ram; the crew jumps out when he is on foot |
| ★★★★ | + the black-uniform unit with rifles, black pickups, road blocks ahead of him while he drives |
| ★★★★★ | everything; the **helicopter** (spotlight + gunner, can be shot down) comes only after **50 more crimes** at 5 stars (`wanted.helicopterAfter`) — not with the 5th star |

Counts are scaled by quality (`data/quality.json → police`: Low 0.6, Medium 0.85, High 1).
No real police names, crests or logos.

**BUSTED** (an officer holds him for 1.3 s while he is slow on foot, or his vehicle has stopped):
bail = ৳1,000 × stars. Enough cash → pay and walk out at Police HQ. Not enough → **jail**: his cash
goes towards the bail and he answers Lesson Check questions (Bangla, Bangla digits, 30 s each);
every right answer pays ৳250 of the bail (progress bar) until he walks out. Jail is saved.
**WASTED** (health 0): he wakes up at Dhaka Medical College, pays 10 % of his cash and loses his
weapons (`data/economy.json → wasted`).

## 10f. Profile card, reward codes, screenshots, 17+ (Session 7)
- **Profile card** (tap the HUD portrait): portrait, শৌমিক কুমার / Shoumik Kumar, Sir Salimullah
  Medical College, Ex-Notre Dame College (`data/profile.json`, more lines can be added), and stats:
  cash, lessons done, Taka from Lesson Check and Quiz Class, time played, vehicles, homes, kills,
  police, vehicles destroyed, longest chase, busted, wasted, shots fired.
- **Reward codes** (`data/rewards.json`, Content Service → Google Sheet later): a code unlocks after
  N lessons (a lesson counts once one of its questions was answered right). A toast + chime when
  unlocked; the code shows in the profile card with Copy (and an optional ↗ link). Locked ones
  show how many lessons are still needed. **The three codes in the file are samples.**
- **Screenshot**: camera button / P → the game view (no buttons) with a BREAKING CITY watermark and
  "Breaking School • Breaking Biology" → Save (download) or Share (phone share sheet, for
  Facebook / Instagram / TikTok).
- **17+ screen** on the first launch: what is in the game, "17 or older — play" / "under 17"
  (friendly no + links to lessons from `data/links.json` when filled). The game is paused behind
  it; it is saved and not asked again (even after a reset).

## 10g. Hotels, waiter and food (Roadmap 2, Session 4)
- **Where**: Breaking Hotel block (11,3), Shoumik's Culinary (11,8), Bengali Heritage (11,14),
  all facing north (`data/places.json`, look `data/landmarks.json → types`, builder
  `src/world/landmarks/hotels.js`). Ground floor = a hollow 60 × 48 m room with a door gap.
- **Inside** (`src/features/hotels/`, numbers `data/hotels.json`): lobby + restaurant tables
  (grid `tables.xs × zs`), kitchen door, serving counter; Breaking Hotel also a bar (9 stools,
  bartender) and a dance floor (10 dancers, boombox music). Diners sit at ~40 % of tables (max 16).
  Built only after the stream group `hotel-<id>` (food models) arrived; doors shut until then.
- **Meal**: sit (E) → waiter walks over → menu card (max 4 items, tabs per `cat`) → pay → kitchen
  (`waiter.kitchenSeconds`) → served on the table → each dish eaten in `order.eatSeconds` gives
  its `heal` → E = order more, Jump = stand up (food not yet eaten heals at once).
- **Menu** (`data/menu.json`): 58 items, kind food / drink, heal, icon, 3D `model` parts. Hotel
  menus: Bengali Heritage = Bangladeshi + traditional drinks; Breaking Hotel = fast food, sweets,
  mocktails / soft drinks (bar card: drinks + snacks); Shoumik's Culinary = a mix. Products sheet
  rows (kind food / drink, columns price, heal, active) override the data.
- No alcohol anywhere (mocktails only); all NPCs are adults; dancing is plain party dancing.

## 10t. Things to do in the grown city (Roadmap 3, C4)
- **Live-music restaurants** — Uttara Live Kitchen and Banasree Music Café: built like the hotels
  (same hotel feature, style `live`: a low two-floor building with big glowing music notes and a
  rooftop with string lights). Inside: tables, waiter, menu, 3D food, eating heals — plus a **stage**
  against the right wall (`data/hotels.json → stage`) where a code-built band of four plays (singer,
  guitar, keys, drums; poses `sing / guitar / keys / drums`), a dance floor with dancers in front of
  it (ঢোকো / E = dance). The music is made in code (`data/audio.json → band.songs`: pop, folk; no
  files, royalty-free), loud inside, quiet outside.
- **Night lounge** — Baridhara Night Lounge (style `lounge`, purple neon): tables + a bar (9 stools,
  mocktails / soft drinks only) + a dance floor with dancers and boombox music, like Breaking Hotel.
- **Hangout plazas** — Mirpur 10 Hangout, Baridhara Lakeside Hangout: colourful paving, a neon
  gateway with the name, a small stage with speakers and a light truss, a graffiti wall (shapes, no
  words), food stalls, benches, string lights; 10 Gen-Z dancers (`data/hotspots.json`) in the middle
  — stand with them and press ঢোকো / E to dance. All adults, plain party dancing.
- **Mosques** — Mirpur Mosque, Jatrabari Mosque: white prayer hall with pointed arches, a green
  dome, two minarets, a walled courtyard with a pool. **Scenery only**: no inside, no text or
  symbols on the building, no sounds, nothing to press, no crimes or police scenes inside, never
  damaged (ROADMAP-3 rule). Only the place name stands on a small board by the gate.
- **Class buildings** — Breaking Biology Uttara Campus, Breaking School Banasree Campus (the campus
  building) and Breaking Coaching Centre Jatrabari (the same building, smaller, gold and green).
  A door leads into a classroom; sitting at a desk opens Class Mode for the place's institute
  (`data/places.json → institute`): the same lessons, Lesson Check money rules (once per lesson
  per player) and Quiz Class as the main campus — all in Bangla.
- New-district places are on the full map (campuses and the coaching centre 🎓, the restaurants
  and the lounge under Hotels, hangouts 🎉, mosques 🏛️ under Sights; `data/mapView.json →
  placePins`), in the hired rickshaw / CNG menu and the GPS; the land around them has poster slots
  (`data/posterSlots.json → countNew`). A coaching centre / campus shows the lessons of its
  institute: Breaking School has no lessons in `data/lessons.json` yet, so its rooms say so.

## 10h. Riding buses, the MRT and trains (Roadmap 2, Session 6)
- **Bus**: stand at a bus-stop shelter (`world.roads.busStops`, 162 stops, named after the nearest
  place) → a local bus drives up → E at the front door, ৳20 → sit inside; it stops at every stop
  on its line. **MRT**: stairs under a station → E → platform → E when the train stands there,
  ৳40. **Railway**: Kamalapur Railway Station (east edge beyond Jatrabari, umbrella roof) → Coconut Coast →
  Sobujpur (northern fields), walkable platforms, one train (engine + 3 coaches), ৳60.
- Get off: নামো / E / Jump = next stop; big map (M) → tap a stop → "এখানে নামবো" = the GPS shows it
  and the ride ends there; ⏩ = jump to just before the next stop. HUD: next stop in Bangla, then
  English. View: inside the cabin or behind the vehicle (🎥 / C).
- Passengers (adult Dhaka crowd) sit / stand inside and get off / on at stops; real 3D on
  Medium/High near Shoumik, code-built on Low; 5/8/11 per bus, 4/7/10 per train car, in 1/2/3
  vehicles (Low/Medium/High). Wanted stars do not fade while riding; from 2 stars the police stop
  the bus and push him out.
- Numbers: `data/transit.json`, fares `data/economy.json → fares` (Products tab kind `fare`),
  railway line `data/landmarks.json → railways`.

## 10i. Boats and the river launch (Roadmap 2, Session 7)
- **Ghats** (⚓ on the map): Hatirjheel, Gulshan Lake, Dhanmondi Lake, the Buriganga (Old Dhaka)
  and Coconut Beach. A wooden jetty with boats moored in a row. Free country boats (নৌকা) wait at
  every ghat; boats you own wait at whichever ghat you walk to.
- **Drive**: stand near a boat → E → at the helm. Stick / W-S throttle and reverse, A-D rudder,
  Jump brake, H horn. Boats stay on open water (lakes, the river, the sea) and bounce off the bank;
  waves rock them, foam trails behind. E near a bank or jetty = step onto dry land.
- **Boats**: country boat (slow, free), speedboat ৳60,000 (blue) / ৳75,000 (green), yacht
  ৳250,000 — Hatirjheel Boat Club (🚤 shop). Models: Kenney Watercraft Kit (CC0), code-built on
  first start until the file arrives.
- **Buriganga launch** (⛴️): Babubazar → Sadarghat → Sea Mouth Ghat. At a ghat on the bank E →
  wait on the pontoon → the launch comes alongside → E, ৳50 → sit on deck with passengers; get off
  at the next ghat or pick one on the map (like the MRT).
- Numbers: `data/boats.json` (types, physics, docks, ferry), prices `data/economy.json → prices.boats`,
  `fares.launch` (Products tab: kind `boats` / `fare`).

## 10j. Cantonment and army (Roadmap 2, Session 8)
- **Where**: Dhaka Cantonment (ঢাকা সেনানিবাস), a flat walled square of 280 m in the Northern Paddy
  Fields west of the Northern Highway (`data/terrain.json → pads`; Cantonment Road from the highway
  to the gate). Shown on the map (🪖) and named on the HUD when he walks in. Built in code only when
  he comes within ~560 m (`data/streaming.json → areas → cantonment`): nothing is downloaded.
- **Inside**: boundary wall with posts and a green band, the main gate (pillars, a name board in
  Bangla + English, a red-white barrier that lifts for vehicles), a guard post and sentry box,
  three watchtowers, three barracks, an office block, the officers' mess, a parade ground with a
  saluting dais and a flag pole with a plain green pennant, a vehicle yard with a shed, roads,
  trees and lamps that glow at night. Plain olive colours only — no real army insignia or crests.
- **Army**: soldiers (3D people in olive uniforms with rifles; code-built on Low) guard the gate,
  stand inside and patrol. Trucks (the army truck) and tanks are parked in the yard; one truck
  drives round the ring road and one tank round the parade ground. Tanks are the owner's Drive tank
  model (2026-12-04; hull + a separate turret that turns towards the target, `src/entities/vehicles/realTurret.js`;
  the code-built tank is only a fallback if the file fails); Shoumik cannot get into a tank.
- **Visitor pass**: on foot at the guard-post window, E → ৳500 → 5 minutes inside without trouble.
- **Rules**: near the gate / wall without a pass the guards shout a warning; inside for 3.5 s =
  **1 star** (trespassArmy) and the nearest guards come to arrest him (BUSTED as usual). Attacking
  a soldier or an army vehicle (bullets, melee, grenades, running over) = **5 stars** (attackArmy)
  and the army alert: every soldier shoots, extra soldiers come on foot, army trucks chase (their
  crew jumps out), tanks chase him (through the gate, along city roads), stop ~30 m away and fire
  shells that explode like a grenade. The police 5-star response comes too. Riding or driving
  never clears stars. Busted / wasted work as before; after them the army stands down (soldiers
  walk back to their posts, tanks drive home).
- **Counts** (`data/army.json → quality`): Low 3 soldiers, 1 tank (alert: +2 soldiers, 1 truck,
  1 tank); Medium 5 soldiers, 2 tanks, 3 trucks; High 8 soldiers, 3 tanks, 4 trucks.
- Numbers: `data/army.json` (base layout, routes, posts, rules, soldier, truck, tank), crimes
  `data/economy.json → wanted.crimes` (trespassArmy 10 = 1 star, attackArmy 50 = 5 stars; crime counts since 2026-12-04), the tank type
  `data/vehicles.json → types.tank`, strings `army.*`.

## 10k. Jolt Physics extras (2026-12-01)
On Medium and High, a few seconds after the start, the game downloads Jolt Physics (about 0.9 MB)
and every explosion (grenades, the grenade launcher, cars blowing up, tank shells) also:
- throws chunks of burnt metal, concrete and glass that bounce off the ground and walls and
  vanish after ~8 s (12 per blast on Medium, 22 on High);
- sends the exploding vehicle flying and tumbling; it lies where it lands (on its roof or side,
  too) until something pushes it;
- people the blast knocks down or kills near the camera become **real ragdolls** (at most 3 flying
  at once): the body flies, arms and legs flop, knees and elbows only bend the
  natural way, and it lands sprawled on the ground. A survivor gets up later (where the body lies);
  others just fall over with the normal animation.
On Low (and if Jolt cannot load) explosions look exactly as before. Driving, walking and
collisions do not use Jolt. Numbers: `data/physics.json`.

## 10l. Hit by a car (2026-12-01)
- **Medium / High, near the camera**: the person becomes a real ragdoll (Jolt) thrown by the car —
  the car sweeps the legs, so a slow car (below ~25 km/h) shoves him over and a fast one throws him
  up and over (or sideways when hit off-centre); limbs flop and settle on the ground. At most 3
  ragdolls move at once; a new hit freezes the oldest one in its pose.
- **Everyone else (Low, far away, before Jolt has loaded)**: a fall picked by the car's speed —
  stumble (slow), knocked back, flip over (fast) — while the body flies a physics arc, bounces and
  slides to a stop (walls stop it too).
- Survivors stay down a few seconds and **get up** (get-up animation; 3D people blend from the
  ragdoll pose into it) where the body came to rest, then run. People hit at 50 km/h or more die;
  the body lies for ~9 s, then fades out (3D) or sinks into the road (code-built). The blood pool
  appears where the body stops.
- A heavier thump sound (louder the faster the car) and, when it is Shoumik's car, a camera shake
  that grows with the speed.
- Numbers: `data/pedestrians.json → behaviour.vehicles.impact`, `data/physics.json →
  ragdoll.vehicleHit / max`, `data/combat.json → people.vehicleDeadSeconds / fadeSeconds`,
  `data/camera.json → shake`, `data/audio.json → sounds.carHit`.
- **Running people over (owner request 2026-12-04)**: the vehicle **Shoumik** drives kills anyone it
  hits at any real speed (≥ 3.2 m/s ≈ 12 km/h; other drivers still need 50 km/h), and people do NOT
  jump out of his way (they still dodge AI cars). Driving over someone lying on the road (knocked
  down, getting up or dead) crushes him. Police officers and soldiers die the same way. **Heavy
  bleeding**: blood bursts at the hit, a big pool (plus splashes) where the body stops, a smear
  along the road while it slides, and his tyres leave two red tracks for a few seconds. Bodies lie
  30 s. Blood: Off in Settings hides all of it. Numbers: `data/combat.json → runOver`, code
  `src/entities/effects/gore.js`, `src/features/pedestrians/roadSense.js`.

## 10m. Camera near fade (2026-12-01)
Tree crowns, lamp posts, poles, lamp heads, benches and other street props are not drawn closer
than 0.8 m to the camera and fade in (dithered) up to 1.5 m. Before, a car driving along the kerb
dragged the chase camera straight through them, and for one frame a tree crown or pole cut by the
camera filled the view with a dark block (the "black flicker"). Buildings still push the camera in
as before. Bloom also ignores broken (NaN / too bright) pixels so one cannot become a black block.
`data/graphics.json → nearFade`; test: `tools/camera-check.js`; `?debug=1&camdebug=1` shows the
closest mesh in front of the camera every frame (`?camprops=0` turns the fade off to compare).

## 10n. Helicopters and helipad towers (Roadmap 2, Session 9)
- **Towers** (`data/places.json`, landmark type `heliTower`): Banani Sky Tower (block 9,1), Gulshan
  Heliport Tower (12,3, next to Breaking Hotel), Hatirjheel Sky Tower (12,8, next to Shoumik's
  Culinary), Motijheel Trade Tower (10,11, near Shapla Chattar). 24 floors (84 m) of two-tone glass
  with fins, neon floor lines, the name on top, a lobby with a canopy; on the roof a parapet, the
  lift room, red beacons and two pads (dark disc, glowing yellow ring, white H, green edge lights —
  brighter at night). On the map (🚁, group "Helipads"; "show the way" works).
- **Lift**: the yellow ring in front of the lobby → E → short fade → on the roof; the ring by the
  roof lift room takes him down. On the roof he walks freely but cannot fall off.
- **Helicopters** (the owner's UH-1N model repainted, no markings; code-built until it loads): Skybird
  (white), Executive (navy, fastest), Orange Rescue (toughest). The police helicopter is the owner's
  Apache model in dark police blue (weapon pods removed). Both are a temporary licence exception
  (assets/CREDITS.md). A resident's helicopter waits on pad 1 of every tower near
  him — taking it = crime "stealHelicopter" (1 crime). Bought ones (shop **Banani Sky
  Helicopters**, Products tab kind `helicopters`) wait on pad 2 of the tower he goes up; any number
  can be owned. A helicopter left on a street stays there until he is far away.
- **Flying**: the rotor spins up (~2 s) before it lifts; then stick forward / back, turn, ▲ climb,
  ▼ sink, gentle hover bob, tilts into the move and the turn, max ~120 km/h (Executive ~150),
  ceiling 260 m above the ground. Buildings have their real height: flying into one stops the
  helicopter, bounces it back and costs health (a hard landing too). Smoke below 35 % health; at 0
  it burns for a few seconds and explodes (he is thrown out first). It can be shot. Get out when
  landed on the ground, a helipad roof or (2026-12-04) **the flat roof of any ordinary city
  building**: he steps out onto the roof (can walk on it, cannot fall off); E on that roof away from
  the helicopter = "take the stairs down" (fade, he is on the street next to the building).
  Landmark roofs (except helipads and the villa) are not landable.
- **Far view**: from 25 m to 90 m above the ground the camera pulls back (up to 1.8×) and the view
  distance grows (Low ×1.45 → 305 m, Medium ×1.75 → 525 m, High ×2 → 860 m); city chunks beyond the
  normal view are drawn simple (ground + walls only) and get full detail when he comes near again.
  Back to normal after landing.
- **Police**: at 5 stars the police helicopter flies 14 m above him and keeps up (40 m/s).
- Settings: `data/helicopters.json`, `data/landmarks.json → types.heliTower`, `data/camera.json →
  flying`; prices `data/economy.json → prices.helicopters`.

## 10o. Airport, planes and passenger flights (Roadmap 2, Session 10)
- **Breaking City International Airport** (`data/airport.json → airport`, pad `airport` in
  `data/terrain.json`, junctions col 8.3–14.6, row −10.9 to −6.7 since C3: north of Uttara, between the
  city's north edge and the railway). Built in code only when Shoumik comes within ~760 m (streaming area `airport`), so the
  first play stays small. Runway 09/27 (544 × 30 m: piano keys, numbers, centreline, touchdown bars,
  edge lights every 30 m, green threshold / red end lights, approach light bars — all glow brighter at
  night), a taxiway with three links and blue edge lights, the apron (stand lines, a painted helipad,
  floodlight masts), three vaulted hangars with open doors, the glass terminal (canopy, neon roof line,
  "ব্রেকিং সিটি আন্তর্জাতিক বিমানবন্দর / BREAKING CITY INTERNATIONAL AIRPORT" on the roof and the canopy),
  the control tower, forecourt, car park, road, a windsock, a fence with the gate on the west side
  (name board). No real airport or airline logos. On the map (✈️, group "Airports"; GPS works).
- **Sonali Town airstrip** (`data/airport.json → town`, pad `town`, col −7.6 to −2.4, row −5 to −2.6:
  the Golden Sand Desert at the foot of the hills): a 464 m strip with lights, an apron, the airstrip
  shed with its name board, a street of colourful houses and shops, a blue water tank, a windsock.
  Sonali Town Road comes from the city's north-west corner. Also built only when near.
- **Planes** (code-built, no logos; a CC0 GLB can replace them later — none could be downloaded):
  Sparrow (white high-wing light plane, ~220 km/h), Falcon (blue sport plane, ~330 km/h), Trainer
  (yellow, the residents' third plane). Residents wait in front of the hangars (and one on the Sonali
  Town apron) — taking one = crime `stealPlane` (1 crime). Bought ones (shop **Breaking Air Planes**
  by the hangars, Products tab kind `planes`) wait on the owned spot by the hangars (or on the Sonali
  Town apron when that is nearer); any number can be owned.
- **Flying** (arcade, `data/planes.json`): throttle up and roll down the runway; past take-off speed
  pull back to lift off; the nose sets the climb, banking turns, the nose levels by itself (low over the
  ground with the throttle back it settles into a gentle sink: let go to land); below the
  stall speed the plane sinks and the nose drops (HUD: "⚠ স্টল"). Touch down gently on the runway or
  flat ground (a hard sink or a steep bank costs health), throttle off + brake, then get out. Hitting
  buildings, hangars, the fence or a hill = crash damage; at 0 it burns and explodes. Spinning
  propeller (blur disc at speed), wheels, navigation lights, beacon. HUD: name, km/h, height, throttle,
  health. Shoumik is hidden inside the small cockpit.
- **Far view**: like the helicopters, flying high pulls the camera back and grows the view (Low ×1.5,
  Medium ×1.8, High ×2.1); far chunks are simple, and while high only the nearest 55 / 65 / 75 % of the
  normal view gets full detail (planes are fast: less rebuilding); the chunks the plane flies into are
  built first (3 s ahead).
- **Passenger flight** (`data/airport.json → flights`): the blue ring in front of the terminal (or the
  Sonali Town shed) → E → fare ৳১,২০০ (`data/economy.json → fares.plane`, Products kind `fare`, id
  `plane`) → sitting in the airliner (white, teal tail, no logo) with other passengers (6 / 12 / 18 by
  quality) → taxi, take-off, a sightseeing loop over Breaking City at 170 m, approach, landing, taxi
  to the gate → E / নামো = get off in front of the terminal. Ride HUD Bangla first ("পরের স্টপ:
  সোনালি টাউন এয়ারস্ট্রিপ"), inside / outside view (🎥 / C), ⏩ = straight to the gate. Wanted stars
  do not fade on board.
- **Helicopters** can land anywhere on the airport apron (and on the painted helipad); all airport and
  town buildings, the fence and the windsock are solid for helicopters and planes.
## 10p. Shoumik Villa — home, rest, sleep, YouTube TV (2026-12-01)
- **Where**: block 2,7 in Dhanmondi between the two arms of Dhanmondi Lake (place `shoumik-villa`,
  landmark type `shoumikVilla`, gate facing north). Free — it is always his.
- **Outside** (2026-12-04: now a big **8-floor** building, ~28 m): cream tower with white floor
  bands, balcony, lit windows, garden (lamps, flowers, bushes, gazebo, parking), boundary wall + gate,
  Breaking School logo plate and name plate at the gate.
- **Roof helipad + lift (2026-12-04)**: the steel **lift door** on the right side of the house (blue
  light, ring on the ground) → E → on the roof. Two H pads: pad 1 = his **Army Attack Helicopter**
  (the same real Apache model as the police helicopter, painted olive, no markings — code-built only
  until the file loads; flying it is no crime; faster and 900 health); pad 2 =
  where a helicopter he bought waits. The lift house on the roof takes him down. If the attack
  helicopter is destroyed or left far away it is back the next time he comes home.
  **Camera (2026-12-04, owner)**: its own "gunship" view (`data/camera.json → gunship`): further back
  and higher so the whole helicopter (rotor and tail) is on screen, and tilted up by `lookUp` so the
  helicopter sits in the lower part of the screen and the yellow crosshair in the middle is AHEAD of it
  (shows what the rockets will hit, not the cockpit). Drag down to aim lower; the helicopter stays in view.
  **Hold Attack while flying it = rockets** from the wing pods towards the middle of the screen
  (crosshair; the touch Attack button shows in it).
- **Garage + tank (2026-12-04)**: a garage in the right of the yard opens to a wide **side gate** in
  the boundary wall. His **tank** waits inside (appears when he is within 220 m; left somewhere or
  destroyed → back in the garage once he has been 500 m away). Get in like any vehicle (no crime).
  The turret turns to where the camera looks (drag to look around); **Attack = shell** (2.2 s
  reload). Shells and rockets explode like grenades, set buildings alight and count as the crime
  "explosion".
- **Inside** (ground floor): living + dining, bedroom, study. Upstairs is not enterable yet.
- **Walking in** clears all wanted stars ("Safe at home — the police lost you!").
- **Sofa / bed**: E to sit; +4 health per second while sitting; bar: Watch TV · Sleep (bed) · Stand up.
- **Sleep**: clock +8 h, full health, stars cleared, saved; `save.data.home` = beside the bed, so a
  restart without a usable saved spot starts here (a bought home's "Live here" changes it back).
- **TV**: camera in front of the TV, the app over the picture (or full screen). Tabs from
  `data/villa.json → tv.rows` (uploads of a channel, the channel's **Shorts**, **Popular Shorts** in
  Bangladesh, a playlist, trending + YouTube categories), YouTube's own player (youtube-nocookie.com).
  **No search** and no pasted links (owner 2026-12-02). Shorts tabs show tall cards; while a Short plays
  ▲ / ▼ (or the arrow keys) flip to the previous / next Short. Off = Breaking School logo.
  Game sound ducks to 12 % while watching. No money for watching.
- **Quota**: lists 1 unit (cached 3 h); Popular Shorts is the game's own fixed search (short videos,
  last 7 days, Bangladesh, safe search strict) = 100 units, cached 24 h per phone and only loaded when
  its tab is opened (~100 players a day can open it on the free quota); out of quota → "this tab is
  resting" message, the other tabs keep working.
- Settings: `data/villa.json` (seats, TVs, heal, sleep hours, safe house, TV rows / key / limits,
  `arsenal` = tank + attack helicopter weapons), colours `data/landmarks.json → types.shoumikVilla`,
  sizes `VILLA_TOWER / VILLA_ROOF / VILLA_GARAGE` in `src/world/landmarks/villa.js`, the attack
  helicopter `data/helicopters.json → types.apache, villa`, strings `villa.*`, `tv.*`, `arsenal.*`.

## 10u. Buildings on fire (owner request 2026-12-04)
- What sets an **ordinary city building** alight: a grenade, launcher shell, tank shell, attack
  helicopter rocket or exploding car next to its wall; a molotov breaking next to it; or about
  **25 bullets** into its walls (it starts smoking after 10).
- The fire grows for ~18 s (flames out of more and more windows and the roof), burns 2.5 minutes
  with a tall black smoke column, can jump to a building next door, then smoulders a minute and goes
  out. The building goes black (soot) and stays black until he is 700 m away. At most 6 burn at once.
- Standing right next to a burning wall hurts. People nearby run away.
- Setting a building alight = crime **arson** (1 crime). Landmarks never burn.
- Numbers: `data/fire.json`; code `src/features/buildingFire/`; `BC.fires` in the console.

## 10p. Walking into buildings (Roadmap 2, Session 11)
- **Doors**: a glowing door frame with a pulsing coloured panel, an awning, an arrow on the ground and
  a floating name sign (icon + name, Bangla font) stands on the building wall. Walk into it, or stand
  near it and press ঢোকো / E (prompt "{নাম} — ভেতরে যেতে হেঁটে ঢোকো বা ‘ঢোকো’ চাপো") → short fade → the
  room. Leaving: walk back out of the door (or E next to it) → fade → on the street in front of the door.
- **Which buildings** (`data/interiors.json → doors`): every **home he owns** (🏠), the weapon shops
  Back-lane Arms + Motijheel Arms, the clothes shops Clothes Shop + Gulshan Fashion House, the
  restaurants Kacchi Ghar + Karwan Bazar Hotel (their rings outside are gone: the shop panel opens at
  the **counter inside**), **Breaking School** + **Breaking Biology** (classrooms; the entrance rings are
  gone), **Police HQ** (🚓 on the map) and three apartment buildings (🏢 on the map): Lake View
  Apartments (Dhanmondi), Bokul Apartments, Shapla Residency. The three hotels keep their S4 inside.
- **Home**: bed (sleep = full health + game saved + this home is the spawn point, like the old home
  ring), wardrobe (a panel with every outfit he can wear; buy more in a clothes shop), TV corner, sofa,
  rug, ceiling fan, and a **garage door** (roller shutter) → straight out to the street next to his
  parked vehicles.
- **Shops / restaurant**: weapon shop (counter, gun racks on the wall — no brands, the shopkeeper),
  clothes shop (rails of colourful clothes, mirror, armchair, cashier, two shoppers), restaurant
  (tables with diners, counter with hot plates, a cashier, "আজকের মেনু" board). The counter opens the
  normal shop panel (same prices, Products tab, earn offer).
- **Classrooms**: desks in rows, a whiteboard framed in the brand colour (Breaking School pink + cyan,
  Breaking Biology green + yellow), the institute's name board in Bangla + English (no logos, no
  crests), a bookcase, fans, a teacher (adult) at the board; no students. **Sit at any desk** (E) →
  Class Mode opens (Lesson Check / Quiz Class, unchanged: Bangla, Bangla digits, money only from right
  answers, YouTube only opens outside the game). Closing Class Mode = he stands up.
- **Police HQ**: lobby with a long front desk (two screens), officers (1 on Low, 4 on Medium/High),
  waiting chairs, notice board, holding cell bars, "পুলিশ সদর দপ্তর · সামনের ডেস্ক" board.
  **BUSTED** (anywhere) → banner → fade → he stands at the Police HQ front desk and the bail screen
  opens there (enough cash: pay; not enough: jail questions as before). After paying he is free inside
  the lobby and walks out himself. Walking into Police HQ with wanted stars = busted at once.
- **Apartments**: a stairwell (steps, letter boxes, the building guard on a stool) → "সিঁড়ি" spot →
  one flat upstairs (living room with sofa + TV, dining table, kitchen, a bed, a resident) → its door
  leads back down to the stairwell.
- **Police rule (S11 choice)**: the police **wait at the door**. Inside a building nobody can see,
  shoot, punch or arrest him, and his stars **do not fade**; officers gather at the door — walking out
  with stars means meeting them. Inside he is safe (no damage). **2026-12-04 (owner):** he CAN punch,
  swing and shoot inside (guns, bat, machete; molotovs and the grenade launcher stay outdoor-only), and
  everybody inside can be killed — see "Everybody can be killed" below.
- **Police HQ fight (2026-12-04, owner)**: hurting or killing an officer **inside Police HQ** sets off
  the alarm (`src/features/interiors/hqFight.js`, `data/interiors.json → police.hqFight`): crime
  `policeHqAttack` (★ at once; killing an officer is also `killPolice`), every living officer in the lobby
  draws and shoots back (this is the one thing that can hurt him indoors), and black-uniform officers run
  in through the door every 4 s (at most 5 fighting at once, 8 per visit). His stars do not fade while he
  is inside, and the street police wait for him at the HQ door.
- **People inside** are adults only (pedestrian archetypes / police officers); no sexual, religious or
  political content. Low keeps the essential ones (shopkeeper, cashier, teacher, desk officer, guard)
  and half of the others.
- **Small first play**: rooms are built in code only when Shoumik comes within 45 m of a door and
  dropped beyond 120 m; the furniture models (Kenney Furniture Kit, CC0, 0.2 MB) download after the
  start (Medium/High); Low and a missing file use code-built furniture. Rooms are under the street, so
  while inside the camera draws only the room, Shoumik, the people and the lights (the city is not
  drawn: about 300 → 130 draw calls).

## 10q. City buildings per district (Roadmap 2, G2)
- **Every district looks different**: near Shoumik, part of the buildings are real 3D models from the
  Kenney City Kits (CC0) — Commercial (apartment blocks, office blocks, glass towers), Suburban (houses,
  roofs recoloured Dhaka brick-red) and Industrial (factories, sheds, chimneys). Mix per district
  (`data/kitBuildings.json`): Gulshan/Banani = glass towers + office blocks; Motijheel = towers, blocks
  and some factories (Karwan Bazar); Dhanmondi = apartment blocks; Shahbag/Campus = apartments + houses;
  Sher-e-Bangla Nagar = blocks, apartments, a few houses; Old Dhaka = small apartments, sheds and
  warehouses. 50–65 % of a district's buildings may become kit buildings; the rest stay code-built, so
  streets are a mix. Plaster walls take the district's wall colours; windows reflect the sky and a
  random share is lit at night (dark during load-shedding); walls darken in rain.
- Each model is fitted to the building's plot and height: walls on the building's collision box (doors,
  camera, posters unchanged), flat roof at the old roof height (tanks, billboards, helipads unchanged),
  front door towards the street. Buildings with wall posters / roof billboards stay code-built.
- **Rooftop details** (Medium/High): AC units, dish antennas, rows of solar panels and water tanks on
  stands, on code-built and kit roofs near Shoumik; mix per district (Old Dhaka: dishes + tanks,
  Gulshan / Sher-e-Bangla: solar panels, Motijheel: AC units).
- **Streaming**: the three packs (1.3 MB together) are not part of the first play; each district
  downloads what it uses when Shoumik comes within ~650–720 m (`data/streaming.json` groups
  `buildings-*`), then the nearby city chunks are rebuilt with them. Low quality, a failed download, or a
  plot no model fits = the code-built building.
- **Performance**: kit buildings only within `kitDistance` of Shoumik (Medium 120 m, High 200 m); further
  away the cheap code walls show again. At most `kitChunkTriangles` kit triangles per city chunk (Medium
  24k, High 50k). Low: none of this.

## 10r. Ground + water look (Roadmap 2, G3)
- **Road wear** (Medium/High): cracks, crack webs, darker asphalt patches, oil stains in the lanes and at
  junctions, round manhole covers — more in Old Dhaka and Motijheel, fewer in Gulshan (`data/ground.json →
  wear`). All painted in code (no download).
- **Puddles**: along the kerbs, in the lanes and on sidewalks; they appear when the roads get wet in the
  rain, mirror the sky and dry up with the roads.
- **Painted kerbs**: black-and-yellow kerb paint on the face and top of the kerb near every street corner,
  whole block sides in busy districts.
- **Lake walkways** (Dhanmondi Lake, Hatirjheel, Gulshan Lake): a 2.5 m brick-paved promenade along every
  bank, on the water side of the lake road, at kerb height, with a green steel railing and a white top rail.
  Shoumik can walk on it; boats keep off it. It replaces the old low wall at the road edge. Bridges keep
  their own edges. On Low the strip stays water with the old wall.
- **Water**: each lake has its own colour (Dhanmondi teal, Hatirjheel deeper blue-green, Gulshan green;
  the Buriganga muddy olive). On Medium/High the water moves: small waves break up the sky reflection,
  the sun sparkles, the river and the sea flow, and rain adds ripples. Far water is calmer (no shimmer).
- **Parks** (Medium/High): grass tufts, small shrubs and flower beds (marigold yellow, red, purple,
  orange-white) in Chandrima Udyan, Suhrawardy Udyan, Ramna, Banani Lake Park, Dhanmondi Pond and on
  block lawns; water lilies (some with pink flowers) near the lake banks. Instanced; Medium plants 40 %,
  High all; shown within 70 m (Medium) / 110 m (High). Models (28 KB) stream after the start.
- Low: none of this (the ground looks as before; only the lake colours changed).

## 10s. Effects (Roadmap 2, G4)
All on Medium/High only; Low looks and runs exactly as before. Everything is made in code (no download,
first play unchanged). Settings `data/effects.json`; amounts per quality `data/quality.json → skyClouds,
rainSplashes, wetReflections, carLights, carSpotLights, birds`.
- **Moving clouds** over the painted sky: soft cumulus that drift with the wind, white by day, orange-pink at
  sunset, dark blue at night (stars still show between them), thick and grey in the rain. Medium 3 noise
  layers, High 5 (finer edges).
- **Rain splashes**: small rings that pop up and spread on the ground around the camera while it rains
  (Medium 160, High 320 at once). Not on water (the lakes have their own rain ripples), not indoors.
- **Wet-road reflections**: when the roads are wet and it is dark (dusk, night, or a heavy downpour), every
  street lamp, Bangla shop sign and car lamp near the camera leaves a long soft streak on the road that
  points at the camera, like a real wet street (Medium 48, High 96 streaks, within 70 m). They dry up with
  the roads.
- **Car lights**: after dark (and in rain, even by day) every driven vehicle near the camera has glowing
  headlights and red tail lights (they bloom), a soft headlight beam on the road and a red glow behind;
  braking makes the tail lights brighter. CNGs and motorbikes have one headlight, rickshaws only a small
  tail lamp, bicycles none. Parked cars and wrecks are dark. Medium within 90 m, High 140 m; on High the
  player's own vehicle also has a REAL spot light that lights up walls, people and cars in front.
- **Birds**: flocks of dark birds circling high over the city by day (Medium 3 flocks, High 5, 6–12 birds
  each), flapping and gliding; they leave at dusk, at night and in the rain.

## 11. Release: app, offline, pages (Session 8)
- **Installable app** (`manifest.webmanifest`, icons in `assets/icons/`): name Breaking City,
  landscape, fullscreen, purple/sunset "BC" icon. Settings → অ্যাপ → install button when the
  browser offers it, otherwise a hint (iPhone: Share → Add to Home Screen; Chrome menu → Install app).
- **Offline play** (`sw.js`, settings in `data/pwa.json`): game code, data and content (lessons,
  posters, links, rewards) are fetched fresh when online (network first, 8 s timeout) and saved for
  offline; 3D models, pictures and sounds come from the saved copy first and refresh in the
  background; three.js (pinned version) is saved once. Releases need no version bump.
- **Privacy policy** (`privacy.html`) and **Credits** (`credits.html`), Bangla and English, text in
  `data/pages.json`, social buttons from `data/links.json`. Privacy in short: no accounts, no ads,
  no tracking; the save stays in the browser; third-party files (jsDelivr, Google Fonts, GitHub
  Pages) see the IP address like any website.
- **Publishing**: `docs/DEPLOY.md` (GitHub Pages from `main`).


## 12. Accounts, the Google Sheet, map and help (Update 9)
- **Accounts** (`src/core/account.js`, `src/ui/signIn.js`, `data/accounts.json`): sign up = name +
  BD mobile (`01[3-9]` + 8 digits) + class + 4-digit PIN ×2; sign in = phone + PIN. One account per
  number (checked on the phone and, when connected, in the sheet). Save key per account
  `breakingCity.save.<phone>`. `?autostart=1` plays as a local test player (`testAccount`).
- **Google Sheet** "Breaking City — Game Data"
  (https://docs.google.com/spreadsheets/d/1fIEDXo3xX3RwOJR04mcujVnXGp9Iw8fmHygVqw6Q0lE/edit):
  Products, Classes, Questions, Players, README. Connected through the Apps Script web app
  (`tools/sheets/Code.gs`) whose URL goes in `data/sheet.json → apiUrl` (empty = local files only).
- **Products** override name / price / picture / on-sale of shop items (content type `products`).
- **Full map** (`src/features/minimap/bigMap.js`, `data/mapView.json`), **GPS route** (`route.js`),
  **police on the map** (police feature → `map:blips` id `police`).
- **Shops**: 44 (16 weapons, 14 food incl. 8 restaurants, 5 clothes, 6 health, 2 vehicles, 1 property).
  Price card in the ring; unaffordable items → `earn:offer`.
- **earn feature**: the offer (YouTube classes, quiz, way to the institutes, way to the nearest
  weapon shop when out of bullets) and the class landing page → `class:start`.
- **Health**: 36 packs (+25 %, respawn 90 s), clinics (+25 % / +50 % / full).
- **Start**: ৳1,000 + pistol with 30 bullets (`data/economy.json → startCash, starter`).
- **Update 9b**: health 0 = dead → new session at the start point, only ৳500 cut, everything kept.
  After paying bail / finishing jail questions he is free: all police leave, no new stars for 60 s.
- **Study to escape (2026-12-02)**: each time the wanted stars go up (first star included) a card offers
  a class at the institutes that have lessons (take it / "না, পালাবো" / 10 s = no; desktop Y / N).
  Finishing any Lesson Check or Quiz Class round while wanted with ≥ `studyEscape.minCorrect` (1) right
  answers = all police and the army leave, stars 0, no new stars for `studyEscape.freeSeconds` (60 s).
  Feature `studyEscape`, settings `data/economy.json → studyEscape`.
- **Study to heal (2026-12-03)**: when health falls to 50 % (lost half) and again at 25 % (lost 75 %) a
  green card offers a class (institute buttons / "না, দরকার নেই" / 12 s = no; desktop T / X). Each level
  offers once on the way down and again after he heals above it. Finishing the Lesson Check or Quiz
  Class round opened from the card with ≥ `healthQuiz.minCorrect` (1) right answers = health 100 %.
  Settings → "স্বাস্থ্য কমলে ক্লাসের অফার" On/Off (`save.data.settings.healthQuiz`). Feature
  `healthQuiz`, numbers `data/economy.json → healthQuiz` (thresholds, offerSeconds, minCorrect, keys).

### Owner test money (2026-12-01)
`?testcash=<amount>&key=<secret key>` sets the signed-in player's cash (capped by
`data/testing.json → testCash.maxAmount`; `enabled:false` turns it off). The key is checked
against `testCash.keyHash` (SHA-256); the key itself is not in the repo. To give a player money,
use this link while signed in as them. Do not hand-edit `save_json` in the sheet while their
game is open: the game overwrites it within a minute.

## 13. Missions (Roadmap 4)
Plan: `docs/ROADMAP-4.md`; rules: `CLAUDE.md → Missions`. **M1 (mission core), M2 (storyboard
templates, 14 side jobs) and M3 (cutscenes) are built; Breaking City only.** City 2 and City 3 have the feature switched off (their `features` patch).
- **Optional.** Gold start rings (🔒 grey while locked) stand at each mission's start place, with ❗ pins on
  the minimap / big map (group "মিশন"). Walking or driving into one shows a card that never pauses:
  title, briefing, reward, ▶ start / not now (E starts on foot). Ignoring missions changes nothing.
- **Study first.** A mission opens after `unlock.lessonsPassed` passed lessons: a lesson is passed when
  its best Lesson Check has ≥ `passMinCorrect` (2) right; every `quizRoundsPerLesson` (2) Quiz Class rounds
  count as one more. A locked card sends him to class; each newly opened mission gets a toast.
- **Playing.** Objective line at the bottom (Bangla), ⏱ timer in Bangla digits (red blink in the last
  `timerWarnSec` 10 s), ✕ quit. Steps with a place: pink ring (×2.2 while driving), blinking 🎯 pin, GPS
  line. Start rings hide while a mission runs (one mission at a time).
- **Step types (M1):** `goto` (reach a place), `enterVehicle` (driver's seat, optionally of given types),
  `driveTo` (reach a place in a vehicle), `pickup` / `dropoff` (stand `holdSec` 1.5 s, slower than
  `slowSpeed` 4 m/s; `onFoot` = step out first), `wait` (seconds, optionally inside a place's ring),
  `loseWanted` (`startStars` = police come for him; done at 0 stars — studying his way out counts).
- **Step types (M2):** `race` (checkpoints in order; `rivals` AI racers who win if they finish first),
  `chase` (catch a runaway: stay within `catchDistance` for `catchSec`, or wreck it; `escapeDistance` for
  `escapeSec` = escaped), `follow` (tail a vehicle to `to`; too far = lost, too close = spotted),
  `escort` (pick up a passenger, take him to `to`; `maxDamage` / wreck = failed), `eliminate` (wreck
  `targets` gang cars), `survive` (`seconds`, optional `startStars`), `photo` (stand in the spot, face
  the `subject` landmark within `angle`°, 📷 button / P). Defaults: `settings.steps`. Mission cars and
  people never let Shoumik board them and disappear when the step ends.
- **Cutscenes (M3):** step types `cutscene` and `dialogue`, all data (format in
  `src/content/cutsceneValidator.js`). A cutscene: black letterbox bars slide in, the HUD, joystick,
  buttons and objective line hide, the controls stop (Shoumik can't move), the camera eases in from the
  chase camera and plays its shots — `fixed` (spot + look-at), `orbit` (around a place / actor: radius,
  height, speed), `follow` (behind / beside / front of an actor or vehicle), `pan` (A → B over the shot,
  eased) — with hard cuts between shots (or `blend` seconds), then eases back to the chase camera.
  Actors: Shoumik, adults from the crowd (walk to a mark, turn, wave, talk, clap…) and vehicles from the
  fleet (drive to a mark; Shoumik can ride one as a passenger). Bangla subtitles (speaker + line, en/bn,
  Bangla font), each timed or "tap to go on"; tapping the screen jumps to the next line. Skip button
  "এড়িয়ে যাও ⏭" (Esc / Space on desktop) puts everything where the scene ends and moves the mission on.
  `end` = where Shoumik stands afterwards and which actors the next step keeps. `dialogue` = subtitles
  only while he keeps playing (`"wait": false` = the next step starts at once). Mission clocks and the
  mission area stop during a scene. A paused game (tab hidden, phone upright) pauses the scene. A reload
  in the middle of a scene resumes the mission AFTER it. Nothing extra is drawn (Low-quality phones).
  The same guard checks every scene position (no mosque, offsets ≤ `settings.cutscene.maxOffset`) and
  every subtitle (banned words). Numbers: `settings.cutscene`.
- **Demo (test only):** "ডেমো: টিএসসির ফুচকা" (`story.demo.cutscene`, `debugOnly`: only with `?debug=1`) —
  3 shots at TSC: Shoumik arrives on a rickshaw, the rickshaw driver and a fuchka seller's comic lines,
  a dialogue, then go to Curzon Hall. Not the real story (chapter 1 = M4, script needs the owner's approval).
- **Templates (M2):** delivery, race, chase, escape, fare, takedown, photo, escort
  (`data/missions.json → templates`): a side job = one row naming a template + `fill` for its blanks.
- **Mission area (M2):** templates with `area` (delivery, race, fare, photo, escort): more than
  `settings.area.radius` (420 m) from the route for `warnSec` (12 s) = failed; the objective line
  blinks red with a countdown first.
- **Fail:** a step's or the mission's `timeLimit` runs out, wasted, busted (`settings.fail`), or quit. The
  result screen offers ↻ retry from the last checkpoint step (step 1 or a step with `checkpoint: true`)
  with the items carried then. Busted / wasted results wait for the jail / hospital screens.
- **Rewards:** first pass `reward.cash`, repeats `repeatCash` (or × `repeatCashFactor` 0.5), after
  `cooldownMin`; items once per player ever: `title`, `vehicle` (vehicle:grant), `outfit`, `weapon`.
  A run is never paid twice. Missions never open or pay for YouTube.
- **Missions now (14):** "নীলক্ষেতের বই ডেলিভারি" (Nilkhet → Farmgate, needs 1 lesson, ৳120 / ৳60 + title
  "বই-কুরিয়ার"), "শুটিং না সত্যি?" (Karwan Bazar → lose 2 stars → Hatirjheel, needs 2 lessons, ৳150 / ৳70
  + golden retro sports car), and from M2: ফুচকা এক্সপ্রেস (TSC), অফিস টাইমের যাত্রী (Farmgate), লালবাগ
  যাবো, মামা? (Sadarghat), পুরান ঢাকার রিকশা রেস (Lalbagh; golden rickshaw), জ্যামের রাজা (Banani),
  ছিনতাইকারী ধরো! (Shahbag), নকল গাইড বইয়ের গ্যাং (Dhanmondi Lake), ক্যাম্পাস ম্যাগাজিনের ছবি (Curzon Hall),
  গোলাপি প্রাসাদের পোস্টকার্ড (Ahsan Manzil), ভীতু ফুড ভ্লগার (Gulshan), রহস্যময় বিরিয়ানি ভ্যান (Shapla
  Chattar), ভাইরাল স্টান্ট (Gulshan Heliport). Rewards and unlocks: the rows in `data/missions.json`.
- **Content guard (validator):** nothing at or within `guard.minJunctions` (0.8) of a mosque / religious
  place; real institutions never targets of attack steps; banned words refused. Bad rows are skipped.
- **Save:** v9 `save.data.missions` (done counts, last pass times, items, titles, story progress, the
  running mission — it resumes after a reload).
