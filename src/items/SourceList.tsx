import { DIFFICULTY_LABELS, formatChance, SOURCE_TYPE_LABELS } from '../data/labels.ts'
import type { ItemDataFile, ItemSource, MapInfo } from '../../coac-spellbook/schema/schema.ts'
import { costParts, reagentParts, reputationText } from './cost.ts'
import { CostParts } from './CostParts.tsx'
import { giverOf, poolNote } from './givers.ts'

const VIA_LABELS: Record<NonNullable<ItemSource['via']>, string> = {
  skinning: 'Skinning',
  pickpocketing: 'Pickpocketing',
  disenchanting: 'Disenchanting',
}

function describe(source: ItemSource): string {
  if (source.count) {
    const what = {
      drop: 'creature',
      object: 'object',
      vendor: 'vendor',
      quest: 'quest',
      container: 'container',
      crafted: 'recipe',
      upgrade: 'upgrade',
    }
    return `${source.count} ${what[source.type]}${source.count === 1 ? '' : 's'}`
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
        const giver = giverOf(s)
        const note = poolNote(s)
        return (
          <li key={i}>
            {/* Type on the left; profession and rank, difficulty, chance on the right. */}
            <div className="source-head">
              <span className={`source-type source-${s.type}`}>{SOURCE_TYPE_LABELS[s.type]}</span>
              <span className="source-tags">
                {s.difficulty ? <span className="source-tag">{DIFFICULTY_LABELS[s.difficulty]}</span> : null}
                {s.via && <span className="source-tag">{VIA_LABELS[s.via]}</span>}
                {s.event && <span className="source-tag">{s.event}</span>}
                {s.chance !== undefined && !note && (
                  <span className="source-tag">{formatChance(s.chance)}</span>
                )}
                {s.profession && (
                  <span className="source-skill">
                    {s.profession} {s.skillRank}
                  </span>
                )}
              </span>
            </div>
            <div className="source-name">{describe(s)}</div>
            {giver ? (
              <div className="source-where">
                From {giver.name}, {giver.zone}
              </div>
            ) : (
              places.length > 0 && <div className="source-where">{places.join(', ')}</div>
            )}
            {note && <div className="source-where">{note}</div>}
            {s.reagents?.length ? (
              <div className="source-section">
                <div className="source-label">Materials</div>
                <ul className="source-materials">
                  {reagentParts(s.reagents, file.itemRefs).map((part, j) => (
                    <li key={j}>
                      <CostParts parts={[part]} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {s.type === 'upgrade' && s.id !== undefined && (
              <div className="source-cost">
                Upgrades{' '}
                <span className={file.itemRefs[s.id] ? `q${file.itemRefs[s.id]!.quality}` : undefined}>
                  {file.itemRefs[s.id]?.name ?? `item ${s.id}`}
                </span>
                {s.unlockedBy && <> · opens after {s.unlockedBy} dies</>}
              </div>
            )}
            {s.cost && (
              <div className="source-cost">
                Price: <CostParts parts={costParts(s.cost, file.itemRefs)} />
              </div>
            )}
            {s.reputation && <div className="source-cost">Requires {reputationText(s.reputation, file.factions)}</div>}
            {s.type === 'vendor' && reputation && (
              <div className="source-cost">Requires {reputationText(reputation, file.factions)}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
