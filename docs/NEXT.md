# Ideas backlog

- Connect lessons and questions to a Google Sheet (format in CONTENT_GUIDE.md).
- Posters from a Google Sheet as well.
- Real discount codes for courses after N lessons.
- Android app via Capacitor; PC keyboard/mouse polish.
- Online save + weekly "Top student" leaderboard (Supabase) before any real prizes.
- Better 3D models for Shoumik and landmarks.
- Add Li Ador Noirrit font file at assets/fonts/LiAdorNoirrit-Regular.ttf once the owner confirms a web/embedding licence from Lipighor (its EULA forbids redistribution), then set `data/ui.json → fonts.bn.fileInstalled` to true. Until then Hind Siliguri is used.

## Ideas noted during Session 1
- Pick Low quality automatically on weak phones at first launch (planned for Session 8; could
  come earlier if the owner's test phone struggles).
- Far-away chunks could use a simpler mesh (no balconies/signs) to cut triangles in Old Dhaka.
- Host three.js inside the repo (`/vendor/`) instead of the CDN so the game also works when
  the CDN is slow or blocked, and for the offline PWA (needs the owner's OK: tech rule says CDN).
- Handle "WebGL context lost" (phone under memory pressure) with a friendly reload message.
- Arched Hatirjheel bridges with lights and kerb ramps for vehicles (Sessions 3–4).
- Street lights, rooftop AC units and dish antennas, parked rickshaws as static props.
- Debug teleport menu (`?debug=1`) listing districts, for faster testing.
- Sunset reflection streak on the water; crows circling (Session 7 vibe pass).
- Camera option "fixed follow" for players who dislike the auto-swing.

## Ideas noted during Session 2
- Pedestrians in the small lanes inside blocks (Old Dhaka), tea-stall groups standing and
  chatting, people sitting on benches/steps.
- People avoiding each other; walking in pairs; umbrellas in the rain (Session 7).
- A small nose/brow bump on Shoumik's head so his profile is less flat; a second, sharper
  face photo taken straight-on in even light would also help.
- Proper cloth for long kurtas/sarees (hide the legs under the skirt instead of poking through).
- Crowd reactions to Shoumik dancing well (clapping circle), a dance mini-game for small tips.
- Café tables/umbrellas at the Gulshan spot, fairy lights at Hatirjheel (Session 4 landmarks).
- Loading screen and profile card showing Shoumik in his arms-crossed pose (Session 7).
- Pedestrian LOD 3: one flat "impostor" card per person beyond ~60 m for even bigger crowds.

## Ideas noted during Session 3
- Visible traffic lights (or a traffic policeman with a stick) at junctions; indicator lights.
- Shoumik visible through the windows of closed cars; opening doors; riders pedalling.
- Minimap blips: owned vehicles, the hired ride's destination, rickshaw stands.
- AI rickshaws inside the narrow Old Dhaka lanes; overtaking; ambulances and police with sirens
  that others make way for (police chases are Session 6).
- Passengers visibly getting on and off buses at stops; riding a bus as a passenger for ৳10.
- Vehicle damage you can see (dents, a missing bumper), tyre marks on the road, sparks.
- A horn that makes pedestrians and rickshaws move aside.
- Unique-jump bonuses on the ramps, a stunt counter on the profile card.
- Boats at Sadarghat; the MRT train as something you can ride (after Session 4).
- Trailers / vans of goods, tea-stall carts and parked rickshaw rows as street dressing.

## Ideas noted during Session 4
- Ride the MRT: buy a ticket (৳) at a station, sit in the train, get off at another station.
- Drive on the elevated expressway (ramps up/down at both ends; needs a second road level).
- Pillars in the water where the MRT crosses the lakes; Hatirjheel water-taxi boats you can hire.
- Landmark interiors: walk into TSC, Curzon Hall, Ahsan Manzil (museum) — or at least open doors.
- Night lighting for landmarks (Session 7): floodlit Sangsad, lit Shaheed Minar, glowing launches.
- Minimap icons for landmarks, MRT stations and Breaking School / Biology.
- Posters from a Google Sheet tab (same columns as posters.json) — add a poster sheet mapper.
- Tap analytics (which poster was opened how often) once there is a server; optional QR posters.
- Video-like LED screens (2–3 frame animated posters) and night-time glow for billboards.
- Seasonal posters (Eid, Pohela Boishakh, exam season) prepared in advance with dates.
- Unload far poster pictures from memory if the poster list grows past ~50.
- Bus-stop posters on the sidewalk side of the shelter too; posters on MRT station walls.

## Ideas noted during Session 4.5 (Part A)
- Auto-pick quality from the first seconds of FPS (Medium may be heavy on 4 GB phones now that it
  has shadows + bloom). Planned for Session 8; worth doing as soon as the owner reports phone FPS.
- A cheaper "Medium-lite": bloom without shadows, or shadows every second frame.
- Headlights and tail lights as glow materials so cars look good at night (Session 7).
- Glass towers with a reflective MeshStandardMaterial (they would pick up the sky map).
- Make the vehicle/poster test tools use game time instead of real time, so they also pass on
  Medium/High in the software renderer.

## Ideas noted during Session 4.5 (Part B: real Shoumik)
- Outfits on the 3D model: recolour the shirt/trouser areas of the texture per outfit (mask by
  colour in the atlas), or ask the owner for one Mixamo export per outfit.
- Use the real enterCar/exitCar clips (5 s, they walk to the door) once boarding has time for
  them; use `sit` instead of `drive` when he is a rickshaw/CNG passenger.
- Turn-on-the-spot clips (turnLeft/turnRight) when he rotates while standing.
- Compress the GLB (quantised animation keys, meshopt) to cut 4.2 MB to ~1.5 MB.
- Pedestrians could share Mixamo animations too (needs rigged NPC models).

## Ideas noted during Session 4.5 (Part C: vehicle, train and gun packs)
- A ground railway (Kamalapur–Tejgaon–Banani) with the cargo and locomotive models and the
  track pieces already in `assets/trains/`.
- Traffic lights, road signs and cones from the public-transport pack (converted in the work
  folder, not added yet) as street props.
- Two-handed rifle hold (left hand on the fore-grip) and gun-specific grips in Session 6.
- NormalCar2 (a small hatchback) as its own "compact" type; the bicycle models from the
  public-transport pack (needs the rider to fit).
- Headlight/tail-light materials of the real cars as glow materials for night (Session 7).
- Ask the owner for CC0 / licensed models of a Dhaka-style bus, CNG and rickshaw if a better
  look is wanted; the code-built ones stay until then.

## Ideas noted during Session 4.5 (Part C2: city kit)
- Kit props as instanced street furniture: AC units on walls (very Dhaka), bollards, planters,
  manholes, drains (`Prop_*` in the kit).
- A few hero buildings built from real kit pieces (whole 3D modules) near the start area and
  landmarks, where the extra triangles are worth it.
- Lit windows at night: an emissive version of the facade atlas (Session 7).
- 512 px facade tiles on High only (sharper up close), 256 px on Low/Medium.
- Roof cornices and corner columns along the top edge of buildings (kit Cornice_* / Brick_CornerColumn_*).

## Ideas noted during Session 5
- Small 3D shop fronts / stall props (tea kettle, fuchka cart, showroom glass, a "To-Let" sign at
  homes) at each ring; cars on display at the showroom that you can walk round before buying.
- Pick the colour of a bought vehicle (swatches from `data/vehicles.json → colors`).
- Sell vehicles back (half price) at the showroom; a garage menu at home to pick which vehicle
  waits outside.
- Fast travel between owned homes (taxi fare) and a minimap legend for the coloured dots.
- Quiz Class leaderboards (best streak per day) and a "review my wrong answers" list.
- Weekly bonus for finishing every lesson of a chapter; a certificate on the profile card.
- Turn on `quizClass.dailyCap` (e.g. ৳2,000) once there are many lessons, so practice money
  cannot be farmed with a few memorised questions.
- Show which lessons are new since the last visit (badge on the ring).

## Ideas noted during Session 6
- Drive-by shooting (aim sideways from a car / motorbike) and shooting from a rickshaw as passenger.
- Weapon pick-ups dropped by dead officers; health / armour pick-ups hidden around the city.
- Gun sounds, sirens with Doppler, police radio chatter in Bangla (Session 7 sound pass).
- Police path finding on the sidewalk graph (like pedestrians) so officers go round buildings.
- "Hide in a garage / change outfit to lose a star" (Vice City paint shop idea with the clothes shop).
- Ambulance arriving for bodies; fire truck for burning wrecks.
- Jail could offer Quiz Class questions from both institutes and a "study streak" bonus.
- Show the wanted level on the minimap (police dots, a red/blue flashing rim).
- Phone aim assist cycling between targets with a swipe; lock on to vehicles too.
- Profile card (Session 7) showing the Session 6 stats with Bangla digits.

## Ideas noted during Session 7
- Street lamps with light pools on the road at night (decals, not real lights) and car headlights
  (cheap glowing cones / projected decal) — the night streets are lit only by windows and neon now.
- Umbrellas for pedestrians and rickshaw plastic covers while it rains; puddle splashes; water
  logging on some roads after heavy rain (slower driving).
- Neon reflections in wet roads (screen-space or a mirrored neon pass on High).
- Real recorded sounds (royalty-free packs): rickshaw bells, CNG engines, Bangla hawker calls,
  azan-free ambient city loops; Doppler on sirens; police radio chatter in Bangla.
- Real radio tracks from Bangladeshi indie artists (with written permission), a talk-show station
  with Breaking School study tips, adverts for real courses between songs.
- Load-shedding makes traffic lights go off too (junction chaos) and the MRT stop for 30 s.
- Daily login reward and "study streak" codes in the reward system; codes per institute.
- Photo mode: free camera, filters, Shoumik poses, stickers of the brands for social media posts.
- Weather forecast on an LED screen; fog in winter mornings; heat haze in the afternoon.
- Moon phases; fireworks at night on special dates (e.g. Pohela Boishakh, Victory Day) from data.

## Ideas noted during Session 8 (release)
- "Update ready" toast when a new version was downloaded in the background (now it simply shows
  on the next launch).
- A "Download everything for offline" button in Settings (precache all GLBs for Medium/High).
- Self-host the Hind Siliguri font files (OFL allows it) so Bangla text looks the same offline.
- Play Store listing assets: feature graphic, screenshots from the screenshot feature, 17+ rating.
- Share-to-install: a "Play Breaking City" QR code poster in the city and on social posts.
- Auto-raise quality on strong phones (the watchdog only lowers today).


## Ideas noted during Update 9 (accounts, sheet, map)
- "Forgot PIN": reset by SMS OTP (needs an SMS gateway like SSL Wireless / a BD provider + budget),
  or the owner resets it from the Players tab with a helper menu in the Apps Script.
- Leaderboard board in the city (LED screen): top students this week from the Players tab.
- Shop pictures from the Products tab shown on the 3D shop signs too (now only in the panel).
- 3D models from `model_url` (GLB) for new products through the asset registry.
- Map: waypoints by long-press anywhere; voice-free turn arrows on the HUD while a route is set.
- Health pack pickup sound + green screen flash; hospital "heal for free once a day" for new players.
- Quiz by topic: pick a topic (Questions → topic) and get questions from every class with it.
- Admin page (owner only) listing players and totals, read from the sheet.

## Ideas noted during Roadmap 2 · Session 1 (street look)
- Walkable footbridges: climb the stairs and cross on the deck. Needs a ground height that
  depends on where you come from (a car under the deck must stay on the road) — e.g. a
  "layer" on the player (street / bridge) switched at the top and bottom of the stairs.
- Advert panels on the footbridge sides as poster slots (Dhaka footbridges are covered in ads):
  add a `footbridge` kind to `data/posterSlots.json` using `world.street.plan.footbridges`.
- Quaternius "Modular Streets" pack (CC0) has nicer street lights and traffic lights; its Google
  Drive was over its download quota on 2026-11-21. Try again later or ask the owner to upload the ZIP.
- Street props LOD: drop benches/bins in chunks further than ~150 m (cheaper far chunks).
- Parked rickshaws and tea stalls under the footbridges; people sitting on benches.
- Scaffold end posts (the last bamboo column of a wall has no right-hand pole) and a tower crane
  at the biggest construction sites.
- Real light pools that follow the road surface exactly (now a flat disc at kerb height).

## Ideas noted during Roadmap 2 · G1 (fast start)
- Start playing BEFORE the car models arrive: code-built bodies first, real bodies swap in
  (vehicles/index.js now waits for fleet.ready). Would cut ~2–3 s more on Medium.
- Smaller chunks (1 block instead of 2) so "near" (real trees, props) can be tighter.
- Shoumik texture as WebP/KTX2 (240 KB JPEG) and quantised animations ('gltf-transform resample').
- A build step (esbuild) would bundle 165 code files into one — needs the owner's OK (tech rule:
  no build step). The modulepreload list gets most of the gain without it.
- Show the city behind the sign-in screen (start building while the player types).

## Ideas noted during Roadmap 2 · Session 2 (cars and weapons)
- Kenney cars are chunkier than the Quaternius ones; if the owner prefers one style, look for a
  matching CC0 pack (Quaternius "Cars" has no pickup/van/truck).
- Lightbar on the real police jeep model (the code-built lightbar only shows on code bodies).
- Grenade: a small "pin out" sound and a red fuse ring on the ground; cook-the-grenade by holding.
- Launcher: a smoke trail behind the shell; aim arc on phones.
- Army trucks driven by soldiers (S8) and parked inside the cantonment.
- Truck / microbus as hired rides (data/economy.json → rides) — a microbus "contract" to a far stop.

## Ideas from Roadmap 2 · S3 (bigger world)
- Village life in the countryside: a few farmers / fishermen and bullock carts in the fields,
  bus traffic on the highways (needs the AI driver to follow highway points, not only the grid).
- Rides straight to countryside places (rickshaw/CNG would have to follow the highway points).
- Sand dune jumps: let the countryside launch cars at sharp crests (now glued to the ground).
- Fishing boats moored at the beach and on the river (S7 boats can reuse them).
- Make mountain colours less washed-out in daytime fog (lighter fog far away on High).

## Ideas from Roadmap 2 · S4 (hotels)
- Waiter path finding around diners' chairs; a "carry tray" arm pose.
- Hotel rooms upstairs (rent a room = sleep + save, like a home); a lift button in the lobby.
- Daily "chef's special" on a lobby poster (cheaper, from the Products sheet).
- Eating sound + "yum" bubble; diners finishing and leaving, new ones arriving.
- Street food stalls could also show the 3D dish (reuse `DishMaker`).

## Ideas from Roadmap 2 · S5 (3D people and animals)
- **Quaternius people (first choice, blocked on 2026-11-26)**: Google Drive answered "Quota
  exceeded" for every file (even License.txt), so Kenney's Animated Characters 3 body is used.
  When the owner uploads the Quaternius ZIPs (Ultimate Animated Character Pack → glTF folder;
  Animated Men / Animated Women → FBX), pack them with the same tool: add their bone names to
  `MAP` in `tools/people-kit/page.js` (their rig already has idle/walk/run/death/sit... clips —
  keep the Mixamo ones for the same game names), bake a region map from their materials instead
  of a texture (they use flat material colours: shirt / pants / skin / hair), and pick a body per
  archetype (`data/people.json` could map archetype → body).
- Quaternius Ultimate Animated Animals + Farm Animals (dog = ShibaInu/Husky, cow, bull, donkey)
  could replace the code-built dog / cow (skinned like the people, a few near the player).
- Real people: blend upper-body actions over walking (aim while walking, like GlbShoumikModel's
  upper/lower split) — now actions play full-body.
- Real people: a "phone" idle (Gen-Z looking at the phone) and a sit-on-the-ground pose for
  tea-stall crowds; a waving clip for hotspot crowds.
- More body shapes: a slimmer female body, an older man (bent spine via a bone offset).
- Crows on the ground pecking at rubbish; a crow flock lifting off at a gunshot (now each flies alone).
- Dogs barking at Shoumik at night (sound + a short chase); cats on boundary walls.
- Cows and goats on the highway shoulders, a cowherd with a stick walking with them.
- Ducks: a mother duck with ducklings in a row; ducks also on the river bank and sea shore ponds.

## Ideas from Roadmap 2 · S6 (riding)
- Buses: real bus routes with numbers ("৬ নম্বর বাস") and a line map at the shelters; a conductor
  ("হেলপার") shouting stop names at the door; people hanging on the door when it is full.
- A bus/train seat picker (window seat) and a "look out of the window" camera from his own seat.
- Fares by distance (MRT: ৳20 + ৳10 per station) and an MRT card bought once (Products tab).
- More railway: a second line to the airport (S10), a level-crossing gate with a bell where the
  track crosses the highways (now cars just drive over the rails), trains that stop AI cars, a
  freight train with the Kenney cargo wagons, rooftop riders (Dhaka style — only as scenery).
- Station interiors for the MRT (stairs you really climb, ticket gates) instead of the fade.
- Passengers chatting / phone idles; a vendor walking through the train selling jhalmuri.

## Ideas from Roadmap 2 · S7 (water)
- Raise Hatirjheel's bridges (or turn the middle ones into arches you can pass under) so boats can
  cross the whole lake; now each basin between road bridges is separate.
- Police boats on the river when wanted at sea (2+ stars); a river patrol speedboat.
- Swimming / falling in the water (now you cannot walk into water, and you only get out of a boat
  at a bank).
- Boats bump into the moving launch (now they pass through it); the launch's wake rocks small boats.
- A boat garage / "send my boat to this ghat"; fuel; boat races with buoys (the Watercraft Kit has
  buoys, gates and ramps); fishing from the nouka.
- More launches (night launch with lights, Barishal-style double-decker) and a ferry across the
  river to the char lands.

## Ideas from Roadmap 2 · S8 (cantonment and army)
- **Real tank model**: the Quaternius Tank Pack (CC0, quaternius.com/packs/animatedtanks.html →
  Google Drive "Tank Pack - June 2019") answered "Quota exceeded" on 2026-11-26. When the owner
  uploads the ZIP (or Drive allows it again): convert one tank's FBX/OBJ → GLB with the hull and the
  turret as two child meshes (`hull`, `turret`, gun inside the turret), compress it, add
  `model.army.tank` to data/assets.json + the `cantonment` stream group, and let
  `src/entities/vehicles/modelsMilitary.js` use it (the turret is already a separate mesh that turns).
- Soldiers in formation on the parade ground at morning hours (drill march), a salute when he
  walks past with a pass, a guard who raises the barrier for him by hand.
- Army jeeps and an army helicopter at the 5-star army level; sandbag posts at the gate when alert.
- Enterable office (S11 interiors): the visitor-pass desk, a museum room (no real insignia).
- Tanks: tracks that leave marks, dust behind them on the fields, the turret's machine gun firing
  when he is close, a crushed-car effect when a tank drives over a car.
- The pass could be a Products-tab row (kind `pass`) so the owner can change the price from the Sheet.

## Ideas from the Jolt Physics extras (2026-12-01)
- Ragdolls also for gunshot deaths and people hit by cars (now only blasts); a get-up animation that
  starts from the ragdoll's lying pose (now a survivor snaps back to where he was knocked down).
- Breakable street props: bins, cones, barriers, fruit carts, tea-stall stools that scatter when a car
  hits them.
- Boats that flip in explosions; a tank shell that knocks cars over (bigger push for heavy blasts).
- Crates and oil drums in the cantonment yard that can be shot and scattered.
- A "Physics extras: On/Off" switch in Settings (now only by quality).

## Ideas from the car-hit / camera fix (2026-12-01)
- Police officers and soldiers run over by a car still use their old fall (police/officers.js,
  army): send `ped:struck` from their runOver() too so they get ragdolls / the fall arcs.
- The car is not in Jolt, so after a fast hit the still-moving car can drive "through" the flying
  ragdoll. A kinematic Jolt box for the player's car for ~1 s after a hit would make the body roll
  over the bonnet and windscreen.
- The near fade only covers the street props. LED billboards, MRT pillars and footbridges use the
  building material; if a flash is ever seen at one of those, give them a faded copy of it.
- A real get-up clip (Mixamo "Getting Up" / "Stand Up") instead of the fall clip played backwards.

## Ideas from Roadmap 2 S9 — helicopters (2026-12-01)
- Replace the two CGTrader helicopter models (royalty-free, not CC0, in a public repo) with CC0 ones
  when the owner uploads them: run `tools/heli-kit/pack-heli.mjs` with a new recipe (nodes body / rotor
  / tail, role materials), keep the asset ids `model.heli.utility` / `model.heli.police`.
- Rotor sound (a loop in `src/audio/synth.js`, louder when climbing) and rotor wash: dust on the
  ground, ripples on water, people ducking under a landing helicopter.
- A searchlight on his helicopter at night; a camera button that looks straight down for landing.
- Helicopter tours: a passenger seat, a sightseeing ride from a tower to Sadarghat for a fare.
- Hover over the river and lower a rope to pick up a crate (was off the rules; since 2026-12-09
  missions are allowed, so this can become a storyboard mission in `docs/ROADMAP-4.md`).
- Police / army helicopters that chase him in the air at 4–5 stars and try to force him down;
  missiles from the army at the 5-star army level (S8 rules).
- More pads: the hotels' roofs (Breaking Hotel, Shoumik's Culinary), the airport (S10), the
  cantonment (army only), a rooftop landing spot on his Gulshan house.
