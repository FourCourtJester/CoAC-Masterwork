# Masterwork Export add-on: plan

A WoW add-on for CoAC's 3.3.5 client that copies the logged-in character as a Masterwork link:
class, race, spec, gear (with rolls and enchants) and talents. It leaves out conditionals and
consumables. It lives in this repository and ships as a GitHub Release. This is the plan; nothing here is built yet.

## The round trip

1. **Export the character** (add-on): `/masterwork` opens a window with a link in a text box,
   already selected. The player presses Ctrl+C.
2. **Import it into Masterwork**: the player opens the link. The planner's existing
   "Save this shared character" dialog appears, filled in from the link.
3. **Adjust** in the planner as usual.
4. **Export to Hourglass**: the planner's existing copy-link button. The player feeds that
   Masterwork link into Hourglass as it is; there is no Hourglass-specific link.
5. **Import into Hourglass**: Hourglass reads the Masterwork build from the link.
6. **Choose a sim and run it** in Hourglass.
7. **Back to Masterwork**: Hourglass reports the DPS and gives the player a link, which comes to
   Masterwork: the same build, with the result added (see "Return links").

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
`ClassInfo` has `token`, and races map the same way. Two options:

- **(a)** Let `c` and `r` take a token as well as a number, and have the planner look it up.
- **(b)** Have the release job generate a small Lua table of token to ID from `public/data`.

**(a) is recommended**, for the same reason as enchants: no data in the add-on.

### Talents

The planner's talent IDs are CharacterAdvancement entry IDs (`TalentInfo.id`). The server doc
(`.agents/docs/systems/ascension-talents.md` in the server repo) says the client answers
`C_CharacterAdvancement.IsKnownID(id)` and `GetTalentRankByID(id)` from the complete
known-entries packet. The add-on still needs the list of entries to ask about:

- **(a)** Call an enumerating function, if `C_CharacterAdvancement` has one. Step 1 checks.
- **(b)** Loop over the entry ID range and keep the known ones. That's a few thousand cheap calls,
  done once on export.
- **(c)** Ship the class's entry IDs as generated data. This is a last resort, because it ties
  releases to data refreshes.

