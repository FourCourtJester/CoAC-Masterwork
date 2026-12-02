/** Links to other sites about an item. */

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

/** Where to report a problem. */
export const ISSUES_URL = 'https://github.com/FourCourtJester/CoAC-BiS/issues'
