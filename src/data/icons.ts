/** The icon the game shows when an item's own icon is missing. */
export const FALLBACK_ICON = 'INV_Misc_QuestionMark'

/**
 * Where an icon is served from. The data pipeline writes `public/icons/<name in lower case>.png`;
 * GitHub Pages is case-sensitive and the game's icon names are not consistently cased.
 */
export function iconUrl(name: string, base: string = import.meta.env.BASE_URL): string {
  return `${base}icons/${name.toLowerCase()}.png`
}
