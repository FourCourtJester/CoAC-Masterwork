import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useItemData } from '../data/ItemDataContext.tsx'
import { ConsumableRows, ConsumableRowsHeader } from '../items/ConsumableRows.tsx'
import { byConsumableLevel, CONSUMABLE_KINDS, consumableStats, searchConsumables } from '../items/consumableText.ts'
import { UpcomingMenu } from '../items/Upcoming.tsx'
import { matchesStatFilters, parseStatFilters, serializeStatFilters, type StatFilter } from './query.ts'
import { statsOf, StatFilterSelect, StatFilterTags } from './StatFilters.tsx'

/**
 * Every consumable that adds stats, by kind: searchable by name or what it gives. The kind,
 * search and stats live in the URL (`kind`, `q`, `stats`), so a view can be shared.
 */
export function ConsumableBrowser() {
  const { consumables } = useItemData()
  const [params, setParams] = useSearchParams()
  const kind = CONSUMABLE_KINDS.find((k) => k.key === params.get('kind'))?.key ?? ''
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

  const all = useMemo(() => [...consumables].sort(byConsumableLevel), [consumables])
  const shown = useMemo(
    () => searchConsumables(all, search).filter((c) => (!kind || c.kind === kind) && matchesStatFilters(consumableStats(c), stats)),
    [all, search, kind, stats],
  )
  const statOptions = useMemo(() => statsOf(all.map(consumableStats)), [all])
  const groups = CONSUMABLE_KINDS.map((k) => ({ ...k, list: shown.filter((c) => c.kind === k.key) })).filter((g) => g.list.length)

  return (
    <div className="browser enchant-browser">
      <aside className="browser-filters">
        <form className="filters" onSubmit={(e) => e.preventDefault()} role="search">
          <input
            type="search"
            placeholder="Search by name or stat"
            aria-label="Search consumables"
            value={search}
            onChange={(e) => set('q', e.target.value)}
          />
          <StatFilterSelect filters={stats} onChange={setStats} stats={statOptions} noun="consumable" />
          <div className="filter-with-cog">
            <select value={kind} onChange={(e) => set('kind', e.target.value)} aria-label="Type">
              <option value="">Any type</option>
              {CONSUMABLE_KINDS.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.label}
                </option>
              ))}
            </select>
            <UpcomingMenu />
          </div>
          <StatFilterTags filters={stats} onChange={setStats} plural="Consumables" />
          {(kind || search || stats.length > 0) && (
            <button type="button" className="link-button" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
              Clear filters
            </button>
          )}
          <p className="filters-note">These are the consumables the planner counts. Healing and mana potions, scrolls and Juju aren&rsquo;t listed.</p>
        </form>
      </aside>
      <section className="browser-results" aria-label="Consumables">
        <p className="result-count" aria-live="polite">
          {shown.length.toLocaleString()} of {all.length.toLocaleString()} consumables
        </p>
        <ConsumableRowsHeader />
        <div className="enchant-groups">
          {groups.map((g) => (
            <section key={g.key} className="enchant-group" aria-label={g.label}>
              <h2 className="enchant-group-head">{g.label}</h2>
              <ConsumableRows consumables={g.list} label={g.label} />
            </section>
          ))}
          {!groups.length && <p className="status">No consumables match.</p>}
        </div>
      </section>
    </div>
  )
}
