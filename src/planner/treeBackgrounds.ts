/**
 * The talent trees' backgrounds from the game client, on Spellbook's Pages:
 * talent-backgrounds/index.json maps `class-<id>` and `spec-<id>` to an image beside it. Without
 * them the trees are plain.
 */
import { useEffect, useState } from 'react'
import { SPELLBOOK_PAGES } from '../data/links.ts'

type Index = Record<string, string>

let loading: Promise<Index> | undefined

function load(base: string): Promise<Index> {
  if (typeof fetch !== 'function') return Promise.resolve({})
  return (loading ??= fetch(`${base}talent-backgrounds/index.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .then((raw: unknown) => {
      const out: Index = {}
      if (typeof raw === 'object' && raw !== null) {
        for (const [k, v] of Object.entries(raw)) if (typeof v === 'string' && /^[\w-]+\.(jpg|png)$/.test(v)) out[k] = v
      }
      return out
    })
    // Offline, or a missing index: no backgrounds.
    .catch(() => ({})))
}

/** The URL of each tree's background, by key, once the index has loaded. */
export function useTreeBackgrounds(base: string = SPELLBOOK_PAGES): (key: string) => string | undefined {
  const [index, setIndex] = useState<Index>({})
  useEffect(() => {
    let live = true
    void load(base).then((i) => live && setIndex(i))
    return () => {
      live = false
    }
  }, [base])
  return (key) => (index[key] ? `${base}talent-backgrounds/${index[key]}` : undefined)
}
