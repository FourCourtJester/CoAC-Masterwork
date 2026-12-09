import { describe, expect, it } from 'vitest'
import { coaItemUrl, hourglassSimUrl } from './links.ts'

describe('coaItemUrl', () => {
  it('links to the item page on CoAC’s site', () => {
    expect(coaItemUrl(12640)).toBe('https://coa-core.org/items/12640')
  })
})

describe('hourglassSimUrl', () => {
  const link = 'https://fourcourtjester.github.io/CoAC-Masterwork/#/?n=Primal%20Ekawa&c=31&s=58&t=6235-1_29233d-1'

  it('opens the site root with the share link in masterwork=, for any spec', () => {
    for (const spec of [58, 57]) {
      const url = new URL(hourglassSimUrl(spec, link)!)
      expect(url.origin + url.pathname).toBe('https://fourcourtjester.github.io/CoAC-Hourglass/')
      expect(url.searchParams.get('masterwork')).toBe(link)
      expect(url.hash).toBe('')
    }
  })

  it('is undefined for a character without a spec', () => {
    expect(hourglassSimUrl(undefined, link)).toBeUndefined()
  })
})
