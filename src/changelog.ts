/**
 * What's changed, newest first, for the planner's Changelog box. Add an entry when something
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
    date: '2026-12-04',
    headline: 'Talent trees, conditionals and consumables',
    changes: [
      'The Talents view shows the full talent trees: your class tree beside your spec’s, laid out as in the game. Click a talent to learn a rank, right-click (or shift-click) to give one back. Every talent is there now, not just the ones that change stats, so builds like the Cultist’s are complete.',
      'The trees follow the server’s rules: 26 class points and 25 spec points at level 60, rows that unlock once enough points are spent in the tree above them (the number beside each row), and talents that need another learned first. Your spec’s signature talent comes with the spec, and talents a spec grants count by themselves.',
      'Point at a talent for a tooltip as in the game: its rank, what it costs, what each rank does and what’s stopping it, in red. There’s no side panel any more. A saved build that breaks the rules still opens, and the view says what to give back.',
      'Two talents the game draws in one spot are a choice, as in the game: one round icon split between them until you pick. Click it to choose one; choosing the other gives the first back.',
      'The trees sit over their class’s background from the game, one scene across both trees as in the game, and size themselves to fit beside each other with no scrollbar. On wide screens (1080p and up) both trees and the spec’s track fit the panel without scrolling.',
      'Each spec’s track, the column the game draws at the right of the spec tree, sits in a strip under both trees: the passives the spec grants as you level, and for supports the pairs to pick from, each one icon split in two with the level it opens at. Click one to pick, right-click to clear it. A talent that needs one of the track’s passives is linked to a small icon of it at the tree’s right edge, where the column used to be; hover it for the passive.',
      'A Consumables view beside Conditionals: pick a flask or a battle and a guardian elixir, a food, and an oil or stone for each weapon, stacking as they do on the server. Each list puts the best for your stat weights first. Stats counts them, with a Consumables line in the stat tooltips; item scores leave them out.',
      'Oils and stones only go on a weapon they fit: a sharpening stone needs a blade, a weightstone a blunt weapon, and none of them fit an empty hand.',
      'Buffs your character casts from its talents, like Flourishing Growth, Primal Awakening, the Ancients or a Barbarian’s War Cry, are listed in a Conditionals view of their own, beside Talents, with the debuffs your talents put on the target and your race’s passives. Switch one on and Stats counts it, with its own Conditional line in the stat tooltips. They’re off by default, and item scores leave them out.',
      'Buffs that only add health or armor are in too: Golem Form, Protective Roar, Rock Barrier and the like.',
      'Talents that buff you when they proc, like a Templar’s Parry Dance or a Cultist’s Entropic Retaliation, are conditionals too, counted at their most stacks once switched on. So are bonuses that only work in a form: the list says which is which.',
      'Talents that name a form but work out of it as well now count all the time, as they do in the game.',
      'A support track’s tier made only of buffs moved to Conditionals: switching one on picks it.',
      'Spells that weaken enemies (Witchblight) or guarantee your next few crits, parries or blocks (Annihilation, Counter Stance) aren’t shown as buffs any more.',
      'Share links carry which buffs are on, and your consumables.',
      'The Items page’s location list only offers places something comes from: Deeprun Tram is gone.',
      'Item lists sort by Type too (beside Name): weapons group under headings by hand and kind, one-hand axes, maces and swords before two-hand axes and maces, and armor by slot and armor type.',
    ],
  },
  {
    date: '2026-12-04',
    headline: 'Now the Masterwork Gear Planner',
    changes: [
      'The planner has its name: Masterwork. The site moved to fourcourtjester.github.io/CoAC-Masterwork; your saved characters came with it, but update any bookmark or link to the old address, which no longer opens.',
      'The help (?) opens with what Masterwork is and how it relates to Conquest of AzerothCore: a fan-made planner for CoAC’s classes, items and phases, built from the server’s own data.',
      'Hourglass is in the top bar, marked Soon: the CoA Hourglass Raid Sim is on its way.',
      'Item and enchant tooltips no longer stay on screen after you pick something and its list closes. A click, a key or a scroll puts them away.',
      'Some enchants showed one point less than their name: Superior Spirit, Strength and Stamina on bracers (+9), Major Spirit and Major Intellect on two-handers, Superior Defense on cloaks, Major Mana and Greater Health on chests, and the Heavy and Thick armor kits. They now give what the name says.',
      'Recipes made from Outland and Northrend materials, such as Knothide Armor Kit and Enchant Gloves - Superior Agility, are gone: Lhara at the Darkmoon Faire seemed to sell Knothide Leather, Motes and other materials she doesn’t sell on CoAC.',
    ],
  },
  {
    date: '2026-12-04',
    headline: 'Shorter share links, item filters and more enchants',
    changes: [
      'Share links are about half as long: the gear goes in one list in character-sheet order, each item with its roll and enchant, and stat weights use short names (“str2_hit1.5”). They carry the character’s name too, so saving a shared character starts with it filled in. Links shared before still open.',
      'About 80 more enchants are in, among them Crusader, Icy Chill, Fiery Weapon, Lifestealing, Greater Stats, Major Health, Major Intellect and Spirit, the Superior bracer and shield enchants and the cloak enchants: their formulas were missed before.',
      'The cloak enchants Draconic Might and Blazing showed each other’s stat in the enchant list: Draconic Might gives +5 Strength and Blazing +6 Agility, as their recipes say. (The game’s own data swaps their names; the planner now goes by what the enchant does.)',
      'Enchants list highest recipe skill first (Enchanting 300 at the top) on the Enchants page, and in the enchant picker when you have no stat weights; with weights, enchants that score the same follow that order too.',
      'Enchants get a tooltip like items do: hover anywhere on an enchant’s row, or the enchant button on a gear slot, for its name, the slots it goes on, what it gives, the game’s own description (Enchant Weapon - Agility reads “Permanently enchant a melee weapon to increase Agility by 15.”, Crusader says what its proc does), what it requires and where it comes from.',
      'Fewer “?” in game descriptions: numbers the game writes as $S1 rather than $s1 come through, so Flowing Cloak Lining reads “Spell Penetration by 5”, and about 30 item effects and talents fill in a number too.',
      'Each enchant has a coa-core.cc link at the right edge of its row, to its formula (or the item that applies it, like an armor kit).',
      'Belt buckles are in: the eight Blacksmithing 300 buckles (Mountainous +6 Stamina, Warlord’s +6 Strength, Roguish +6 Agility, Magus +10 Intellect and the rest) enchant any belt. So are the other High-Risk crafts made from the same materials: the Tailoring cloak linings (Nimble, Rampager’s, Sustaining…), and the Engineering relic polishes and scopes for any ranged weapon, wands and thrown included. They were held back because the planner couldn’t see where Wintersteel, Plague Iron and Homicite come from.',
      'The Enchants page has a Relic slot, and scopes list under Ranged.',
      'An enchant that raises every stat shows as “+4 Stats” on the gear slot rather than listing all five.',
      'Stat filters can leave a stat out: click a stat’s tag to flip it to “− Spirit” (red) and only items without Spirit stay; click again to need it, × to drop it. Links keep it.',
      'Stat filters count random rolls: adding Haste Rating finds crafted gear that only gets Haste from a roll (Belt of the Archmage, Chromatic Cloak and about 3,000 more), and in the slot picker the item lists just its Haste rolls, scored at the best of them. Leaving a stat out keeps an item while one of its rolls goes without it.',
      'The “Add a stat…” list is grouped under the character sheet’s headings: Attributes, Physical, Spell, Ratings, Defense and the rest, and takes resistances too (Fire Resistance and the like).',
      'The Items page starts with an All / Armor / Weapons toggle. Armor (jewelry and cloaks included) offers armor slots and armor type; Weapons (shields included) offers weapon slots, weapon type, DPS and speed.',
      'A Special effects filter, on the Items page and in the planner’s item pickers: items with Use, Equip or Chance on hit effects, any of them, or none.',
      'Heroic and Mythic dungeon items drop where they belong: Heroic Avenger’s Armor drops in Razorfen Kraul, not from the Stockade, Uldaman and Stratholme bosses whose Heroic versions roll a random item from Dungeon Spoils. About 250 Heroic and Mythic items move back to their own dungeon this way.',
      'Gear whose random rolls only give a resistance, like Heroic Dragoneye Coif “of Frost Resistance”, lists its rolls in the slot picker, and the rolled resistance counts in your totals. 25 items had an empty roll list before.',
      'Each gear slot remembers its search: the filters, stats and sort you used to pick an item are still there when you open that slot again, even after a reload. Every character keeps its own, and Clear filters starts fresh.',
      'Talents that put a debuff on the enemy which helps you count, with a “Debuff kept up on the target” switch under them: Grovekeeper’s Earthmother’s Precision gives +3% spell hit while it’s up, so you need 3% less from gear. Untick the switch if you don’t keep it up. Others work the same way, like Improved Scorch, Winter’s Chill and Misery.',
      'Stat tooltips are laid out to tally at a glance: your total, then where it comes from (talents, racials, gear and its rating, or Base, Strength and the like), then what the stat does, with every number in green. Sources that give nothing (“Gear 0.00%”) are left out.',
      'Talents are listed in the order of their tree, row by row and left to right, instead of by name. Racials span the full width, like the support track.',
      'Talent text reads cleanly: leftover game markup (“$?s…”, “@s:…@”) and colour codes in capitals are gone.',
      'Buffs you cast that only add health or armor for a short while (Protective Roar, Rock Barrier, Golem Form) are no longer listed.',
    ],
  },
  {
    date: '2026-12-03',
    headline: 'Enchants, racials and two-handers',
    changes: [
      'Every slot that can be enchanted has an enchant button: hover the slot (on a phone it’s always there) and click it to pick an enchant, best first by your stat weights. Enchanted slots show the enchant in green ahead of the item’s stats (“7 Agi · 9 Sta …”), a mark beside the item level, and the enchant in the item’s tooltip.',
      'An enchant belongs to its slot, so swapping a cloak keeps the cloak enchant. It counts in your stats and scores while the item can take it (a two-hander enchant on a one-hander doesn’t), and leaves when the slot is emptied.',
      'Enchanting recipes, armor kits and patches, arcanums from librams, and Zandalar signets and head and leg enchants, each with where it comes from: the recipe and its materials, the quest, the vendor or the drop.',
      'The Cost column covers enchants from quests that sell them: a libram’s arcanum shows the libram, the other things the quest asks for and the 30g, and the Zandalar signets show their 15 Honor Tokens and the Exalted they need.',
      'Ring enchants say they need Enchanting. Enchants that do more than stats (a proc, weapon damage, a scope) are marked with a *.',
      'A new Enchants page lists them all by slot, searchable by name or stat, under Name, Source and Cost headings as in the item lists.',
      'Share links carry enchants.',
      'On phones, the top bar fits on one line.',
      'Weapon racials count: Human sword and mace expertise and the like apply while you wield that weapon. Stat tooltips name where each bonus comes from (“1% from the Heroic Presence racial”) and list the ones waiting for a weapon.',
      'Classes whose talents let them wield two two-handers (Titan’s Grip and the like) can put a two-hander in the off hand, and equipping one no longer empties the other hand. Guardians with the right talents keep their shield beside a polearm or two-handed mace.',
      'The main-hand and off-hand pickers filter by kind: One Hand, Two Hand, Shield or Off-hand.',
    ],
  },
  {
    date: '2026-12-02',
    headline: 'Real in-game numbers: stat conversions, racials and class scaling',
    changes: [
      'Stats now come out as the server works them out: Strength and Agility to attack power by your class (a Grovekeeper Primalist gets 2 attack power per Strength, as a Druid does), Agility to crit, dodge and armor, Stamina to health, Intellect to mana and spell crit, and Spirit to mana regen while casting and not.',
      'Crit, Dodge, Parry and Block show your full chance (base, from stats, rating and talents), with dodge and parry diminishing as the game does. Classes that can’t parry don’t get parry, and only classes that wear shields get block.',
      'Talents that convert one stat into another (Attack Power from Strength, Spell Power from Intellect, Strength from Stamina) and percentage talents now count, percentages multiplying as in game.',
      'Your race’s racials are listed under Talents and counted when your class has them.',
      'Hover any stat for its breakdown: base, race, gear, talents and what each attribute gives.',
      'The reputation quartermasters’ item level 67 and 71 gear is in: Meilosh (Timbermaw), Halrin Kenari (Cenarion Circle), Quartermaster Miranda Breechlock (Argent Dawn) and Lokhtos Darkbargainer (Thorium Brotherhood).',
      'Crafted items no longer list Refined or Superior versions when no upgrade kit matches their materials (Engineering goggles, Dark Iron gear).',
      'Random rolls in the gear picker show their chance to roll in the Source column. A roll that comes in several versions (+11 or +12 of each stat) shows its range, “11–12 Str · 11–12 Sta”, and counts at the top of it.',
      'The character picker and its edit button sit with the other buttons on the right of the bar.',
      'Changelog and Support boxes under the left column, so both sides of the sheet line up.',
      'A help button in the top bar explains how to use the planner; CoAC’s crest beside it links to coa-core.cc.',
      'Support classes’ tracks get their own panel under the talent trees: pick one buff per tier. Only the spec’s defining passive is always on; track buffs count once picked.',
      'Talents list only what affects stats, and ranks pick with a Rank 1 | 2 toggle that also ticks the talent.',
      'Spell Hit and Spell Crit in the Spell panel: spell hit toward the 17% cap, and your crit chance from Intellect, crit rating and talents. Hit under Ratings is now always melee and ranged, and its tooltip shows auto attacks while dual wielding (28% to cap) for classes that can. Ratings, Expertise, Armor Penetration, PvE and PvP Power and the Defense panel show what they come to (a percentage, or progress toward a cap); the rating itself is in the tooltip. The stat panels are reordered: Attributes, Physical and Spell first, then Ratings, PvE and PvP, then General (now with Health and Mana per 5 sec), Defense and Resistances.',
      'The Stats / Stat weights / Talents bar stays at the top of the panel as you scroll.',
      'The site’s own tooltips replace the browser’s, with a breakdown for hit and spell crit.',
    ],
  },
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
