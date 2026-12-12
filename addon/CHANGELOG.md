# Masterwork changelog

Newest first. Each release's notes come from its section here: `## <version>`, matching the tag
`addon-v<version>`.

## 0.3.0

- `/mw start` and `/mw stop` turn the game's combat log on and off, for Hourglass to check its
  sims against real fights. They work in macros. `/mw stop` says how long the log ran and where
  the game wrote it: `Logs\WoWCombatLog.txt` in your game folder.
- `/mw log` opens a small stopwatch with a Start/Stop button. It shows how long the log has been
  on, including when it was turned on with `/combatlog` or a macro, and keeps counting through a
  `/reload`.
- `/mw copy` also brings the coating on your ranged weapon, such as a Ranger's Burning Toxin on a
  bow, for the planner's new Ranged consumable slot.

## 0.2.0

- `/mw copy` also brings what's up on your character: your own buffs and stances, your form, your
  flask or elixirs, your food's Well Fed and the oils on your weapons. The planner switches the
  matching conditionals and consumables on as you save the character, for you to check.

## 0.1.0

- `/mw copy` (or `/masterwork copy`; `generate` works too) copies your character as a Masterwork
  planner link: race, current spec and its learned talents, and gear with rolls and enchants.
- `/mw probe` lists what the game's API returns, to help the planner's developers.
- `/mw stats` copies your character sheet, buffs and form with the link, so the planner's
  numbers can be checked against the game's.
- `/mw` on its own lists the commands.
