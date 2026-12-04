import { describe, expect, it } from 'vitest'
import { DEFAULT_QUERY } from '../browser/query.ts'
import { forgetPickerFilters, readPickerFilters, writePickerFilters } from './pickerFilters.ts'

describe('slot picker filters', () => {
  it('comes back for the same character and slot only', () => {
    const query = { ...DEFAULT_QUERY, search: 'coif', category: 'dungeon' as const, stats: [{ key: 'strength' as const }, { key: 'spirit' as const, exclude: true }], sort: 'score' as const }
    const raw = writePickerFilters(null, 'a', 'head', { query, hand: '' })
    expect(readPickerFilters(raw, 'a', 'head')).toMatchObject({
      query: { search: 'coif', category: 'dungeon', stats: query.stats, sort: 'score', descending: true },
      hand: '',
    })
    expect(readPickerFilters(raw, 'a', 'chest')).toBeUndefined()
    expect(readPickerFilters(raw, 'b', 'head')).toBeUndefined()
  })

  it('keeps the weapon slots’ hand filter, and forgets a slot once its filters are cleared', () => {
    let raw = writePickerFilters(null, 'a', 'mainHand', { query: DEFAULT_QUERY, hand: 'two-hand' })
    raw = writePickerFilters(raw, 'a', 'head', { query: { ...DEFAULT_QUERY, search: 'helm' }, hand: '' })
    expect(readPickerFilters(raw, 'a', 'mainHand')?.hand).toBe('two-hand')
    raw = writePickerFilters(raw, 'a', 'mainHand', { query: { ...DEFAULT_QUERY, sort: 'score' }, hand: '' })
    expect(readPickerFilters(raw, 'a', 'mainHand')).toBeUndefined()
    expect(readPickerFilters(raw, 'a', 'head')?.query.search).toBe('helm')
    expect(readPickerFilters(forgetPickerFilters(raw, 'a'), 'a', 'head')).toBeUndefined()
  })

  it('ignores stored text it can’t read', () => {
    expect(readPickerFilters('not json', 'a', 'head')).toBeUndefined()
    expect(readPickerFilters('{"a":{"head":5}}', 'a', 'head')).toBeUndefined()
    expect(readPickerFilters('{"a":{"head":"stats=nope&sort=bogus"}}', 'a', 'head')?.query).toMatchObject({ stats: [], sort: 'tier' })
  })
})
