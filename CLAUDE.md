# Masterwork Gear Planner

A static gear planner for Conquest of AzerothCore, published to GitHub Pages from `main`. See
`PLAN.md` for the project and `docs/updating-data.md` for the data pipeline.

## Releases

- Every pull request merged to `main` updates the changelog in `src/changelog.ts` at the same time:
  merging publishes the site, and the planner's Changelog box shows the newest entry. Add an entry
  (newest first) describing what players will notice, or extend the top entry if it's unreleased.
- The top entry is dated the day it goes out: when you add to an unreleased entry, change its date to
  today.
- Several changes may collect on the dev branch before a merge; the changelog entry covers them all.
- Before merging, the data is refreshed on the branch when the extraction or `config/content.json`
  changed (`npm run update -- --no-client`).

## Naming

- The game add-on is called "Masterwork" (folder `addon/Masterwork`), not "Masterwork Export".
