/**
 * What's changed, newest first, for the planner's What's new box. Add an entry when something
 * players would notice ships: a short headline, then the details.
 */
export interface ChangelogEntry {
  /** YYYY-MM-DD. */
  date: string
  headline: string
  changes: string[]
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2026-12-02',
    headline: 'First public test',
    changes: [
      "Characters for every CoAC class and race, with specs, saved in your browser and shareable by link.",
      'Stats from gear and talents, with what ratings come to and progress toward hit, expertise, defense and PvE/PvP Power caps.',
      'Stat weights for every stat, including weapon DPS: the slot picker scores and sorts items by them.',
      'Talents that change stats: tick the ones you have and the stats count them.',
      'Crafted gear lists every random roll with its score; pick the roll you want.',
      'The item browser shares the slot picker’s filters.',
      'Drop sources cleaned up: stray 1%-or-less drops beside a real source are gone, and bosses summoned mid-fight show their loot.',
    ],
  },
]