- Simple far chunks could use one merged "impostor" box per block for even cheaper far views on
  Low phones; real phone FPS while flying still has to be measured by the owner.

## Ideas after Roadmap 2 S10 (airport and planes, 2026-12-01)
- Real CC0 plane models when the owner finds some (Poly Pizza blocks automated downloads): the hook
  is ready — add the GLB to `data/assets.json`, set `data/planes.json → types.<id>.model` (nose +z,
  wheels on y = 0, a child named `prop`), compress it. Same for the airliner.
- Engine sounds: a propeller drone (pitch with the throttle) and a jet whine for the airliner
  (`src/audio/synth.js` loops), the stall horn, tyre chirp on touchdown.
- Landing help: a glide-slope indicator (two coloured lights next to the runway — PAPI) and a
  "line up" arrow on the HUD; a camera button for a cockpit view.
- Retractable gear on the Falcon (wheels fold up above 40 m); flaps for slower landings.
- Moving airport life: baggage carts, a fuel truck and a follow-me car driving on the apron,
  airliners that land and take off on their own every few minutes, people walking into the terminal.
- An enterable terminal (S11): check-in hall, a café, a gate lounge where the passengers wait.
- More flights: a third stop on the Coconut Coast beach, or the char lands south of the river.
- Police / army reaction to a plane: at 5 stars the police helicopter follows a plane too, but a
  plane is faster — maybe the army sends a jet (no weapons fired at civilians, only escort).
