# Masterwork Gear Planner: Project Plan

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
4. ~~Licensing~~ (settled 2026-12-18): the code and add-on are MIT, like Hourglass; the README credits
   the server repo (GPL-2.0) and leaves CoAC's and Blizzard's material to them.
5. Should the tool be affiliated with or named after BisBeard? Recommend a distinct name.

## Road to 1.0

In order:

1. General clean-up.
2. ~~Talent trees~~ (done 2026-12-04): the full trees, not just talents that change stats.
   Extraction keeps every talent with its cost, the points to unlock it (`unlock`), what it
   `requires`, and the specs whose signature it is; each class gets `talentPoints` from
   CharacterAdvancementEssence.dbc (the highest row at or below the level cap; 26/25 at 60), and
   the planner falls back to 26/25 without it. The rules live in `src/planner/talentTree.ts`, as
   the server checks them (AscensionCoATalentState.cpp): a talent unlocks once the points spent
   in its tree on talents that unlock sooner reach its own; the signature is rank 1 with the
   spec, out of class points; granted talents count once their `requires` are learned. A saved
   build that breaks a rule still counts; the view lists what it breaks.
   Order (2026-12-04): each tree lists its talents by row, then column, as the game places them,
   then by the points spent in the tree to unlock them, level and name. The row and column are
   two floats that start two bytes into CharacterAdvancement field 99 (column first): the fields
   there aren't all 4 bytes wide. Read from the probe dump (Frenzied Roar: column 5, row 8; Son
   of Ursoc: column 2, row 9). Checked in game for Grovekeeper's class and spec trees
   (2026-12-04); if another class looks off, `npm run data:probe-layout -- --class <id>` lists
   each tab in that order (`data/talent-layout-probe.txt`). The full trees need the same layout.
   Lines (2026-12-05): the game draws a line to each talent from its ConnectedNodes
   (Descension_TalentUI's TalentTreeBase.lua; the lower talent names the ones above it), a
   uint32 array that starts 3 bytes into field 103 (byte 415), read as up to 8 ids until a 0.
   The extraction keeps the ones in the same tree as `connects`. Found by
   `npm run data:probe-connections` (`data/talent-connections-probe.txt`). Each line is straight,
   with an arrowhead at the edge of the talent it opens (CALineConnectionMixin). Data without
   `connects` falls back to guessed lines (the next row down, two columns either side).
   Tooltips and backgrounds (2026-12-04): a talent's details are a WoW-style tooltip beside its
   icon (no side panel). Each tree has the game's background, found by name in the client's
   textures by `scripts/icons/treeBackgrounds.ts` during the icon step (no DBC names them):
   `public/talent-backgrounds/<class-id|spec-id>.jpg`, picks in `reports/talent-backgrounds.md`,
   corrections in `config/talent-backgrounds.json`. Spec tokens (ChrSpecs field 2) are kept for
   the match. Unverified until a client run.
3. ~~Conditional buffs~~ (done 2026-12-04): every buff the character casts from its own talents
   (Flourishing Growth, Primal Awakening, the Ancients, Golem Form, Protective Roar, Rock Barrier)
   is listed under "Conditional buffs" in the Talents view, off by default. Switched on, it counts
   in Stats under its own "Conditional" row in the tooltips; item scores leave it out. Choice key
   `<id>b` (in links as `1003b-1`). A track tier holding only buffs leaves the track for that list
   (switching one on picks it); a mixed tier (Ranger's Horn of War beside Battle Prowess) stays
   in the track and its buff shows under Conditional once picked. Extraction keeps cast health
   and armor buffs and drops what a cast spell does that isn't a buff: penalties it puts on
   enemies (Witchblight's -100% hit) and guaranteed crits, parries or blocks for the next few
   attacks (Annihilation, Counter Stance). Group and world buffs are out of scope. Debuffs on the
   enemy that help the character (Earthmother's Precision) keep their own toggle, on by default.
   Conditionals (2026-12-04): the list, now "Conditionals", holds every learned talent that isn't
   always on, on the same `<id>b` key: cast buffs (`notCounted: 'active'`), buffs a proc gives the
   character (`'proc'`: an aura 42 or 231 trigger spell landing on the caster or its party/raid,
   counted at its most stacks, SpellStackAmount, kept in `stacks`), and bonuses in a form
   (`'form'`). A spell naming forms but carrying SPELL_ATTR2_ALLOW_WHILE_NOT_SHAPESHIFTED (field 6,
   0x80000) works unshifted too, as the server's `IsNeedCastPassiveSpellAtLearn` has it, so it's
   always on. A track tier of procs stays a choice; only cast buffs leave the track. Procs the
   server casts from a script (`Cast(player, player, X)` in src/server/coa) without a trigger
   spell aren't found; their tooltips still say what they do. Gear-gated passives (a shield's
   `'weapon'`) are still listed only: the server applies them with a fitting item equipped, so
   counting them from the equipped gear is a later step.
4. ~~Short share links~~ (done 2026-12-04): `n=name&c=..&r=..&s=..&g=item-roll+enchant.…&w=str2_hit1.5&t=1001-2`,
   gear in `GEAR_SLOTS` order (frozen: links depend on it), rolls by the game's ID, weights by the
   short codes in `WEIGHT_CODES` (also frozen). About 250 characters for a full character, down
   from ~570; old links still open. Import and Export buttons (paste or copy the bare code, like
   BISBeard) only if the link turns out not to be enough.
   Old-format links open only through the release that brings the short links (the PR after
   #15). In the release after that, drop them:
   - `parseBuild`: the branch without `g` (a parameter per slot key) and `e` (`parseEnchants`,
     then unused: remove it and its test).
   - `parseWeights`: the `k:v,` branch. `parseTalents`: the `:` and `,` separators.
   - `x` (rolls by name): new links write it only for a roll without an ID, which ends once the
     refreshed data has IDs for every roll. Check that none is left (every `RandomEnchantOption`
     has `id`), then drop `x` from both sides, make `id` required in the schema, and remove
     `serializeRolls`/`parseRolls` if nothing else uses them (saved characters keep rolls by
     suffix in local storage, not through these).
   - The tests that read old links (`build.test.ts`, `statLines.test.ts`, `talents.test.ts`,
     `enchants.test.ts`), and the "before 2026-12-04" notes in the doc comments.
   The changelog entry for that release says links shared before 2026-12-04 no longer open.

## Next up

Preset stat weights per spec are out of scope: weights are the player's own.

- Before the merge to main (asked 2026-12-07, after QA passed): done, and merged in #21.
  - Hourglass isn't ready yet (close, though): the top bar marks it Soon and "Sim this build" is
    dimmed. Set `HOURGLASS_LIVE` in `src/data/links.ts` to true to turn both back on.
  - Each character has an optional description, set in the creator and shown after the name in the
    header and the character menu. It stays in the browser; share links don't carry it.
  - No name length limit: long names and descriptions are cut off with an ellipsis.
- Character wizard redo (done 2026-12-07, for the pull request after the Hourglass one): a link
  from the add-on (`src=addon`) opens `src/planner/ImportWizard.tsx`, the character creator with
  two more steps (`CharacterCreator`'s `steps`), the step list beside the title:
  1. Character: name, description (empty), race, class and spec, filled from the link.
  2. Conditionals: the Conditionals view, with what was up in the game already switched on.
  3. Consumables: the same, for the flask or elixirs, food and weapon oils.
  Save makes the character, with the reviewed talents and consumables, and opens it in the planner.
  Steps 2 and 3 are worked out as step 1 is left, again only if the class or spec changed, so going
  Back keeps what was switched. Other shared links keep the one-step creator.
  - The game state comes from Masterwork 0.2.0 (`a`, `f`, `wm`/`wo` in `docs/addon.md`), read by
    `src/planner/fromGame.ts`: class buffs by any rank's spell (`ClassBuff.auras`, including the
    Greater copies), talent conditionals by the buff they cast or proc (`TalentEffect.aura`) or
    the form they need (`TalentEffect.forms`), flasks, elixirs and food by their buff
    (`Consumable.buff`, food's Well Fed), oils and stones by the name on the weapon's tooltip
    (`Consumable.enchantmentName`). A 0.1.0 link still gets the steps, with nothing switched on
    and a line saying to update the add-on.
- Filters are complete for now (2026-12-07): the user has all the item and picker filters they
  want. Revisit only on request.

- Stray drops still leaking through (picking up 2026-12-04). Some items still list several bosses
  or zones as drop locations when they really drop from one: the stray loot rows that
  `pruneNoiseDrops` (`scripts/extract/sources.ts`) filters out, where it drops sources at 1% or
  less beside a better drop, don't catch them all. Collect the items that show it, see what their
  extra sources have in common (chance, loot table, creature), and tighten the filter.
  Done (2026-12-04): random pools. Loot tables of 500 or more items (CoAC's Dungeon Spoils
  (Heroic) and (Mythic), about 1,000 dungeon items each, which the Heroic and Mythic copies of
  the Stockade bosses, Obsidian Sentinel and Malor the Zealous roll per kill) no longer count as
  those creatures' drops, so each Heroic or Mythic item takes its own dungeon's drops instead.
  Heroic Gahz'rilla Fang and Scale Armor drop out: Gahz'rilla has no Heroic copy, so a pool roll
  was their only drop. Next: the other stray drops still showing, if Q&A turns any up.
- Enchants still missing on purpose or for want of a source (checked 2026-12-04): formulas from
  ZG, MC, BWL and AQ and CoAC's own phased formulas (they come with their phase); TBC and Wrath
  enchants sold only as scrolls; ring enchants (over 300 Enchanting); and, with no source on the
  server, CoAC's "Recipe: Enchant Weapon - …" items (Brutal Crusader and the like), the Held In
  Off-hand enchants and Enchant Bracer - Minor Health. Formulas teach through a learning spell
  (Spell.dbc effect 36), which `collectSources` follows.
- Renamed (2026-12-04): the repository is `CoAC-Masterwork` and the site the Masterwork Gear
  Planner, after the item rank. The repository's address is `REPO_URL` in `src/data/links.ts`.
  `package.json` and the Docker MySQL container (`docker-compose.yml`, `scripts/update.ts`) still
  say `coa-bis` and can stay; leave the cache's IndexedDB name (`coa-bis`) alone too. The Pages
  site moved with no redirect from `/CoAC-BiS/`. Saved characters live in the browser per site
  address (`fourcourtjester.github.io`), so they survived the move.
- CoAC's site moved (2026-12-07): coa-core.cc became coa-core.org, at least the seventh address
  since we started. Every link builds on `COAC_DOMAIN` in `src/data/links.ts`; when it moves again,
  change that, the favicon in `index.html` and the link in `README.md`. The item pages
  (`/items/<id>`), crest (`/assets/crest.svg`) and landing video (`/assets/media/landing2.webm`)
  are assumed to keep their paths; check them on the new site. The crest and the video are
  hotlinked and hide themselves if they fail to load.
- Hourglass, the CoA Hourglass Raid Sim, in its own repository: done. The top bar links to it, and
  the planner's "Sim this build" button opens the character's spec page there with the build's
  share link (`docs/addon.md`).
- Shared data with Hourglass (decided 2026-12-06). Masterwork and Hourglass will share the derived
  data and some code. For now the pipeline and its outputs are perfected here, in this repo; once
  both sides are happy they split out into a repository of their own. That repository will own:
  - the pipeline (fetch, DB build, extract, DBC tooling, `config/content.json`, the hand-kept
    lists);
  - the outputs (`items.json`, `spells.json`, manifest, icons, reports);
  - the schema;
  - the share-link spec;
  - fixtures both apps' stat math is checked against.

  Order (agreed 2026-12-06):
  1. Meet Hourglass's data requirements on the dev branch.
  2. Open a PR from the dev branch to `main`, reviewed with care, since merging publishes the site
     to players. Done: merged 2026-12-07 (FourCourtJester/CoAC-Masterwork#21, "Ready for
     Hourglass").
  3. Keep the Mythic work (`claude/mythic-phase-2`) as its own PR
     (FourCourtJester/CoAC-Masterwork#20). Left alone until the server releases Mythic. Its
     extraction changes reached `main` with the dev branch; the phase switch itself went out from
     the dev branch for Mythic's release on 2026-12-17, which supersedes it.
  4. Then consider splitting the data out.

  The apps keep their own UI, scoring, stat math and sim. Still to settle before the split:
  - How the apps take it: a submodule, or pinned tags (a Go module and an npm git dependency for
    the code, release files per data version for the data). Tags were suggested: no
    `submodules: recursive` in every checkout and deploy, and Hourglass doesn't pull in the
    pipeline.
  - The schema's source of truth (a JSON Schema generating the TypeScript and Go types was
    suggested).
  - Versioning rules (additive is minor, renames and removals major).
  - How Hourglass asks for exports.
  - The release flow from a server push to each app bumping its pin.
  - What moves out of this repo.

  Meanwhile, wanted in `npm run update`:
  - Hourglass's requirements as they're agreed, each as part of the extract.
  - A "since last time" report against the previous `serverCommit`, committed with the data:
    - server files changed, and which of them the hand-kept lists (`CORRECTIONS` and
      `SCRIPTED_GROUPS` in `classBuffs.ts`, `NOT_COMBAT` in `scriptSpells.ts`) or `scriptSpells`
      point at;
    - spells and items added, removed or changed;
    - a draft changelog line.

  Nothing can run the update unattended: it needs the game client. A scheduled check for a new
  `live-*` tag that notifies is the most that could be automated.
- The Masterwork add-on and the round trip through Hourglass (game -> Masterwork ->
  Hourglass -> Masterwork): planned in `docs/addon.md`, with the order of work and open questions.
- Consumables (done 2026-12-04): the fourth center view, `ConsumableList` in `StatSummary`. Flasks
  and elixirs, food, and weapon oils and stones (`scripts/extract/consumables.ts`), stacking by the
  server's `spell_group` (1 battle, 2 guardian, a flask in both, 1001 Well Fed); one oil or stone per
  weapon, fitting its type. Their stats count in Stats under a Consumables part (rating tooltips
  split Gear and Consumables); item scores leave them out. Saved with the character and carried in
  share links (`k=`, item IDs in slot order). Not gated by phase: every one is old-world. Scrolls,
  Juju and the like aren't in; add them as a slot of their own if players ask. `spell_group` joined
  the extracted tables, so the first data update after this rebuilds the database.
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
  Every stat tooltip now uses this layout: a `StatDetail` gives a `tip` (`RichTip` in
  `src/ui/richTip.ts`: head, total, source rows with an optional note, the game's text), the stat
  row passes it as JSON in `data-tip-rich`, and `TipLayer` draws it: header in the accent colour,
  every number in tooltip green, sources at zero dimmed. Ratings (hit, crit, haste, expertise,
  defense...) list Talents, Racials (named in the note), any other source, and Gear (its rating in
  the note), via `bonusRows` and `gearRow` in `statLines.ts`; racials waiting for a weapon are
  dimmed rows. Totals worked out from parts (attributes, attack power, health, armor, avoidance,
  mana regen) list their parts as they're worked out. Conditional buffs switched on get a row
  above Talents. Waiting on the user's review pass.
- ~~Class buffs and stances as conditionals~~ (done 2026-12-06). Each class's `buffs` in
  items.json (`scripts/extract/classBuffs.ts`): the class spells learned by the level cap
  (`classSpells`, at their `progression` rank there), not passive, lasting until cancelled
  (stances) or ten minutes or more, putting an aura on the caster or its party or raid, with the
  stats it gives. `groups` are the server's spell groups whose stack rule lets one be up at a time
  (nested groups followed), plus groups its scripts keep, numbered below zero (Felsworn pacts,
  Pyromancer skins, Guardian formations). `boosts` are the talents whose passive ADD_FLAT or
  ADD_PCT modifiers (all effects, or one) reach the buff's family mask, per rank; the planner
  applies them as the server does (all-effects first, then per effect, each truncated). A Greater
  copy giving the same as its buff is left out. Tower Formation is corrected by hand (block from a
  helper aura; its shield armor isn't counted). In the planner they lead Conditionals, under the
  class's name: switching one on switches off the others sharing a group. Choice key `<spell>s`
  (first rank's ID, in links as `800317s-1`), saved with the talents and kept through tree
  resets. Talent conditionals are a separate list of talent spells, so nothing counts twice.
  Masterwork 0.2.0 sends the buffs up and the import wizard switches them on (Character wizard
  redo, above).

## Parked

Waiting until a player asks for it.

- Split Crit and Haste like Hit: Ratings always physical, Spell Haste in the Spell panel, then drop
  `RatingContext.caster`. Hardly any item splits them (2 with spell crit, 5 with spell haste,
  against about 1,600 and 770 with the shared ratings), and at level 60 haste rating is the same
  for melee and spells. Casters' Crit under Ratings still shows spell crit; Spell Crit is in the
  Spell panel either way.

## To verify in game

### Server updates of 2026-12-10 (to check 2026-12-11)

Several server updates went out on 2026-12-10, and we don't know yet whether they touch anything the
planner reads. To check: pull the server repo, read what the new commits change (items, loot,
vendors, crafting, item sets, spells, talents, client DBC patches), then run the data update
(`npm run update -- --no-client`, or with the client if the patch changed) and look over the diff in
`public/data` for anything unexpected.

### Crafted gear's random rolls don't match the game (found 2026-12-11; confirm in game)

Gear crafted in game has two or three stats per roll, but the planner listed some rolls with up to
seven. The cause was ours, not the server's: `GetItemEnchantMod` is the stock weighted pick, with
nothing crafting-specific (the only CoAC caller of the group lists is the Adventurer's Cache). Crafted
gear's groups give one suffix to different stats ("of the Swift Blade": Str/Crit/Haste,
Str/Crit/Expertise, or AP/Hit/ArP), and `itemRolls` merged every version of a suffix, taking each
stat at its highest. It now merges only versions with the same stats. Still to confirm: a few
crafted pieces from the game (name, roll, stats) against the planner's rolls for them.

### Reputation and holiday vendors above the item level cap

These vendors sell gear above phase 1's loot caps (epics 61, everything else 65), so the cap
excludes them. If one of them is selling this gear in game, add its npc_vendor entry to
`vendorLists` in `config/content.json` with `"itemLevelCap": false`, as done for the Mark of
Triumph Exchange and Terrance Denman's rings. Then run the data update.

| Vendor (npc_vendor entry) | Faction | Gear above the cap | Examples | Status |
|---|---|---|---|---|
| Penney and Nardstrum Copperpinch, Wulmort and Khole Jinglepocket (13420, 13429, 13433, 13435) | Winter Veil | 2 | Musket of the Gate Warden (68 epic), Crystalized Water Spike (72 epic) | Not included: not found in game (2026-12-11) |

To list them again after a server update: lift the cap for every vendor for one run (make
`uncappedVendor` in `scripts/extract/main.ts` return true for any vendor), extract to a scratch
folder, and compare its items with a normal run.

### Enchants one point short of their name

Level-scaled enchants work their value out like the server's `SpellInfo::CalcValue`: levels past the
spell's level times its points per level, truncated. The points per level are 32-bit floats, so
"+9 Spirit" (0.1333 a level from 30 to 60) comes to 3.999 and truncates to 3: the server's formula
gives 8 Spirit, not 9. For now `ClientData.spellEffects` counts a value within 0.005 of a whole
number as that number, so the planner shows what the name says. 11 enchantments are affected:
Enchant Bracer - Superior Spirit, Strength and Stamina (1884-1886), Enchant 2H Weapon - Major Spirit
and Major Intellect (1903, 1904), Enchant Cloak - Superior Defense (1889), Enchant Chest - Major
Mana (1893) and Greater Health (850), the Heavy and Thick armor kits (17, 18), and the Yeti
Gambeson's +10 Haste Rating (931). Spell texts are filled in with the same values, and the raid
track debuffs Gutpiercer, To The Bone, Doused, Dissonance and Flurry are affected too: 1.14583
resistance a level for 48 levels is 54.9998, so they show -75 resistance where the formula gives -74.

To settle it: check one in game (Enchant Bracer - Superior Spirit on a level 60 character: 8 or 9?).
If it's 8, drop the snapping (`FLOAT_SLACK`) so the planner matches; if 9, the server rounds and
we keep it. Not affected: enchants that scale up to 70 (+5 Health and Mana every 5 sec is 4 of each
at 60, +7 mana is 6), which are lower at 60 by design.

### Settled

- The reputation quartermasters sell their item level 67 and 71 gear in phase 1 (Meilosh checked in
  game; Halrin Kenari, Miranda Breechlock and Lokhtos Darkbargainer taken to sell the same way):
  they're in `uncappedSources`. The Winter Veil vendors stay out (not included): they only appear for the holiday, and they
  weren't found in game on 2026-12-11.
- Resilience only marks gear as PvP when a vendor sells it (2026-12-11). Before, it held back
  any drop, quest reward or pickup with resilience until the PvP phase, which left out two
  Worldforged pickups a player has equipped: Ring of Embered Thought (500820) and Charstone Warband
  (500821), both item level 60 epics in Burning Steppes. It also let in 5 low-level dungeon drops
  and 3 quest rewards.
- PvP gear is in (2026-12-11), so PvP players can plan and share their gear too. `pvpPhase` and
  `pvpStats` are no longer set: the PvP vendors' Resilience gear (Lieutenant Thorne, Captain
  Korgash, Samuel Hawke, Rutherford Twing, the Warsong and Arathi quartermasters) goes through the
  same phase and item level caps as other gear. That's about 570 rares, mostly item level 55-65.
  CoAC has no honor-rank gear. The battleground maps stay closed: opening them adds nothing.
- The Silithus Abyssal Council (the Dukes, Templars and Lords) and Alterac Valley's bosses are
  disabled on the server: they stay unplaced, so their loot stays out.

## Repo setup

```
coa-gear-planner/
  PLAN.md          this file
  README.md        user-facing description
  coac-spellbook/  the shared data, schema and extraction (submodule, pinned to a data-* tag)
  scripts/         sync-data.mjs: copies the pinned data into public/ before dev and build
  src/             app
```

Since 2026-12-22 the extraction lives in Spellbook (FourCourtJester/CoAC-Spellbook). The pipeline
notes above (`npm run update`, `scripts/extract`, `config/`) describe it as it was built here.

Pull requests to `main` publish the site, so each one updates the changelog in `src/changelog.ts`
(the planner's Changelog box) at the same time. The pull request template has the checklist.

