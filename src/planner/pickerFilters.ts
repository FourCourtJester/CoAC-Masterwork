/**
 * The slot picker's filters, remembered for each character and gear slot: search for a Strength
 * and Hit head, equip one, and the head picker reopens on the same search. Kept in the browser's
 * local storage, written the way the item browser writes its filters to a link, so what's read
 * back goes through the same checks.
 */
import { type ItemQuery, hasFilters, parseQuery, serializeQuery } from '../browser/query.ts'

const KEY = 'coa-slot-filters'

/** Character ID, then slot key, then the filters as link parameters. */
type Saved = Record<string, Record<string, string>>

export interface PickerFilters {
  query: ItemQuery
  /** The weapon slots' kind of item ("one-hand", "shield"...), or '' for all. */
  hand: string
}

function parseSaved(raw: string | null): Saved {
  try {
    const data: unknown = raw ? JSON.parse(raw) : {}
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return {}
    const out: Saved = {}
    for (const [id, slots] of Object.entries(data)) {
      if (typeof slots !== 'object' || slots === null) continue
      const kept = Object.entries(slots).filter((e): e is [string, string] => typeof e[1] === 'string')
      if (kept.length) out[id] = Object.fromEntries(kept)
    }
    return out
  } catch {
    return {}
  }
}

/** The filters saved for a character's slot, from the stored text; undefined when none. */
export function readPickerFilters(raw: string | null, characterId: string, slot: string): PickerFilters | undefined {
  const text = parseSaved(raw)[characterId]?.[slot]
  if (text === undefined) return undefined
  const params = new URLSearchParams(text)
  const query = parseQuery(params)
  // Score is the planner's own sort: the item browser's links don't know it.
  if (params.get('sort') === 'score') query.sort = 'score'
  return { query, hand: params.get('hand') ?? '' }
}

/**
 * The stored text with a slot's filters set, or removed when there are none: an unfiltered picker
 * opens as new, sorted by score when the character has weights.
 */
export function writePickerFilters(raw: string | null, characterId: string, slot: string, filters: PickerFilters): string {
  const saved = parseSaved(raw)
  const slots = { ...saved[characterId] }
  if (hasFilters(filters.query) || filters.query.group || filters.hand) {
    const params = serializeQuery(filters.query)
    if (filters.hand) params.set('hand', filters.hand)
    slots[slot] = params.toString()
  } else {
    delete slots[slot]
  }
  if (Object.keys(slots).length) saved[characterId] = slots
  else delete saved[characterId]
  return JSON.stringify(saved)
}

/** Drops a deleted character's filters from the stored text. */
export function forgetPickerFilters(raw: string | null, characterId: string): string {
  const saved = parseSaved(raw)
  delete saved[characterId]
  return JSON.stringify(saved)
}

function stored(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null // storage unavailable (a private window)
  }
}

function store(text: string): void {
  try {
    localStorage.setItem(KEY, text)
  } catch {
    // Not kept: the picker opens unfiltered next time.
  }
}

export function loadPickerFilters(characterId: string, slot: string): PickerFilters | undefined {
  return readPickerFilters(stored(), characterId, slot)
}

export function savePickerFilters(characterId: string, slot: string, filters: PickerFilters): void {
  const raw = stored()
  const next = writePickerFilters(raw, characterId, slot, filters)
  if (next !== (raw ?? '{}')) store(next)
}

export function deletePickerFilters(characterId: string): void {
  const raw = stored()
  if (raw) store(forgetPickerFilters(raw, characterId))
}
