import { SPELLBOOK_PAGES } from './links.ts'

/** The icon the game shows when an item's own icon is missing. */
export const FALLBACK_ICON = 'INV_Misc_QuestionMark'

/**
 * Where an icon is served from: Spellbook's Pages, as `icons/<name in lower case>.png`. GitHub
 * Pages is case-sensitive and the game's icon names are not consistently cased.
 */
export function iconUrl(name: string, base: string = SPELLBOOK_PAGES): string {
  return `${base}icons/${name.toLowerCase()}.png`
}
