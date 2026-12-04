# Helping check a class in the Masterwork Gear Planner

Thanks for helping! The planner reads every class's talents straight from the game client and
works out which ones change your stats. That gets most of them right, but someone who plays the
class knows things the game files don't say. This guide covers what to look at and how to send
what you find.

Planner: <https://fourcourtjester.github.io/CoAC-Masterwork/>

## Before you start

1. Open the planner and create a character of the class and spec you play.
2. Open **Talents** on the right-hand panel (next to Stats and Stat weights).
3. Keep the game open beside it, at your talent window.

## What the Talents view shows

The view only lists talents that change your stats, or what weapons you can use. Utility
talents (movement, crowd control, cooldown reduction, damage procs and so on) are left out on
purpose. Please don't report those as missing.

- **Class**: the class tree that every spec shares.
- **Your spec**: the spec's own tree. Its defining passive is marked **Always on**.
- **Support track**, for classes that have one: pick one option per tier.
- **Racials** for your race.

Within each tree, talents follow the game's layout: row by row from the top, left to right
within a row.

Ticking a talent adds what it gives to your stats. Some rows carry a note:

- **Not counted: …** means the talent is listed but adds nothing. The reason follows, for example
  "a buff you cast, not always on", "only in a form" or "only for one school of magic".
- **Partly counted: …** means some of the talent's effects count and some don't.
- **Debuff kept up on the target** is a checkbox under talents that make the enemy easier to hit
  or crit, like Grovekeeper's Earthmother's Precision (+3% spell hit). It's on by default, because
  the planner assumes you keep the debuff up.

## What to check

For each talent in your class and spec trees, look for these problems:

| Problem | Example |
| --- | --- |
| **Missing**: a talent that changes your stats isn't listed | A passive with +2% crit doesn't appear |
| **Wrong numbers**: ticking it changes your stats by the wrong amount, or not at all | The talent says +5% Agility, but the Stats tab moves by 3% |
| **Shouldn't be there**: it only helps briefly in ways that don't matter for gear | A short shield or burst of temporary health |
| **Temporary buff**: it gives stats only for a while (a cooldown, a proc, a form) | Flourishing Growth, Primal Awakening |
| **Debuff on the enemy**: it makes the enemy easier to hit or crit, but has no "kept up" toggle | Like Earthmother's Precision |
| **Out of order**: the tree doesn't match the game's layout | Two talents swapped, or one in the wrong row |
| **Text problems**: odd symbols or leftover codes in the description | `$s1`, `\|cff…`, `<…>` |

Temporary buffs are on our list. We plan a "Conditional" section of toggles, off by default, for
buffs you only have some of the time. Tell us which talents and abilities belong in it, and
whether they're worth having in a gear planner. That includes support track options that are
really temporary buffs, like Grovekeeper's Flourishing Growth and Primal Awakening.

Also check the **Stats** tab with your talents ticked. If a number looks clearly wrong compared
with your character sheet in game, tell us. Gear, enchants and buffs from other players count
too, so mention what you had on.

## How to report

Send one note per class, with one line per talent. Something like this (an invented example, not
real findings):

```
Class / spec: Primalist / Grovekeeper
Game version or date checked: 2026-12-06

- Earthmother's Precision: correct, the toggle works.
- Golem Form: temporary buff (armor while in the form). Belongs under Conditional.
- Primal Awakening: temporary buff, sits in the support track. Belongs under Conditional.
- Stone Cold: wrong number. The game shows +4% health at 2 points; the planner adds 2%.
- Keen Senses: missing. Passive +1% hit.
- Spec tree, row 3: Bramblepatch should be left of Boulder Dash.
```

The more of these you can include, the better:

- **The talent's name**, exactly as in game.
- **What's wrong** (one of the problems above), and what you expected instead.
- **The rank**, if it only goes wrong at some ranks.
- **A screenshot** of the talent's tooltip in game, for wrong numbers or text.
- **A share link** (the link button at the top of the planner): it opens your exact character,
  talents and gear, which makes things much quicker to check.

"Everything in this tree looks right" is useful too, so we know it's been checked.
