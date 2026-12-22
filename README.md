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

## Game data

The planner extracts nothing itself. Its data (items, enchants, consumables, spells, talents and
classes), the schema it codes against, and the shared icons, talent backgrounds and colours come from
[Spellbook](https://github.com/FourCourtJester/CoAC-Spellbook), which Masterwork, Hourglass and
Vanguard share. Spellbook is pinned as the `coac-spellbook/` submodule at a `data-*` tag.

Clone with `git clone --recurse-submodules`, or run `git submodule update --init` in an existing
clone. `npm run dev` and `npm run build` copy the pinned data into `public/data/` first (`npm run
sync`). The icons, talent backgrounds and site logos load from Spellbook's Pages.

To take a new data release:

```bash
git -C coac-spellbook fetch --tags
```

```bash
git -C coac-spellbook checkout data-<version>
```

Then commit the new pin. Requests for new fields or data fixes go to Spellbook.

### Known gaps

- Fishing isn't modelled as a source, so crafts needing fish (mostly cooking) count as blocked.
- Some raid loot comes from caches filled by C++ when opened (Cache of the Fire Lord, Manastorm
  caches), so the data can't see it.

## License

The planner's code and the Masterwork add-on are under the MIT license ([LICENSE](LICENSE)), the same
as [Hourglass](https://github.com/FourCourtJester/coac-hourglass).

That license covers only the code written for this project. It doesn't cover the game material the
planner shows, which belongs to its owners and isn't ours to license:

- Item, spell, talent and class data (from Spellbook) is extracted from the
  [Conquest of AzerothCore server repository](https://github.com/Conquest-of-AzerothCore/azerothcore-wotlk-coa)
  (GPL-2.0) and the game client. CoAC's custom content (its classes, items and systems) is the CoAC
  team's.
- Icons, artwork and other client assets (served from Spellbook) are Blizzard Entertainment's.

World of Warcraft and Blizzard Entertainment are trademarks or registered trademarks of Blizzard
Entertainment, Inc. This is a free, unofficial fan project, not affiliated with or endorsed by
Blizzard Entertainment or the Conquest of AzerothCore team.
