import { useSyncExternalStore } from 'react'
import { COA_LANDING_VIDEO } from '../data/links.ts'
import { RESISTANCES, type StatKey } from '../data/schema.ts'
import type { StatTotals } from './build.ts'

const POWER_NAMES: Record<number, string> = { 0: 'Mana', 1: 'Rage', 2: 'Focus', 3: 'Energy', 6: 'Runic Power' }

const fmt = (n: number) => Math.round(n).toLocaleString()

/** A row: a label and the item stats summed into it (general ratings plus their melee, ranged and spell forms). */
type Row = { label: string; keys: StatKey[] }

const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: 'Ratings',
    rows: [
      { label: 'Hit', keys: ['hitRating', 'hitMeleeRating', 'hitRangedRating', 'hitSpellRating'] },
      { label: 'Crit', keys: ['critRating', 'critMeleeRating', 'critRangedRating', 'critSpellRating'] },
      { label: 'Haste', keys: ['hasteRating', 'hasteMeleeRating', 'hasteRangedRating', 'hasteSpellRating'] },
    ],
  },
  {
    title: 'Physical',
    rows: [
      { label: 'Attack Power', keys: ['attackPower'] },
      { label: 'Ranged Attack Power', keys: ['rangedAttackPower'] },
      { label: 'Expertise', keys: ['expertiseRating'] },
      { label: 'Armor Penetration', keys: ['armorPenetrationRating'] },
    ],
  },
  {
    title: 'Spell',
    rows: [
      { label: 'Spell Power', keys: ['spellPower', 'spellDamage'] },
      { label: 'Spell Penetration', keys: ['spellPenetration'] },
      { label: 'Mana per 5 sec', keys: ['manaRegen'] },
    ],
  },
  {
    title: 'PvE',
    rows: [
      { label: 'PvE Power', keys: ['pvePower'] },
      { label: 'Health per 5 sec', keys: ['healthRegen'] },
    ],
  },
  {
    title: 'PvP',
    rows: [
      { label: 'PvP Power', keys: ['pvpPower'] },
      { label: 'Resilience', keys: ['resilienceRating'] },
    ],
  },
  {
    title: 'Defense',
    rows: [
      { label: 'Defense', keys: ['defenseRating'] },
      { label: 'Dodge', keys: ['dodgeRating'] },
      { label: 'Parry', keys: ['parryRating'] },
      { label: 'Block', keys: ['blockRating'] },
      { label: 'Block Value', keys: ['blockValue'] },
    ],
  },
]

const group = (title: string) => GROUPS.find((g) => g.title === title)!

/**
 * The character's totals, base stats plus gear, grouped into small panels. Every stat is listed,
 * zeros dimmed, so it's clear what the gear gives and what it doesn't. Percentages (crit chance,
 * dodge) come later.
 */
export function StatSummary({ totals, power }: { totals: StatTotals; power?: number }) {
  const sum = (keys: StatKey[]) => keys.reduce((n, k) => n + (totals.other[k] ?? 0), 0)
  const reducedMotion = useReducedMotion()
  return (
    <section className="stat-summary" aria-label="Character stats">
      {/* CoA's landing video behind the stats, dimmed; left out for visitors who prefer less motion. */}
      {!reducedMotion && (
        <video
          className="stat-video"
          src={COA_LANDING_VIDEO}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
          onError={(e) => (e.currentTarget.style.display = 'none')}
        />
      )}
      {/* Three rows of three, each row's panels the same height. */}
      <div className="stat-groups">
        <StatGroup
          title="General"
          rows={[
            ['Health', totals.health],
            totals.mana > 0 ? ['Mana', totals.mana] : ['Power', power !== undefined ? (POWER_NAMES[power] ?? '') : ''],
            ['Armor', totals.armor],
          ]}
        />
        {['Physical', 'Ratings', 'Spell', 'PvE', 'PvP'].map((title) => (
          <StatGroup key={title} title={title} rows={group(title).rows.map((r) => [r.label, sum(r.keys)])} />
        ))}
        <StatGroup
          title="Attributes"
          rows={[
            ['Strength', totals.primary.strength],
            ['Agility', totals.primary.agility],
            ['Stamina', totals.primary.stamina],
            ['Intellect', totals.primary.intellect],
            ['Spirit', totals.primary.spirit],
          ]}
        />
        <StatGroup title="Defense" rows={group('Defense').rows.map((r) => [r.label, sum(r.keys)])} />
        <StatGroup
          title="Resistances"
          rows={RESISTANCES.map((r) => [r[0]!.toUpperCase() + r.slice(1), totals.resistances[r] ?? 0])}
        />
      </div>
    </section>
  )
}

function StatGroup({ title, rows }: { title: string; rows: [label: string, value: number | string][] }) {
  return (
    <div className="stat-group">
      <h3>{title}</h3>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label} className={`stat-row${value === 0 ? ' stat-zero' : ''}`}>
            <dt>{label}</dt>
            <dd>{typeof value === 'number' ? fmt(value) : value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(REDUCED_MOTION)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(REDUCED_MOTION).matches,
  )
}
