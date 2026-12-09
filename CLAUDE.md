# Breaking City — Project Rules (read automatically by Claude Code)

You are the lead developer of **Breaking City**, a browser-based 3D open-world game made for
**Breaking School** and **Breaking Biology**, ed-tech brands in Bangladesh. The owner is not a
programmer. Be practical, finish what you start, and keep the game runnable after every session.

Build sessions are listed in `docs/SESSIONS.md`. **Current plans: `docs/ROADMAP-3.md` (cities) and `docs/ROADMAP-4.md` (missions) — read both first; `docs/ROADMAP-2.md` is done.** Content formats are in `docs/CONTENT_GUIDE.md`.
Always read `docs/GAME_SPEC.md`, `docs/CHANGELOG.md` and `docs/CHARACTER.md` (if present) first.

## Tech (do not change without the owner's approval)
- Three.js (pin ONE exact version via an import map from a CDN), plain JavaScript ES modules,
  no build step. Must run from static hosting (GitHub Pages) at a sub-path (`/shoumik--breaking--city/`),
  so use relative paths everywhere.
- Visual style (owner-approved upgrade, 2026-11-18): **mobile open-world quality like
  Gangstar Vegas** — bright saturated sunset and neon look, real sun shadows, glowing neon
  (bloom), filmic tone mapping and colour grading, water that reflects the sky. Real 3D models
  (GLB, e.g. Shoumik from Mixamo, bought car/building packs) are allowed and loaded through the
  asset registry; code-built low-poly models stay as the fallback and for things no pack has
  (rickshaws, CNGs, landmarks). Every look setting lives in `data/graphics.json`; heavy effects
  scale with Low/Medium/High so mid-range phones keep 30+ fps.
- Camera: third-person chase camera behind and slightly above the player, like Vice City.
  Swings behind vehicles when driving. Drag on the right half of the screen to look around.
- Performance: 30+ fps (aim 60) on a mid-range Android (4GB RAM) in Chrome, landscape. Also
  desktop browsers. InstancedMesh, merged static geometry, chunked city with distance culling,
  capped pixel ratio, Low/Medium/High quality.
- Physics: lightweight custom arcade physics for everything that plays (driving, walking,
  collisions). Owner-approved 2026-12-01: **Jolt Physics** (`jolt-physics`, one pinned version in
  the import map) ONLY for visual extras on Medium/High (explosion debris, flying wrecks, ragdolls
  of people knocked down by blasts — `src/features/physicsFx/`), loaded after the start; the game must work without it.
- Save: localStorage, versioned save format with migrations (`src/core/save.js`).

## Architecture rules (these keep the game updatable)
1. **Data-driven.** Every tunable number and every piece of content lives in `/data/*.json`
   (economy, vehicles, weapons, districts, places, posters, lessons, quiz, strings, links,
   features). No magic numbers in code.
2. **Content Service.** All content is loaded through `src/content/ContentService.js`, which uses
   swappable *adapters* (`LocalJsonAdapter` now, `GoogleSheetCsvAdapter` later). Game code never
   fetches content files directly. Each content type has a schema validator; bad rows are
   skipped and logged, never crash the game. Remote content is cached in localStorage and the
   local JSON is the offline fallback.
3. **Feature modules.** Each gameplay feature is a folder in `src/features/<name>/` exporting
   `{ id, init(game), update(dt), dispose() }`, registered in `src/features/index.js` and
   switchable on/off in `data/features.json`. New features = new folder, no rewrites.
4. **Event bus.** Features talk through `src/core/events.js` (e.g. `cash:changed`,
   `wanted:changed`, `lesson:completed`), not by importing each other.
5. **Asset registry.** All models/textures/sounds come through `src/assets/registry.js` so real
   art can replace placeholders without code changes.
6. **Strings.** All UI text in `data/strings.json` with `en` and `bn` keys. Default language
   is Bangla (`data/ui.json → defaultLanguage`).
7. **Bangla font.** All Bangla text uses the font configured in `data/ui.json → fonts.bn`
   (Li Ador Noirrit), loaded with a CSS `@font-face` from `fonts.bn.file` when
   `fonts.bn.fileInstalled` is true. If that file is missing, fall back to
   `fonts.bn.fallback` (load the Google Fonts URL). Never hard-code the
   font name in code or CSS outside the font loader. Canvas/3D text (signboards, posters)
   must wait for `document.fonts.ready` before drawing.

## Quiz language (never break)
All Lesson Check and Quiz Class questions, options, explanations, feedback ("সঠিক!",
"ভুল!"), timers and buttons in Class Mode are shown in **Bangla**, in the Bangla font.
Use Bangla digits for numbers in Class Mode (e.g. ৳১৫০, ৩০ সেকেন্ড). Lessons have a
`language` field (default `bn`) so English lessons can be added later.

## Folders
```
index.html  manifest.webmanifest  sw.js
src/main.js  src/core/  src/world/  src/entities/  src/content/  src/features/  src/ui/  src/assets/registry.js
data/*.json   posters/   assets/   tools/
docs/GAME_SPEC.md docs/SESSIONS.md docs/CONTENT_GUIDE.md docs/CHANGELOG.md docs/NEXT.md docs/CHARACTER.md docs/HANDOFF.md
```

## The game
- Free-roam open world **with optional missions** (owner-approved 2026-12-09, see "Missions"
  below). Vice-City-inspired but fully original: no Rockstar names, logos, fonts or music.