- The passenger cabin stays level while the plane banks; tilting the cabin with the plane needs
  the Rider to use a full rotation (a small change in `cabin.js → placeCabinMesh`).
- Planes cannot be parked inside the hangars yet (the hangars are solid boxes with open-looking
  doors); a hangar floor collider with walls would let him taxi in.


## Ideas after Roadmap 2 S11 (walk into buildings, 2026-12-02)
- More doors: every weapon / clothes shop and restaurant (only data: a line in `data/interiors.json →
  doors` per shop), the car showroom (cars on display), clinics (a nurse heals him at the counter), the
  airport terminal (check-in hall, café, gate lounge), the hotels' upper floors.
- Different home rooms per home: a small mess room for Old Dhaka, a big two-room flat for Dhanmondi,
  a house with a rooftop for Gulshan (rooms already support several rooms + links).
- Police that come INSIDE at 4–5 stars (SWAT through the door after N seconds) instead of only waiting.
- Sit on the sofa / watch TV (a short animation), cook in the flat kitchen (heals a little).
- Restaurants: sit at a table and the S4 waiter brings the food (reuse `hotels/order.js`).
- Real Quaternius "Ultimate Home Interior" furniture when Google Drive allows the download (the room
  files only name child meshes — repack with the same names).
- Shopkeeper greeting lines (Bangla voice / text bubble), a cash register "ka-ching" sound.
- A mirror in the clothes shop that shows Shoumik (a second render target) — Medium/High only.
## Shoumik Villa ideas (2026-12-01)
- Owner's YouTube playlists as TV tabs (`data/villa.json → tv.rows`, type `playlist`) — owner sends them.
- Stairs + upstairs rooms (balcony with a lake view, roof with the water tank), a garage door for his cars.
- Wardrobe = change outfit at home; fridge = snack that heals; study desk = open Class Mode from home.
- "Breaking School live" TV tab when the channel is live (search type=video&eventType=live costs 100 —
  maybe once an hour from a small cache server).
