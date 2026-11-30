# CoA Gear Planner

A gear planner for Conquest of Azeroth characters. Work in progress; see [PLAN.md](PLAN.md).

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

The app reads `public/data/items.json`, generated from the CoA server repository
([Conquest-of-AzerothCore/azerothcore-wotlk-coa](https://github.com/Conquest-of-AzerothCore/azerothcore-wotlk-coa)).
The generated file is committed, so you only need the pipeline to refresh it.

The pipeline has three steps:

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
- `phases`: the phase list, each with an optional `levelCap` (highest required level).
- `maps`: the phase of each map. Unlisted maps use `defaultPhase`.
- `sourcePhases`: pins individual sources, for example `"vendor:12785": 2` for a vendor whose
  location says nothing about when its goods are available.
- `includeItems` and `excludeItems`: per-item overrides.

An item is included when one of its sources is available in a phase up to `currentPhase`. Quest
rewards also wait for the quest's required and starting items, so a quest given in a city but
started by a raid drop lands in the raid's phase.
