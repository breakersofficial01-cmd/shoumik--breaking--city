Start Roadmap 3 session C4 — "Breaking City grows (things to do)". Follow CLAUDE.md and docs/HANDOFF.md, and read docs/ROADMAP-3.md, docs/GAME_SPEC.md and the end of docs/CHANGELOG.md first (C1, C2 and C3 are done; HANDOFF §12z2 explains the grown grid).

Goal: fill the new districts (Mirpur, Uttara, Baridhara / Badda, Rampura / Banasree, Jatrabari) with things to do.
- Build on the ten empty plots in data/districts.json → reservedPlots (two per new district; each has a "for" note). When a plot gets a building, give the place a landmark block at the same [col, row] in data/places.json and remove the plot from reservedPlots.
- New hangout spots (Gen-Z dancers, data/hotspots.json), live restaurants (like the hotels: waiter, menu, 3D food), bars (no alcohol branding), mosques as scenery only (no prayer/religious content, no sounds), and extra class buildings (a second Breaking School / Breaking Biology campus, coaching centres) where Lesson Check / Quiz Class can be opened.
- Every new place: a name in English and Bangla, on the map, reachable by hired rickshaw / CNG (ride: true), GPS works, poster slots near it.
- More posters and billboards in the new land if the owner wants (data/posterSlots.json → countNew).
- Rows in the north have NEGATIVE numbers (row -6 is the new north edge); cols 14..19 are the new east side. Use layout.crossingCentre / jx / jz, never minX + col * pitch.
- Performance: first play stays under ~15 MB (stream new models by area like the hotels); 30+ fps on a mid-range Android.
- Tests: tools/smoke-test.js, tools/grow-check.js (make a baseline from the current main first: git worktree add <dir> main, then --root <dir> --write <file>; everything old must stay put), tools/hotel-check.js, tools/class-check.js, tools/world-check.js. Take screenshots of every new place and look at them. No console errors.
- The cloud sandbox cannot reach the three.js CDN: npm i three@0.170.0 into the scratchpad and pass --three <that folder>/node_modules/three to the tools.
- Finish as CLAUDE.md says: update CHANGELOG, GAME_SPEC, HANDOFF, tick C4 in ROADMAP-3, commit, push, then make a pull request into main and merge it when all tests pass, and tell me how to test on my phone in 5 steps, known issues, and what comes next (C5).