- If the TV gets popular: a tiny cache server (Cloudflare Worker) in front of the YouTube API so one
  search serves every player, and ask Google for a bigger quota (free form).
- Volume / play-pause on the remote via the YouTube IFrame Player API.

## City buildings ideas (G2, 2026-12-02)
- Kenney "low-detail-building" models (in the Commercial pack, ~150 triangles) as a middle distance
  step between the kit models and the code walls, so kit towers can be seen from further away.
- Kit models for shops with doors (S11) and poster buildings: a kit wall poster slot measured per model.
- Wall-mounted AC units and dish antennas on balconies (not only on roofs); clothes drying on roofs.
- Kenney Industrial extras (chimneys, container yards, water towers) at Sadarghat / Karwan Bazar.
- A load-shedding cut for kit windows is in; also flicker a few lit windows (like the facades).
- Per-district roof colours (green roof gardens in Gulshan, rusty tin in Old Dhaka).

## Ground + water ideas (G3, 2026-12-02)
- A riverside promenade along the Buriganga (needs care around the Sadarghat pontoon and the ghats).
- Street lamps and benches along the new lake walkways; tea stalls / fuchka carts on them.
- Pedestrians and joggers walking the lake walkways (pedestrians only use block sidewalks today).
- Grass that sways in the wind (vertex shader on the park plants) and petals on the ground.
- Real CC0 decal textures (ambientCG / Poly Haven cracks, asphalt patches) in place of the code-painted
  `texture.groundDecals` (same 4 × 2 layout, one line in `data/assets.json`).
