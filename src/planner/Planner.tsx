import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useItemData } from '../data/ItemDataContext.tsx'
import type { Item } from '../data/schema.ts'
import { parseQuery, serializeQuery } from '../browser/query.ts'
import { useItemTooltip } from '../items/HoverTooltip.tsx'
import { ItemIcon } from '../items/ItemIcon.tsx'
import { sourceSummary, type SourceSummary } from '../items/sourceSummary.ts'
import { type Build, equip, GEAR_SLOTS, isEmptyBuild, parseBuild, serializeBuild, statTotals, type GearSlot } from './build.ts'
import { SlotPicker } from './SlotPicker.tsx'
import { StatSummary } from './StatSummary.tsx'
import { loadSavedBuild, saveBuild } from './storage.ts'

/**
 * The gear planner: pick a class and race, fill the gear slots, and see the stats. The build lives
 * in the URL, so a link shares it, and is saved in the browser for next time.
 */
export function Planner() {
  const { items, itemsById, file, mapsById } = useItemData()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [picking, setPicking] = useState<GearSlot>()
  const characters = file.characters ?? { level: 60, classes: [], races: [] }
  const { classes, races } = characters
  const build = useMemo(() => parseBuild(params), [params])

  // Links to the item browser from before it moved to /items land here: send them on.
  const browserLink = params.has('item') || serializeQuery(parseQuery(params)).toString() !== ''
  useEffect(() => {
    if (browserLink) navigate({ pathname: '/items', search: params.toString() }, { replace: true })
  }, [browserLink, navigate, params])

  // An empty link opens the build saved in this browser.
  useEffect(() => {
    if (browserLink || !isEmptyBuild(build)) return
    const saved = loadSavedBuild()
    if (!isEmptyBuild(saved)) setParams(serializeBuild(saved), { replace: true })
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const update = (next: Build) => {
    setParams(serializeBuild(next), { replace: true })
    saveBuild(next)
  }

  const cls = classes.find((c) => c.id === build.classId)
  const race = races.find((r) => r.id === build.raceId)
  const raceOptions = cls ? races.filter((r) => cls.races.includes(r.id)) : races
  const gear = GEAR_SLOTS.flatMap((s) => {
    const id = build.gear[s.key]
    const item = id !== undefined ? itemsById.get(id) : undefined
    return item ? [item] : []
  })
  const totals = statTotals(cls, race, gear)

  const sourceOf = useMemo(() => {
    const cache = new Map<Item, SourceSummary>()
    return (item: Item) => {
      let s = cache.get(item)
      if (!s) cache.set(item, (s = sourceSummary(item, mapsById)))
      return s
    }
  }, [mapsById])

  if (browserLink) return null

  return (
    <div className="planner">
      <section className="planner-character" aria-label="Character">
        <label>
          <span>Class</span>
          <select
            value={build.classId ?? ''}
            onChange={(e) => {
              const classId = e.target.value ? Number(e.target.value) : undefined
              const next = classes.find((c) => c.id === classId)
              // Keep the race if the new class allows it.
              const raceId = next && build.raceId !== undefined && !next.races.includes(build.raceId) ? undefined : build.raceId
              update({ ...build, classId, raceId })
            }}
          >
            <option value="">Choose a class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Race</span>
          <select
            value={build.raceId ?? ''}
            onChange={(e) => update({ ...build, raceId: e.target.value ? Number(e.target.value) : undefined })}
          >
            <option value="">Choose a race</option>
            {raceOptions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <span className="muted small">Level {characters.level}</span>
        {classes.length === 0 && (
          <p className="muted small">This data has no class information yet: the next data refresh adds it.</p>
        )}
        <Link to="/items" className="planner-browse">
          Browse all items →
        </Link>
      </section>

      <section className="paper-doll" aria-label="Gear">
        {(['left', 'right', 'weapons'] as const).map((column) => (
          <div key={column} className={`gear-column gear-${column}`}>
            {GEAR_SLOTS.filter((s) => s.column === column).map((slot) => {
              const id = build.gear[slot.key]
              const item = id !== undefined ? itemsById.get(id) : undefined
              return (
                <GearSlotButton
                  key={slot.key}
                  slot={slot}
                  item={item}
                  missingId={item ? undefined : id}
                  active={picking?.key === slot.key}
                  onClick={() => setPicking(picking?.key === slot.key ? undefined : slot)}
                />
              )
            })}
          </div>
        ))}
      </section>

      <StatSummary totals={totals} power={cls?.power} />

      {picking && (
        <SlotPicker
          key={picking.key}
          slot={picking}
          items={items}
          classId={build.classId}
          raceId={build.raceId}
          equippedId={build.gear[picking.key]}
          sourceOf={sourceOf}
          onPick={(item) => {
            update(equip(build, picking.key, item, itemsById))
            setPicking(undefined)
          }}
          onClose={() => setPicking(undefined)}
        />
      )}
    </div>
  )
}

function GearSlotButton({
  slot,
  item,
  missingId,
  active,
  onClick,
}: {
  slot: GearSlot
  item?: Item
  /** An item ID in the build that isn't in this phase's data. */
  missingId?: number
  active: boolean
  onClick: () => void
}) {
  const tooltip = useItemTooltip()
  return (
    <button
      type="button"
      className={`gear-slot${active ? ' active' : ''}${item ? '' : ' empty'}`}
      onClick={onClick}
      aria-pressed={active}
      {...(item ? tooltip.bind(item) : {})}
    >
      {item ? <ItemIcon icon={item.icon} quality={item.quality} /> : <span className="gear-slot-blank" aria-hidden="true" />}
      <span className="gear-slot-text">
        <span className="gear-slot-label">{slot.label}</span>
        {item ? (
          <span className={`gear-slot-name q${item.quality}`}>{item.name}</span>
        ) : (
          <span className="gear-slot-name muted">{missingId ? `Item ${missingId} isn't in this phase` : 'Empty'}</span>
        )}
      </span>
      {item && <span className="gear-slot-ilvl">{item.itemLevel}</span>}
    </button>
  )
}
