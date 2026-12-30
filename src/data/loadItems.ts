/**
 * Loads the item data, caching it in IndexedDB keyed by its data version.
 *
 * The small manifest.json is always fetched fresh. When its dataVersion matches the cached copy,
 * the cached items are used and the 5 MB items.json is not downloaded again. The coming phase's
 * preview.json, when the release has one, is loaded and cached the same way.
 */
import { SCHEMA_VERSION, type ItemDataFile, type PreviewDataFile } from '../../coac-spellbook/schema/schema.ts'

export interface Manifest {
  schemaVersion: number
  dataVersion: string
  /** The data's release, e.g. `2026-11-28+2`; see ItemDataFile.release. */
  release?: string
  files: { items: string; preview?: string }
}

/** Where loaded data is cached. IndexedDB in the browser; anything with this shape in tests. */
export interface DataCache {
  get(key: string): Promise<CachedFile | undefined>
  set(key: string, value: CachedFile): Promise<void>
}

type CachedFile = ItemDataFile | PreviewDataFile

export interface LoadOptions {
  baseUrl: string
  fetch?: typeof fetch
  cache?: DataCache
}

const CACHE_KEY = 'items'
const PREVIEW_CACHE_KEY = 'preview'

export interface LoadedData {
  file: ItemDataFile
  /** The coming phase's gear, when the release has a preview of one. */
  preview?: PreviewDataFile
}

export async function loadItemData(options: LoadOptions): Promise<LoadedData> {
  const doFetch = options.fetch ?? fetch
  const res = await doFetch(`${options.baseUrl}data/manifest.json`, { cache: 'no-cache' })
  if (!res.ok) throw new Error(`Could not load the item manifest (${res.status})`)
  const manifest = (await res.json()) as Manifest
  if (manifest.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(
      `Item data schema ${manifest.schemaVersion} does not match this app (${SCHEMA_VERSION}). Reload the page.`,
    )
  }

  const [file, preview] = await Promise.all([
    loadFile<ItemDataFile>(options, manifest, manifest.files.items, CACHE_KEY),
    // The site works without the preview, so a failed download only leaves it out.
    manifest.files.preview
      ? loadFile<PreviewDataFile>(options, manifest, manifest.files.preview, PREVIEW_CACHE_KEY).catch(() => undefined)
      : undefined,
  ])
  return { file, ...(preview && { preview }) }
}

/** One data file: the cached copy when it's from this data version, else downloaded and cached. */
async function loadFile<T extends CachedFile>(
  options: LoadOptions,
  manifest: Manifest,
  name: string,
  cacheKey: string,
): Promise<T> {
  const cached = await options.cache?.get(cacheKey).catch(() => undefined)
  if (cached?.dataVersion === manifest.dataVersion && cached.schemaVersion === SCHEMA_VERSION) return cached as T

  const res = await (options.fetch ?? fetch)(`${options.baseUrl}data/${name}`)
  if (!res.ok) throw new Error(`Could not load the item data (${res.status})`)
  const data = (await res.json()) as T
  // A failed cache write only costs a re-download next time.
  await options.cache?.set(cacheKey, data).catch(() => {})
  return data
}

/** An IndexedDB-backed DataCache. Returns undefined where IndexedDB is unavailable. */
export function indexedDbCache(dbName = 'coa-bis', storeName = 'data'): DataCache | undefined {
  if (typeof indexedDB === 'undefined') return undefined
  const open = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(dbName, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(storeName)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  const run = async <T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>) => {
    const db = await open()
    try {
      return await new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction(storeName, mode).objectStore(storeName))
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
    } finally {
      db.close()
    }
  }
  return {
    get: (key) => run('readonly', (s) => s.get(key) as IDBRequest<CachedFile | undefined>),
    set: async (key, value) => {
      await run('readwrite', (s) => s.put(value, key))
    },
  }
}