- A few puddles that stay for a while in Old Dhaka lanes even when it is dry (broken drains).
- Shore foam / reeds and water hyacinth on the lake edges; garbage bits on the Buriganga.
- Lane markings that are worn away in Old Dhaka (a faded copy of the road tile).
- `tools/poster-check.js` is out of date: it expects the pre-S11 Breaking School entrance note and an LED
  rotation, but only one LED poster is scheduled (both fail on main too, 2026-12-02).

## Ideas from the realistic people + cars session (2026-12-02)
- Bangladeshi-looking Mixamo bodies: AI-made (Rodin / Meshy) people in lungi, saree, salwar-kameez,
  panjabi → rigged on Mixamo → `tools/people-kit/pack-mixamo.js`. Today's 10 characters are Western /
  fantasy looks; the Dhaka-clothes Kenney body still draws saree / hijab / rickshaw pullers.
- Mixamo bodies for hotel waiters: a tray-carry pose on the Mixamo skeleton (now they stay Kenney).
- More realistic cars (owner sends more): Toyota Axio / Premio / Noah / Hiace shapes, a Dhaka bus, a
  CNG — same `tools/car-kit/pack-textured.js` recipe. Then the old Quaternius sedan/taxi could go.
- If the owner wants zero brand risk: set `retro_sports` weights to 0 in `data/traffic.json`,
  `data/vehicles.json → parked.mix` and remove it from the Gulshan showroom stock.
