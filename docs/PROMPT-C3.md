Start Roadmap 3 session C3 — "Breaking City grows (map)". Follow CLAUDE.md and docs/HANDOFF.md, and read docs/ROADMAP-3.md, docs/GAME_SPEC.md and the end of docs/CHANGELOG.md first (C1 and C2 are done).

Goal: make Breaking City about 1.5–2× bigger, from 14×16 blocks to about 20×22 blocks, so driving across the city takes roughly 3–4 minutes.
- Add the new blocks on the east and south sides (or shift with one fixed offset in data/world.json) so that every existing place, poster, landmark, home, hotel, station, ghat, helipad, the airport and the travel counters (data/travel.json) keep working. Old saves must still load and put Shoumik somewhere valid.
- New districts in data/districts.json for the new land with real-sounding Dhaka names (for example Mirpur, Uttara, Badda, Rampura, Jatrabari, Mohammadpur — your choice), each with its own character. Roads, traffic, pedestrians, signboards, posters slots, street props and kit buildings must fill them.
- Move whatever sits at the old city edge (countryside, highways, river, sea, railway, airport pad, cantonment, MRT ends) so it still fits around the bigger city; extend the MRT Line 6 viaduct and the minimap / map view.
- Leave space (empty plots) for session C4, which adds hangout spots, live restaurants, bars, mosques (scenery only) and class buildings.
- Performance: first play stays under ~15 MB; chunk culling and streaming must keep 30+ fps on a mid-range Android. Measure FPS before and after with tools/smoke-test.js.
- Tests: tools/smoke-test.js, tools/world-check.js, tools/city-check.js, tools/travel-check.js, plus any check that touches moved things (airport, railway, ferry, heli, army). Take screenshots of the new districts and look at them. No console errors.
- The cloud sandbox cannot reach the three.js CDN: npm i three@0.170.0 into the scratchpad and pass --three <that folder>/node_modules/three to the tools.
- Finish as CLAUDE.md says: update CHANGELOG, GAME_SPEC, HANDOFF, tick C3 in ROADMAP-3, commit, push, then make a pull request into main and merge it (I approve merging when all tests pass), and tell me how to test on my phone in 5 steps, known issues, and what comes next (C4).
