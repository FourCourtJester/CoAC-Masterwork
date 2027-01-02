import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useItemData } from '../data/ItemDataContext.tsx'
import type { Enchant } from '../../coac-spellbook/schema/schema.ts'
import { EnchantList, EnchantListHeader } from '../items/EnchantList.tsx'
import { UpcomingMenu } from '../items/Upcoming.tsx'
import { matchesStatFilters, parseStatFilters, serializeStatFilters, type StatFilter } from './query.ts'
import { statsOf, StatFilterSelect, StatFilterTags } from './StatFilters.tsx'
import { byEnchantRank, ENCHANT_SLOTS, enchantSlots } from '../planner/enchants.ts'

/**
 * Every enchant players can get, by the slot it goes on: searchable by name or what it gives. The
 * slot, search and stats live in the URL (`slot`, `q`, `stats`), so a view can be shared.
 */
export function EnchantBrowser() {
  const { enchants } = useItemData()
  const [params, setParams] = useSearchParams()
  const slot = params.get('slot') ?? ''
  const search = params.get('q') ?? ''
  const statsKey = params.get('stats')
  const stats = useMemo(() => parseStatFilters(statsKey), [statsKey])
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  const setStats = (filters: StatFilter[]) => set('stats', serializeStatFilters(filters))

  const all = useMemo(() => [...enchants].sort(byEnchantRank), [enchants])
  const shown = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean)
    return all.filter((e) => words.every((w) => `${e.name} ${e.text}`.toLowerCase().includes(w)) && matchesStatFilters(e, stats))
  }, [all, search, stats])
  const statOptions = useMemo(() => statsOf(all), [all])
  // Each slot's enchants, in the sheet's order; an enchant for several slots shows under each.
  const groups = useMemo(() => {
    const bySlot = new Map<string, Enchant[]>()
    for (const e of shown) {
      for (const s of enchantSlots(e)) bySlot.set(s, [...(bySlot.get(s) ?? []), e])
    }
    return ENCHANT_SLOTS.filter((s) => bySlot.has(s) && (!slot || s === slot)).map((s) => [s, bySlot.get(s)!] as const)
  }, [shown, slot])
  const slots = useMemo(() => new Set(all.flatMap(enchantSlots)), [all])
  const count = slot ? (groups[0]?.[1].length ?? 0) : shown.length

  return (
    <div className="browser enchant-browser">
      <aside className="browser-filters">
        <form className="filters" onSubmit={(e) => e.preventDefault()} role="search">
          <input
            type="search"
            placeholder="Search by name or stat"
            aria-label="Search enchants"
            value={search}
            onChange={(e) => set('q', e.target.value)}
          />
          <StatFilterSelect filters={stats} onChange={setStats} stats={statOptions} noun="enchant" />
          <div className="filter-with-cog">
            <select value={slot} onChange={(e) => set('slot', e.target.value)} aria-label="Slot">
              <option value="">Any slot</option>
              {ENCHANT_SLOTS.filter((s) => slots.has(s)).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <UpcomingMenu />
          </div>
          <StatFilterTags filters={stats} onChange={setStats} plural="Enchants" />
          {(slot || search || stats.length > 0) && (
            <button type="button" className="link-button" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
              Clear filters
            </button>
          )}
        </form>
      </aside>
      <section className="browser-results" aria-label="Enchants">
        <p className="result-count" aria-live="polite">
          {count.toLocaleString()} of {all.length.toLocaleString()} enchants
        </p>
        <EnchantListHeader />
        <div className="enchant-groups">
          {groups.map(([name, inSlot]) => (
            <section key={name} className="enchant-group" aria-label={name}>
              <h2 className="enchant-group-head">{name}</h2>
              <EnchantList enchants={inSlot} header={false} />
            </section>
          ))}
          {!groups.length && <p className="status">No enchants match.</p>}
        </div>
      </section>
    </div>
  )
}
