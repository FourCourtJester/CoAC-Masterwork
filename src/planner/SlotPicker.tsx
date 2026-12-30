import { useEffect, useMemo, useRef, useState } from 'react'
import { useItemData } from '../data/ItemDataContext.tsx'
import type { Item, Proficiency, Wield } from '../../coac-spellbook/schema/schema.ts'
import { type ItemScore, ItemList, type ItemVariant } from '../browser/ItemList.tsx'
import { filterOptions, ItemFilters } from '../browser/ItemFilters.tsx'
import {
  clearFilters,
  DEFAULT_QUERY,
  defaultDescending,
  filterItems,
  hasFilters,
  type ItemQuery,
  matchesSearch,
  matchesStatFilters,
} from '../browser/query.ts'
import { type SourceCategory, sourceCategory } from '../items/sourceCategory.ts'
import type { SourceSummary } from '../items/sourceSummary.ts'
import { collapseVersions } from '../items/versions.ts'
import { Icon } from '../ui/icons.tsx'
import { canUse, type GearSlot } from './build.ts'
import { hasWeights, itemScore, type Weights } from './statLines.ts'
import { findRoll, itemRolls, type Roll, withRoll } from './rolls.ts'
import { statRangeShort } from '../items/statText.ts'
import { HANDS, itemTypeGroup } from '../data/labels.ts'
import { loadPickerFilters, savePickerFilters } from './pickerFilters.ts'
import { setBonusScore } from './sets.ts'

interface Props {
  /** The character the picker is for: each character's slots remember their own filters. */
  characterId: string
  slot: GearSlot
  items: Item[]
  classId?: number
  raceId?: number
  proficiency?: Proficiency
  /** What the character's talents let it wield (two-handers in the off hand). */
  wield?: Wield
  equippedId?: number
  /** The equipped item's random roll (its suffix). */
  equippedRoll?: string
  /**
   * How many items of each set the other slots wear, by set ID: an item scores the set bonus it
   * would complete.
   */
  otherSets?: Map<number, number>
  /** The character's stat weights: with any, the list scores items and sorts by score. */
  weights?: Weights
  sourceOf: (item: Item) => SourceSummary
  /** Called with the item, and the random roll chosen for it. */
  onPick: (item: Item | undefined, roll?: string) => void
  onClose: () => void
}

/**
 * Picks an item for one gear slot: the items that fit the slot and that the class and race may use,
 * searchable, filterable and sortable. Shown in the middle of the character sheet, in place of the
 * stats.
 */