Granted entries (the spec's identity passive and level grants) are in the known set too. The
planner already adds and checks those, so sending them is harmless; `cleanTalents` keeps ranks 1–5.

The add-on ignores conditionals and consumables: no talent buffs or debuffs (`<id>b`, `<id>d`),
no `k=`, and no weights (`w=`) either. The planner's defaults apply: conditionals off, no
consumables, the spec's default weights.

### Level

The planner computes everything at level 60 (`CharacterData.level`). If the character isn't
level 60, the add-on says so in its window, and the link still works.

## The add-on

`addon/MasterworkExport/` in this repository:

```
MasterworkExport.toc   ## Interface: 30300, ## Version: @VERSION@ (stamped by the release job)
MasterworkExport.lua   the slash command, reading the character, building the link
```

- **Language and API.** Lua 5.1 and the 3.3.5 API. No libraries: one file, one frame.
- **Copying.** 3.3.5 has no clipboard API. The window holds an EditBox with the link, focused and
  highlighted (`SetFocus` and `HighlightText`), and the label "Press Ctrl+C to copy". Escape
  closes it.
- **Site address.** The link's site, `https://fourcourtjester.github.io/CoAC-Masterwork/`, is a
  constant at the top of the file. It follows `REPO_URL` (`src/data/links.ts`); keep them in step
  if the repository moves again.
- **Item cache.** Uncached items still give a link from `GetInventoryItemLink`, because the
  inventory is always known. No cache wait is needed.
- **Dev check.** `/masterwork probe` prints the names of `C_CharacterAdvancement`'s functions
  (`for k in pairs(C_CharacterAdvancement)`). That's the first thing to run in game (step 1).

### Releases

`.github/workflows/addon-release.yml`:

- **Trigger:** a pushed tag `addon-v*` (for example `addon-v0.1.0`). Site deploys stay on `main`
  only, so a tag never redeploys the site.
- **Version stamp:** the version comes from the tag, written over `@VERSION@` in the .toc.
- **Package:** zip `addon/MasterworkExport/` so the archive's top folder is `MasterworkExport/`.
  Players unzip it straight into `Interface/AddOns`.
- **Publish:** create the Release with the zip attached (`gh release create`, with permission
  `contents: write`), and notes from the add-on's own changelog section.
- **Site link:** the planner gets a "Get the add-on" link to `<REPO_URL>/releases/latest`.
  That path picks the newest release without a site change for each version.

The add-on's version is separate from the site, and its releases are separate from merges to
`main`. The planner's changelog (`src/changelog.ts`) mentions the add-on when the planner side
ships (the import), not on each add-on release.

## Masterwork side

1. **Import:**
   - `parseBuild` accepts `*<enchantment>` in `g` and tokens in `c` and `r`.
   - The extract writes `Enchant.enchantment`.
   - The shared-character dialog notes `src=addon` ("From the game").
   - Tests go in `build.test.ts`.
2. **"Get the add-on"** link in the top bar or the Characters menu.
3. **To Hourglass:** nothing new. The copy-link button's share link, `v=` included, is what
   Hourglass reads. It carries everything the planner has, conditionals and consumables too.
4. **Return links** (Hourglass's link back): the share link plus the DPS.
   - The parameter is `dps=` for now (`dps=1234.5`). It may be renamed, or joined by fields such
     as `totaldps`, so the planner reads it through one table of known result names
     (`src/planner/simResult.ts`). A rename is then one line there, keeping the old name for old
     links. Unknown parameters are ignored already.
   - The planner shows it with the character, "Hourglass: 1,234.5 DPS", and keeps it with the
     saved character until the build changes.
   - When the link is for a character the player already has, the dialog offers "Apply to <name>"
     as well as "Save as new". The return trip is nearly always the same character.
   - A `w=` in the link still applies if Hourglass ever sends weights.
5. **Top bar:** turn the disabled "Hourglass · Soon" entry (`src/App.tsx`) into a link.

## Hourglass side (its own repository; this repo only documents the contract)

Hourglass is a wowsims WotLK fork, still close to upstream: a page per spec, settings as a
deflated protobuf in base64 after `#`, and the stock WotLK classes only. To take part:

1. **Read a Masterwork link** (pasted, or however Hourglass takes it in):
   - Parse the query after `#/?`: class, race, spec, gear with rolls and enchants, talents with
     their conditionals, and consumables.
   - Resolve items and spells from Masterwork's published `public/data/items.json` and
     `spells.json`. Masterwork's GitHub Pages serves them at `<site>/data/`. Its `v=` says which
     version the link was made with.
   - Map class and spec to a sim page. CoAC's custom classes need sims of their own, and that is
     the real work on the Hourglass side.
2. **Report the DPS and give a link back:** `<masterwork>/#/?<the imported query>&dps=<result>`.
   Keeping the query as it came means the player gets back exactly the build they simmed. If
   Hourglass renames the field (`totaldps` or the like), Masterwork adds the name to its table.

## Order of work

1. **In-game probe:** a bare add-on with `/masterwork probe`. Run it on a character to learn
   `C_CharacterAdvancement`'s functions, `UnitClass` and `UnitRace` tokens for custom classes and
   races, and a sample item link.
2. **Planner import:** the Masterwork side's step 1, with tests, and the extract's
   `Enchant.enchantment`. That needs a data refresh before merging.
3. **Add-on export:** the add-on proper, building the link.
4. **Release workflow:** tag `addon-v0.1.0`, check the zip unpacks into `Interface/AddOns`, and
   add the "Get the add-on" link.
5. **Hourglass return:** `dps=` and "Apply to <name>". This can be built before Hourglass sends
   it, with a hand-made link to test it.

## Open questions

- Does `C_CharacterAdvancement` list known entries, or does the add-on loop over IDs? (step 1)
- What do `UnitClass` and `UnitRace` return for CoAC's custom classes and races, and do the tokens
  match `ClassInfo.token`? (step 1)
- Should the add-on also export a second saved spec or loadout (CoAC keeps up to 20 slots)? The
  plan exports only the active one.
- Where does Hourglass live for players, and which address do Masterwork's links point at?
