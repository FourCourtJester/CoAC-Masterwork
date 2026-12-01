import { DIFFICULTY_LABELS, SOURCE_TYPE_LABELS } from '../data/labels.ts'
import type { ItemDataFile, ItemSource, MapInfo } from '../data/schema.ts'
import { costParts, reagentParts, reputationText } from './cost.ts'
import { CostParts } from './CostParts.tsx'

const VIA_LABELS: Record<NonNullable<ItemSource['via']>, string> = {
  skinning: 'Skinning',
  pickpocketing: 'Pickpocketing',
  disenchanting: 'Disenchanting',
}

function describe(source: ItemSource): string {
  if (source.count) {
    const what = { drop: 'creatures', object: 'objects', vendor: 'vendors', quest: 'quests', container: 'containers', crafted: 'recipes' }
    return `${source.count} ${what[source.type]}`
  }
  return source.name || `#${source.id}`
}

/** Lists where an item comes from, one row per source. */
export function SourceList({
  sources,
  mapsById,
  file,
  reputation,
}: {
  sources: ItemSource[]
  mapsById: Map<number, MapInfo>
  file: Pick<ItemDataFile, 'itemRefs' | 'factions'>
  /** The item's required reputation, shown on vendor sources. */
  reputation?: { faction: number; rank: number }
}) {
  if (sources.length === 0) return <p className="muted">No known source.</p>
  return (
    <ul className="sources">
      {sources.map((s, i) => {
        const places = s.maps.map((m) => mapsById.get(m)?.name ?? `Map ${m}`)
        return (
          <li key={i}>
            <span className={`source-type source-${s.type}`}>{SOURCE_TYPE_LABELS[s.type]}</span>
            <span className="source-name">{describe(s)}</span>
            {s.profession && (
              <span className="source-tag">
                {s.profession} {s.skillRank}
              </span>
            )}
            {s.difficulty ? <span className="source-tag">{DIFFICULTY_LABELS[s.difficulty]}</span> : null}
            {s.via && <span className="source-tag">{VIA_LABELS[s.via]}</span>}
            {s.chance !== undefined && <span className="source-tag">{s.chance < 1 ? s.chance.toFixed(2) : s.chance.toFixed(1)}%</span>}
            {places.length > 0 && <span className="source-where">{places.join(', ')}</span>}
            {s.reagents?.length ? (
              <span className="source-cost">
                Materials: <CostParts parts={reagentParts(s.reagents, file.itemRefs)} />
              </span>
            ) : null}
            {s.cost && (
              <span className="source-cost">
                Price: <CostParts parts={costParts(s.cost, file.itemRefs)} />
              </span>
            )}
            {s.type === 'vendor' && reputation && (
              <span className="source-cost">Requires {reputationText(reputation, file.factions)}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
