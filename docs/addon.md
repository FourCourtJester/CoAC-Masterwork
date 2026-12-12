# Masterwork add-on: plan

A WoW add-on for CoAC's 3.3.5 client that copies the logged-in character as a Masterwork link:
race, the current spec (with its class and its learned talents) and gear (with rolls and
enchants). It leaves out conditionals and consumables, and other saved specs. It lives in this
repository and ships as a GitHub Release.

**Status:** released. The add-on ships from `addon/` through
`.github/workflows/addon-release.yml`; the repository's GitHub Releases are the add-on's alone
(the site deploys from `main` and has none). The planner's top bar links "Add-on" to the newest
release.

## The round trip

1. **Export the character** (add-on): `/mw copy` (or `/masterwork copy`, or `generate`) opens a window with a link in a text box,
   already selected. The player presses Ctrl+C.
2. **Import it into Masterwork**: the player opens the link. The planner's existing
   "Save this shared character" dialog appears, filled in from the link.
3. **Adjust** in the planner as usual.
4. **Export to Hourglass**: the planner's "Sim this build" button (or the copy-link button). The
   player feeds that Masterwork link into Hourglass as it is; there is no Hourglass-specific link.
5. **Import into Hourglass**: Hourglass reads the Masterwork build from the link.
6. **Choose a sim and run it** in Hourglass.
7. **Back to Masterwork**: Hourglass shows the DPS and gives the player a Masterwork link: the
   same build with updated stat weights in `w=` (see "Return links").

Every hand-off is a link the player copies, so no step needs a server. Every link uses the same
query string: the planner's share link (`serializeBuild` in `src/planner/build.ts`).

## The link format

The add-on writes the planner's share link, `<site>/#/?<query>`, with one addition (the
`*` enchant marker below). The parameters, as `parseBuild` reads them:

| Param | Meaning | Where the add-on gets it |
|---|---|---|
| `n` | name | `UnitName("player")` |
| `c` | class ID | `UnitClass("player")` gives the token (`"BARBARIAN"`); see "Class and race IDs" |
| `r` | race ID | `UnitRace("player")` gives the token; same |
| `s` | spec ID (ChrSpecs) | `C_CharacterAdvancement.GetActiveChrSpec()` |
| `g` | gear in `GEAR_SLOTS` order, dot-separated, `item-roll+enchant` | `GetInventoryItemLink("player", slot)` for slots 1–3, 15, 5, 9, 10, 6, 7, 8, 11–14, 16–18. Shirt (4) and tabard (19) are left out |
| `t` | talents, `entry-rank_entry-rank` | CharacterAdvancement entry IDs and ranks; see "Talents". Learned ranks only: no `<id>b` or `<id>d` |
| `a` | Masterwork 0.2.0: the character's own buffs, spell IDs dot-separated (empty when none) | `UnitBuff("player", i)` where the caster is `"player"`: stances, its own buffs, a flask or elixirs, Well Fed |
| `f` | Masterwork 0.2.0: the shapeshift form, when in one | `GetShapeshiftFormID()` |
| `wm`, `wo` | Masterwork 0.2.0: the main-hand and off-hand oil or stone, by name | `GetWeaponEnchantInfo()` says one is on; a hidden tooltip's green line ("Brilliant Wizard Oil (29 min)") names it, without the time |
| `wr` | Masterwork 0.3.0: the ranged weapon's coating, by name | `GetWeaponEnchantInfo()` covers only the hands, so the add-on reads slot 18's tooltip every time, as above. A labelled green line ("Use: … (2 Min Cooldown)") doesn't count |
| `v` | data version | left out. The add-on doesn't know it |
| `src` | `addon`, new | tells the planner where the link came from, so it can say "from the game" in the dialog |

An item link's string is `item:ID:enchant:gem1:gem2:gem3:gem4:suffix:unique:level`:

- **Item.** `ID` is the planner's item ID.
- **Roll.** `suffix` is the roll. A positive value is an ItemRandomProperties ID; a negative value
  is an ItemRandomSuffix ID. The planner's roll IDs are these numbers without the sign
  (`RandomEnchantOption.id`), so the add-on writes the absolute value after `-`.
- **Enchant.** `enchant` is a SpellItemEnchantment ID. The planner keys enchants by the spell that
  applies them (`Enchant.id`), so the IDs don't match. The plan is to let `g` carry either:
  `+<spell>` as today, or `*<enchantment>` from the add-on. The planner then translates
  `*<enchantment>` to the spell it lists for that enchantment. This needs two changes:
  - the extract records each Enchant's SpellItemEnchantment ID (a new `enchantment` field);
  - `parseBuild` accepts `*` and maps it.

  The planner writes `+` when it re-shares, so `*` appears only in add-on links. Doing the mapping
  in the planner keeps the add-on free of data, so it needs a new release only when the game's API
  changes, not on every data refresh.
