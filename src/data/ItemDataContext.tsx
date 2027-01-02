import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react'
import { indexedDbCache, loadItemData, type LoadedData } from './loadItems.ts'
import { addedSources, isPreview, loadPreviewShown, mergePreview, savePreviewShown } from './preview.ts'
import { displayEnchant } from '../planner/enchants.ts'
import type { Consumable, Enchant, Item, ItemDataFile, ItemSource, MapInfo } from '../../coac-spellbook/schema/schema.ts'

export interface ItemData {
  /** The live data, with the coming phase's preview merged in. Its `phase` is the live phase. */
  file: ItemDataFile
  /** The items the lists offer: the preview's only while it's on. The maps below always have them. */
  items: Item[]
  /** The enchants the lists offer, like `items`. */
  enchants: Enchant[]
  /** The consumables the lists offer, like `items`. */
  consumables: Consumable[]
  itemsById: Map<number, Item>
  mapsById: Map<number, MapInfo>
  enchantsById: Map<number, Enchant>
  consumablesById: Map<number, Consumable>
  /** The coming phase's preview, when the data has one. */
  preview?: Preview
}

export interface Preview {
  /** The phase's name ("Zul'Gurub"). */
  name: string
  /** The coming phase, on the server's scale (see `phaseLabel`). */
  phase: number
  /** Whether the lists show its gear: off until the visitor turns it on. */
  shown: boolean
  setShown: (shown: boolean) => void
  /** Live items that upgrade into a preview item: live item ID to preview item ID. */
  upgrades: Record<number, number>
  /** What live items gain with the phase, by item ID. */
  sources: Map<number, ItemSource[]>
}

type State = { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; data: ItemData }
type Load = Exclude<State, { status: 'ready' }> | { status: 'ready'; loaded: LoadedData }

const ItemDataContext = createContext<State>({ status: 'loading' })

export function ItemDataProvider({ children }: { children: ReactNode }) {
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [shown, setShownState] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadItemData({ baseUrl: import.meta.env.BASE_URL, cache: indexedDbCache() })
      .then((loaded) => {
        if (cancelled) return
        if (loaded.preview) setShownState(loadPreviewShown(loaded.preview.name))
        setLoad({ status: 'ready', loaded })
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoad({ status: 'error', error: err instanceof Error ? err.message : String(err) })
      })
    return () => {
      cancelled = true
    }
  }, [])

  // The lookups hold everything, so turning the preview on or off only swaps the lists.
  const lookups = useMemo(() => (load.status === 'ready' ? buildLookups(load.loaded) : undefined), [load])
  const state = useMemo((): State => {
    if (load.status !== 'ready' || !lookups) return load as Exclude<Load, { status: 'ready' }>
    const { live, all, sources, ...data } = lookups
    const { preview } = load.loaded
    return {
      status: 'ready',
      data: {
        ...data,
        ...(shown ? all : live),
        ...(preview && {
          preview: {
            name: preview.name,
            phase: preview.phase,
            upgrades: preview.upgrades,
            sources,
            shown,
            setShown: (next: boolean) => {
              savePreviewShown(preview.name, next)
              setShownState(next)
            },
          },
        }),
      },
    }
  }, [load, lookups, shown])

  return <ItemDataContext value={state}>{children}</ItemDataContext>
}

function buildLookups({ file: live, preview }: LoadedData) {
  const file = preview ? mergePreview(live, preview) : live
  const enchants = (file.enchants ?? []).map(displayEnchant)
  const itemsById = new Map(file.items.map((i) => [i.id, i]))
  return {
    file,
    itemsById,
    mapsById: new Map(file.maps.map((m) => [m.id, m])),
    enchantsById: new Map(enchants.map((e) => [e.id, e])),
    consumablesById: new Map((file.consumables ?? []).map((c) => [c.id, c])),
    sources: new Map(
      Object.entries(preview?.sources ?? {}).flatMap(([id, added]) => {
        const item = itemsById.get(Number(id))
        return item ? [[item.id, addedSources(item, added)] as const] : []
      }),
    ),
    live: { items: live.items, enchants: enchants.filter((e) => !isPreview(e, file)), consumables: live.consumables ?? [] },
    all: { items: file.items, enchants, consumables: file.consumables ?? [] },
  }
}

export function useItemDataState(): State {
  return use(ItemDataContext)
}

/** The loaded data. Only call below a component that renders once the state is ready. */
export function useItemData(): ItemData {
  const state = use(ItemDataContext)
  if (state.status !== 'ready') throw new Error('Item data is not loaded yet')
  return state.data
}

/** Renders children once data is ready, with loading and error states before that. */
export function RequireItemData({ children }: { children: ReactNode }) {
  const state = useItemDataState()
  const content = useMemo(() => {
    if (state.status === 'loading') return <p className="status">Loading item data…</p>
    if (state.status === 'error') {
      return (
        <p className="status status-error" role="alert">
          {state.error}
        </p>
      )
    }
    return children
  }, [state, children])
  return content
}
