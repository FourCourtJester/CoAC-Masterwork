import { useMemo } from 'react'
import { STAT_LABELS, type StatKey } from '../../coac-spellbook/schema/schema.ts'
import { groupStatKeys } from '../planner/statLines.ts'
import { RESISTANCE_STATS, type FilterStat, type StatFilter, type StatForm } from './query.ts'

/** The stats the filters can offer: those at least one of `forms` has, resistances included. */
export function statsOf(forms: Iterable<StatForm>): FilterStat[] {
  const stats = new Set<FilterStat>()
  for (const form of forms) {
    for (const k of Object.keys(form.stats) as StatKey[]) stats.add(k)
    for (const r of Object.keys(form.resistances ?? {})) stats.add(`${r}Resistance` as FilterStat)
    if (form.armor) stats.add('armor')
  }
  return [...stats]
}

/** A stat filter's name: the item stat's, "Armor", or "Fire Resistance". */
function filterStatLabel(key: FilterStat): string {
  return key in STAT_LABELS ? STAT_LABELS[key as StatKey] : key[0]!.toUpperCase() + key.slice(1).replace('Resistance', ' Resistance')
}

/** The choices under the character sheet's headings: armor under General, resistances last but for Other. */
function statChoices(keys: FilterStat[]): { title: string; keys: FilterStat[] }[] {
  const resistances = RESISTANCE_STATS.filter((k) => keys.includes(k))
  const groups: { title: string; keys: FilterStat[] }[] = groupStatKeys(
    keys.filter((k) => k !== 'armor' && !k.endsWith('Resistance')) as StatKey[],
  )
  const addBeforeOther = (group: { title: string; keys: FilterStat[] }) => {
    const other = groups.findIndex((g) => g.title === 'Other')
    groups.splice(other < 0 ? groups.length : other, 0, group)
  }
  if (keys.includes('armor')) {
    const general = groups.find((g) => g.title === 'General')
    if (general) general.keys.push('armor')
    else addBeforeOther({ title: 'General', keys: ['armor'] })
  }
  if (resistances.length) addBeforeOther({ title: 'Resistances', keys: resistances })
  return groups
}

interface Props {
  filters: StatFilter[]
  onChange: (filters: StatFilter[]) => void
}

/** The "Add a stat…" menu: `stats` under their headings, without those already picked. */
export function StatFilterSelect({ filters, onChange, stats, noun }: Props & { stats: FilterStat[]; noun: string }) {
  const groups = useMemo(() => statChoices(stats.filter((k) => !filters.some((f) => f.key === k))), [stats, filters])
  return (
    <select
      value=""
      onChange={(e) => {
        const k = e.target.value as FilterStat
        if (k && !filters.some((f) => f.key === k)) onChange([...filters, { key: k }])
      }}
      aria-label={`Add a stat the ${noun} must have`}
    >
      <option value="">Add a stat…</option>
      {groups.map((g) => (
        <optgroup key={g.title} label={g.title}>
          {g.keys.map((k) => (
            <option key={k} value={k}>
              {filterStatLabel(k)}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}

/** The picked stats as tags: click one to flip it between needed and excluded; × takes it off. */
export function StatFilterTags({ filters, onChange, plural }: Props & { plural: string }) {
  if (!filters.length) return null
  return (
    <ul className="filter-tags" aria-label="Stat filters">
      {filters.map((f) => {
        const label = filterStatLabel(f.key)
        return (
          <li key={f.key} className={`filter-tag${f.exclude ? ' filter-tag-exclude' : ''}`}>
            <button
              type="button"
              onClick={() => onChange(filters.map((g) => (g.key === f.key ? { key: g.key, ...(!f.exclude && { exclude: true }) } : g)))}
              aria-pressed={!!f.exclude}
              title={
                f.exclude ? `${plural} without ${label}. Click to need it instead.` : `${plural} with ${label}. Click to exclude it instead.`
              }
            >
              {f.exclude ? `− ${label}` : label}
            </button>
            <button
              type="button"
              className="filter-tag-remove"
              onClick={() => onChange(filters.filter((g) => g.key !== f.key))}
              aria-label={`Remove ${label}`}
            >
              ×
            </button>
          </li>
        )
      })}
    </ul>
  )
}
