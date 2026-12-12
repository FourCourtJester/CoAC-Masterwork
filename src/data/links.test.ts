import { describe, expect, it } from 'vitest'
import { coaItemUrl, HOURGLASS_SPEC_PAGES, hourglassSims, hourglassSimUrl } from './links.ts'

describe('coaItemUrl', () => {
  it('links to the item page on CoAC’s site', () => {
    expect(coaItemUrl(12640)).toBe('https://coa-core.org/items/12640')
  })
})

describe('hourglassSimUrl', () => {
  const link = 'https://fourcourtjester.github.io/CoAC-Masterwork/#/?n=Primal%20Ekawa&c=31&s=58&t=6235-1_29233d-1'

  it('opens the spec’s own page with the share link in masterwork=', () => {
    const url = new URL(hourglassSimUrl(58, link)!)
    expect(url.origin + url.pathname).toBe('https://fourcourtjester.github.io/CoAC-Hourglass/grovekeeper/')
    expect(url.searchParams.get('masterwork')).toBe(link)
    expect(url.hash).toBe('')
    expect(hourglassSims(58)).toBe(true)
  })

  it('has a page for every spec', () => {
    // CoAC's 70 specs: 1 to 63, and 95 to 101.
    const pages = Object.values(HOURGLASS_SPEC_PAGES)
    expect(pages.length).toBe(70)
    expect(new Set(pages).size).toBe(70)
    for (const id of [13, 15, 60, 95]) expect(hourglassSims(id)).toBe(true)
    expect(new URL(hourglassSimUrl(95, link)!).pathname).toBe('/CoAC-Hourglass/geomancy/')
  })

  it('opens the front page for a spec without a page', () => {
    const url = new URL(hourglassSimUrl(1000, link)!)
    expect(url.origin + url.pathname).toBe('https://fourcourtjester.github.io/CoAC-Hourglass/')
    expect(url.searchParams.get('masterwork')).toBe(link)
    expect(hourglassSims(1000)).toBe(false)
  })

  it('is undefined for a character without a spec', () => {
    expect(hourglassSimUrl(undefined, link)).toBeUndefined()
  })
})
