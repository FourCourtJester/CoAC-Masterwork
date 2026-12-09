import { describe, expect, it } from 'vitest'
import { activeCharacter, matchCharacter, parseRoster, removeCharacter, upsertCharacter, type Character } from './characters.ts'

const char = (id: string, name = id): Character => ({ id, name, classId: 12, raceId: 1, gear: {} })

describe('roster', () => {
  it('reads stored rosters and drops malformed entries', () => {
    expect(parseRoster(null)).toEqual({ characters: [] })
    expect(parseRoster('not json')).toEqual({ characters: [] })
    const r = parseRoster(
      JSON.stringify({ characters: [char('a'), { id: 'b' }, { ...char('c'), gear: null }], activeId: 'c' }),
    )
    expect(r.characters.map((c) => c.id)).toEqual(['a', 'c'])
    expect(r.characters[1]?.gear).toEqual({})
    expect(r.activeId).toBe('c')
  })

  it('keeps a description, trimmed, and drops an empty one', () => {
    const r = parseRoster(
      JSON.stringify({
        characters: [
          { ...char('a'), description: '  ZG set ' },
          { ...char('b'), description: '   ' },
          { ...char('c'), description: 7 },
        ],
      }),
    )
    expect(r.characters[0]?.description).toBe('ZG set')
    expect(r.characters[1]).not.toHaveProperty('description')
    expect(r.characters[2]).not.toHaveProperty('description')
  })

  it('keeps only valid consumables', () => {
    const r = parseRoster(
      JSON.stringify({ characters: [{ ...char('a'), consumables: { flask: 13512, food: 'x' } }, { ...char('b'), consumables: { food: 0 } }] }),
    )
    expect(r.characters[0]?.consumables).toEqual({ flask: 13512 })
    expect(r.characters[1]).not.toHaveProperty('consumables')
  })

  it('adds, updates and removes characters, keeping track of the active one', () => {
    let r = upsertCharacter({ characters: [] }, char('a'))
    r = upsertCharacter(r, char('b'))
    expect(activeCharacter(r)?.id).toBe('b')
    r = upsertCharacter(r, char('a', 'Renamed'))
    expect(r.characters.map((c) => c.name)).toEqual(['Renamed', 'b'])
    expect(activeCharacter(r)?.id).toBe('a')
    r = removeCharacter(r, 'a')
    // The active one is gone: the first left is shown.
    expect(activeCharacter(r)?.id).toBe('b')
  })
})

describe('readableColor', () => {
  it('keeps bright colours and lightens dark ones', async () => {
    const { readableColor } = await import('./CharacterCreator.tsx')
    expect(readableColor('#75fa00')).toBe('#75fa00')
    const dark = readableColor('#8a3303')
    expect(dark).not.toBe('#8a3303')
    // Lighter in every channel, and still reddish.
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(dark.slice(i, i + 2), 16))
    expect(r).toBeGreaterThan(0x8a)
    expect(r).toBeGreaterThan(g!)
    expect(g).toBeGreaterThan(b! - 1)
  })

  it('finds the character a shared build is for, by name and class', () => {
    const roster = { characters: [char('a', 'Thrall'), { ...char('b', 'Jaina'), classId: 8 }] }
    expect(matchCharacter(roster, { name: ' thrall ', classId: 12 })?.id).toBe('a')
    expect(matchCharacter(roster, { name: 'Jaina' })?.id).toBe('b')
    expect(matchCharacter(roster, { name: 'Jaina', classId: 12 })).toBeUndefined()
    expect(matchCharacter(roster, { name: 'Arthas' })).toBeUndefined()
    expect(matchCharacter(roster, {})).toBeUndefined()
  })

  it('matches a link back by its character ID first, then by name and description', () => {
    const roster = {
      characters: [
        { ...char('a', 'Ekawa'), description: 'Raid' },
        { ...char('b', 'Ekawa'), description: 'Spirit Charge' },
        char('c', 'Ekawa'),
        char('d', 'Renamed'),
      ],
    }
    // The ID wins, even when the character was renamed since the link was made.
    expect(matchCharacter(roster, { id: 'd', name: 'Ekawa', description: 'Raid' })?.id).toBe('d')
    // Another browser's ID: back to the name, then the description that matches.
    expect(matchCharacter(roster, { id: 'zzz', name: 'Ekawa', description: 'spirit charge' })?.id).toBe('b')
    expect(matchCharacter(roster, { name: 'Ekawa' })?.id).toBe('c')
    expect(matchCharacter(roster, { name: 'Ekawa', description: 'Unknown' })?.id).toBe('a')
    // A link carries the first 80 characters of a longer description.
    const long = { characters: [char('a', 'Ekawa'), { ...char('b', 'Ekawa'), description: 'x'.repeat(100) }] }
    expect(matchCharacter(long, { name: 'Ekawa', description: 'x'.repeat(80) })?.id).toBe('b')
  })
})
