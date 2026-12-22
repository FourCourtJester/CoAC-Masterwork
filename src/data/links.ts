/** Links to other sites about an item. */
import type { Enchant } from '../../coac-spellbook/schema/schema.ts'

/**
 * The CoAC site's item page for an enchant: the item that applies it (an armor kit, an arcanum),
 * else the recipe that teaches it. Undefined for enchants with neither (a quest's reward spell).
 */
export function enchantItemId(enchant: Enchant): number | undefined {
  return enchant.item ?? enchant.sources.find((s) => s.type === 'crafted' && s.id !== undefined)?.id
}

/**
 * Conquest of AzerothCore's website domain. CoAC moves its site now and then (coa-core.cc became
 * coa-core.org in December 2026): change it here, in index.html's icon and in the README, and every link follows.
 */
export const COAC_DOMAIN = 'coa-core.org'

/** Conquest of AzerothCore's official site. */
export const COAC_SITE = `https://${COAC_DOMAIN}/`

/** The item's page on the Conquest of AzerothCore website, which uses the same item IDs. */
export function coaItemUrl(itemId: number): string {
  return `${COAC_SITE}items/${itemId}`
}

/** The video on CoAC's landing page, shown (dimmed) behind the planner's stats. Hotlinked: it plays while CoAC's site serves it. */
export const COA_LANDING_VIDEO = `${COAC_SITE}assets/media/landing2.webm`

/** CoAC's crest, from their site (hotlinked like the video). */
export const COAC_CREST = `${COAC_SITE}assets/crest.svg`

/** Where to support the planner, from the repository's .github/FUNDING.yml. */
export const SUPPORT_LINKS = {
  sponsors: 'https://github.com/sponsors/FourCourtJester',
  kofi: 'https://ko-fi.com/fourcourtjester',
} as const

/** The planner's repository on GitHub. */
export const REPO_URL = 'https://github.com/FourCourtJester/CoAC-Masterwork'

/** The Masterwork add-on: its newest GitHub Release, so the link needs no change per version. */
export const ADDON_URL = `${REPO_URL}/releases/latest`

/** Where to report a problem. */
export const ISSUES_URL = `${REPO_URL}/issues`

/**
 * Spellbook's Pages: the icons, talent backgrounds, site logos and colours the three sites share.
 * Spellbook (FourCourtJester/CoAC-Spellbook) also holds the data, pinned here as coac-spellbook/.
 */
export const SPELLBOOK_PAGES = 'https://fourcourtjester.github.io/CoAC-Spellbook/'

/** Hourglass, the raid simulator that reads the planner's share links and sends weights back. */
export const HOURGLASS_URL = 'https://fourcourtjester.github.io/CoAC-Hourglass/'

/** Vanguard, the raid planner that reads the data's classes, specs and auras. */
export const VANGUARD_URL = 'https://fourcourtjester.github.io/CoAC-Vanguard/'

/**
 * The companion sites in the top bar, after the site's own pages, in the order all three sites
 * use. Their logos are on Spellbook's Pages, under sites/.
 */
export const SIBLING_SITES = [
  {
    name: 'Hourglass Raid Sim',
    url: HOURGLASS_URL,
    logo: 'hourglass',
    tip: 'Sim a build’s damage from its Masterwork share link.',
  },
  {
    name: 'Vanguard Raid Planner',
    url: VANGUARD_URL,
    logo: 'vanguard',
    tip: 'Plan a raid’s groups and see which buffs and debuffs it brings, misses or doubles up.',
  },
] as const

/** Whether Hourglass is open to players. When false, the planner's "Sim this build" button is dimmed. */
export const HOURGLASS_LIVE = true

/**
 * Hourglass's page for each spec it sims, by CoAC spec ID, under HOURGLASS_URL: every spec. A spec
 * missing here opens Hourglass's front page.
 */
export const HOURGLASS_SPEC_PAGES: Readonly<Record<number, string>> = {
  1: 'headhunting/', 2: 'brutality/', 3: 'ancestry/',
  4: 'shadowhunting/', 5: 'voodoo/', 6: 'brewing/',
  7: 'infernal/', 8: 'slayer/', 9: 'tyrant/',
  10: 'boltslinger/', 11: 'houndmaster/', 12: 'inquisition/',
  13: 'wind/', 14: 'maelstrom/', 15: 'lightning/',
  16: 'hellfire/', 17: 'defiance/', 18: 'war/',
  19: 'gladiator/', 20: 'inspiration/', 21: 'vanguard/',
  22: 'oathkeeper/', 23: 'zealot/', 24: 'crusader/',
  25: 'fleshweaver/', 26: 'sanguine/', 27: 'accursed/',
  28: 'archery/', 29: 'farstrider/', 30: 'brigand/',
  31: 'time/', 32: 'infinite/', 33: 'artificer/',
  34: 'death/', 35: 'animation/', 36: 'rime/',
  37: 'flameweaving/', 38: 'incineration/', 39: 'draconic/',
  40: 'heretic/', 41: 'corruption/', 42: 'godblade/',
  43: 'moon-priest/', 44: 'sentinel/', 45: 'warden/',
  46: 'piety/', 47: 'valkyrie/', 48: 'seraphim/',
  49: 'demolition/', 50: 'mechanics/', 51: 'invention/',
  52: 'fortitude/', 53: 'stalking/', 54: 'rot/',
  55: 'soul/', 56: 'harvest/', 57: 'domination/',
  58: 'grovekeeper/', 59: 'wildwalker/', 60: 'mountain-king/',
  61: 'engravement/', 62: 'glyphic/', 63: 'riftblade/',
  95: 'geomancy/', 96: 'dreadnought/', 97: 'black-knight/',
  98: 'blessings/', 99: 'eternal/', 100: 'moon-guard/', 101: 'vizier/',
}

/** Whether Hourglass has a sim page for the spec; the button says "Open in Hourglass" for the rest. */
export function hourglassSims(specId: number | undefined): boolean {
  return specId !== undefined && specId in HOURGLASS_SPEC_PAGES
}

/**
 * Hourglass with a build's share link in `masterwork=`, or undefined for a character without a spec:
 * the spec's own page when it has one, else the front page. The link goes in the query: Hourglass's
 * own settings are in the address's hash.
 */
export function hourglassSimUrl(specId: number | undefined, shareLink: string): string | undefined {
  if (specId === undefined) return undefined
  return `${HOURGLASS_URL}${HOURGLASS_SPEC_PAGES[specId] ?? ''}?masterwork=${encodeURIComponent(shareLink)}`
}
