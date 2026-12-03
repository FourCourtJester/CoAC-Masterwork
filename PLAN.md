# CoAC Gear Planner: Project Plan

A static single-page app for Conquest of AzerothCore (CoAC) characters: class and race selection, talents, gear slots, an item browser, an enchant browser, stat weights, and a stat summary. Based on the feature set of the BisBeard mirror (bisbeard-coa.pages.dev), rebuilt from data we extract ourselves.

## Goals

- Item browser with search and filters (slot, quality, stats, source, item level)
- Gear slots where the user equips items and sees their effect on stats
- Enchant browser filtered by slot and item type
- User-editable stat weights, with a score per item (weighted sum of its stats)
- Stat summary that totals base stats, gear, and enchants
- Class and race pickers
- Talent trees, applied to stats once the data supports it (phase 4)

## Non-goals (for now)

- Accounts, server-side storage, or sharing. Everything lives in the browser.
- Live sync with the server or any third-party API.
- Full talent-effect modeling in the first release.

## Data source

All data comes from the CoAC AzerothCore fork: https://github.com/Conquest-of-AzerothCore/azerothcore-wotlk-coa

The world database ships as `data/coa-world/coa-world-20260912.zip` (93 MB). It contains one SQL dump per table. `data/coa-world/baseline.json` lists the tables and their checksums, which we can use to verify the dump.

Relevant tables in the zip:

| Purpose | Tables |
|---|---|
| Item stats, slot, quality, level, class | `item_template` (138 columns, about 562k rows) |
| Stat IDs | Enum in `src/server/game/Entities/Item/ItemTemplate.h` (5 = intellect, 6 = spirit, 7 = stamina) |
| Set bonuses | `itemset_dbc`, `item_set_names`, `item_set_names_locale` |
| Enchants | `spellitemenchantment_dbc`, `item_enchantment_template` |
| Talents | `talent_dbc`, `talenttab_dbc`, `spell_dbc` (234 columns) |
| Classes and races | `chrclasses_dbc`, `chrraces_dbc`, `ascension_custom_class`, `ascension_custom_class_race`, `ascension_custom_class_spell` |
| Drop sources | `creature_loot_template`, `gameobject_loot_template`, `reference_loot_template`, `item_loot_template`, and others |
| CoAC-specific items | `item_template_ascension_compat` (not yet checked) |

### Verified

- Parsing `item_template` from the dump works. Item 10012 (Crown of Prophecy) matches the BisBeard record: item level 65, required level 60, quality 4, slot 1, intellect 18, spirit 19.
- The `stat_type` enum values match the source code.

### Not yet verified

- Which rows are CoAC-specific versus base game content.
- How BisBeard assigns its source categories (raid, dungeon, PvP, and so on). Likely from the loot tables, but unconfirmed.
- How talent effects translate to stats. Requires `spell_dbc` and `talent_dbc`.

## Architecture

```
data/           raw inputs (zip reference, or extracted SQL, gitignored if large)
scripts/        extraction: SQL dump -> JSON
public/data/    generated JSON, one file per phase and category
src/            SPA (framework TBD)
```

- Static site with no backend
- Generated JSON is the only data source the app reads
- Items cached in IndexedDB, keyed by a data version hash, to avoid re-downloading the catalogue. BisBeard uses the same approach.
- Stat weights and gear saved to localStorage or a URL parameter

Open decision: framework (plain TypeScript with Vite, or React). Recommend Vite plus React for the component-heavy UI.

## Extraction pipeline (phase 1)

1. Read the zip and stream each table's SQL.
2. Parse `INSERT INTO` tuples (handle escaped and quoted strings).
3. Map `stat_type1..10` / `stat_value1..10` to named stats.
4. Map `itemset` to set names and bonuses.
5. Write JSON with a stable schema and a version hash.

Parsing `item_template` took under a minute in a quick test, so the pipeline is fast enough to rerun on every data update.

## Phases

### Phase 1: Item data
- Extraction script with tests against known items
- Item JSON output, one file per phase and category
- Verify a sample of items against the in-game tooltip

### Phase 2: Item browser (read-only)
- Search, filters, sorting
- Item detail view
- IndexedDB caching with version hash

### Phase 3: Gear planner, no talents
- Class and race pickers
- Gear slots and equip/unequip
- Enchant browser
- Stat weights and item scoring
- Stat summary

### Phase 4: Talents
- Extract talent and spell data
- Model the stat effects of the simplest talents first
- Expand coverage and test against in-game stats

## Testing

- Extraction: known-item checks (for example, Crown of Prophecy), row counts, schema checks
- Scoring: unit tests for the weighted-sum math
- UI: spot-check against the in-game character sheet where possible
- Layout baseline: Chrome, maximized on a 1920×1080 screen, no bookmarks bar (a viewport of about
  1920×950). Everything should fit there without scrolling; smaller windows may scroll, but the
  sheet should still line up (the stats panel seven slots tall, weapons level with the eighth slot)

