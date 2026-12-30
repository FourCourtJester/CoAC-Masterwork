import { describe, expect, it, vi } from 'vitest'
import { loadItemData, type DataCache } from './loadItems.ts'
import { SCHEMA_VERSION, type ItemDataFile, type PreviewDataFile } from '../../coac-spellbook/schema/schema.ts'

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
      cache.value = value as ItemDataFile
    },
  }
  return cache
}

describe('loadItemData', () => {
  it('downloads and caches when nothing is cached', async () => {
    const fetch = fakeFetch('v1')
    const cache = memoryCache()
    const { file: data } = await loadItemData({ baseUrl: '/', fetch, cache })
    expect(data.dataVersion).toBe('v1')
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(cache.value?.dataVersion).toBe('v1')
  })

  it('uses the cache when the version matches', async () => {
    const fetch = fakeFetch('v1')
    const { file: data } = await loadItemData({ baseUrl: '/', fetch, cache: memoryCache(file('v1')) })
    expect(data.dataVersion).toBe('v1')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('re-downloads when the version changed', async () => {
    const fetch = fakeFetch('v2')
    const cache = memoryCache(file('v1'))
    expect((await loadItemData({ baseUrl: '/', fetch, cache })).file.dataVersion).toBe('v2')
    expect(cache.value?.dataVersion).toBe('v2')
  })

  it('still loads when the cache fails', async () => {
    const broken: DataCache = {
      get: () => Promise.reject(new Error('blocked')),
      set: () => Promise.reject(new Error('blocked')),
    }
    expect((await loadItemData({ baseUrl: '/', fetch: fakeFetch('v1'), cache: broken })).file.dataVersion).toBe('v1')
  })

  it('rejects data from a different schema version', async () => {
    await expect(loadItemData({ baseUrl: '/', fetch: fakeFetch('v1', SCHEMA_VERSION + 1) })).rejects.toThrow(/schema/)
  })
})

describe('the preview', () => {
  const preview: PreviewDataFile = {
    ...{ schemaVersion: SCHEMA_VERSION, dataVersion: 'v1', phase: 3, name: "Zul'Gurub", maps: [], items: [], enchants: [] },
    ...{ consumables: [], upgrades: {}, sources: {}, spells: {}, enchantments: {}, randomEnchants: {}, randomSuffixes: {} },
    ...{ itemSets: {}, itemRefs: {}, factions: {} },
  }
  const withPreview = (previewStatus = 200) =>
    vi.fn(async (url: string) => {
      if (url.endsWith('manifest.json')) {
        const files = { items: 'items.json', preview: 'preview.json' }
        return new Response(JSON.stringify({ schemaVersion: SCHEMA_VERSION, dataVersion: 'v1', files }))
      }
      if (url.endsWith('preview.json')) return new Response(JSON.stringify(preview), { status: previewStatus })
      return new Response(JSON.stringify(file('v1')))
    }) as unknown as typeof fetch & ReturnType<typeof vi.fn>

  it('loads and is cached beside the items', async () => {
    const stored = new Map<string, ItemDataFile | PreviewDataFile>()
    const cache: DataCache = { get: async (k) => stored.get(k), set: async (k, v) => void stored.set(k, v) }
    const fetch = withPreview()
    expect((await loadItemData({ baseUrl: '/', fetch, cache })).preview?.name).toBe("Zul'Gurub")
    expect(fetch).toHaveBeenCalledTimes(3)
    const again = await loadItemData({ baseUrl: '/', fetch, cache })
    expect(again.preview?.name).toBe("Zul'Gurub")
    expect(again.file.phase).toBe(1)
    expect(fetch).toHaveBeenCalledTimes(4)
  })

  it('is left out when it fails to download, and the site still loads', async () => {
    const data = await loadItemData({ baseUrl: '/', fetch: withPreview(404) })
    expect(data.file.dataVersion).toBe('v1')
    expect(data.preview).toBeUndefined()
  })
})
