/**
 * Saved characters: each has a name (and a description if the player gives one), class, race, spec and gear. The list and the character last
 * shown are kept in the browser's local storage, so the planner reopens on it.
 */
import type { Build } from './build.ts'
import { cleanWeights, type Weights } from './statLines.ts'
import { cleanTalents, type TalentChoices } from './talents.ts'
import { cleanRolls } from './rolls.ts'
import { cleanEnchants } from './enchants.ts'
import { cleanConsumables, type ConsumableChoices } from './consumables.ts'
import { DESCRIPTION_MAX, SLOT_KEYS } from './build.ts'

export interface Character {
  id: string
  name: string
  /** The player's own note to tell versions of a character apart, such as "ZG set"; shown beside the name. */
  description?: string
  classId: number
  raceId: number
  specId?: number
  /** Item ID in each gear slot, by slot key. */
  gear: Record<string, number>
  /** Stat weights for scoring items. */
  weights?: Weights
  /** The rank chosen for each talent that changes stats, by talent ID. */
  talents?: TalentChoices
  /** The random roll of the item in each slot that has one, by slot key. */
  rolls?: Record<string, string>
  /** The enchant (its spell ID) in each slot, by slot key. */
  enchants?: Record<string, number>
  /** Flask or elixirs, food and weapon oils, by consumable slot. */
  consumables?: ConsumableChoices
}

export interface Roster {
  characters: Character[]
  /** The character shown; the first one when unset or gone. */
  activeId?: string
}

const KEY = 'coa-characters'

export const EMPTY_ROSTER: Roster = { characters: [] }

export function newCharacterId(): string {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

/** Reads a stored roster, dropping anything malformed rather than failing. */
export function parseRoster(text: string | null): Roster {
  if (!text) return EMPTY_ROSTER
  try {
    const raw = JSON.parse(text) as { characters?: unknown; activeId?: unknown }
    const characters = (Array.isArray(raw.characters) ? raw.characters : []).filter(
      (c): c is Character =>
        typeof c === 'object' &&
        c !== null &&
        typeof (c as Character).id === 'string' &&
        typeof (c as Character).name === 'string' &&
        Number.isInteger((c as Character).classId) &&
        Number.isInteger((c as Character).raceId),
    )
    for (const c of characters) {
      if (typeof c.gear !== 'object' || c.gear === null) c.gear = {}
      const description = typeof c.description === 'string' ? c.description.trim() : ''
      if (description) c.description = description
      else delete c.description
      const weights = cleanWeights(c.weights)
      if (weights) c.weights = weights
      else delete c.weights
      const talents = cleanTalents(c.talents)
      if (talents) c.talents = talents
      else delete c.talents
      const rolls = cleanRolls(c.rolls, SLOT_KEYS)
      if (rolls) c.rolls = rolls
      else delete c.rolls
      const enchants = cleanEnchants(c.enchants, SLOT_KEYS)
      if (enchants) c.enchants = enchants
      else delete c.enchants
      const consumables = cleanConsumables(c.consumables)
      if (consumables) c.consumables = consumables
      else delete c.consumables
    }
    const activeId = typeof raw.activeId === 'string' ? raw.activeId : undefined
    return { characters, ...(activeId && { activeId }) }
  } catch {
    return EMPTY_ROSTER
  }
}

export function loadRoster(): Roster {
  try {
    return parseRoster(localStorage.getItem(KEY))
  } catch {
    return EMPTY_ROSTER // storage unavailable (a private window)
  }
}

export function saveRoster(roster: Roster): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(roster))
  } catch {
    // Not kept: the planner still works for this visit.
  }
}

export function activeCharacter(roster: Roster): Character | undefined {
  return roster.characters.find((c) => c.id === roster.activeId) ?? roster.characters[0]
}

export function upsertCharacter(roster: Roster, character: Character): Roster {
  const exists = roster.characters.some((c) => c.id === character.id)
  return {
    characters: exists ? roster.characters.map((c) => (c.id === character.id ? character : c)) : [...roster.characters, character],
    activeId: character.id,
  }
}

export function removeCharacter(roster: Roster, id: string): Roster {
  const characters = roster.characters.filter((c) => c.id !== id)
  return { characters, ...(roster.activeId !== id && roster.activeId && { activeId: roster.activeId }) }
}

/**
 * The saved character a shared build is for. A link back from a simulator is nearly always for a
 * character the player already has: the one its ID names (`Build.id`, kept through a rename), else
 * one with the same name (ignoring case and spaces around it) and, when the build says, the same
 * class, preferring the one with the same description. Undefined when none matches.
 */
export function matchCharacter(
  roster: Roster,
  build: Pick<Build, 'id' | 'name' | 'description' | 'classId'>,
): Character | undefined {
  const byId = build.id ? roster.characters.find((c) => c.id === build.id) : undefined
  if (byId) return byId
  const name = build.name?.trim().toLowerCase()
  if (!name) return undefined
  const named = roster.characters.filter(
    (c) => c.name.trim().toLowerCase() === name && (build.classId === undefined || c.classId === build.classId),
  )
  // A link carries the first DESCRIPTION_MAX characters of the description.
  const note = (text?: string) => text?.trim().slice(0, DESCRIPTION_MAX).trim().toLowerCase() ?? ''
  const wanted = note(build.description)
  return named.find((c) => note(c.description) === wanted) ?? named[0]
}

/** A character as a build (for the gear and stat helpers and for share links). */
export function characterBuild(c: Character): Build {
  return {
    id: c.id,
    name: c.name,
    ...(c.description && { description: c.description }),
    classId: c.classId,
    raceId: c.raceId,
    ...(c.specId !== undefined && { specId: c.specId }),
    gear: c.gear,
    ...(c.weights && { weights: c.weights }),
    ...(c.talents && { talents: c.talents }),
    ...(c.rolls && { rolls: c.rolls }),
    ...(c.enchants && { enchants: c.enchants }),
    ...(c.consumables && { consumables: c.consumables }),
  }
}
