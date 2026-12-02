# City data folders (Roadmap 3)

The game loads ONE city at a time. Shared settings live in `data/*.json`. A city can replace
any of them with its own copy:

1. Put the file in `data/cities/<city id>/`, with the same name (e.g. `data/cities/city2/world.json`).
2. Add the name (without `.json`) to that city's `files` list in `data/cities.json`.
   Content-Service files (e.g. `places`) go in the `content` list instead.

The city's file replaces the whole shared file (no mixing). Files a city does not list come from
`data/` as usual, so rules, prices, weapons, lessons and quizzes stay the same in every city.

Breaking City (`breaking`) uses the shared files and has no folder of its own.

To test a city before it can be bought: open the game with `?debug=1&autostart=1&city=<id>`.
Players can only use `?city=` for cities they have already unlocked.
