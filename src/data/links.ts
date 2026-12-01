/** Links to other sites about an item. */

/** The item's page on the Conquest of Azeroth website, which uses the same item IDs. */
export function coaItemUrl(itemId: number): string {
  return `https://coa-core.cc/items/${itemId}`
}

/** The video on CoA's landing page, shown (dimmed) behind the planner's stats. Hotlinked: it plays while coa-core.cc serves it. */
export const COA_LANDING_VIDEO = 'https://coa-core.cc/assets/media/landing2.webm'
