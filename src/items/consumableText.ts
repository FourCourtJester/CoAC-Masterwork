import { type Consumable, type ConsumableKind, RESISTANCES, STAT_LABELS, type StatKey } from '../../coac-spellbook/schema/schema.ts'
import type { StatForm } from '../browser/query.ts'

/** The kinds in the Consumables page's order, as its headings and as one of them. */
export const CONSUMABLE_KINDS: { key: ConsumableKind; label: string; one: string }[] = [
  { key: 'flask', label: 'Flasks', one: 'Flask' },
  { key: 'battleElixir', label: 'Battle elixirs', one: 'Battle elixir' },
  { key: 'guardianElixir', label: 'Guardian elixirs', one: 'Guardian elixir' },
  { key: 'food', label: 'Food and drink', one: 'Food or drink' },
  { key: 'weapon', label: 'Weapon oils, stones and coatings', one: 'Weapon' },
]

/**
 * What a consumable gives, for a list row: the game's text without what every one of its kind says
 * (how food restores health, that a flask counts as both elixirs).
 */
export function consumableSummary(c: Pick<Consumable, 'text' | 'effects'>): string {
  const text = c.text
    .replace(/\s+/g, ' ')
    .replace(/^Restores .*? must remain seated while (?:eating|drinking)\. /i, '')
    .replace(/^If you spend at least .*? you will become .*? and gain /i, '')
    .replace(/^(?:If you eat for \d+ seconds will )?also increases? /i, 'Increases ')
    .replace(/\s*This is treated as a Well Fed effect\.$/i, '')
    .replace(/\s*(?:Battle|Guardian) Elixir\.?\s*$/i, '')
    .replace(/\s*Counts as both a Battle and Guardian elixir\..*$/i, '')
    .replace(/^While applied to target weapon it /i, '')
    .replace(/\s*Cannot be applied to items .*$/i, '')
    .replace(/\s*Requires level \d+(?: to receive beneficial effects)?\.?$/i, '')
    .trim()
  // Bread of the Dead's text leaves its amount out ("gain Stamina and Spirit for 30 min").
  const value = c.effects[0]?.value
  if (/^(?:Stamina|Strength|Agility|Intellect|Spirit)\b/.test(text) && value !== undefined && c.effects.every((e) => e.value === value)) {
    return `${value} ${text}`
  }
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Those for the highest levels first: the ones a raider wants. */
export function byConsumableLevel(a: Consumable, b: Consumable): number {
  return (b.requiredLevel ?? 0) - (a.requiredLevel ?? 0) || a.name.localeCompare(b.name)
}

/**
 * What a consumable gives as an item's stats, for the stat filters. Points of expertise count as
 * expertise rating, and spell power for one school as spell power.
 */
export function consumableStats(c: Pick<Consumable, 'effects'>): StatForm {
  const form: StatForm & { resistances: NonNullable<StatForm['resistances']> } = { stats: {}, resistances: {} }
  for (const { target, value } of c.effects) {
    const resistance = RESISTANCES.find((r) => target === `${r}Resistance`)
    const key = target === 'expertise' ? 'expertiseRating' : target
    if (resistance) form.resistances[resistance] = (form.resistances[resistance] ?? 0) + value
    else if (key === 'armor') form.armor = (form.armor ?? 0) + value
    else if (key in STAT_LABELS) form.stats[key as StatKey] = (form.stats[key as StatKey] ?? 0) + value
  }
  return form
}

/** What a search looks through: the name, the kind, what it gives, and its stats by our names. */
function searchText(c: Consumable): string {
  const kind = CONSUMABLE_KINDS.find((k) => k.key === c.kind)?.one ?? ''
  const stats = c.effects.map((e) => STAT_LABELS[e.target as StatKey] ?? '')
  // The game spells these more than one way.
  const text = consumableSummary(c).replace(/spellpower/gi, 'spell power').replace(/resistence/gi, 'resistance')
  return [c.name, kind, text, ...stats].join(' ').toLowerCase()
}

/** The consumables matching every word of `search`. */
export function searchConsumables(consumables: Consumable[], search: string): Consumable[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return consumables
  return consumables.filter((c) => {
    const text = searchText(c)
    return words.every((w) => text.includes(w))
  })
}
