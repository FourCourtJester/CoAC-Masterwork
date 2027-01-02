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
    date: '2027-01-01',
    headline: 'Stat filters for enchants and consumables',
    changes: [
      'The Enchants and Consumables pages now have the stat filters Items has: add the stats you want, click one to exclude it instead, and share the view with its link. Armor and resistances are there too.',
    ],
  },
  {
    date: '2027-01-01',
    headline: 'A page for consumables',
    changes: [
      'New Consumables page, beside Items and Enchants: every flask, elixir, food, and weapon oil, stone and coating the planner counts, with what it gives, its level, where it comes from and what it costs to make or buy. Search it by name or stat.',
      'On phones and in narrow windows, Items, Enchants and Consumables share one menu in the top bar.',
    ],
  },
  {
    date: '2026-12-31',
    headline: 'Spell text that matches the server',
    changes: [
      'Talent and item text now includes the server’s own corrections, which the game’s files don’t always have.',
      'Reapers: Spirit Render is now Soul Render, +25% critical strike damage, and Stats no longer adds its 40 spell penetration. Ten more Reaper talents have updated text, Soultaker, Dark Soul and Decimation among them.',
      'Reapers: Spectre Strength now raises armor penetration rating by 5% or 10% of itself, not a flat 5% or 10% armor penetration, and Dark Soul’s Stamina from that rating counts in Stats.',
      'Reapers, under Conditionals: Bolstered Form adds 25% parry and no longer adds armor, and Essence Binder adds its 3% maximum health.',
      'Witch Doctors: updated text for Spirit Eclipse and Call of Sseratus, which summons 5 Serpent Wards.',
      'The bleeds on Kang the Decapitator and Gatorbite Axe show their real totals: 740 and 250 damage over 30 seconds, not 75 and 25.',
    ],
  },
  {
    date: '2026-12-31',
    headline: 'Musket of the Gate Warden',
    changes: [
      'Added Musket of the Gate Warden, an epic gun at item level 68 that drops from Setis.',
    ],
  },
  {
    date: '2026-12-30',
    headline: 'Enchants and weapon oils for honor',
    changes: [
      'Added the enchants Lieutenant Thorne and Captain Korgash now sell for honor: Arcanum of Dominance and Arcanum of Triumph for the head or legs, Inscription of Conquest and Inscription of Supremacy for the shoulders, and Studded Spurs for the boots.',
      'Their weapon oils and stones are in Consumables: Soldier’s Sharpening Stone, Soldier’s Iron Grip, Soldier’s Wizard Oil and Soldier’s Sage Oil.',
    ],
  },
  {
    date: '2026-12-30',
    headline: 'The Greench’s Winter Veil gear',
    changes: [
      'Added what’s in Greench’s Returned Present, from The Abominable Greench in Winterspring: 26 epics at item level 64, Heavy Winter Star included, Hat of the First Snow, and five Miniature Winter Veil Trees.',
      'Their details say Winter Veil, since the Greench is only there during the event. They stay in the planner afterwards.',
    ],
  },
  {
    date: '2026-12-30',
    headline: 'Entries show your best version',
    changes: [
      'With stat weights, an item with several difficulties shows and sorts as the one that scores best for you, not always the highest. Heroic Foresight Girdle, which has a random roll, no longer hides behind the Mythic one, which doesn’t. Sorted by item level, it still shows the highest.',
    ],
  },
  {
    date: '2026-12-30',
    headline: 'Every difficulty in one entry',
    changes: [
      'An item that comes in several difficulties is now one entry, shown as its highest. Open it for Ascended, Mythic, Heroic and Normal, each with its own item level and score, and open one of those for its random rolls.',
      'Filters pick the version: with the item level capped at 61, Barbarous Blade shows as its Heroic version.',
      'Zul’Gurub now covers all four difficulties, with 399 more items. Pieces of a Zandalar set count together towards its bonuses, whatever their difficulty.',
      'The “Preview Zul’Gurub” switch is now in the cog after the filters, and what it adds is marked Upcoming.',
      'Gear slots say when an item is Heroic, Mythic or Ascended.',
      '373 more Heroic and Mythic dungeon items, such as the Necropile and Savage Gladiator sets, now say so in the Source column.',
    ],
  },
  {
    date: '2026-12-30',
    headline: 'Preview Zul’Gurub’s gear',
    changes: [
      'Turn on “Preview Zul’Gurub” above a list to plan with what comes in Phase 2: 1,465 items, 14 enchants and 3 consumables. It’s off to start with, and everything in it is marked Preview: none of it is in the game yet, and it may still change.',
      'With the preview on, an item’s details also show where else it will drop once Zul’Gurub opens.',
      'The Zandalar necklaces and the four Zandalar Signets can’t be had until Zul’Gurub opens, so they’re in the preview now. A character who has one keeps it.',
      'Added Skyfury Helm, 32 PvP cloaks, bracers and insignias, Enchant Weapon - Strider, and the Arcanums of Rapidity, Focus and Protection.',
      'The three Bronze Dragonflight rings are out until Ahn’Qiraj opens.',
      'The Consumables tab no longer overlaps itself on wide screens.',
    ],
  },
  {
    date: '2026-12-28',
    headline: 'Matching labels for weapon enchants',
    changes: [
      'Ninja’s Focus, Unstoppable Assault, Spellbinder’s Rage, Grovewarden’s Blessing and Arcane Artillery no longer start with “Equip:”, like the other weapon enchants.',
    ],
  },
  {
    date: '2026-12-28',
    headline: 'Readable sort buttons on phones',
    changes: [
      'On phones, the Name and Score buttons above the slot picker’s items no longer overlap.',
      'The Cost label is gone from that row on phones, where it only took up space: costs still show on each item.',
    ],
  },
  {
    date: '2026-12-28',
    headline: 'Every material in the Cost column',
    changes: [
      'Crafted items with a long list of materials show all of them in the Cost column. In narrower windows, the last few icons were hidden.',
      'The slot picker’s columns are tighter in narrow windows, so there’s a little more room for item names.',
    ],
  },
  {
    date: '2026-12-27',
    headline: 'Whole icons on random rolls',
    changes: [
      'When you open a crafted item’s random rolls in the slot picker, each roll’s icon shows in full. The right side was cut off.',
    ],
  },
  {
    date: '2026-12-27',
    headline: 'Enchants nobody can learn yet',
    changes: [
      '25 enchants are gone for now, because nothing on the server gives their recipe. Cloak: Dragon Fire, Draconic Might, Blazing and the six Cloak Linings. Gloves: Minor Blasting and Minor Expertise. Bracers: Minor Expertise, Spell Penetration, Serration, Swiftness, Superior Agility and Accuracy. Boots: Greater Spirit and Expertise Rating. Shield: Expertise Rating, Superior Stamina, Spell Power and Defense. Also Radley’s Scope and Mossflayer Armor Patch.',
      'Two consumables are gone for the same reason: Dirge’s Nevermelt Ice Cream and Brilliant Alchemist Oil.',
      'If a saved character or link uses one of these, it still opens, but that enchant or consumable slot is empty and its stats aren’t counted: pick another. They’ll return if the server adds their recipes.',
    ],
  },
  {
    date: '2026-12-27',
    headline: 'Abyssal Council gear and tier 0.5',
    changes: [
      '45 items from the Abyssal Council in Silithus are new: 36 drop from the Templars, Dukes and Lords, and 9 come from Bor Wildmane’s Bag, Sack and Chest of Spoils. Many of the armor pieces have a random enchant to choose.',
      'The helms and chests of nine tier 0.5 sets are here, from the quest Saving the Best for Last: Heroism, Darkmantle, Beastmaster, Sorcerer’s, Deathmist, Virtuous, Soulforge, The Five Thunders and Feralheart.',
      'Six High-Risk chest enchants are new: Flamescale (6 haste), Devilsaur (8 crit), Magescale (8 expertise), Scorpion Strike (5 hit), Earth Warder (5 defense and 10% more threat) and Riverscale (10% less threat) Gambesons. Threat isn’t counted in the totals.',
      '53 consumables are new: 11 Distilled Flasks, 32 Fused foods and 10 other foods and drinks.',
      'The game data is from the 25 December server.',
    ],
  },
  {
    date: '2026-12-25',
    headline: 'Two epics that can’t be looted yet',
    changes: [
      'The level 64 epic Apothecary’s Lantern and Vial of Dread Water are gone for now. The server has switched off the Lantern’s pickup, and the Vial’s pickup gives the level 60 version. The level 60 versions of both are still here. If a saved character wears one of the epics, that slot says the item isn’t in this phase: pick another.',
      'Eight items now show only their quest as a source, because the server has switched off their pickups: Bonechopper, Apprentice’s Cane, Dustworn Saber, Junglewood Recurve, Icehide Cloak, Goldshire Traveler’s Boots, Defias Turncoat’s Jerkin and Scholar’s Ring of Enlightenment.',
      'Forbidden Fruit is now listed only in the Eastern Kingdoms, and Spitelash Warbanner only in Kalimdor.',
    ],
  },
  {
    date: '2026-12-24',
    headline: '81 new items',
    changes: [
      '81 items are new, for required levels 10 to 58. Most are rewards from the leveling quests CoAC has restored, such as Choker of Thel’dralor, Fel Infused Rifle and Staff of Dun Algaz. The rest drop from Lifarion, Ilvission, Enocia, Rethysria, Afyllian, Nesrixia and the Fel Cannon Prototype, are sold by Morghast, or come from the Kobold Treasure and Troll Treasure chests.',
      'Blue Dragonscale Armor Kit has its icon instead of a question mark.',
      'The game data is from the 24 December server.',
    ],
  },
  {
    date: '2026-12-22',
    headline: 'Browser translation',
    changes: [
      'The planner no longer crashes when your browser is translating the page (Google Translate in Chrome), and changing an item, talent or setting updates the translated text. Before, a slot could keep showing the old item’s level, stats and source.',
    ],
  },
  {
    date: '2026-12-22',
    headline: 'Four missing enchants',
    changes: [
      'Four crafted enchants are now in the enchant picker: Enchant 2H Weapon - Leyline Conduit (a chance on spells for 110 spell power), Enchant Weapon - Everdark (a chance on hit for extra Shadow damage), Enchant Shield - Power Crystal Resonance (7 spell power and 6 mana every 5 sec) and Blue Dragonscale Armor Kit (5 Frost Resistance). They were missing because the items that teach them aren’t named as recipes.',
      'The game data is from the 22 December server. No items changed.',
    ],
  },
  {
    date: '2026-12-22',
    headline: 'Banners, Aeons and Pestilences',
    changes: [
      'More stances are in Conditionals: the Guardian’s Banner of Conquest (5% melee and spell crit) and Banner of Swiftness (5% melee and spell haste), the Time Chronomancer’s three Aeons and the Knight of Xoroth’s Pestilences. The Banners, Pestilence of Apocalypse and Pestilence of Death show once their talent is learned.',
      'Stats counts the Banners while they’re on. Only one Aeon or Pestilence can be on at a time, and Stats doesn’t count what they do.',
    ],
  },
  {
    date: '2026-12-22',
    headline: 'Share links from before December 4',
    changes: [
      'Share links made before December 4, in the old longer format, no longer open with their gear, enchants, talents or weights. If you have one posted, open your character in the planner and copy a new link. Characters saved in your browser are unaffected.',
    ],
  },
  {
    date: '2026-12-22',
    headline: 'Shared icons from Spellbook',
    changes: [
      'Hourglass and Vanguard now load the shared icons, talent artwork and site logos from Spellbook, so Masterwork no longer keeps copies of them. Nothing changes in the planner.',
    ],
  },
  {
    date: '2026-12-22',
    headline: 'Stances from talents',
    changes: [
      'Stances and buffs a talent teaches are in Conditionals once the talent is learned: the Starcaller’s Aspect of the Cosmos and Aspect of the Goddess, the Knight of Xoroth’s Burning Blade, the Necromancer’s Fetid Ward and the Sun Cleric’s Vow of the Valkyr. Unlearning the talent switches its stance off.',
    ],
  },
  {
    date: '2026-12-22',
    headline: 'Game data from Spellbook',
    changes: [
      'The planner’s game data, icons and colours now come from Spellbook, the data that Masterwork, Hourglass and Vanguard share, so the three sites show the same items, spells and talents.',
      'The talent trees show their artwork behind them again.',
    ],
  },
  {
    date: '2026-12-21',
    headline: 'Weapons and armor that talents teach',
    changes: [
      'Talents that teach a weapon or armor now open it up in the gear picker: Shieldlord’s Strength lets Vanguards use two-handed maces, Polearm Training gives Gladiators polearms, and Thane’s Guard and Pavise Crossbowman give Barbarians and Witch Hunters shields.',
      'Idols, librams, totems and sigils are no longer offered to any class. On this server, no Conquest class can equip a relic.',
    ],
  },
  {
    date: '2026-12-21',
    headline: 'High Risk weapon enchants',
    changes: [
      'The six High Risk weapon enchants are now in the enchant picker: Brutal Crusader, Ninja’s Focus, Unstoppable Assault, Spellbinder’s Rage, Grovewarden’s Blessing and Arcane Artillery. They were missing because their Profane Shard is made from Echoes of Blood, which comes from disenchanting rare or epic Bloodforged gear.',
    ],
  },
  {
    date: '2026-12-20',
    headline: 'Game data from the 20 December server',
    changes: [
      'Spell data from the 20 December server: new damage scaling for Unleashed Frost Glyph, Earthquake, Seismic Tremor, Pecking and Falcon Rush, and Ale of the God-King now procs from melee abilities as well as auto attacks.',
      'Raid planner data now marks the buffs and debuffs the server counts only the largest of, such as healing taken, movement speed and mechanic duration, so two of the same kind don’t add up.',
    ],
  },
  {
    date: '2026-12-20',
    headline: 'Spell and talent tooltips from the current game client',
    changes: [
      'Talent and spell tooltips now match the current client: Stormbringer’s Conductive, Primalist’s Terrasmash and Hand of a God, Ranger’s Barbed Quills, and interrupts such as Halt, Ghastly Screech and Interdict.',
    ],
  },
  {
    date: '2026-12-20',
    headline: 'Game data from the 19 December server',
    changes: [
      'Heroic and Mythic Ragglesnout now drop one Razorfen Downs epic, as the server does: item level 61 on Heroic and 64 on Mythic. X’caliboar is gone.',
      'Raid planner data: Sun Cleric Devotions, and Sun Cleric Vows, now count as one at a time, pets’ own spells are no longer listed as raid buffs, and Ballad of the Dragonslayer is listed once.',
    ],
  },
  {
    date: '2026-12-20',
    headline: 'Companion sites in the top bar',
    changes: [
      'The top bar now links Hourglass, the raid sim, and Vanguard, the raid planner, by their logos: point at one to see what it does.',
      'The help button now opens with what Masterwork is, the fan-project notice and where to report a problem, the same on all three sites.',
      'The Sponsor and Ko-fi buttons are now filled in their own colours.',
    ],
  },
  {
    date: '2026-12-18',
    headline: 'Tooltip numbers at level 60',
    changes: [
      'Spell and talent tooltips now show values that grow with level as the server gives them at 60, so their numbers match the stats the planner counts: Protector’s Hand’s aura is 1140 Armor, not 390.',
      'Values the game’s tooltips show with a stray minus sign now read as positive numbers: “reduces the cooldown by 2 min”, not “-2 min”.',
    ],
  },
  {
    date: '2026-12-18',
    headline: 'Spec roles for the Vanguard raid planner',
    changes: [
      'Each spec in the data now has its role from the game files: tank, healer, damage or support.',
      'The site now has an icon for each role, from the game’s group finder.',
    ],
  },
  {
    date: '2026-12-18',
    headline: 'Raid planner: who gives each buff',
    changes: [
      'In the raid planner data, a buff a class script casts for a talent (Frenzy and 36 others) is credited to that talent and its spec only, not to the whole class.',
      'Devotion of Khaz’goroth, Weaver Form and Vizier Form are credited to their talents and specs, and Holy Water Tonic’s buff to the tonic.',
      'Devotion Aura and Moonkin’s Presence no longer list a Necromancer or a Ranger as a provider: the numbers in those scripts were a visual and an NPC.',
    ],
  },
  {
    date: '2026-12-18',
    headline: 'Support tracks for the Vanguard raid planner',
    changes: [
      'The raid planner data now lists each support spec’s track, with its tiers, both options, every spell they give and the buff family each belongs to.',
      'The support track’s enemy debuffs (To The Bone, Dissonance, Doused, Flurry) raise the damage the enemy takes by 2%, as the server sets them.',
      'The data marks the talent trees’ either-or picks, so a raid planner can tell which talents can’t both be learned.',
    ],
  },
  {
    date: '2026-12-18',
    headline: 'Azuregos and Setis',
    changes: [
      'Azuregos and Setis are out with Mythic dungeons, as on the server, so their loot is in the item lists and the slot picker.',
      'The world boss items from the Treasures of Azeroth chests follow the server: Azuregos and Setis items now, the other world bosses’ items from Molten Core on.',
      'The top bar numbers phases as players and coac-logs do: Mythic dungeons are Phase 1, with normal and Heroic dungeons as Phase 0.',
      'The planner and the Masterwork add-on are open source under the MIT license, like Hourglass.',
      'The data now includes every class buff and debuff with its targets, providers and the server’s stacking rules, for the Vanguard raid planner.',
    ],
  },
  {
    date: '2026-12-17',
    headline: 'Mythic dungeons',
    changes: [
      'The planner moves to phase 2 with the server: Mythic dungeon drops (item level 64 epics), Edrim Skysong’s Mythic dungeon items and the rest of the gear that opens with Mythic dungeons, about 1,200 items, are in the item lists and the slot picker.',
      'Epics from world drops and quests can now be up to item level 64, the server’s own cap for this phase, so world epics such as Teebu’s Blazing Longsword come in too.',
    ],
  },
  {
    date: '2026-12-16',
    headline: 'Thrown weapons for Primalists, Reapers and Runemasters',
    changes: ['Primalists, Reapers and Runemasters can equip thrown weapons in the planner, as they can in game.'],
  },
  {
    date: '2026-12-15',
    headline: 'Data from the December 15 server update',
    changes: [
      'Molten Fang’s effect is now an equip effect, so Hourglass sims it as one.',
      'Hawkrunner Bracers show a bracer icon instead of a gloves icon.',
      'Spell and talent text and numbers follow the server update: Widow’s Kiss, I’m The Creator Now and Wonders of Time among them.',
    ],
  },
  {
    date: '2026-12-14',
    headline: 'Missing stances: Presences, Pressures, Aspects, Vows and more',
    changes: [
      "Cultists can choose a Presence in Conditionals: Y'Shaarj, N'Zoth, Yogg-Saron or C'Thun, one at a time. They add no stats themselves, but Hourglass can sim their effects, and characters brought in from the game keep the one that's up.",
      'The Cultist’s Whispers are one choice too, as in the game, and Whispers of Yogg-Saron joins them.',
      'Other stances that add no stats are in too: the Stormbringer’s Pressures, the Necromancer’s Undead commands (Assault, Pacify, Protect), the Starcaller’s Aspects, the Sun Cleric’s Vows and the Venomancer’s Forms.',
    ],
  },
  {
    date: '2026-12-14',
    headline: 'Three Worldforged epics',
    changes: [
      'Three Worldforged pickups that hold epics above the usual item level cap are in the planner: Staff of the Twisted Spirit (Western Plaguelands), Blight Bomber (Eastern Plaguelands) and Crimson Dragonscale (Wetlands). Characters wearing one now bring it in from the game.',
    ],
  },
  {
    date: '2026-12-14',
    headline: 'Runic Tattoos: Air and the Ranger’s Weapon Crafts',
    changes: [
      'Runemasters can switch on Runic Tattoos: Air in Conditionals, as a choice beside the other tattoos. It adds no stats itself, but Hourglass can now sim Wind Walker, which needs it.',
      'Rangers have their five Weapon Crafts as weapon coatings in Consumables: Burning Toxin, Nerve Venom, Freezing Toxin, Jagged Edge and Oil Dip. They add no stats, but their poison chance on hit goes to Hourglass, for talents such as Polearm Craft. Their recipes and poisons are in the spell data too.',
      'Consumables have a Ranged slot for a coating on a bow, gun or crossbow, so Archery and Farstrider Rangers get theirs too. Every Weapon Craft but Jagged Edge goes on one. Weapon oils that name no weapons stay on the main and off hand.',
    ],
  },
  {
    date: '2026-12-14',
    headline: 'Combat logs from the add-on',
    changes: [
      'Masterwork 0.3.0, the game add-on, turns the combat log on and off for Hourglass: /mw start and /mw stop, which work in macros, or /mw log for a stopwatch with a Start/Stop button. Stopping tells you where the game wrote the log.',
      'Its /mw copy also reads the coating on your ranged weapon, for the new Ranged consumable slot.',
    ],
  },
  {
    date: '2026-12-12',
    headline: 'Pet spells for Hourglass',
    changes: [
      'The spell data Hourglass sims from now has what pets get at level 60: their abilities’ ranks (Claw, Bite, Smack and the rest), their scaling and passive spells, and the aura Wildwalker’s Bestial Wrath puts on your pet.',
    ],
  },
  {
    date: '2026-12-12',
    headline: 'Talents checked against the server, and spell power by school',
    changes: [
      'Talents are checked against what the server really gives your character, after sims from Hourglass found some that didn’t match. Buffs that only go to your summons, such as the Cultist’s Eye of N’Zoth crit for the tentacles, and effects the server only reads from a script it doesn’t run, such as Entropic Retaliation’s block rating, no longer count toward your stats. This touches some talents of the Cultist, Necromancer, Tinker, Witch Hunter, Primalist, Knight of Xoroth, Guardian, Venomancer and Runemaster.',
      'Talents that give a stat from another stat the planner didn’t follow now count: attack power from armor (Malignant Armor, Knightly Demeanor, Soul Warden), spell power from attack power (the Bloodmage’s Rage, Crystal Shield, Poisonous, Primordial Strength), Dreadful’s crit rating from your dodge and parry rating, and Power of Yogg-Saron’s attack power from your spell crit rating.',
      'Spell power and spell crit for one school of magic get a line of their own under Spell: Holy Spell Power, Fire Spell Crit and so on, shown only when something adds to them. The Templar’s Calm Combatant and Lorescribe give Holy spell power, and Aggramar’s Rage gives Holy spell crit, rather than crit to everything.',
      'Malice gives spell power from Agility, as on the server, and Cinderblade’s spell hit counts. A few talents that were counted twice are counted once.',
      'Weapon training talents count only while you hold that weapon, in either hand: Sword Training’s haste, Axe Training’s crit and the like. Without it, the stat’s details name the talent as not counted. Talents that give armor penetration, such as Mace Training, now count it too.',
      'Amounts that grow with level are taken at level 60 and counted from the spell’s base level, as the server does, so Incinerator is 45 spell penetration and Unphased’s is right too. The Pilgrim’s Bounty foods give 28 of their stats, as their tooltips say, rather than 37. Struck by the Sun gives more Holy and Fire damage, not spell power.',
      'More talents follow what the server’s scripts really do: Cobalt-Plated Armor is for your minions only, Xorothian Strength adds Intellect too, Magic Shell gives its attributes in Beetle Form and hit rating from all five, Fortified Body is 6%, Huntress Training 8%, Foul Invocation raises your whole Stamina, Bone Ward adds Stamina, Inventor’s Tool Belt means you can’t miss, Dark Penance gives Agility, Monster Hunting’s haste counts once and Combusting Blade works from your base stats.',
      'Talents that put up a second aura on the server now count it: King of the Mountain gives attack power from Stamina, and Golem Form’s haste and Stormcloak’s armor come with them. Hellfire Resolve gives Strength from half your block rating, and Vengeful Inspiration’s attack speed counts as melee haste.',
      'Every spec can be simmed in Hourglass now: the Sim this build button opens your spec’s own page there, with your character loaded.',
    ],
  },
  {
    date: '2026-12-11',
    headline: 'Crafted rolls with only their own stats',
    changes: [
      'Crafted gear often gives one suffix to different stats: “of the Swift Blade” is Strength, Crit and Haste, or Strength, Crit and Expertise, or Attack Power, Hit and Armor Penetration. The planner had merged them into one roll with all seven stats, which scored crafted gear far too high. Each is its own roll now, with two or three stats as in the game.',
      'A crafted piece you had already set to one of those rolls takes the first of them: pick the right one again in the slot picker, or import from the add-on, which knows the exact roll.',
      'PvP gear is in: the Resilience gear from the PvP vendors (Lieutenant Thorne, Captain Korgash, Samuel Hawke, Rutherford Twing and the Warsong and Arathi quartermasters), about 570 pieces, so you can plan and share a PvP set too.',
      'Two Worldforged pickups in Burning Steppes, Ring of Embered Thought and Charstone Warband, were held back for having Resilience. They’re in now, along with a few low-level dungeon drops and quest rewards.',
      'Searching the slot picker now finds crafted gear by its random roll too: type “blade lord” and the crafts that can roll “of the Blade Lord” come up with those rolls already open. With stat filters on as well, the same roll has to match both.',
    ],
  },
  {
    date: '2026-12-09',
    headline: 'Upgraded set pieces light up',
    changes: [
      'An item’s tooltip in the planner highlights the set pieces you wear when they’re upgraded too (a Worldforged rank or a crafted upgrade), not only the plain ones. The count, such as Black Dragon Mail (3/4), was already right.',
    ],
  },
  {
    date: '2026-12-09',
    headline: 'Hourglass weights go on the right character',
    changes: [
      'Share links name the character they were made from, so new stat weights coming back from Hourglass go on that character, even with two of the same name, or one renamed since. A link from another browser falls back to the name, then the description, to pick one.',
      'The dialog for weights from Hourglass says which character they’re for, with its description.',
    ],
  },
  {
    date: '2026-12-09',
    headline: 'Set bonuses count',
    changes: [
      'Set bonuses that give stats count in Stats once you wear enough of the set: attack power, hit, crit, spell power, armor, resistances and the like. Every worn piece counts, two of one ring included, as in the game.',
      'The slot picker scores the set bonus an item would complete with what your other slots wear, so the second piece of a set ranks higher when its bonus is worth it. Bonuses that are procs, percentages or need a condition (“when fighting Undead”) are only text, and don’t count.',
      'An item’s tooltip in the planner shows how many of its set you wear, which pieces, and the bonuses that are on in green.',
      'Share links carry the character’s description now (up to 80 characters), so saving a shared character keeps it, and Hourglass shows it beside the name under “Your characters”.',
    ],
  },
  {
    date: '2026-12-09',
    headline: 'Bring your buffs from the game',
    changes: [
      'Saving a character from the game is now three steps: your name, race, class and spec, then your Conditionals, then your Consumables. Back and Next move between them, and Save opens the character in the planner.',
      'With Masterwork 0.2.0, /mw copy also brings what’s up on your character: its own stances and buffs, its form, its flask or elixirs, Well Fed and the oil or stone on each weapon. The wizard switches those on for you, and says how many: check them, and switch on anything you use that wasn’t up when you copied. With an older Masterwork the steps are there to fill in yourself.',
      'Hourglass, the raid simulator for Conquest of AzerothCore, is open: “Hourglass” in the top bar opens it in a new tab, and the hourglass button beside the share link opens your spec’s page there with this character (and copies its share link). The Grovekeeper’s page sims the build; every other spec’s has its rotation, so there the button says “Open in Hourglass”: load the build, see its talents and build a priority list.',
      'Weapon DPS has a weight for each slot: Main Hand DPS, Off Hand DPS and Ranged DPS, which Hourglass now measures and sends back with its weights. The main hand’s picker scores weapons by Main Hand DPS (two-handers too), the off hand’s by Off Hand DPS and the ranged slot’s by Ranged DPS; a slot without a weight of its own still goes by Weapon DPS. Stats shows each slot’s weapon DPS in place of Weapon DPS, which stays in Stat weights for weights you type yourself.',
      'Talent and spell tooltips read as they do in the game: they now come from the client’s newest text, which, for example, says Descension where it used to say Ascension.',
    ],
  },
  {
    date: '2026-12-07',
    headline: 'Ready for Hourglass',
    changes: [
      'Your class’s stances and long buffs are in Conditionals, under your class’s name: the Primalist’s boons and instincts, the Guardian’s formations, protections and the like. Switch on what you keep up and Stats counts it, with your talents’ boosts to it; stances and buffs that can’t be up together, like the Primalist’s boons or the Grovekeeper’s instincts, are one choice with round buttons (click the chosen one again to switch it off). Item scores leave them out, and share links carry which are on.',
      'Haste combines as in the game: your haste rating and each haste bonus (talents, buffs, stances) multiply rather than add, so 10% and 10% make 21%. A slow lengthens the swing or cast instead of taking haste away. The Haste tooltip says so when it has more than one source. When attacks and spells get different haste, such as from Boon of the Hawk or haste rating (which gives attacks more than spells), it shows both, one table under the other: attacks first, or spells first for casters.',
      'Bonus Healing is in the Spell box: your spell power plus healing that items add on top.',
      'Attack power with a percentage bonus, like Boon of the Bear, rounds to the nearest point as the character panel does, instead of always down, so it no longer reads 1 below the game.',
      'Consumables: every flask, elixir, food, oil and stone shows its icon, an empty slot shows a faded picture of what goes there, and a red x inside the list takes a pick off.',
      'Share links end with the version of the item data they were made with (v=), so tools that read them, like a simulator, can tell when their copy is different.',
      'Point at the phase in the header for the data’s release, such as “Data 2026-11-28+2”: the server’s live update it was built from, and which of our builds of it this is, with the server and data versions.',
      'Hourglass, a raid simulator for Conquest of AzerothCore, is coming soon: it’s marked Soon in the top bar, and the hourglass button beside the share link is dimmed until it opens. Then that button will open Hourglass on your spec’s sim with this character, from its share link.',
      'Characters can have a description, such as “ZG set” or “More hit”, to tell versions of one character apart: set it when creating or editing, and it shows after the name in the header and the character menu. It stays in your browser; share links don’t carry it.',
      'Names have no length limit any more; a long one is cut off with “…” in the header.',
      'The share link button turns light blue when you point at it, and the hourglass yellow.',
      'A shared link for a character you already have (the same name and class) that carries stat weights, like one coming back from a simulator, offers “Update <name>’s weights” beside “Save as new”, so the character you have takes the new weights instead of gaining a copy.',
      'The Masterwork add-on is out: “Add-on” in the top bar downloads it. Type /mw copy (or /masterwork copy) in the game, press Ctrl+C and open the link here: your class, race, spec, gear with its rolls and enchants, and learned talents, ready to save as a character. The add-on’s versions are on the repository’s Releases page.',
      'For simulators: the item data now says how often procs fire, as the server works them out: chance-on-hit items and enchants (procs per minute, a flat chance or the weapon-speed chance, and any cooldown), and equip effects and set bonuses that proc. The planner itself doesn’t change.',
      'CoAC’s site moved to coa-core.org: the crest in the top bar, the item and enchant links and the help now go there.',
      'Masterwork has its own icon, beside the title in the top bar, in the browser tab and on phone home screens: a smith’s hammer over a gear slot, since masterwork gear is crafted. CoAC’s crest stays on the link to their site.',
      'Worldforged upgrades are listed where the Guardian of Time stands, in Stormwind and Orgrimmar, instead of in the raid whose boss opens them. The item level 64 ranks still wait for Zul’Gurub (Hakkar).',
      'Base stats now match the game: each class’s level-60 health, mana and primary stats, with their adjustment for your race, come from the realm’s own table rather than the stock one, so Stats, health, mana and everything that follows from them (attack power, crit, dodge, armor) read as your character sheet does. Hit chance shows two decimals, as in the game, and the Dodge and Parry tooltips give the character sheet’s figure, which leaves out diminishing returns, next to the chance the server rolls.',
      'For simulators: each item spell carries its cooldown, shared cooldown category and charges as the item defines them, where they differ from the spell’s own. The planner itself doesn’t change.',
      'For simulators: the spell data carries the server’s rotation priorities for each spec, the list its .rotation command casts from, the talents that swap one of a class’s spells for another or teach a new one, and the server’s custom spell attributes. The planner itself doesn’t change.',
      'For simulators: the spell data lists which spells each modifier changes where the spell itself doesn’t say, mostly racials. The planner itself doesn’t change.',
      'For simulators: a second data file, spells.json, holds every spell your talents, race, gear, enchants and consumables lead to, as the game and the server define them, along with each class’s abilities by level, their ranks, custom resources like the Primalist’s Earthshaping, and the spells the server’s scripts cast, each with its icon. The planner itself doesn’t change.',
    ],
  },
  {
    date: '2026-12-05',
    headline: 'Talent trees, conditionals and consumables',
    changes: [
      'The Talents view shows the full talent trees: your class tree beside your spec’s, laid out as in the game. Click a talent to learn a rank, right-click (or shift-click) to give one back. Every talent is there now, not just the ones that change stats, so builds like the Cultist’s are complete.',
      'The trees follow the server’s rules: 26 class points and 25 spec points at level 60, rows that unlock once enough points are spent in the tree above them (the red number beside row 5 and row 9 while they’re locked is the points they still need, counting down as you spend and gone once they open), each row after those needing a point in the row above, talents that need another learned first, and talents a line leads to needing a talent at the other end of it learned (Boulder Dash before Rage Rolling or Rolling Momentum), with “Requires …” in red on their tooltip until it is. Your spec’s signature talent comes with the spec, and talents a spec grants count by themselves.',
      'Point at a talent for a tooltip as in the game: its rank, what it costs, what each rank does and what’s stopping it, in red. There’s no side panel any more. A saved build that breaks the rules still opens, and the view says what to give back.',
      'Tooltips that lean on another spell now show it, as the game does: under a line, the other spell’s name and what it does. Infused With Power on the Grovekeeper track, for one, now says it raises the party’s crit chance by 5% for 10 sec. Item and enchant effects that name another spell get it too.',
      'Fewer question marks in tooltips: values that scale with a school’s spell power, ranged attack power, bonus healing or a primary stat now say so (“+60% of Shadow spell power”), a choice between two schools shows both, the number of targets, ranges, and damage, healing or mana over a duration (food and drink included) are filled in, and talents whose tooltips were stitched together from named values now read in full.',
      'Two talents the game draws in one spot are a choice, as in the game: one octagon icon split between them, with arrows at its sides, until you pick. Hover it and its two talents pop out as round icons, each with its tooltip; click one to choose it (choosing the other gives the first back). On a touch screen, tap the octagon to open it.',
      'Talents are shaped as in the game: a square for an ability you cast, a circle for a passive, an octagon for a choice. Lines run between talents as the game draws them, each with an arrow pointing at the talent it opens; a line lights up once the talent above it is learned. Ranks sit under the middle of each icon, clear of most lines.',
      'The trees sit over their class’s background from the game, one scene across both trees as in the game, and size themselves to fit beside each other with no scrollbar. On wide screens (1080p and up) both trees and the spec’s track fit the panel without scrolling. A toggle in the bar shows one tree alone, larger, with the spec’s track in a column beside the spec tree; Talents always opens on both.',
      'Each spec’s track, the column the game draws at the right of the spec tree, sits in a strip under both trees: the passives the spec grants as you level, and for supports the pairs to pick from, each one icon split in two with the level it opens at. Arrows lead from each spot to the next, in order, lit once both are held. Click one to pick, right-click to clear it.',
      'A Consumables view beside Conditionals: pick a flask or a battle and a guardian elixir, a food, and an oil or stone for each weapon, stacking as they do on the server. Each list puts the best for your stat weights first, two to a row, and a flask of the same resistance to every school reads “25 All Res”. Stats counts them, with a Consumables line in the stat tooltips; item scores leave them out.',
      'Oils and stones only go on a weapon they fit: a sharpening stone needs a blade, a weightstone a blunt weapon, and none of them fit an empty hand.',
      'Buffs your character casts from its talents, like Flourishing Growth, Primal Awakening, the Ancients or a Barbarian’s War Cry, are listed in a Conditionals view of their own, beside Talents, with the debuffs your talents put on the target and your race’s passives. Switch one on and Stats counts it, with its own Conditional line in the stat tooltips. They’re off by default, and item scores leave them out.',
      'Buffs that only add health or armor are in too: Golem Form, Protective Roar, Rock Barrier and the like.',
      'Debuffs your talents put on the target, like Earthmother’s Precision, show their description like the rest, with the “Kept up on the target” switch at the top right.',
      'Talents that buff you when they proc, like a Templar’s Parry Dance or a Cultist’s Entropic Retaliation, are conditionals too, counted at their most stacks once switched on. So are bonuses that only work in a form: the list says which is which.',
      'Talents that name a form but work out of it as well now count all the time, as they do in the game.',
      'The Primalist’s Focus raises Strength too, as its tooltip says: the server adds it to the spell, so the planner missed it.',
      'A support track’s tier made only of buffs moved to Conditionals: switching one on picks it.',
      'Spells that weaken enemies (Witchblight) or guarantee your next few crits, parries or blocks (Annihilation, Counter Stance) aren’t shown as buffs any more.',
      'Share links carry which buffs are on, and your consumables.',
      'The Items page’s location list only offers places something comes from: Deeprun Tram is gone.',
      'A “Group by type” choice after “Add a stat…” puts items under headings by hand and kind, one-hand axes, maces and swords before two-hand axes and maces, and armor by slot and armor type, each group in the order you sort by (score, DPS, item level…).',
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