## Open questions

1. Is the item browser meant to cover all of `item_template` or only CoAC-relevant items?
2. Which phases or content tiers should the first release include?
3. Do we keep the CoAC-only scope, or support other realms later? BisBeard supports six realms.
4. Licensing: the repo is GPL-2.0. Confirm that publishing extracted data is acceptable, and whether to credit the source repo.
5. Should the tool be affiliated with or named after BisBeard? Recommend a distinct name.

## Road to 1.0

In order:

1. General clean-up.
2. Talent trees: the full trees, not just talents that change stats.
3. Short share links: Copy link carries the character as one packed code (`#/?b=…`, versioned,
   base64, name included) instead of today's query string, which reaches ~1,000 characters for a
   full rolled build; old links still open. Rolls go by the server's suffix id rather than their
   name, so a renamed suffix doesn't drop off. The code carries each slot's enchant too. Import
   and Export buttons (paste or copy the bare code, like BISBeard) only if the link turns out not
   to be enough.

## Next up

Preset stat weights per spec are out of scope: weights are the player's own.

- Stray drops still leaking through (picking up 2026-12-04). Some items still list several bosses
  or zones as drop locations when they really drop from one: the stray loot rows that
  `pruneNoiseDrops` (`scripts/extract/sources.ts`) filters out, where it drops sources at 1% or
  less beside a better drop, don't catch them all. Collect the items that show it, see what their
  extra sources have in common (chance, loot table, creature), and tighten the filter.
- Q&A pass on enchants: several that should be there are missing (Crusader, for one). Go through
  the enchant list against what players can get and find why each missing one is dropped in
  `scripts/extract/main.ts` (no source found for its spell, source or level phase too late, an
  item class `enchantsGear` turns away, or no client enchantment data), then fix each cause.
  While there: an all-stats enchant (the chest's) lists every stat on its gear slot; show it as
  "+4 Stats" instead. `enchantShort` (`src/planner/enchants.ts`) can catch it with no manual list:
  the five primary stats all equal and nothing else.
- Item browser filter overhaul (Armor/Weapons toggle, stat groups, DPS, special effects).
- Exclude a stat in the item filters (`src/browser/ItemFilters.tsx`, `query.ts`), for both the item
  browser and the slot picker: "no Spirit" for a melee build. An added stat starts as included, as
  now; clicking its tag flips it to excluded ("− Spirit", red border), and × still removes it. Items
  must have every included stat and none of the excluded. Links write an excluded stat with a
  minus (`stats=agi,-spi`), so old links still open. Judge items by their base stats, like the
  include filter: random rolls ("of the Owl") don't hide an item.
- Group the "Add a stat…" dropdown with `<optgroup>`s (`src/browser/ItemFilters.tsx`, used by the
  item browser and the slot picker). Today it's one flat list. Use the character sheet's groups
  (`STAT_GROUPS` in `src/planner/statLines.ts`: Attributes, Physical, Spell, Defense,
  Resistances...) so a stat sits under the same heading in both places, with stats no group
  holds under Other. Fits with the exclude toggle and the filter overhaul above.
- Shorter share links (`src/planner/build.ts`, `rolls.ts`). A full character with enchants is
  around 600 characters today; aim for 200–250. Where the length goes:
  1. Slot names repeat for every piece (`shoulder=`, `trinket2=`, `mainHand=`). Write the gear as
     one list in the sheet's slot order instead, with empty slots left blank.
  2. Rolls are spelled out (`of+Critical+Might`, about 25 characters each). Write a number
     instead. It has to stay the same across data refreshes, so use the game's own ID for the
     roll, not a position in a list.
  3. The separators `;`, `~` and `,` come out as `%3B`, `%7E` and `%2C`, three characters each.
     Pick separators that links leave as they are.
  Old links must keep opening: the planner reads both formats and writes only the new one.
- Before launch: rename the repository to its final name, "Masterwork" (the site becomes the
  Masterwork Gear Planner, after the item rank; a sim, here or in its own repository, is to be
  Hourglass). Things that name it today: the GitHub
  link in `src/App.tsx`, `ISSUES_URL` in `src/data/links.ts`, and the live link in `README.md`.
  `package.json` and the Docker MySQL container (`docker-compose.yml`, `scripts/update.ts`) only
  say `coa-bis` and can stay. GitHub redirects the repository and git remotes, but the Pages site
  moves to the new path with no redirect, so links to the old site stop working; do it before
  sharing the site. Saved characters live in the browser per site address
  (`fourcourtjester.github.io`), so they survive the move. Leave the cache's IndexedDB name
  (`coa-bis`) alone.
- Consumables: a fourth center panel beside Stats, Stat weights and Talents (`StatSummary`'s
  views) to pick the character's consumables (flask or elixirs, food, weapon oil or stone,
  scrolls, and the like). They count in the stats and stat tooltips like enchants, are saved with
  the character and carried in share links, and are gated by phase. Needs the consumables
  extracted with their buff's stats; not started.
