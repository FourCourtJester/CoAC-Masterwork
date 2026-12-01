import { describe, expect, it } from 'vitest'
import { activeCharacter, parseRoster, removeCharacter, upsertCharacter, type Character } from './characters.ts'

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
