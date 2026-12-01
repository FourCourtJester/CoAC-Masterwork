import { RESISTANCES, STAT_LABELS, type StatKey } from '../data/schema.ts'
import type { StatTotals } from './build.ts'

const POWER_NAMES: Record<number, string> = { 0: 'Mana', 1: 'Rage', 2: 'Focus', 3: 'Energy', 6: 'Runic Power' }

const fmt = (n: number) => Math.round(n).toLocaleString()

/** The character's totals: base stats plus gear. Percentages (crit, hit) come later. */
export function StatSummary({ totals, power }: { totals: StatTotals; power?: number }) {
  const other = Object.entries(totals.other) as [StatKey, number][]
  const resist = RESISTANCES.filter((r) => totals.resistances[r])
  return (
    <section className="stat-summary" aria-label="Character stats">
      <h2>Stats</h2>
      <dl>
        <dt>Health</dt>
        <dd>{fmt(totals.health)}</dd>
        {totals.mana > 0 ? (
          <>
            <dt>Mana</dt>
            <dd>{fmt(totals.mana)}</dd>
          </>
        ) : (
          power !== undefined &&
          POWER_NAMES[power] && (
            <>
              <dt>Power</dt>
              <dd>{POWER_NAMES[power]}</dd>
            </>
          )
        )}
      </dl>
      <h3>Attributes</h3>
      <dl>
        {(['strength', 'agility', 'stamina', 'intellect', 'spirit'] as const).map((k) => (
          <div key={k} className="stat-row">
            <dt>{STAT_LABELS[k]}</dt>
            <dd>{fmt(totals.primary[k])}</dd>
          </div>
        ))}
        <div className="stat-row">
          <dt>Armor</dt>
          <dd>{fmt(totals.armor)}</dd>
        </div>
      </dl>
      {other.length > 0 && (
        <>
          <h3>From gear</h3>
          <dl>
            {other
              .sort((a, b) => STAT_LABELS[a[0]].localeCompare(STAT_LABELS[b[0]]))
              .map(([k, v]) => (
                <div key={k} className="stat-row">
                  <dt>{STAT_LABELS[k]}</dt>
                  <dd>{fmt(v)}</dd>
                </div>
              ))}
          </dl>
        </>
      )}
      {resist.length > 0 && (
        <>
          <h3>Resistances</h3>
          <dl>
            {resist.map((r) => (
              <div key={r} className="stat-row">
                <dt>{r[0]!.toUpperCase() + r.slice(1)}</dt>
                <dd>{fmt(totals.resistances[r]!)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  )
}