- Textured cars keep the game's simple wheels; a real wheel mesh per model would look better close up.
- Clip speed calibration per Mixamo body (feet can slide a little on very short / tall bodies).

## Effects ideas (G4, 2026-12-02)
- Clouds in the sky reflection map too (water and cars reflect the painted sky only today).
- Cloud shadows drifting over the city by day (a moving noise mask on the sun light in the city shader).
- Reflections of hotspot neon (dance mats), LED posters and lit windows on wet roads (today: lamps, shop
  signs, car lamps).
- Indicators / hazard blinkers on AI cars at junctions; police lights (red-blue) reflected on wet roads.
- Headlight cones in rain / fog (volumetric-looking beam quads in the air), lens flare when a car faces you.
- Rain drops running down the camera in heavy rain; puddle splashes when a car drives through.
- Crows landing on wires and roofs (connect the bird flocks with the S5 crows); pigeons at Shapla Chattar.
- A real-phone FPS check of the effects at night in the rain (Medium) by the owner (`?debug=1`).
## Ideas noted during Roadmap 3 · C3 (Breaking City grows)
- Hire-a-ride places in the new districts (Mirpur Stadium, Uttara Lake, Jatrabari terminal) so the
  rickshaw/CNG menu and the map list reach them (needs rows in data/places.json — C4 adds places).
- A Mayor Hanif-style flyover over Jatrabari and a Pragati Sarani expressway link in Badda
  (data/landmarks.json → viaducts, kind road).