- **Gems.** The planner has none yet, so the add-on doesn't export them.

### Class and race IDs

`UnitClass` in 3.3.5 returns the localized name and the token, not an ID. The planner's
`ClassInfo` has `token` (`BARBARIAN`). `UnitRace` returns the race's file name (`NightElf`,
`Scourge` for Undead), and `RaceInfo` has no token yet: the races are the stock ten, so the planner
can keep a fixed table of their file names. Two options:

- **(a)** Let `c` and `r` take a token as well as a number, and have the planner look it up.
- **(b)** Have the release job generate a small Lua table of token to ID from `public/data`.

**(a) is recommended**, for the same reason as enchants: no data in the add-on. The draft sends
tokens (`c=BARBARIAN&r=NightElf`).

### Talents

The planner's talent IDs are CharacterAdvancement entry IDs (`TalentInfo.id`). The server doc
(`.agents/docs/systems/ascension-talents.md` in the server repo) says the client answers
`C_CharacterAdvancement.IsKnownID(id)` and `GetTalentRankByID(id)` from the complete
known-entries packet. The add-on still needs the list of entries to ask about:

- **(a)** Call an enumerating function, if `C_CharacterAdvancement` has one. Step 1 checks.
- **(b)** Loop over the entry ID range and keep the known ones: IDs 1 to 100,000 (the planner's
  data tops out near 72,400), done once on export. **The draft does this**, with
  `GetTalentRankByID` (or `IsKnownID` as rank 1 if that's missing), and switches to (a) if the
  probe finds an enumerating function.
- **(c)** Ship the class's entry IDs as generated data. This is a last resort, because it ties
  releases to data refreshes.

Granted entries (the spec's identity passive and level grants) are in the known set too. The
planner already adds and checks those, so sending them is harmless; `cleanTalents` keeps ranks 1–5.

The add-on ignores conditionals and consumables: no talent buffs or debuffs (`<id>b`, `<id>d`),
no class stances or buffs (`<spell>s`, the first rank's spell ID), no `k=`, and no weights (`w=`) either. The planner's defaults apply: conditionals off, no
consumables, the spec's default weights.

### Level

The planner computes everything at level 60 (`CharacterData.level`). If the character isn't
level 60, the add-on says so in its window, and the link still works.

## The add-on

`addon/Masterwork/` in this repository:

```
Masterwork.toc   ## Interface: 30300, ## Version: @VERSION@ (stamped by the release job)
Masterwork.lua   the slash command, reading the character, building the link
```

Beside it, `addon/CHANGELOG.md` (the release notes, a `## <version>` section per release) and
`addon/INSTALL.md` (install steps, added to every release's notes).

- **Language and API.** Lua 5.1 and the 3.3.5 API. No libraries, one file.
- **Copying.** 3.3.5 has no clipboard API. The window holds an EditBox with the link, focused and
  highlighted (`SetFocus` and `HighlightText`), and the label "Press Ctrl+C to copy". Escape
  closes it.
- **Site address.** The link's site, `https://fourcourtjester.github.io/CoAC-Masterwork/`, is a
  constant at the top of the file. It follows `REPO_URL` (`src/data/links.ts`); keep them in step
  if the repository moves again.
- **Item cache.** Uncached items still give a link from `GetInventoryItemLink`, because the
  inventory is always known. No cache wait is needed.
- **Dev check.** `/mw probe` shows, in the same copyable window: the client build, class
  and race tokens, level, every `C_*` namespace, `C_CharacterAdvancement`'s functions, what
  `GetActiveChrSpec()` returns, what any getter named like `Known`, `Entries`, `Learned` or
  `Talents` returns, the talents the ID loop finds, three raw item links (`|` shown as `||`) and
  the link it would export. That's the first thing to run in game (step 1).
- **Sheet check.** `/mw stats` shows, in the same window: `UnitStat` for each primary
  stat (base, total, plus, minus), health and mana, `UnitArmor`, attack power, spell power, crit,
  dodge, parry and block, defense, expertise, mana regeneration, every non-zero combat rating with
  its percentage, the form, every buff and debuff with its spell ID, and the link. Opening the link
  beside it says where the planner's totals and the game's part: a base stat (the class's data), an
  aura the planner doesn't count (a buff, a form, a passive), or a conversion.
- **Combat log (0.3.0).** `/mw start` and `/mw stop` call `LoggingCombat(true)` and
  `LoggingCombat(false)`, which is what `/combatlog` toggles; they work in macros. `/mw stop`
  prints how long the log ran and where it is: `Logs\WoWCombatLog.txt` in the game folder (the
  API can't give the folder's path), finished only once logging is off, with each log appended to
  the same file. `/mw log` opens a stopwatch with a Start/Stop button that re-reads
  `LoggingCombat()` four times a second, so `/combatlog` and macros show in it too. The start time
  is `time()` in the saved variable `MasterworkDB.logStart`, so a `/reload` keeps the count; it's
  cleared whenever logging is found off. A log turned on outside the add-on counts from when the
  add-on first sees it. Hourglass's `docs/dummy-fight.md` says what fight to log.
- **Confirmed by the probe (2026-12-06, a level 60 Human Primalist):** `GetActiveChrSpec()`
  returns a number, the ChrSpecs ID the planner uses (58, Grovekeeper). `UnitClass` gives CoAC's
  token (`WILDWALKER` for the Primalist). The ID loop's 49 entries are `GetKnownTalentEntries()`
  (37) and `GetKnownSpellEntries()` (12) together, and all 49 are in the planner's data. Every item
  and enchantment in the link was found; one enchantment can be several slots' spells (+7 Strength
  is Greater Strength on bracers and gloves), so the planner picks the one that fits the item.

### Releases

`.github/workflows/addon-release.yml`:

- **Trigger:** a pushed tag `addon-v*` (for example `addon-v0.1.0`). Site deploys stay on `main`
  only, so a tag never redeploys the site.
- **Version stamp:** the version comes from the tag, written over `@VERSION@` in the .toc.
- **Package:** zip `addon/Masterwork/` so the archive's top folder is `Masterwork/`.
  Players unzip it straight into `Interface/AddOns`.
- **Check:** `luac5.1 -p` on the Lua first, so a syntax error fails the job.
- **Publish:** create the Release with the zip attached (`gh release create`, with permission
  `contents: write`). The notes are the version's section of `addon/CHANGELOG.md` plus
  `addon/INSTALL.md`.
- **Site link:** the planner's top bar has "Add-on", linking to `<REPO_URL>/releases/latest`.
  That path picks the newest release without a site change for each version.

The add-on's version is separate from the site, and its releases are separate from merges to
`main`. The planner's changelog (`src/changelog.ts`) mentions the add-on when the planner side
ships (the import), not on each add-on release.

## Masterwork side

1. **Import** (done on the dev branch):
   - `parseBuild` accepts `*<enchantment>` in `g` and tokens in `c` and `r`, through `linkIds` in
     `src/planner/build.ts`: classes by `ClassInfo.token`, races by the fixed `RACE_TOKENS` table,
     enchants by `Enchant.enchantment` (the lowest spell ID wins where several share one).
   - The extract writes `Enchant.enchantment`. Until the data is refreshed, add-on enchants are
     dropped; the rest of the link still opens.
   - With `src=addon` the dialog reads "Save your character from the game".
   - Tests are in `build.test.ts`.
2. **"Add-on"** in the top bar: done. It links to `ADDON_URL` (`src/data/links.ts`),
   `<REPO_URL>/releases/latest`, and the help's Characters section says what it does.
3. **To Hourglass:** the copy-link button's share link, `v=` included, is what Hourglass reads. It
   carries everything the planner has, conditionals and consumables too.
   - **"Sim this build"** (the hourglass button beside copy-link, `Planner.tsx`): done. It opens
     Hourglass in a new tab, with the share link in the query:
     `<HOURGLASS_URL>?masterwork=<the share link, URI-encoded>` (`hourglassSimUrl` in
     `src/data/links.ts`). The query, not the hash, since Hourglass keeps its own settings in the
     hash. It copies the share link too.
   - Every CoA spec has a page on Hourglass (rotations; Grovekeeper also sims). The site root reads
     the link's spec (`s`) and goes on to that spec's page, which puts the link on its Character tab
     as if pasted. A character without a spec has the button dimmed. Hourglass's
     `docs/masterwork-import.md` ("Opening Hourglass with a link") has the details, including each
     spec page's own path should the button ever link there directly.
4. **Return links** (Hourglass's link back): done. The share link with updated weights in `w=`.
   - `w=` round-trips (`serializeWeights` and `parseWeights` in `src/planner/statLines.ts`).
   - When a shared link has weights and names a character the player already has (the same name,
     ignoring case, and the same class when the link gives one: `matchCharacter` in
     `src/planner/characters.ts`), the dialog is titled "New stat weights for <name>" and offers
     "Update <name>'s weights" beside "Save as new". Updating keeps the saved character and takes
     only the weights. The return trip is nearly always the same character, so that keeps players
     from collecting copies.
   - The DPS stays in Hourglass for now. A result field may join the link later (`totaldps` or the
     like). The planner ignores unknown parameters, so adding one breaks nothing, and showing it
     is a small change when it comes.
5. **Top bar:** done. "Hourglass" links to `HOURGLASS_URL` (`src/data/links.ts`),
   `https://fourcourtjester.github.io/CoAC-Hourglass/`, in a new tab.
6. **The import wizard** (done 2026-12-07). An add-on link opens a wizard of three steps
   (`ImportWizard.tsx`, on the Character Creator's `steps`): the character (name, description,
   race, class, spec), then Conditionals, then Consumables. Saving it opens the planner.
   - `parseGameState` in `src/planner/fromGame.ts` reads `a`, `f`, `wm`, `wo` and `wr`.
     `gameConditionals` switches on the class buffs whose spell, other rank or Greater copy
     (`ClassBuff.auras`) is up, and the learned talents' conditionals whose `TalentEffect.aura`
     is up or whose `forms` (bits `1 << (form - 1)`) hold the form. `gameConsumables` picks the
     flask, elixirs and food by `Consumable.buff` and the oils by `enchantmentName`.
   - The player reviews both steps and switches anything else on or off before saving.
   - A link from Masterwork 0.1.0 (no `a`) still gets the steps, with nothing switched on and a
     note to update the add-on.
   Still open:
   - Anything the planner can't place (an unknown item or enchant, an unlearned talent): say what
     was dropped instead of losing it quietly.
   - Level, other specs' talents, or professions, if the add-on starts sending them.
   Grow the dialog (or reuse the Creator's steps) as each of these lands in the link, rather than
   all at once.

## Hourglass side (its own repository; this repo only documents the contract)

Hourglass is a wowsims WotLK fork, still close to upstream: a page per spec, settings as a
deflated protobuf in base64 after `#`, and the stock WotLK classes only. Players use it at its
GitHub Pages site, `https://fourcourtjester.github.io/CoAC-Hourglass/`. Its deploy publishes
`dist/wotlk` to the `gh-pages` branch, built with Vite `base: "/wotlk/"`. That base has to become
`/CoAC-Hourglass/` (or `./`) for the site to load there. To take part:

1. **Read a Masterwork link** (pasted, or however Hourglass takes it in):
   - Parse the query after `#/?`: class, race, spec, gear with rolls and enchants, talents with
     their conditionals, and consumables.
   - Resolve items and spells from Masterwork's published `public/data/items.json` and
     `spells.json`. Masterwork's GitHub Pages serves them at `<site>/data/`. Its `v=` says which
     version the link was made with.
   - Map class and spec to a sim page. CoAC's custom classes need sims of their own, and that is
     the real work on the Hourglass side.
2. **Show the DPS and give a link back:** `<masterwork>/#/?<the imported query, with w= replaced>`.
   - Keeping the rest of the query as it came gives the player back exactly the build they simmed.
   - The weights use Masterwork's codes (`WEIGHT_CODES` in `src/planner/statLines.ts`, written
     `hit1.5_crit0.8`). Masterwork can publish them as a small JSON file if Hourglass would rather
     not copy the table.

## Order of work

1. **In-game probe:** done (2026-12-06; above). `/mw probe`. Copy the folder into `Interface/AddOns` by
   hand; no release needed. Run it on a character to learn
   `C_CharacterAdvancement`'s functions, `UnitClass` and `UnitRace` tokens for custom classes and
   races, and a sample item link.
2. **Planner import:** done (the Masterwork side's step 1). The extract's `Enchant.enchantment`
   needs a data refresh before merging.
3. **Add-on export:** done; its links open in the planner (tested in game with Hourglass's characters).
4. **Release workflow:** done. The "Add-on" link is in the top bar; `addon-v0.1.0` is tagged on
   `main` once the planner side is merged, so the link and the release go out together.
5. **Hourglass return:** done: "Update <name>'s weights" for a returning link, tested with a
   hand-made one, and the top bar's link to Hourglass.

## Open questions

- Does `C_CharacterAdvancement` list known entries, or does the add-on loop over IDs? (step 1)
- What do `UnitClass` and `UnitRace` return for CoAC's custom classes and races, and do the tokens
  match `ClassInfo.token`? (step 1)