- Hit caps, server against client (Issue 5 with the CoAC team). The client's `Constants.lua` has
  `HIT_CAP_MELEE`/`RANGED` 8, `HIT_CAP_SPELLS` 17, `HIT_CAP_AUTO_ATTACK` 27, `_PVP` 23, melee and
  ranged PvP 5, spells PvP 4, and `HIT_CAP_TITANS_GRIP_REDUCTION` 6; behind
  `CONFIG_USE_CUSTOM_BASE_MISS_CHANCE` it uses 14/14/14/33/29 instead. The server agrees on spells
  (17% and 4%, `Unit::MagicSpellHitResult`) but needs 9% and 28% for melee
  (`Unit::MeleeSpellMissChance` counts the 1% a boss ignores). The planner uses the server's
  numbers; if the team says the client is right, change `CAPS.hitMelee` and `hitDualWield`. The
  dual-wield penalty hits both hands' auto attacks; off-hand-only bonuses (Fury Mastery's aura)
  aren't counted. Titan's Grip lets the hands take two-handers, but its hit cap reduction isn't
  counted.
- Word every stat tooltip like the game's own, which players know. The data update (with the
  client) now writes the game's texts to `reports/client-tooltips.md`: the global strings
  (`CR_HIT_MELEE_TOOLTIP` and the like) and CoAC's own lines about hit and caps. Hit is done from
  the in-game screenshots; template the rest from that report, keeping the server's numbers.
  Spell Hit is done too. The report has the 3.3.5 strings (`CR_*_TOOLTIP`, `DEFAULT_STAT*_TOOLTIP`,
  `RESILIENCE_TOOLTIP`, `MANA_REGEN_TOOLTIP`...) and how `PaperDollFrame.lua` fills them, but not
  CoAC's "required to never miss a raid boss" sentence, which lives outside the scanned Lua.
- Visual pass on the site's tooltips (`data-tip`, `src/ui/TipLayer.tsx`): they're plain text for
  now. Stat tooltips should let a player tally where a stat comes from at a glance, in this order:
  1. A header: just the stat's name.
  2. Every source that adds to it, as label/value rows (base, race, gear, enchants, talents,
     racials, what each attribute gives), with the total.
  3. A rule (`<hr />`), then the game's own tooltip text (see the item on wording above).
  4. A colour pass: header, values, the game's text and anything that matters (caps, a racial
     waiting for a weapon) each in their own colour, readable in both themes.
  The breakdowns already in some tooltips (hit, spell crit, caps) move into this layout. Keep the
  short tooltips (buttons, links) as they are.

## Parked

Waiting until a player asks for it.

- Split Crit and Haste like Hit: Ratings always physical, Spell Haste in the Spell panel, then drop
  `RatingContext.caster`. Hardly any item splits them (2 with spell crit, 5 with spell haste,
  against about 1,600 and 770 with the shared ratings), and at level 60 haste rating is the same
  for melee and spells. Casters' Crit under Ratings still shows spell crit; Spell Crit is in the
  Spell panel either way.

## To verify in game

### Reputation and holiday vendors above the item level cap

These vendors sell gear above phase 1's loot caps (epics 61, everything else 65), so the cap
excludes them. If one of them is selling this gear in game, add its npc_vendor entry to
`vendorLists` in `config/content.json` with `"itemLevelCap": false`, as done for the Mark of
Triumph Exchange and Terrance Denman's rings. Then run the data update.

| Vendor (npc_vendor entry) | Faction | Gear above the cap | Examples |
|---|---|---|---|
| Penney and Nardstrum Copperpinch, Wulmort and Khole Jinglepocket (13420, 13429, 13433, 13435) | Winter Veil | 2 | Musket of the Gate Warden (68 epic), Crystalized Water Spike (72 epic) |

To list them again after a server update: lift the cap for every vendor for one run (make
`uncappedVendor` in `scripts/extract/main.ts` return true for any vendor), extract to a scratch
folder, and compare its items with a normal run.

### Settled

- The reputation quartermasters sell their item level 67 and 71 gear in phase 1 (Meilosh checked in
  game; Halrin Kenari, Miranda Breechlock and Lokhtos Darkbargainer taken to sell the same way):
  they're in `uncappedSources`. The Winter Veil vendors stay out: they only appear for the holiday.
- The Silithus Abyssal Council (the Dukes, Templars and Lords) and Alterac Valley's bosses are
  disabled on the server: they stay unplaced, so their loot stays out.

## Repo setup

```
coa-gear-planner/
  PLAN.md          this file
  README.md        user-facing description (write after phase 2)
  scripts/         extraction
  public/data/     generated JSON
  src/             app
```

Pull requests to `main` publish the site, so each one updates the changelog in `src/changelog.ts`
(the planner's Changelog box) at the same time. The pull request template has the checklist.

Do not commit the 93 MB zip or the 208 MB extracted SQL. Generate the JSON in the repo and commit only the output, or fetch the zip in CI.
