import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react'
import { indexedDbCache, loadItemData } from './loadItems.ts'
import { displayEnchant } from '../planner/enchants.ts'
import type { Consumable, Enchant, Item, ItemDataFile, MapInfo } from '../../coac-spellbook/schema/schema.ts'

export interface ItemData {
  file: ItemDataFile
  items: Item[]
  itemsById: Map<number, Item>
  mapsById: Map<number, MapInfo>
  enchantsById: Map<number, Enchant>
  consumablesById: Map<number, Consumable>
}

type State = { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; data: ItemData }

const ItemDataContext = createContext<State>({ status: 'loading' })

export function ItemDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    loadItemData({ baseUrl: import.meta.env.BASE_URL, cache: indexedDbCache() })
      .then((file) => {
        if (cancelled) return
        setState({
          status: 'ready',
          data: {
            file,
            items: file.items,
            itemsById: new Map(file.items.map((i) => [i.id, i])),
            mapsById: new Map(file.maps.map((m) => [m.id, m])),
            enchantsById: new Map((file.enchants ?? []).map((e) => [e.id, displayEnchant(e)])),
            consumablesById: new Map((file.consumables ?? []).map((c) => [c.id, c])),
          },
        })
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ status: 'error', error: err instanceof Error ? err.message : String(err) })
      })
    return () => {
      cancelled = true
    }
  }, [])

  return <ItemDataContext value={state}>{children}</ItemDataContext>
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
