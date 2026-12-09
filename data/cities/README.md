# City data folders (Roadmap 3)

The game loads ONE city at a time. Shared settings live in `data/*.json`. A city can replace
any of them with its own copy:

1. Put the file in `data/cities/<city id>/`, with the same name (e.g. `data/cities/city2/world.json`).
2. Add the name (without `.json`) to that city's `files` list in `data/cities.json`.
   Content-Service files (e.g. `places`) go in the `content` list instead.

The city's file replaces the whole shared file (no mixing).

**Patches (Roadmap 3 C5).** A city that only changes a few things in a shared file lists the name
in `patches` instead. Its file is then MERGED over the shared one (`src/core/config.js → mergePatch`):
objects are merged key by key (so a weight table like `{ "rickshaw": 0 }` changes one weight and keeps
the others), lists and plain values replace the shared ones, `null` deletes a key. Shoumik City
(`city2`) uses `files` for districts and terrain, `content` for places and hotspots and `patches`
for everything else (world, landmarks, boats, airport, travel, traffic, shops, signboards...).
White Mountain City (`city3`, Roadmap 3 C6) is built the same way, plus a `weather` patch (drizzle).

Things City 3 added that any city can use:
- `terrain.json → river.channels`: extra river strips in the countryside ([c0, r0, c1, r1] in
  junction units), e.g. to carry a river that crosses the city (a `water` area with `bridges`) on
  into the hills and the sea.
- A list in a patch replaces the whole list: to change one entry of `dayNight.json → keys`, copy the
  whole list into the patch.
- To drop a shared real 3D model and use the code-built body, write `"model": null` in the vehicles
  patch (`null` deletes the key). `types.bus.decks: 2` = the code-built double-decker.
- `streetExtras.json → phoneBoxes.count` > 0 = red phone boxes; `subways.text` and colours =
  the entrance sign (SUBWAY, UNDERGROUND...).

`arrival` in `data/cities.json` says which travel counter (that city's `travel.json → counters`)
each travel mode arrives at. Places may carry `missionSpot: true` + `missionKinds` (data for the
future missions of Roadmap 4; never on religious places). Files a city does not list come from
`data/` as usual, so rules, prices, weapons, lessons and quizzes stay the same in every city.

Breaking City (`breaking`) uses the shared files and has no folder of its own.

To test a city before it can be bought: open the game with `?debug=1&autostart=1&city=<id>`.
Players can only use `?city=` for cities they have already unlocked.
