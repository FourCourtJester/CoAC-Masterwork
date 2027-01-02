import { describe, expect, it } from 'vitest'
import type { Consumable } from '../../coac-spellbook/schema/schema.ts'
import { byConsumableLevel, consumableStats, consumableSummary, searchConsumables } from './consumableText.ts'

const make = (c: Partial<Consumable>): Consumable => ({ id: 1, name: 'X', quality: 1, kind: 'food', text: '', effects: [], sources: [], phase: 0, ...c })

describe('consumableStats', () => {
  it('reads the effects as item stats, for the stat filters', () => {
    expect(
      consumableStats({
        effects: [
          { target: 'stamina', value: 10 },
          { target: 'expertise', value: 2 },
          { target: 'armor', value: 450 },
          { target: 'shadowResistance', value: 25 },
          { target: 'other', value: 1 },
        ],
      }),
    ).toEqual({ stats: { stamina: 10, expertiseRating: 2 }, armor: 450, resistances: { shadow: 25 } })
  })

  it('is empty for a coating that only procs', () => {
    expect(consumableStats({ effects: [] })).toEqual({ stats: {}, resistances: {} })
  })
})

describe('consumableSummary', () => {
  const summary = (text: string, effects: Consumable['effects'] = []) => consumableSummary({ text, effects })

  it('leaves out how food restores health', () => {
    expect(
      summary(
        'Restores 2148 health over 30 sec. Must remain seated while eating. If you spend at least 10 seconds eating you will become well fed and gain 20 Agility for 30 min.',
      ),
    ).toBe('20 Agility for 30 min.')
    expect(summary('Restores 1933 health over 27 sec. Must remain seated while eating. Also increases your Strength by 10 for 30 min.')).toBe(
      'Increases your Strength by 10 for 30 min.',
    )
    expect(
      summary('Restores 2462 health over 27 sec. Must remain seated while eating. If you eat for 10 seconds will also increase your spell power by 14 for 30 min.'),
    ).toBe('Increases your spell power by 14 for 30 min.')
  })

  it('leaves out what makes a drink count as food', () => {
    expect(
      summary(
        "Restores 840 mana over 30 sec. Must remain seated while drinking. If you spend at least 10 seconds drinking you will become drunk on Grim's Special Brew and gain 2 Stamina for 15 min. This is treated as a Well Fed effect.",
      ),
    ).toBe('2 Stamina for 15 min.')
  })

  it('leaves out the level, which has its own column', () => {
    expect(summary('Increases Spell Penetration by 25 for 1 hour. Requires level 60 to receive beneficial effects.')).toBe(
      'Increases Spell Penetration by 25 for 1 hour.',
    )
    expect(summary('Increases spell power by 36. Lasts for 1 hour. Requires Level 58.')).toBe('Increases spell power by 36. Lasts for 1 hour.')
  })

  it('fills in an amount the text leaves out', () => {
    expect(
      summary('Restores 15% of your health per second for 24 sec. Must remain seated while eating. If you spend at least 10 seconds eating you will become well fed and gain Stamina and Spirit for 30 min.', [
        { target: 'stamina', value: 15 },
        { target: 'spirit', value: 15 },
      ]),
    ).toBe('15 Stamina and Spirit for 30 min.')
  })

  it('leaves out the kind of elixir, which the heading says', () => {
    expect(summary('Increases Agility by 15 for 1 hour. Battle Elixir.')).toBe('Increases Agility by 15 for 1 hour.')
  })

  it('keeps an oil that restores mana', () => {
    expect(summary('While applied to target weapon it restores 8 mana to the caster every 5 seconds. Lasts for 1 hour.')).toBe(
      'Restores 8 mana to the caster every 5 seconds. Lasts for 1 hour.',
    )
  })
})

describe('searchConsumables', () => {
  const wontons = make({
    name: 'Fused Seared Wontons',
    text: 'Restores 2148 health over 30 sec. Must remain seated while eating. If you spend at least 10 seconds eating you will become well fed and gain 8 Haste Rating and 8 Spellpower. Lasts for 1 hour',
  })
  const oil = make({ name: 'Minor Mana Oil', kind: 'weapon', text: 'Restores 4 mana to the caster every 5 seconds.', effects: [{ target: 'manaRegen', value: 4 }] })
  const all = [wontons, oil]

  it('finds by name, stat and kind, every word', () => {
    expect(searchConsumables(all, 'wontons')).toEqual([wontons])
    expect(searchConsumables(all, 'spell power')).toEqual([wontons])
    expect(searchConsumables(all, 'food haste')).toEqual([wontons])
    expect(searchConsumables(all, 'mana per 5')).toEqual([oil])
    expect(searchConsumables(all, 'haste oil')).toEqual([])
    expect(searchConsumables(all, ' ')).toEqual(all)
  })

  it("doesn't find all food by the health it restores", () => {
    expect(searchConsumables(all, 'health')).toEqual([])
  })
})

it('sorts the highest level first, then by name', () => {
  const list = [make({ name: 'B', requiredLevel: 60 }), make({ name: 'None' }), make({ name: 'A', requiredLevel: 60 }), make({ name: 'C', requiredLevel: 45 })]
  expect(list.sort(byConsumableLevel).map((c) => c.name)).toEqual(['A', 'B', 'C', 'None'])
})
