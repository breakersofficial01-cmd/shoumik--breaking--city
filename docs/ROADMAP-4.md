# Roadmap 4 — Missions (story + storyboard)

Agreed with the owner on 2026-12-09. The rules are in `/CLAUDE.md → Missions` (read them first).
Work ONE session at a time (CLAUDE.md working rule 1). Each session: build, test (a tool in
`tools/`), update CHANGELOG / GAME_SPEC / HANDOFF, commit + push, then tell the owner how to test
on a phone. Tick the box when a session is done.

**Order (owner, 2026-12-09):** finish Roadmap 3 first (C5 → C6 → C7), then start M1 here.
Missions start in **Breaking City only** (M1–M6); the other cities get missions gradually
afterwards (M7). Reward prices are decided later; use the suggested numbers as placeholders.

## Owner's decisions (2026-12-09)
- **Missions are allowed now**, as an optional layer on top of free-roam.
- **Both kinds:** **story missions** (a Shoumik campaign with cutscenes) and **storyboard
  missions** (short side jobs built from templates). Both use the same step templates.
- **Content limits:** no political, religious, emotional (tear-jerker, family tragedy, grief,
  revenge for a loved one) or romantic/sexual content. Fun action-comedy tone.
- **Mosques are kept out of missions completely** (no step, marker, target or cutscene there).
- Rewards (suggested 2026-12-09, owner can change in data): missions unlock by passing lessons,
  pay small Taka plus unique items. Studying stays the main way to earn.

## How it works (technical plan)
- **One feature module** `src/features/missions/` (`{ id, init, update, dispose }`, switch in
  `data/features.json`). Split into small files: `runner.js` (runs the steps), `steps/*.js` (one
  file per step type), `giver.js` (mission markers in the world), `ui.js` (briefing, objective
  line, timer, result screen), `cutscene.js` (camera shots + subtitles).
- **Mission = data** in `data/missions.json`, validated like lessons (bad rows skipped + logged):
  ```json
  {
    "id": "side.delivery.nilkhet1", "kind": "side", "template": "delivery",
    "title": { "bn": "নীলক্ষেতের বই ডেলিভারি", "en": "Nilkhet book run" },
    "giver": { "place": "nilkhet" }, "unlock": { "lessonsPassed": 2 },
    "reward": { "cash": 150, "items": [] }, "repeatable": true, "cooldownMin": 10,
    "steps": [
      { "type": "goto", "place": "nilkhet", "radius": 6 },
      { "type": "pickup", "item": "books" },
      { "type": "driveTo", "place": "breakingSchool", "timeLimit": 120 }
    ]
  }
  ```
- **Step types (the templates' building blocks):** `cutscene`, `dialogue` (subtitles only),
  `goto`, `enterVehicle`, `driveTo`, `pickup`, `dropoff`, `follow`, `escort`, `chase`, `race`
  (checkpoints), `eliminate`, `survive` (time), `loseWanted`, `photo`, `wait`. Each step listens
  to events that already exist (`wanted:changed`, vehicle enter/exit, NPC killed, place
  reached…) and adds only the events that are missing.
- **Fail rules** per mission: timer runs out, Shoumik is wasted or busted, the escorted person or
  vehicle is destroyed, he leaves the mission area. Retry from the last checkpoint step.
- **Templates** = presets of steps with blanks (`delivery`, `race`, `chase`, `escape`, `fare`,
  `takedown`, `photo`, `escort`). A storyboard mission fills the blanks with places and numbers,
  so a new side job is one data row (later a Google Sheet tab).
- **Guards in code:** the validator refuses any mission whose step place / target is a mosque or
  a religious or political place, and refuses attack steps aimed at real institutions.
- **Save:** new save version with `missions = { done: { id: count }, story: { chapter, step },
  active }` plus a migration, so existing players keep everything.

## Sessions
- [x] **M1 — Mission core.** (2026-12-09; browser-tested + merged, PR #38) Runner, the first step types (`goto`, `enterVehicle`, `driveTo`,
  `pickup`, `dropoff`, `wait`, `loseWanted`), fail/retry, objective line + timer + result screen
  in Bangla, mission markers on the map and minimap, save + migration, validator with the mosque
  / institution guard. Two test side missions. Test tool `tools/missions-check.js`.
- [x] **M2 — Storyboard templates.** (2026-12-09) Remaining step types (`race`, `chase`, `follow`, `escort`,
  `eliminate`, `survive`, `photo`) and the eight templates. 10–15 side jobs across Breaking City
  (book run, fuchka delivery, CNG fare, rickshaw race, lose the police, takedown of a gang car…).
  Repeat cooldowns, lesson unlocks, rewards.
- [x] **M3 — Cutscenes.** (2026-12-09) Camera shots (fixed, orbit, follow, cut), letterbox bars, Bangla
  subtitles, skip button, characters walking to marks. Works on Low quality phones.
- [ ] **M4 — Story chapter 1** (3–4 missions): Shoumik's first days, action-comedy, set around
  Old Dhaka and the campus. Chapter unlocks with lessons passed. Script shown to the owner for
  approval before it is built.
- [ ] **M5 — Story chapter 2** (3–4 missions): Motijheel, Gulshan, Hatirjheel. Bigger set-pieces
  (chase on the flyover, boat chase on the river, helicopter finale).
- [ ] **M6 — Missions from the Google Sheet.** `missions` tab through the Content Service, guide
  in `docs/CONTENT_GUIDE.md`, so the owner can add storyboard missions without code.
- [ ] **M7 — Missions in other cities + share moments.** Side jobs for each unlocked city, and a
  "Mission passed" screen that's easy to screen-record for TikTok / Reels / Shorts.

Order can change if the owner asks. M1 must come first; M3 before M4.

## Open questions for the owner (answer any time)
- Reward sizes (suggested: side job ৳80–৳300, story mission ৳300–৳800, plus one unique item per
  chapter).
- Story outline for chapter 1 (a draft will be shown before M4).
