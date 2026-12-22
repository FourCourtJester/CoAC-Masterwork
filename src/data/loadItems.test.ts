import { describe, expect, it, vi } from 'vitest'
import { loadItemData, type DataCache } from './loadItems.ts'
import { SCHEMA_VERSION, type ItemDataFile } from '../../coac-spellbook/schema/schema.ts'

function file(dataVersion: string): ItemDataFile {
  return {
    schemaVersion: SCHEMA_VERSION,
    dataVersion,
    source: { archive: 'a.zip', sha256: 'x', sourceRevision: 'r', updatesApplied: true },
    phase: 1,
    maps: [],
    items: [],
    spells: {},
    enchantments: {},
    randomEnchants: {},
    randomSuffixes: {},
    itemSets: {},
    itemRefs: {},
    factions: {},
  characters: { level: 60, classes: [], races: [] },
  }
}

function fakeFetch(manifestVersion: string, schemaVersion = SCHEMA_VERSION) {
  return vi.fn(async (url: string) => {
    const body = url.endsWith('manifest.json')
      ? { schemaVersion, dataVersion: manifestVersion, files: { items: 'items.json' } }
      : file(manifestVersion)
    return new Response(JSON.stringify(body))
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>
}

function memoryCache(initial?: ItemDataFile): DataCache & { value?: ItemDataFile } {
  const cache: DataCache & { value?: ItemDataFile } = {
    value: initial,
    get: async () => cache.value,
    set: async (_key, value) => {
      cache.value = value
    },
  }
  return cache
}

describe('loadItemData', () => {
  it('downloads and caches when nothing is cached', async () => {
    const fetch = fakeFetch('v1')
    const cache = memoryCache()
    const data = await loadItemData({ baseUrl: '/', fetch, cache })
    expect(data.dataVersion).toBe('v1')
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(cache.value?.dataVersion).toBe('v1')
  })

  it('uses the cache when the version matches', async () => {
    const fetch = fakeFetch('v1')
    const data = await loadItemData({ baseUrl: '/', fetch, cache: memoryCache(file('v1')) })
    expect(data.dataVersion).toBe('v1')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('re-downloads when the version changed', async () => {
    const fetch = fakeFetch('v2')
    const cache = memoryCache(file('v1'))
    expect((await loadItemData({ baseUrl: '/', fetch, cache })).dataVersion).toBe('v2')
    expect(cache.value?.dataVersion).toBe('v2')
  })

  it('still loads when the cache fails', async () => {
    const broken: DataCache = {
      get: () => Promise.reject(new Error('blocked')),
      set: () => Promise.reject(new Error('blocked')),
    }
    expect((await loadItemData({ baseUrl: '/', fetch: fakeFetch('v1'), cache: broken })).dataVersion).toBe('v1')
  })

  it('rejects data from a different schema version', async () => {
    await expect(loadItemData({ baseUrl: '/', fetch: fakeFetch('v1', SCHEMA_VERSION + 1) })).rejects.toThrow(/schema/)
  })
})