- Uttara gets few buildings per block (planned sectors): if the owner wants it busier, raise
  `uttara.density` or lower `lot.min` in data/districts.json.
- A second bus route type that runs the long way across the grown city (Mirpur → Jatrabari).
- Make some of the C4 empty plots into construction sites until C4 fills them.
- army-check "low: residents match" fails before and after C3 (Low quality spawns 1 of 2 army trucks); check data/army.json low counts vs the base's truck spots.

## Ideas after Roadmap 3 C4 (2026-12-02)
- More band songs (`data/audio.json → band.songs`) and a song change every few minutes; a real
  royalty-free recording could replace the code-made music (asset `sound.band.<id>`).
- Band instruments held in the hands (attach to the hand bones) instead of standing props.
- More empty plots (`reservedPlots`) for later places: a cinema, a gym, a cricket ground.
- A Breaking Biology coaching centre too (today the coaching centre teaches Breaking School lessons).
- Hangout dancers in the middle of the plaza need a hotspot inset above 30 (validator cap).

- Study escape ideas: a "way to the nearest institute" button on the chase card (route:set); a bigger
  reward (keep the stars off longer) for a perfect round; analytics of how often players take the offer.


## From the 2026-12-02 vehicle ground fix
- `tools/vehicle-shots.js` fails 4–5 steps (ramp jump, drift, rickshaw pedalling, explosion, sometimes
  "stopped and got out") on the code from BEFORE that fix too (checked on commit a8f43a6), so the test
  itself has gone stale (probably slow headless FPS or moved places). Repair the test in its own session.

## From the 2026-12-03 Drive vehicles session
- Vehicle LOD: far rickshaws / CNGs (18k triangles each) could switch to the code-built body beyond
  ~60 m to save triangles in busy Old Dhaka on Medium.
- Better rickshaw / CNG textures: bake the scan texture into a fresh UV atlas (Blender) before cutting
  triangles, so the colours do not smear.
- Show the real vehicles on Low too once the LOD above exists.
- A leguna and a tank model in the Drive folder would replace the last code-built vehicles.
- The Humvee is one grey mesh painted all over (tyres included): split tyres / glass in Blender.
- A doctor archetype (scrubs) near Dhaka Medical College instead of mixing the doctor into office men.

## Riders' hands (2026-12-03)
- CNG: model a handlebar inside the cab and add `grips` to the cng type.
- Mixamo Shoumik sits far back on the motorbike / bicycle seat (legs straight out), so the arm IK leans
  him forward a lot. Move his seat point forward for those types, or add a "ride" clip from Mixamo.
- NPC riders' legs keep the plain sit pose (feet do not reach the pedals / footrests).

## From the 2026-12-03 aiming update
- Settings: aim sensitivity slider (normal and scoped) and an aim assist On / Off switch.
- Building heights in bullet traces so shots can fly over low buildings (walls are 2D today).
- Bullets stopped by lamp posts, trees and signboards (sparks), and bullet holes on walls.
- A left-side fire button for phones (fire while moving the camera with the right thumb), like many
  mobile shooters; optional "auto-fire when the crosshair is on an enemy" setting.
- Head-shots (more damage above the shoulders) once people have a head hit zone.
- Shoumik's arms raising the gun to the cheek while aiming (an aim-down-sights pose).
- Trees: load `trees.glb` without blocking the world build; a billboard/impostor for far real trees
  (no pop at 70 m); autumn/winter variants of the rally pack; shrubs and flowers from the nature
  library in parks; real trees in the travel cut-scene.
- Animals: a zoo landmark (lions, tigers, giraffes, elephants in enclosures); proper skinned models
  later for smoother walks.


## Ideas from 2026-12-04 (fires, run-overs, villa arsenal)
- Fire brigade: a red fire engine drives to a burning building and sprays water (puts it out sooner).
- Fire sound: crackling loop near a burning building (data/audio.json).
- Attack helicopter chin gun (hold a second button) and a lock-on for rockets on Medium/High.
- (Done 2026-12-04: the villa tank = the Drive tank, the attack helicopter = the police Apache model.) A glass canopy material in police.glb so the pilot can be seen inside.
- Garage door that rolls up when the tank comes near; a second garage spot for a bought car.
- Upper floors of the villa walkable (a lift stop on each floor).

## Ideas noted 2026-12-04 (citizens / tank session)
- Swimwear people for beaches / pools: the bikini models in the Drive "3D model" file were NOT used —
  they are fan models of existing copyrighted characters (an anime character whose age is unclear,
  and a game character). Needs original adult swimwear models from a licensed pack (e.g. Sketchfab
  CC BY / a bought pack) before adding them.
- Tank texture is a little smeared after the reduction; repack with more triangles (High only) or a
  bigger atlas if the owner wants it sharper. Paint over the small markings on the hull.
- Police woman's thighs stretch a little in the run clip; a hand-rigged version would fix it.
- Show 3D people on Low too (a few, citizens only) once Low-phone fps allows it.
- Visible drivers in closed cars (citizens at the wheel behind glass).

