# Masterwork Gear Planner

A gear planner for Conquest of AzerothCore characters. Work in progress; see [PLAN.md](PLAN.md).

The planner is the home page: choose a class (CoAC's custom classes included) and race, fill the gear
slots, and see the stats. A build lives in the page's link, so sharing the link shares the build, and
the last build is kept in the browser. The item browser is at `#/items`.

Live at [fourcourtjester.github.io/CoAC-Masterwork](https://fourcourtjester.github.io/CoAC-Masterwork/). A fan
project for [Conquest of AzerothCore](https://coa-core.org/), not made or endorsed by Blizzard.

The **Masterwork** add-on copies your in-game character as a planner link (`/mw copy`).
Download it from [Releases](https://github.com/FourCourtJester/CoAC-Masterwork/releases/latest);
the repository's releases are the add-on's, and the site itself deploys from `main`. See
[docs/addon.md](docs/addon.md).

If it's useful to you, you can support it through
[GitHub Sponsors](https://github.com/sponsors/FourCourtJester) or
[Ko-fi](https://ko-fi.com/fourcourtjester).

## Development

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

## Item data

**To refresh the data, run `npm run update` (details in [docs/updating-data.md](docs/updating-data.md)).** It covers extracting
the client DBC files, rebuilding, changing phases, and troubleshooting.

The app reads `public/data/items.json`, generated from the CoAC server repository
([Conquest-of-AzerothCore/azerothcore-wotlk-coa](https://github.com/Conquest-of-AzerothCore/azerothcore-wotlk-coa)).
The generated file is committed, so you only need the pipeline to refresh it.

The pipeline has three steps (plus the client's DBC files and icons, which `npm run update` also
extracts):

1. `npm run data:fetch` makes a shallow, sparse clone of the server repository into `data/server`:
   the world database package, the SQL updates and the modules' SQL. The source repository and ref
   are set in `config/data-source.json`.
2. `npm run data:build-db` builds the world database in MySQL 8 the way the server does: it imports
   the package, applies every SQL update and module SQL file in the server updater's order, and
   dumps the tables the extractor needs into `data/cache/world`. It takes about 10 minutes.
3. `npm run data:extract` turns those tables into `public/data/items.json`.

`npm run data` runs all three against a local MySQL. With Docker instead of a local MySQL, run
`npm run data:docker`. It starts the `mysql` service from `docker-compose.yml` and runs the
client commands inside that container.

For a quick look without MySQL, `npm run data:extract -- --package-only` reads the package zip
directly. That data is missing the server's later SQL updates, so don't commit it.

### Content phases

`config/content.json` controls which content is included:

- `currentPhase`: the highest phase to include. Override it for one run with
  `npm run data:extract -- --phase 2`.
- `phases`: the phase list, each with an optional `levelCap` (highest required level of gear, and
  highest quest level) and `itemLevelCap` (highest item level, or caps by quality such as
  `{ "default": 65, "epic": 61 }`).
- `maps`: the phase of each map. Unlisted maps use `defaultPhase`.
- `difficultyPhases`: the earliest phase for Heroic (1), Mythic (2) and Ascended (3) drops.
- `pvpPhase` and `pvpStats`: hold PvP gear back to a later phase. Not set: PvP gear is
  included like any other.
- `crafting`: which professions count and the highest skill rank.
- `vendorLists`: vendor lists that NPC scripts open (marks and token exchanges), with a name,
  the NPCs that open them, and a phase.
- `sourcePhases`: pins individual sources, for example `"vendor:12785": 2`.
- `includeItems` and `excludeItems`: per-item overrides.

An item is included when one of its sources is available in a phase up to `currentPhase`. Quest
rewards also wait for their prerequisite quests and their required and starting items, crafted
items for their recipe, and items from containers for the container.

Sources the data can't place (vendor lists not in `vendorLists`, creatures with no known map) are
listed in `reports/unplaced-sources.json` after each extraction.

### Known gaps

- Random suffix rolls ("of the Bear" style) need `RandPropPoints.dbc`; durations and radii in spell
  text need `SpellDuration.dbc` and `SpellRadius.dbc`; vendor token prices need
  `ItemExtendedCost.dbc`; faction names need `Faction.dbc`. `npm run update` extracts them all.
- Fishing isn't modelled as a source, so crafts needing fish (mostly cooking) count as blocked.
- Some raid loot comes from caches filled by C++ when opened (Cache of the Fire Lord, Manastorm
  caches), so the data can't see it.

## License

The planner's code and the Masterwork add-on are under the MIT license ([LICENSE](LICENSE)), the same
as [Hourglass](https://github.com/FourCourtJester/coac-hourglass).

That license covers only the code written for this project. It doesn't cover the game material the
planner shows, which belongs to its owners and isn't ours to license:

- Item, spell, talent and class data under `public/data/` is extracted from the
  [Conquest of AzerothCore server repository](https://github.com/Conquest-of-AzerothCore/azerothcore-wotlk-coa)
  (GPL-2.0) and the game client. CoAC's custom content (its classes, items and systems) is the CoAC
  team's.
- Icons, artwork and other client assets under `public/` are Blizzard Entertainment's.

World of Warcraft and Blizzard Entertainment are trademarks or registered trademarks of Blizzard
Entertainment, Inc. This is a free, unofficial fan project, not affiliated with or endorsed by
Blizzard Entertainment or the Conquest of AzerothCore team.
