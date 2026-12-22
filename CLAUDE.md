# Masterwork Gear Planner

A static gear planner for Conquest of AzerothCore, published to GitHub Pages from `main`. See
`PLAN.md` for the project.

## Data

- Masterwork extracts nothing. It reads its data from the `coac-spellbook/` submodule, pinned to a
  `data-*` tag of Spellbook (FourCourtJester/CoAC-Spellbook), and imports the schema and shared
  helpers from `coac-spellbook/schema/`. Don't change the extraction or the schema here: send
  requests to the CoA-Spellbook session.
- `npm run sync` (run before `dev` and `build`) copies the pinned data into `public/data/`, which is
  gitignored. Icons, talent backgrounds, sibling logos and `css/tokens.css` load from Spellbook's
  Pages (`SPELLBOOK_PAGES` in `src/data/links.ts`).
- The sync also copies `icons/`, `talent-backgrounds/` and `sites/` into `public/`, so the siblings'
  old links to Masterwork's Pages keep working. Remove that copy when Spellbook says Hourglass and
  Vanguard have both switched.
- To take a new data release:
  `git -C coac-spellbook fetch --tags && git -C coac-spellbook checkout data-<version>`, then commit
  the pin.

## Releases

- Every pull request merged to `main` updates the changelog in `src/changelog.ts` at the same time:
  merging publishes the site, and the planner's Changelog box shows the newest entry. Add an entry
  (newest first) describing what players will notice, or extend the top entry if it's unreleased.
- The top entry is dated the day it goes out: when you add to an unreleased entry, change its date to
  today.
- Several changes may collect on the dev branch before a merge; the changelog entry covers them all.
- A new data pin goes out like any other change: with a changelog entry for what players notice.

## Commits

- Commits are authored by the owner, with Claude as co-author. Before the first commit in a session,
  set the repo's git identity:
  `git config user.name "FourCourtJester"` and
  `git config user.email "1457856+FourCourtJester@users.noreply.github.com"` (the GitHub no-reply
  address; never use the owner's real email). Keep the `Co-Authored-By: Claude …` trailer.

## Naming

- The game add-on is called "Masterwork" (folder `addon/Masterwork`), not "Masterwork Export".

## Other sites

- Spellbook owns the data, the schema, the icons and the colours the three sites share. Its Claude
  session (CoA-Spellbook) takes requests for new fields, data fixes and extraction changes.
- Vanguard and Hourglass are the sibling sites. Each has its own Claude session (CoA-Vanguard,
  CoA-Hourglass). When one of them needs to hear from this one, message its session directly
  (`send_message`) if you can.
- If you can't reach it yourself, put the message in a copyable code block in your reply for the
  user to pass on. Don't write a separate file or panel for it.
