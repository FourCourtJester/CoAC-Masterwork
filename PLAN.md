# Masterwork Gear Planner: Project Plan

A static single-page app for Conquest of AzerothCore (CoAC) characters: class, race and spec,
talents, gear and enchants, consumables, conditional buffs, stat weights and a stat summary, with an
item browser and an enchant browser beside it. The feature set started from the BisBeard mirror
(bisbeard-coa.pages.dev).

This file holds the decisions that still shape the planner and what's left to do. What shipped, and
when, is in `src/changelog.ts`. The plan as it was while the planner was being built, with the notes
on the extraction, is in this file's history (last at commit `11a385b`).

## Scope

- Conquest of AzerothCore only.
- No accounts and no server: characters live in the browser, and a share link carries a build.
- Stat weights are the player's own. No presets per spec.
- PvP gear is in, under the same phase and item level caps as other gear.
- Group and world buffs are out: Conditionals holds what the character's own class, talents and race
  give.
- Item scores count an item's own stats. Conditionals and consumables count in Stats, not in scores.
- The item and picker filters are complete. Revisit them only on request.

## Architecture

```
coac-spellbook/  the shared data, schema and extraction (submodule, pinned to a data-* tag)
scripts/         sync-data.mjs: copies the pinned data into public/data/ before dev and build
src/             the app (Vite, React, TypeScript)
addon/           the Masterwork add-on
docs/            addon.md: the add-on and the link format; class-feedback.md: a guide for testers
```

- A static site with no backend, published to GitHub Pages from `main`.
- The data comes from Spellbook (FourCourtJester/CoAC-Spellbook), which Masterwork, Hourglass and
  Vanguard share. How it's extracted, and what each phase includes, is documented there
  (`docs/updating-data.md`, `config/content.json`). Requests for data go to Spellbook.
- The item data is cached in IndexedDB, keyed by the data version. The database is still named
  `coa-bis`, as is `package.json`, from before the rename: leave both alone.
- Saved characters are in local storage.

## Rules to keep

- **Share links are a contract.** Hourglass reads them and players post them. Gear goes in
  `GEAR_SLOTS` order and weights by `WEIGHT_CODES`: never reorder the slots or reuse a code. The
  format is in `docs/addon.md`.
- **Talent trees follow the server's checks** (`src/planner/talentTree.ts`). A saved build that
  breaks a rule still counts, and the view lists what it breaks.
- **Stats use the server's numbers** where the client and server disagree (see hit caps, below).
- **Stat tooltips share one layout** (`src/ui/richTip.ts`): the stat and its total, a row for each
  source, then the game's own text.
- **CoAC's site moves now and then.** Change `COAC_DOMAIN` in `src/data/links.ts`, the icon in
  `index.html` and the link in `README.md`, then check that the item pages, the crest and the landing
  video kept their paths.

## Testing

- `npm test` covers the stat math, talent rules, links and filters.
- Check stats against the in-game character sheet where possible.
- Layout baseline: Chrome, maximized on a 1920×1080 screen, no bookmarks bar (a viewport of about
  1920×950). Everything should fit there without scrolling. Smaller windows may scroll, but the sheet
  should still line up: the stats panel seven slots tall, weapons level with the eighth slot.

## To decide

### Drop share links from before 2026-12-04

The old format was meant to go one release after the short links arrived, and is still read. Dropping
it breaks any old link a player still has posted. To drop it:

- `parseBuild`: the branch without `g` (a parameter per slot), and `e` (`parseEnchants`, then unused).
- `parseWeights`: the `k:v,` branch. `parseTalents`: the `:` and `,` separators.
- `x` (rolls by name): new links write it only for a roll without an ID. Check that every
  `RandomEnchantOption` in the data has one, then drop `x` from both sides, and
  `serializeRolls`/`parseRolls` if nothing else uses them. Making `id` required in the schema is a
  request to Spellbook.
- The tests that read old links (`build`, `statLines`, `talents` and `enchants`).
- Say in the changelog that links shared before 2026-12-04 no longer open.

## To verify in game

- **Enchants one point short of their name.** Does Enchant Bracer - Superior Spirit give 8 or 9
  Spirit at level 60? The server's formula comes to 3.999 for the part that grows with level and
  truncates it, which gives 8. The data rounds it up, so the planner shows 9, as the name says. If
  it's 8, ask Spellbook to drop the rounding (`FLOAT_SLACK` in `extract/clientData.ts`). It affects 11
  enchants and a few raid debuffs. Enchants that scale up to 70 are lower at 60 by design.
- **Crafted gear's random rolls.** Compare a few crafted pieces (name, roll, stats) with the
  planner's rolls for them. The planner once merged different versions of a suffix, fixed on
  2026-12-11, and the fix hasn't been checked against the game.
- **Winter Veil vendors.** Penney and Nardstrum Copperpinch, and Wulmort and Khole Jinglepocket
  (13420, 13429, 13433, 13435), can sell two epics above the item level cap: Musket of the Gate Warden
  (68) and Crystalized Water Spike (72). They weren't in the game on 2026-12-11, so both are left out.
  If they're selling them during the holiday, ask Spellbook to add the vendors.
- **Hit caps.** The client's `Constants.lua` says 8% for melee and ranged and 27% for dual wield. The
  server needs 9% and 28%, because a boss ignores the first 1%, and the planner uses those (`CAPS` in
  `src/planner/statLines.ts`). This was raised with the CoAC team as Issue 5. If they say the client is
  right, change `CAPS`. Not counted: Titan's Grip's hit cap reduction, and hit that applies to the off
  hand only (Fury Mastery).

## Parked

Waiting until a player asks for it.

- **Split Crit and Haste like Hit:** Ratings always physical, Spell Haste in the Spell panel, then
  drop `RatingContext.caster`. Hardly any item splits them. Casters' Crit under Ratings still shows
  spell crit.
- **More consumables:** scrolls, Juju and the like, as a slot of their own.