## Ideas noted 2026-12-04 (crime-count stars, Apache view, HQ fight)
- Show the crime count on the HUD next to the stars (e.g. "২৩/৩০") so players see how close the next
  star is; `wanted:changed` already carries `crimes`.
- A Settings slider for the Apache view distance (`data/camera.json → gunship.distance`) for players who
  want the helicopter bigger on screen.
- Police HQ fight: officers could take cover behind the front desk; a lockdown of the HQ door.

## Ideas noted 2026-12-09 (Shoumik City, C5)
- A ferry stop at the Statue of Learning island (walk around the pedestal, photo spot for reels).
- Walk-down subway: entrances lead to a small underground platform with a train ride between two of them.
- City 2 posters of its own (e.g. a Neon Square LED ad for Breaking School) with `cities: ["city2"]`.
- Real GLB yellow-cab model with a roof light; hot-dog / pretzel carts and food trucks as street stalls.
- Rooftop helicopter pickup and the Grand Avenue race as the first City 2 side missions (Roadmap 4).
- Lighter fog for City 2 at dusk so the skyline shows from the statue (`data/cities/city2/world.json → fog`).

## Ideas noted 2026-12-09 (White Mountain City, C6)
- Ride the Silverbourne Wheel: step into a pod, a slow camera turn over the river (great for reels).
- Walk-in phone box: a call opens a fun prank-call mini menu (light comedy, Bangla subtitles).
- River-boat tours on the Silverbourne under all four bridges; a lifting bridge that opens for tall ships.
- Real GLB double-decker and black-cab models (no branding) when a pack has them.
- A City 3 poster of its own (`cities: ["city3"]`), e.g. Breaking Biology on a bus-shelter ad.
- First City 3 side missions (Roadmap 4): the North Embankment race and the Silverbourne boat chase.
- ~~A short fog-free hour each morning so the clock tower and the wheel stand out for screenshots.~~ Done in C7 (`clearHours`, 6:30–8:30).


## Ideas noted 2026-12-09 (Polish + release, C7)
- A real 3D fly-over for the "new city unlocked" moment on the FIRST arrival in a city (camera path
  past its landmarks for ~6 s before control starts), on top of today's 2D postcard.
- A "Share" button on the unlock moment that saves a short clip (MediaRecorder on the postcard
  canvas) the player can post on Reels / TikTok / Shorts with the game's link.
- Weather during trips: rain on the train window, a sandstorm in the desert, snow over the mountains.
- More trip variants: a monsoon-flooded delta, tea gardens on hills, a night flight with lightning.
- Per-city poster images (a Shoumik City LED ad, a White Mountain bus-shelter ad) now that the
  Posters tab has a `cities` column.
- A city name chip under the minimap for a second after arriving (nice in recordings).
- Measure on a real mid-range Android (the sandbox has a software GPU: only draw calls and triangles
  are meaningful there) and tune `data/quality.json` per city with the numbers.

## Ideas noted 2026-12-09 (Mission core, M1)
- Show earned mission titles (e.g. "বই-কুরিয়ার") on the profile card; let the player pick one to wear.
- "Mission area" fail rule (leaving a radius around the route) and vehicle-destroyed / escort-hurt
  fails (planned for M2 with escort / chase).
- A small "missions" list in the big map's legend panel with lock status and "needs N lessons".
- Cancel a running mission automatically when he starts a trip to another city (today the mission is
  kept in the save and goes on when he comes back to Breaking City).
- Mission-passed share card for TikTok / Reels (M7) — the result screen is already full-screen.
- Run `tools/missions-check.js --three <dir>` in a session that can reach the three.js CDN / npm, and
  look at the screenshots (start ring corners at Nilkhet / Karwan Bazar may overlap a shop ring).

## Ideas noted 2026-12-09 (Storyboard templates, M2)
- Gang members on foot for `eliminate` (only cars now), and gang cars that shoot back.
- Rival racers could get a small catch-up boost when far behind (rubber-banding) so races stay close.
- A real passenger seated in open vehicles (rickshaw / CNG) during `escort` / `fare` (today he just
  disappears when he gets in).
- Show the race position (1st / 2nd / 3rd) on the objective line.
- Photo step: a real camera frame overlay + a saved photo in the profile card's gallery.
- A "mission board" in the big map listing every job with its lock and cooldown.

## Ideas from Roadmap 4 M3 (cutscenes), 2026-12-09
- Cutscene camera collision: shots can look through a tree or a wall (the orbit at TSC passes trees).
  Either hide near props in front of the lens (graphics nearFade) or pick camera spots that avoid them.
- Shoumik walking to a mark in a scene (now he is placed / teleported; people and vehicles walk / drive).
- A seated figure for Shoumik on rickshaw / CNG passenger seats (also the M2 escort passenger).
- Subtitle voice blips (a short "bla-bla" sound per line) so scenes feel alive without voice acting.
- A "share this scene" button after story cutscenes (M7: Reels / Shorts).
