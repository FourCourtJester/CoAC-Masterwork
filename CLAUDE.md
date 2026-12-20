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

## Commits

- Commits are authored by the owner, with Claude as co-author. Before the first commit in a session,
  set the repo's git identity:
  `git config user.name "FourCourtJester"` and
  `git config user.email "1457856+FourCourtJester@users.noreply.github.com"` (the GitHub no-reply
  address; never use the owner's real email). Keep the `Co-Authored-By: Claude …` trailer.

## Naming

- The game add-on is called "Masterwork" (folder `addon/Masterwork`), not "Masterwork Export".

## Other sites

- Vanguard and Hourglass read this site's data. Each has its own Claude session (CoA-Vanguard,
  CoA-Hourglass). When one of them needs to hear from this one, message its session directly
  (`send_message`) if you can.
- If you can't reach it yourself, put the message in a copyable code block in your reply for the
  user to pass on. Don't write a separate file or panel for it.
