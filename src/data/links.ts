/** Links to other sites about an item. */
import type { Enchant } from './schema.ts'

/**
 * The coa-core.cc item page for an enchant: the item that applies it (an armor kit, an arcanum),
 * else the recipe that teaches it. Undefined for enchants with neither (a quest's reward spell).
 */
export function enchantItemId(enchant: Enchant): number | undefined {
  return enchant.item ?? enchant.sources.find((s) => s.type === 'crafted' && s.id !== undefined)?.id
}

/** The item's page on the Conquest of AzerothCore website, which uses the same item IDs. */
export function coaItemUrl(itemId: number): string {
  return `https://coa-core.cc/items/${itemId}`
}

/** The video on CoAC's landing page, shown (dimmed) behind the planner's stats. Hotlinked: it plays while coa-core.cc serves it. */
export const COA_LANDING_VIDEO = 'https://coa-core.cc/assets/media/landing2.webm'

/** Conquest of AzerothCore's official site. */
export const COAC_SITE = 'https://coa-core.cc/'

/** CoAC's crest, from their site (hotlinked like the video). */
export const COAC_CREST = 'https://coa-core.cc/assets/crest.svg'

/** Where to support the planner, from the repository's .github/FUNDING.yml. */
export const SUPPORT_LINKS = {
  sponsors: 'https://github.com/sponsors/FourCourtJester',
  kofi: 'https://ko-fi.com/fourcourtjester',
} as const

/** The planner's repository on GitHub. */
export const REPO_URL = 'https://github.com/FourCourtJester/CoAC-Masterwork'

/** Where to report a problem. */
export const ISSUES_URL = `${REPO_URL}/issues`

/** Hourglass, the raid simulator that reads the planner's share links and sends weights back. */
export const HOURGLASS_URL = 'https://fourcourtjester.github.io/CoAC-Hourglass/'
