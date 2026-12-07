/** Links to other sites about an item. */
import type { Enchant } from './schema.ts'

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

/** Hourglass, the raid simulator that reads the planner's share links and sends weights back. */
export const HOURGLASS_URL = 'https://fourcourtjester.github.io/CoAC-Hourglass/'

/**
 * Whether Hourglass is open to players. Until it is, the top bar shows it marked Soon and the
 * planner's "Sim this build" button is dimmed; set this to true to turn both on.
 */
export const HOURGLASS_LIVE = false

/** Hourglass's sim page for each spec it sims, by CoAC spec ID: its folder on the site. */
export const HOURGLASS_SPEC_PAGES: Record<number, string> = {
  58: 'grovekeeper/', // Primalist, Grovekeeper
}

/**
 * Hourglass's sim page for a spec with a build's share link in `masterwork=`, or undefined when
 * Hourglass doesn't sim the spec yet. The link goes in the query: Hourglass's own settings are in
 * the address's hash.
 */
export function hourglassSimUrl(specId: number | undefined, shareLink: string): string | undefined {
  const page = specId === undefined ? undefined : HOURGLASS_SPEC_PAGES[specId]
  if (!page) return undefined
  return `${HOURGLASS_URL}${page}?masterwork=${encodeURIComponent(shareLink)}`
}
