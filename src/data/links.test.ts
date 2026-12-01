import { describe, expect, it } from 'vitest'
import { coaItemUrl } from './links.ts'

describe('coaItemUrl', () => {
  it('links to the item page on coa-core.cc', () => {
    expect(coaItemUrl(12640)).toBe('https://coa-core.cc/items/12640')
  })
})