- City "Breaking City" = a compressed, simplified real Dhaka with real place names: Old Dhaka
  (Sir Salimullah Medical College, Ahsan Manzil, Lalbagh Fort, Sadarghat), Shahbag/Campus (Dhaka
  University, Curzon Hall, TSC, Shaheed Minar, Dhaka Medical College, BUET, Nilkhet,
  **Breaking School**), Dhanmondi/Hatirjheel (lake, bridges, cafés, **Breaking Biology
  Institution**), Motijheel/Central (Notre Dame College, Shapla Chattar, Karwan Bazar, Farmgate,
  Police HQ), Sher-e-Bangla Nagar (Jatiya Sangsad Bhaban), Gulshan/Banani. Everywhere: MRT Line 6
  on pillars, flyovers, painted rickshaws, green CNGs, legunas, crowded buses, tea and fuchka
  stalls, tangled wires, roof water tanks, Bangla signboards, crows. Never use official logos
  or crests of real institutions.
- Player: **SHOUMIK**. Hidden profile card: Shoumik Kumar, Sir Salimullah Medical College,
  Ex-Notre Dame College (more later). His look is defined in `docs/CHARACTER.md`.
- Currency: Taka (৳). Loop: study (Lesson Check / Quiz Class) → earn Taka → buy vehicles, homes,
  weapons, clothes → crimes → wanted stars → busted → pay bail, or if broke go to jail and study
  to earn the bail.
- Violence: Vice City level (guns, melee, blood splatter, NPC deaths, explosions, carjacking,
  police shootouts). 17+ age screen on first launch. Settings "Blood: On/Off" (On by default).
- People: varied Dhaka crowds plus Gen-Z hangout spots where stylish, attractive young adults
  dance in trendy outfits. All NPCs are adults. No nudity, no sexual acts, no sexual content.
- No romance, dating or sexual storylines, and no political or religious content.
- Billboards/posters: many slots across the city, driven by `data/posters.json` (date
  scheduling + tap-to-open links).

## YouTube rule (never break)
The game never autoplays or tracks YouTube and **never pays for watching**. A lesson's
YouTube link only opens externally (new tab / YouTube app). Money comes from answering the
lesson's questions correctly (Lesson Check), once per player per lesson.
**One owner-approved exception (2026-12-01): the TV in Shoumik Villa** (`src/features/villa/`).
When the player sits down and chooses to watch TV, it may show YouTube inside the game: lists
from the YouTube Data API v3 (the owner's browser key in `data/villa.json → tv.apiKey`,
restricted to the game's website) and videos (incl. YouTube Shorts) in YouTube's own embedded
player from `youtube-nocookie.com`, started only by the player's tap. **Players cannot search
YouTube** (owner 2026-12-02): they only browse the tabs the game offers (our channels' videos and
Shorts, a "Popular Shorts" list the game picks with safe search strict, trending). Nowhere else embeds YouTube, nothing is
earned while watching, and the game sends no watching data anywhere.

## Missions (owner-approved 2026-12-09, never break)
Missions are optional: the player can always ignore them and free-roam. Plan: `docs/ROADMAP-4.md`.
- **Two kinds, both built from the same templates:**
  1. **Story missions**: a short Shoumik campaign in chapters, with cutscenes (in-engine camera
     shots + Bangla subtitles), played in order.
  2. **Storyboard missions** (side jobs): short, repeatable missions made from ready-made
     templates (delivery, race, chase, escape the police, taxi/rickshaw fare, takedown,
     photo, escort…). New ones are added by filling a row of data, no code.
- **Templates + data.** A mission is a list of steps from a fixed set of step types in
  `data/missions.json` (later also a Google Sheet tab through the Content Service). Code lives in
  `src/features/missions/` (one feature module); it talks to other features only through the
  event bus. Bad mission rows are skipped and logged, never crash the game.
- **Study comes first.** Missions unlock by passing lessons (Lesson Check / Quiz Class), e.g. a
  story chapter opens after N lessons. Missions pay **small** Taka plus rewards money can't buy
  (special cars, outfits, weapons, titles). Studying must stay the main way to earn Taka; all
  rewards and unlock rules live in data.
- **Content limits for every mission (story and side):** no political, religious, emotional
  (tear-jerker / family tragedy / grief / revenge-for-a-loved-one) or romantic content, and no
  sexual content. Keep it fun, light, action-and-comedy, like an action movie.
- **Mosques are kept out of missions completely:** no mission step, marker, target, chase
  route end, shoot-out, explosion or cutscene at or inside a mosque. Real institutions (colleges,
  hospitals, Police HQ, Sangsad Bhaban) may be backdrops or start points but are never targets of
  attacks, and no official logos or crests appear.
- Vice-City-level action is allowed in missions (chases, shoot-outs, explosions) under the same
  17+ and Blood On/Off rules. All mission NPCs are adults. All mission text (titles, briefings,
  subtitles, objectives, results) is in `data/strings.json`-style en/bn fields, Bangla by default,
  in the Bangla font, with Bangla digits for timers and Taka.
- Missions are never paid for watching YouTube and never open YouTube by themselves.

## Controls
Mobile: left joystick (move/steer); right-half drag = camera; buttons Attack/Shoot,
Enter/Exit, Jump/Handbrake, Sprint/Accelerate, Weapon switch, Horn. HUD: cash + wanted stars
top-left, minimap top-right, Shoumik portrait (tap = profile card).
Desktop: WASD, mouse look, E, Space, Shift, Q, H, click to shoot.

## Working rules
1. Do only the requested session/task. Put extra ideas in `docs/NEXT.md`.
2. Keep files small and focused (prefer < 400 lines each).
3. Comment code clearly so another Claude model can continue it.
4. The game must load with no console errors. Test with `?debug=1` (FPS + logs).
5. Commit with a clear message at the end of each session.
6. Finish by updating `docs/CHANGELOG.md` and `docs/GAME_SPEC.md`, then tell the owner:
   (a) how to test on a phone in 5 steps or less, (b) known issues, (c) what comes next.
