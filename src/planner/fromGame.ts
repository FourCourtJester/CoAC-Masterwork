/**
 * What the game's add-on (0.2.0 and later) says is up on the character as it exports, read into
 * the planner's conditionals and consumables: the buffs the character cast on itself (`a`, spell
 * IDs), its form (`f`, GetShapeshiftFormID) and its weapons' temporary enchants (`wm`, `wo` and, from
 * Masterwork 0.3.0, `wr` for the ranged weapon, by the name their tooltips show). The add-on carries no game data: the planner's data says which
 * spell or name is which.
 */
import type { ClassInfo, Consumable, ConsumableKind, Item } from '../../coac-spellbook/schema/schema.ts'
import { chooseConsumable, consumableFits, type ConsumableChoices, type ConsumableSlot } from './consumables.ts'
import { buffKey, classBuffs, conditionalBuffs, setClassBuff, setConditional, trackTalents, type TalentChoices } from './talents.ts'

/** What was up in the game when the character was exported. */
export interface GameState {
  /** The spell IDs of the character's own buffs. */
  auras: Set<number>
  /** Its shapeshift form, when it was in one. */
  form?: number
  /** The temporary enchant on each weapon, as its tooltip names it. */
  weaponEnchants: Partial<Record<'mainHand' | 'offHand' | 'ranged', string>>
}

/** A link's game state, or none for a link without it (one from Masterwork 0.1.0, or not from the add-on). */
export function parseGameState(params: URLSearchParams): GameState | undefined {
  const a = params.get('a')
  if (a === null) return undefined
  const auras = new Set(
    a
      .split('.')
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0),
  )
  const f = Number(params.get('f'))
  const name = (key: string) => params.get(key)?.trim() || undefined
  const mainHand = name('wm')
  const offHand = name('wo')
  const ranged = name('wr')
  return {
    auras,
    ...(Number.isInteger(f) && f > 0 && { form: f }),
    weaponEnchants: { ...(mainHand && { mainHand }), ...(offHand && { offHand }), ...(ranged && { ranged }) },
  }
}

/**
 * The talent choices with the conditionals up in the game switched on: the class's stances and
 * buffs whose spell the character has, and the talents' cast buffs, procs' buffs and form bonuses.
 */
export function gameConditionals(
  cls: ClassInfo | undefined,
  specId: number | undefined,
  choices: TalentChoices,
  state: GameState,
): TalentChoices {
  let next = choices
  for (const buff of classBuffs(cls, specId, choices)) {
    const up = [buff.id, buff.spell, ...(buff.auras ?? [])].some((s) => state.auras.has(s))
    if (up) next = setClassBuff(cls, next, buff, true)
  }
  const { trackBuffs } = trackTalents(cls, specId)
  const formBit = state.form ? 1 << (state.form - 1) : 0
  for (const [talent] of conditionalBuffs(cls, specId, next)) {
    const up = talent.ranks.some((r) =>
      r.effects.some((e) => (e.aura !== undefined && state.auras.has(e.aura)) || (formBit !== 0 && ((e.forms ?? 0) & formBit) !== 0)),
    )
    if (up && !next[buffKey(talent.id)]) next = setConditional(trackBuffs, next, talent, true)
  }
  return next
}

const BUFF_SLOTS: [ConsumableKind, ConsumableSlot][] = [
  ['flask', 'flask'],
  ['battleElixir', 'battle'],
  ['guardianElixir', 'guardian'],
  ['food', 'food'],
]

/**
 * The consumables up in the game: the flask, elixirs and food whose buff the character has, and the
 * oils whose enchant is on its weapons. Of several with one buff (foods share a Well Fed), the
 * first that fits.
 */
export function gameConsumables(
  consumables: Iterable<Consumable>,
  classId: number | undefined,
  equipped: Map<string, Item>,
  state: GameState,
): ConsumableChoices {
  const all = [...consumables]
  let choices: ConsumableChoices = {}
  for (const [kind, slot] of BUFF_SLOTS) {
    const c = all.find((c) => c.kind === kind && c.buff !== undefined && state.auras.has(c.buff) && consumableFits(c, slot, classId, equipped))
    // Both can't be up in the game: should a link say so, the flask stays.
    if (c && !(choices.flask && kind !== 'food')) choices = chooseConsumable(choices, slot, c.id)
  }
  for (const slot of ['mainHand', 'offHand', 'ranged'] as const) {
    const named = state.weaponEnchants[slot]?.toLowerCase()
    if (!named) continue
    const fits = all.filter((c) => c.kind === 'weapon' && consumableFits(c, slot, classId, equipped))
    const c =
      fits.find((c) => c.enchantmentName?.toLowerCase() === named) ??
      fits.find((c) => !c.enchantmentName && c.name.toLowerCase() === named)
    if (c) choices = chooseConsumable(choices, slot, c.id)
  }
  return choices
}

/** The keys `after` switched on that `before` didn't have: what the game added. */
export function addedKeys(before: object, after: object): string[] {
  return Object.keys(after).filter((k) => !(k in before))
}
