/**
 * A one-glance answer to "where does this come from?" for list rows: a short label (the creature's
 * name, "Random drop", "Vendor", "Quest", "Crafted"...) and a detail line (where, or which one).
 */
import { DIFFICULTY_LABELS } from '../data/labels.ts'
import type { Item, ItemSource, MapInfo, SourceType } from '../../coac-spellbook/schema/schema.ts'
import { giverOf } from './givers.ts'

export interface SourceSummary {
  label: string
  detail: string
  /** The kind of source the summary headlines. */
  type?: SourceType
}

/** Which kind of source to headline when an item has several, most telling first. */
const PRIORITY: SourceType[] = ['drop', 'quest', 'crafted', 'vendor', 'object', 'container', 'upgrade']

const TYPE_LABELS: Record<SourceType, string> = {
  upgrade: 'Upgrade',
  drop: 'Drop',
  quest: 'Quest',
  crafted: 'Crafted',
  vendor: 'Vendor',
  object: 'Object',
  container: 'Container',
}

/** "The Deadmines", "Stratholme, Scholomance", or "3 zones" when the list gets long. */
function places(sources: ItemSource[], mapsById: Map<number, MapInfo>): string {
  const names = [...new Set(sources.flatMap((s) => s.maps))].map((m) => mapsById.get(m)?.name ?? `Map ${m}`)
  if (names.length <= 2) return names.join(', ')
  return `${names.length} zones`
}

/** "Heroic" when every source is at a higher difficulty, otherwise nothing. */
function difficulty(sources: ItemSource[]): string {
  const levels = new Set(sources.map((s) => s.difficulty ?? 0))
  if (levels.size !== 1) return ''
  const only = [...levels][0]!
  return only ? DIFFICULTY_LABELS[only] ?? '' : ''
}

const join = (...parts: string[]) => parts.filter(Boolean).join(' · ')

function summarise(type: SourceType, sources: ItemSource[], mapsById: Map<number, MapInfo>): SourceSummary {
  const names = [...new Set(sources.map((s) => s.name).filter(Boolean))]
  const collapsed = sources.some((s) => s.count)
  const many = collapsed || names.length > 1
  switch (type) {
    case 'drop':
      return many
        ? { label: 'Random drop', detail: join(places(sources, mapsById), difficulty(sources)) }
        : { label: names[0] ?? 'Drop', detail: join(places(sources, mapsById), difficulty(sources)) }
    case 'quest':
      return { label: 'Quest', detail: many ? `${sources.reduce((n, s) => n + (s.count ?? 1), 0)} quests` : (names[0] ?? '') }
    case 'crafted': {
      const s = sources.find((x) => x.profession) ?? sources[0]!
      // A profession craft shows the profession and skill; an item-use creation names the item.
      if (s.count) return { label: 'Crafted', detail: `${s.count} ways to make it` }
      return {
        label: 'Crafted',
        detail: s.profession ? join(s.profession, s.skillRank ? String(s.skillRank) : '') : (s.name ?? ''),
      }
    }
    case 'vendor':
      return {
        label: 'Vendor',
        detail: many ? `${sources.reduce((n, s) => n + (s.count ?? 1), 0)} vendors` : join(names[0] ?? '', places(sources, mapsById)),
      }
    case 'object':
      return many
        ? { label: 'Object', detail: join(`${sources.reduce((n, s) => n + (s.count ?? 1), 0)} objects`, places(sources, mapsById)) }
        : { label: names[0] ?? 'Object', detail: places(sources, mapsById) }
    case 'container': {
      const giver = many ? undefined : giverOf(sources[0]!)
      if (giver) return { label: giver.name, detail: join(giver.zone, sources[0]!.event ?? '') }
      return { label: 'Container', detail: many ? `${names.length} containers` : (names[0] ?? '') }
    }
    case 'upgrade':
      return { label: 'Upgrade', detail: names[0] ?? '' }
  }
}

export function sourceSummary(item: Pick<Item, 'sources'>, mapsById: Map<number, MapInfo>): SourceSummary {
  const types = PRIORITY.filter((t) => item.sources.some((s) => s.type === t))
  if (types.length === 0) return { label: 'Unknown', detail: '' }
  const main = {
    ...summarise(
      types[0]!,
      item.sources.filter((s) => s.type === types[0]),
      mapsById,
    ),
    type: types[0]!,
  }
  // An upgrade rank is made or found like its base, which the main line already says: leave
  // "also Upgraded" out.
  const others = types
    .slice(1)
    .filter((t) => t !== 'upgrade')
    .map((t) => TYPE_LABELS[t])
  return others.length ? { ...main, detail: join(main.detail, `also ${others.join(', ')}`) } : main
}