export function SlotPicker({
  characterId,
  slot,
  items,
  classId,
  raceId,
  proficiency,
  wield,
  equippedId,
  equippedRoll,
  otherSets,
  weights,
  sourceOf,
  onPick,
  onClose,
}: Props) {
  const { mapsById, itemsById, file, preview } = useItemData()
  // With the preview on, a live item's next rank can be a preview item.
  const nextRanks = preview?.shown ? preview.upgrades : undefined
  const scoring = hasWeights(weights)
  // By score when there are weights; else quality first, then item level: at the cap an epic of a
  // lower item level beats a blue.
  // The filters last used in this slot come back: pick an item, reopen the slot, same search.
  const [saved] = useState(() => loadPickerFilters(characterId, slot.key))
  const [query, setQuery] = useState<ItemQuery>(() => {
    const fresh: ItemQuery = { ...DEFAULT_QUERY, sort: scoring ? 'score' : 'tier' }
    if (!saved) return fresh
    // Sorted by score when saved, but the weights are gone since.
    return saved.query.sort === 'score' && !scoring ? { ...saved.query, sort: fresh.sort, descending: true } : saved.query
  })
  const { sort, descending } = query
  const weapons = slot.column === 'weapons'
  // The hand filter: one-handers, two-handers, shields or held items, in the main and off hand.
  const [hand, setHand] = useState(saved?.hand ?? '')
  useEffect(() => savePickerFilters(characterId, slot.key, { query, hand }), [characterId, slot.key, query, hand])

  // The same wield from one render to the next, so the list isn't filtered again for nothing.
  const wieldKey = JSON.stringify(wield ?? {})
  const grip = useMemo(() => JSON.parse(wieldKey) as Wield, [wieldKey])
  const fitting = useMemo(() => {
    const types = new Set(slot.inventoryTypes)
    // Only the top rank of an upgrade chain: an item that upgrades into another one here is left out.
    return items.filter(
      (i) =>
        types.has(i.inventoryType) &&
        canUse(i, classId, raceId, proficiency, slot.key, grip) &&
        !(i.upgradesTo !== undefined && itemsById.has(i.upgradesTo)) &&
        nextRanks?.[i.id] === undefined,
    )
  }, [items, itemsById, nextRanks, slot, classId, raceId, proficiency, grip])
  const categoryOf = useMemo(() => {
    const cache = new Map<Item, SourceCategory>()
    return (i: Item) => {
      let c = cache.get(i)
      if (!c) cache.set(i, (c = sourceCategory(i, mapsById).category))
      return c
    }
  }, [mapsById])

  // The kinds of item this slot's items include: the hand filter shows with two or more.
  const hands = useMemo(
    () => (weapons ? HANDS.filter((h) => fitting.some((i) => h.inventoryTypes.includes(i.inventoryType))) : []),
    [weapons, fitting],
  )
  // A kind this slot doesn't have (from another slot's picker) is no filter.
  const handTypes = hands.length > 1 ? hands.find((h) => h.key === hand)?.inventoryTypes : undefined
  const inHand = useMemo(
    () => (handTypes ? fitting.filter((i) => handTypes.includes(i.inventoryType)) : fitting),
    [fitting, handTypes],
  )

  // An item's score: its stats, and the set bonus it would complete with what the other slots wear.
  const otherSetsKey = JSON.stringify([...(otherSets ?? [])])
  const scoreItem = useMemo(() => {
    const others = new Map<number, number>(JSON.parse(otherSetsKey))
    return (i: Item) => (weights ? itemScore(i, weights, slot.key) + setBonusScore(i, others, file.itemSets, weights) : 0)
  }, [file, weights, slot.key, otherSetsKey])
  // Each item's random rolls (the item as rolled), scored and best first (by name without weights).
  const allRollsOf = useMemo(() => {
    const cache = new Map<Item, { roll: Roll; item: Item; score: number }[]>()
    return (i: Item) => {
      let list = cache.get(i)
      if (!list) {
        list = itemRolls(i, file).map((roll) => {
          const rolled = withRoll(i, roll)
          return { roll, item: rolled, score: scoreItem(rolled) }
        })
        list.sort((a, b) => b.score - a.score || a.roll.suffix.localeCompare(b.roll.suffix))
        cache.set(i, list)
      }
      return list
    }
  }, [file, scoreItem])
  const rolledForms = useMemo(() => (i: Item) => allRollsOf(i).map((r) => r.item), [allRollsOf])
  // With stat filters on, an item offers only the rolls that pass them: filtering Haste lists its
  // Haste rolls. A search does the same with the rolled name: "blade lord" lists the Blade Lord
  // rolls, while the item's own name keeps them all.
  const statFilters = query.stats
  const search = /^\d*$/.test(query.search.trim()) ? '' : query.search.trim()
  const rollsOf = useMemo(() => {
    if (!statFilters.length && !search) return allRollsOf
    const cache = new Map<Item, { roll: Roll; item: Item; score: number }[]>()
    return (i: Item) => {
      let list = cache.get(i)
      if (!list) {
        list = allRollsOf(i).filter(
          (r) => matchesStatFilters(r.item, statFilters) && (!search || matchesSearch(r.item.name, search)),
        )
        cache.set(i, list)
      }
      return list
    }
  }, [allRollsOf, statFilters, search])
  // Items found by a roll's name show those rolls without a click.
  const openVariants = useMemo(
    () => (search ? (i: Item) => !matchesSearch(i.name, search) && rollsOf(i).length > 0 : undefined),
    [search, rollsOf],
  )

  // After certain rolls, those of the entry's own difficulty show at once; after the item, its difficulties do.
  const openFirst = useMemo(
    () => (statFilters.length > 0 ? () => true : openVariants),
    [statFilters, openVariants],
  )

  // Offer only the choices this slot's items (and their rolls) have; stats most common first.
  const options = useMemo(() => filterOptions(inHand, categoryOf, rolledForms), [inHand, categoryOf, rolledForms])

  // An item scores at its best roll: that's the one worth crafting.
  const scoreOf = useMemo(() => {
    const cache = new Map<Item, number>()
    return (i: Item) => {
      let s = cache.get(i)
      if (s === undefined) cache.set(i, (s = rollsOf(i)[0]?.score ?? scoreItem(i)))
      return s
    }
  }, [rollsOf, scoreItem])

  // The difficulties of an item share an entry, as the one that scores best of those left: a Heroic
  // piece can roll better stats than the Mythic one has. By item level it's the highest.
  const { items: results, versions } = useMemo(() => {
    const base = filterItems(
      inHand,
      // Score sorts below, from the tier order (so equal scores keep it).
      { ...query, ...(sort === 'score' && { sort: 'tier' as const, descending: true }) },
      { sourceLabel: (i) => sourceOf(i).label, category: categoryOf, variants: rolledForms },
    )
    if (sort === 'score') {
      // Grouped, each type keeps together (filterItems put them in order).
      const group = query.group === 'type' ? new Map(base.map((i) => [i, itemTypeGroup(i).rank])) : undefined
      base.sort(
        (a, b) => (group ? group.get(a)! - group.get(b)! : 0) || (descending ? scoreOf(b) - scoreOf(a) : scoreOf(a) - scoreOf(b)),
      )
    }
    return collapseVersions(base, scoring && sort !== 'tier' ? scoreOf : undefined)
  }, [inHand, query, sort, scoring, descending, sourceOf, categoryOf, scoreOf, rolledForms])

  const equipped = equippedId !== undefined ? itemsById.get(equippedId) : undefined
  // The equipped roll, as listed (a key saved as only a suffix finds its first roll).
  const equippedRolled = useMemo(() => {
    if (!equipped || !equippedRoll) return undefined
    const all = allRollsOf(equipped)
    const found = findRoll(all.map((r) => r.roll), equippedRoll)
    return found && all.find((r) => r.roll === found)
  }, [equipped, equippedRoll, allRollsOf])
  // What's equipped scores as rolled.
  const equippedScore = useMemo(() => {
    if (!scoring || !equipped || !weights) return undefined
    return equippedRolled ? equippedRolled.score : scoreItem(equipped)
  }, [scoring, equipped, equippedRolled, weights, scoreItem])
  const toScore = (value: number): ItemScore => ({ value, ...(equippedScore !== undefined && { delta: value - equippedScore }) })
  const score = useMemo(
    () => (scoring ? (i: Item): ItemScore => toScore(scoreOf(i)) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scoring, scoreOf, equippedScore],
  )
  const variants = useMemo(
    () =>
      (i: Item): ItemVariant[] =>
        rollsOf(i).map(({ roll, item, score: value }) => ({
          key: roll.key,
          label: roll.suffix,
          detail: statRangeShort(roll.stats, roll.low, roll.resistances, roll.lowResistances),
          chance: roll.chance,
          item,
          ...(scoring && { score: toScore(value) }),
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rollsOf, scoring, equippedScore],
  )

  // Esc goes back to the stats.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <section className="slot-picker" aria-label={`Choose ${slot.label}`}>
      <header className="slot-picker-head">
        <h2>{slot.label}</h2>
        {equippedId !== undefined && (
          <button type="button" className="button-warning" onClick={() => onPick(undefined)}>
            <Icon name="trash" /> Unequip
          </button>
        )}
        <button type="button" className="button-close" aria-label="Close and show the stats" data-tip="Close (Esc)" onClick={onClose}>
          <Icon name="x" size={18} />
        </button>
      </header>
      <div className="slot-picker-filters">
        {hands.length > 1 && (
          <div className="segmented slot-picker-hands" role="group" aria-label="Kind of item">
            {[{ key: '', label: 'All' }, ...hands].map((h) => (
              <button key={h.key} type="button" aria-pressed={(handTypes ? hand : '') === h.key} onClick={() => setHand(h.key)}>
                {h.label}
              </button>
            ))}
          </div>
        )}
        <ItemFilters query={query} onChange={setQuery} options={options} weapons={weapons} autoFocus />
      </div>
      <div className="slot-picker-count">
        <span className="result-count">{results.length.toLocaleString()} items</span>
        {(hasFilters(query) || !!handTypes) && (
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setQuery(clearFilters(query))
              setHand('')
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      <ItemList
        items={results}
        versions={versions}
        selectedId={equippedId}
        // Items with random rolls are picked by roll: their own row only opens the list.
        onSelect={(item, roll) => onPick(item, roll)}
        variants={variants}
        openVariants={openVariants}
        openFirst={openFirst}
        selectedVariant={equippedRolled?.roll.key ?? equippedRoll}
        sourceOf={sourceOf}
        // The Item level column sorts by tier (quality, then item level).
        sort={sort === 'tier' ? 'itemLevel' : sort}
        descending={descending}
        grouped={query.group === 'type'}
        onSort={(clicked) => {
          const key = clicked === 'itemLevel' ? 'tier' : clicked
          setQuery({ ...query, sort: key, descending: key === sort ? !descending : defaultDescending(key) })
        }}
        showStats={false}
        externalLinks
        score={score}
      />
    </section>
  )
}
