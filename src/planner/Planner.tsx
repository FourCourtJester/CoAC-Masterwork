import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useItemData } from '../data/ItemDataContext.tsx'
import type { ClassInfo, Item, MapInfo } from '../data/schema.ts'
import { parseQuery, serializeQuery } from '../browser/query.ts'
import { useItemTooltip, type TooltipSide } from '../items/HoverTooltip.tsx'
import { ItemIcon } from '../items/ItemIcon.tsx'
import { iconUrl } from '../data/icons.ts'
import { sourceSummary, type SourceSummary } from '../items/sourceSummary.ts'
import { itemStatsShort } from '../items/statText.ts'
import { SOURCE_CATEGORY_LABELS, sourceCategory } from '../items/sourceCategory.ts'
import {
  type Build,
  equip,
  GEAR_SLOTS,
  isEmptyBuild,
  parseBuild,
  serializeBuild,
  raceTraits,
  statTotals,
  type GearSlot,
} from './build.ts'
import { CharacterCreator, type CharacterDraft, DEFAULT_CLASS_COLOR, readableColor } from './CharacterCreator.tsx'
import {
  activeCharacter,
  type Character,
  characterBuild,
  loadRoster,
  newCharacterId,
  removeCharacter,
  type Roster,
  saveRoster,
  upsertCharacter,
} from './characters.ts'
import { SlotPicker } from './SlotPicker.tsx'
import { PanelVideo } from './PanelVideo.tsx'
import { type StatView, StatSummary } from './StatSummary.tsx'
import { SideBoxes } from './SideBoxes.tsx'
import { talentEffects, visibleTalents } from './talents.ts'
import { itemRolls, withRoll } from './rolls.ts'
import { Icon } from '../ui/icons.tsx'

type Dialog = { mode: 'create' } | { mode: 'edit' } | { mode: 'shared'; build: Build }

/** Tooltips open inward from each column of the sheet, over the middle. */
const TOOLTIP_SIDE: Record<GearSlot['column'], TooltipSide> = { left: 'right', right: 'left', weapons: 'above' }

/**
 * The gear planner: saved characters, each with a class, race, spec and gear, shown as a character
 * sheet. The first visit asks for a character before anything else; later visits open the last one.
 */
export function Planner() {
  const { items, itemsById, file, mapsById } = useItemData()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { classes, races, level } = file.characters ?? { level: 60, classes: [], races: [] }
  const [roster, setRosterState] = useState<Roster>(loadRoster)
  const [dialog, setDialog] = useState<Dialog>()
  const [picking, setPicking] = useState<GearSlot>()
  const [statView, setStatView] = useState<StatView>('stats')
  const [copied, setCopied] = useState(false)

  const setRoster = (next: Roster) => {
    setRosterState(next)
    saveRoster(next)
  }

  // Links to the item browser from before it moved to /items land here: send them on.
  const browserLink = params.has('item') || serializeQuery(parseQuery(params)).toString() !== ''
  useEffect(() => {
    if (browserLink) navigate({ pathname: '/items', search: params.toString() }, { replace: true })
  }, [browserLink, navigate, params])

  // A shared build in the link: offer to save it as a character.
  const shared = useMemo(() => {
    const b = parseBuild(params)
    return isEmptyBuild(b) ? undefined : b
  }, [params])
  useEffect(() => {
    if (shared && !browserLink) setDialog({ mode: 'shared', build: shared })
  }, [shared, browserLink])

  const sourceOf = useMemo(() => {
    const cache = new Map<Item, SourceSummary>()
    return (item: Item) => {
      let s = cache.get(item)
      if (!s) cache.set(item, (s = sourceSummary(item, mapsById)))
      return s
    }
  }, [mapsById])

  if (browserLink) return null
  if (classes.length === 0) {
    return (
      <div className="planner-empty">
        <p>This data has no class information yet: the next data refresh adds it.</p>
        <Link to="/items">Browse all items →</Link>
      </div>
    )
  }

  const active = activeCharacter(roster)
  const cls = active && classes.find((c) => c.id === active.classId)
  const race = active && races.find((r) => r.id === active.raceId)
  const spec = cls?.specs?.find((s) => s.id === active?.specId)
  // The item in each slot as rolled: a random roll's suffix and stats on top of the item's own.
  const equipped = new Map<string, Item>()
  for (const s of GEAR_SLOTS) {
    const id = active?.gear[s.key]
    const item = id !== undefined ? itemsById.get(id) : undefined
    if (!item) continue
    const suffix = active?.rolls?.[s.key]
    equipped.set(s.key, withRoll(item, suffix ? itemRolls(item, file).find((r) => r.suffix === suffix) : undefined))
  }
  const gearItems = [...equipped.values()]
  const totals = statTotals(cls, race, gearItems, talentEffects(cls, active?.specId, active?.talents), level)
  const clearShared = () => setParams(new URLSearchParams(), { replace: true })

  // The first visit: a character is needed before anything else.
  const firstCharacter = roster.characters.length === 0 && !dialog
  const creator: Dialog | undefined = firstCharacter ? { mode: 'create' } : dialog

  const submit = (draft: CharacterDraft) => {
    if (!creator) return
    if (creator.mode === 'edit' && active) {
      // A new class or race may not allow the gear: keep it anyway, the slots show what's equipped.
      setRoster(upsertCharacter(roster, { ...active, ...draft, specId: draft.specId }))
    } else {
      const sharedBuild = creator.mode === 'shared' ? creator.build : undefined
      setRoster(
        upsertCharacter(roster, {
          id: newCharacterId(),
          ...draft,
          gear: sharedBuild?.gear ?? {},
          ...(sharedBuild?.weights && { weights: sharedBuild.weights }),
          ...(sharedBuild?.talents && { talents: sharedBuild.talents }),
          ...(sharedBuild?.rolls && { rolls: sharedBuild.rolls }),
        }),
      )
      if (creator.mode === 'shared') clearShared()
    }
    setDialog(undefined)
    setPicking(undefined)
  }

  const equipItem = (slot: GearSlot, item: Item | undefined, roll?: string) => {
    if (!active) return
    const { gear, rolls } = equip(characterBuild(active), slot.key, item, itemsById, roll)
    const { rolls: _old, ...rest } = active
    setRoster(upsertCharacter(roster, { ...rest, gear, ...(rolls && { rolls }) }))
    setPicking(undefined)
  }

  const shareLink = async () => {
    if (!active) return
    const url = new URL(window.location.href)
    url.hash = `#/?${serializeBuild(characterBuild(active)).toString()}`
    try {
      await navigator.clipboard.writeText(url.toString())
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link to share the character:', url.toString())
    }
  }

  return (
    <div className="planner">
      {active && cls && (
        <section className="planner-bar" aria-label="Character">
          <CharacterBadge
            character={active}
            cls={cls}
            raceName={race?.name}
            specName={spec?.name}
            specIcon={spec?.icon}
            level={level}
          />
          <div className="planner-actions">
            <div className="character-switch">
              <button
                type="button"
                className="icon-button"
                data-tip={`Edit ${active.name}`}
                aria-label={`Edit ${active.name}`}
                onClick={() => setDialog({ mode: 'edit' })}
              >
                <Icon name="pencil" />
              </button>
              <label>
                <span className="visually-hidden">Switch character</span>
                <select
                  value={active.id}
                  onChange={(e) => {
                    setRoster({ ...roster, activeId: e.target.value })
                    setPicking(undefined)
                  }}
                >
                  {roster.characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {classes.find((k) => k.id === c.classId)?.name ?? 'Unknown class'}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="button"
              className="icon-button"
              data-tip={copied ? 'Link copied' : 'Copy a link to share this character'}
              aria-label="Copy a share link"
              onClick={shareLink}
            >
              <Icon name={copied ? 'check' : 'link'} />
            </button>
            <button
              type="button"
              className="icon-button icon-button-danger"
              data-tip={`Delete ${active.name}`}
              aria-label={`Delete ${active.name}`}
              onClick={() => {
                if (window.confirm(`Delete ${active.name}? This can't be undone.`)) {
                  setRoster(removeCharacter(roster, active.id))
                  setPicking(undefined)
                }
              }}
            >
              <Icon name="trash" />
            </button>
            <button type="button" className="button-primary" onClick={() => setDialog({ mode: 'create' })}>
              <Icon name="plus" /> New character
            </button>
          </div>
        </section>
      )}

      {active && (
        <div className="sheet">
          {(['left', 'right'] as const).map((column) => (
            <div key={column} className={`sheet-col sheet-${column}`}>
              {GEAR_SLOTS.filter((s) => s.column === column).map((slot) => (
                <GearSlotButton
                  key={slot.key}
                  slot={slot}
                  item={equipped.get(slot.key)}
                  missingId={equipped.has(slot.key) ? undefined : active.gear[slot.key]}
                  mapsById={mapsById}
                  active={picking?.key === slot.key}
                  onClick={() => setPicking(picking?.key === slot.key ? undefined : slot)}
                />
              ))}
              {/* Two boxes under the left column's six slots: both sides hold eight. */}
              {column === 'left' && <SideBoxes />}
            </div>
          ))}
          <div className="sheet-mid">
            <div className={picking ? 'sheet-panel picking' : 'sheet-panel'}>
              <PanelVideo />
              {picking ? (
                <SlotPicker
                  key={picking.key}
                  slot={picking}
                  items={items}
                  classId={active.classId}
                  raceId={active.raceId}
                  proficiency={cls?.proficiency}
                  equippedId={active.gear[picking.key]}
                  equippedRoll={active.rolls?.[picking.key]}
                  weights={active.weights}
                  sourceOf={sourceOf}
                  onPick={(item, roll) => equipItem(picking, item, roll)}
                  onClose={() => setPicking(undefined)}
                />
              ) : (
                <StatSummary
                  key={active.id}
                  totals={totals}
                  power={cls?.power}
                  ratingContext={{
                    ...(cls?.ratings && { ratings: cls.ratings }),
                    ...(cls?.crit && { crit: cls.crit }),
                    ...(cls?.proficiency?.dualWield && { dualWield: true }),
                    level,
                    // Intellect and Spirit specs (Chronomancer's main stat is Spirit) cast.
                    caster: ['Intellect', 'Spirit'].includes(spec?.primaryStat ?? cls?.primaryStat ?? ''),
                  }}
                  view={statView}
                  onView={setStatView}
                  weights={active.weights ?? {}}
                  onWeights={(weights) => {
                    const { weights: _old, ...rest } = active
                    setRoster(upsertCharacter(roster, Object.keys(weights).length ? { ...rest, weights } : rest))
                  }}
                  talents={{
                    ...visibleTalents(cls, active.specId),
                    racials: raceTraits(cls, race),
                    ...(spec && { specName: spec.name }),
                    ...(race && { raceName: race.name }),
                    ...(cls && { className: cls.name }),
                    available: !!cls?.talents?.length,
                  }}
                  talentChoices={active.talents ?? {}}
                  onTalentChoices={(talents) => {
                    const { talents: _old, ...rest } = active
                    setRoster(upsertCharacter(roster, Object.keys(talents).length ? { ...rest, talents } : rest))
                  }}
                />
              )}
            </div>
            <div className="sheet-weapons">
              {GEAR_SLOTS.filter((s) => s.column === 'weapons').map((slot) => (
                <GearSlotButton
                  key={slot.key}
                  slot={slot}
                  item={equipped.get(slot.key)}
                  missingId={equipped.has(slot.key) ? undefined : active.gear[slot.key]}
                  mapsById={mapsById}
                  active={picking?.key === slot.key}
                  onClick={() => setPicking(picking?.key === slot.key ? undefined : slot)}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {creator && (
        <CharacterCreator
          key={creator.mode}
          classes={classes}
          races={races}
          title={
            creator.mode === 'edit'
              ? `Edit ${active?.name ?? 'character'}`
              : creator.mode === 'shared'
                ? 'Save this shared character'
                : roster.characters.length === 0
                  ? 'Create your first character'
                  : 'New character'
          }
          submitLabel={creator.mode === 'edit' ? 'Save' : 'Create'}
          initial={
            creator.mode === 'edit' && active
              ? active
              : creator.mode === 'shared'
                ? {
                    ...(creator.build.classId !== undefined && { classId: creator.build.classId }),
                    ...(creator.build.raceId !== undefined && { raceId: creator.build.raceId }),
                    ...(creator.build.specId !== undefined && { specId: creator.build.specId }),
                  }
                : undefined
          }
          closable={!firstCharacter}
          onSubmit={submit}
          onCancel={() => {
            if (creator.mode === 'shared') clearShared()
            setDialog(undefined)
          }}
        />
      )}
    </div>
  )
}

/** The active character: icon, name in the class colour, and spec, race and class. */
function CharacterBadge({
  character,
  cls,
  raceName,
  specName,
  specIcon,
  level,
}: {
  character: Character
  cls: ClassInfo
  raceName?: string
  specName?: string
  specIcon?: string
  level: number
}) {
  const color = cls.color ?? DEFAULT_CLASS_COLOR
  return (
    <div className="character-badge">
      <ItemIcon icon={specIcon ?? cls.icon} size="xlarge" color={color} />
      <div>
        <div className="character-name" style={{ color: readableColor(color) }}>
          {character.name}
        </div>
        <div className="character-desc">
          Level {level} {raceName} {specName ? `${specName} ` : ''}
          {cls.name}
        </div>
      </div>
    </div>
  )
}

/** One gear slot: the slot, then the item's name, its stats, and its item level and where it's from. */
function GearSlotButton({
  slot,
  item,
  missingId,
  mapsById,
  active,
  onClick,
}: {
  slot: GearSlot
  /** The equipped item, as rolled. */
  item?: Item
  /** An equipped item ID this phase's data doesn't have. */
  missingId?: number
  mapsById: Map<number, MapInfo>
  active: boolean
  onClick: () => void
}) {
  const tooltip = useItemTooltip()
  return (
    <button
      type="button"
      className={`gear-slot gear-slot-${slot.column}${active ? ' active' : ''}${item ? '' : ' empty'}`}
      onClick={onClick}
      aria-pressed={active}
      {...(item ? tooltip.bind(item, TOOLTIP_SIDE[slot.column]) : {})}
    >
      {item ? (
        <ItemIcon icon={item.icon} quality={item.quality} size="large" />
      ) : (
        <span className="gear-slot-blank" aria-hidden="true">
          <img
            src={iconUrl(slot.emptyIcon)}
            alt=""
            draggable={false}
            onError={(e) => {
              const img = e.currentTarget
              if (slot.emptyFallback && !img.dataset.fallback) {
                img.dataset.fallback = 'true'
                img.classList.add('slot-silhouette')
                img.src = iconUrl(slot.emptyFallback)
              } else {
                img.style.display = 'none'
              }
            }}
          />
        </span>
      )}
      <span className="gear-slot-text">
        <span className="gear-slot-head">
          <span className="gear-slot-label">{slot.label}</span>
          {item && (
            <span className="gear-slot-ilvl">
              {item.itemLevel}
            </span>
          )}
        </span>
        {item ? (
          <>
            <span className={`gear-slot-name q${item.quality}`}>{item.name}</span>
            <span className="gear-slot-stats">{itemStatsShort(item) || '\u00a0'}</span>
            <GearSource item={item} mapsById={mapsById} />
          </>
        ) : (
          <span className="gear-slot-name muted">{missingId ? `Item ${missingId} isn't in this phase` : 'Empty'}</span>
        )}
      </span>
    </button>
  )
}

/** "Dungeon · Emperor Dagran Thaurissan", "Quest · Saving Yenniku", "Crafted". */
function GearSource({ item, mapsById }: { item: Item; mapsById: Map<number, MapInfo> }) {
  const { category, detail } = sourceCategory(item, mapsById)
  return (
    <span className="gear-slot-meta">
      <span className={`gear-source gear-source-${category}`}>{SOURCE_CATEGORY_LABELS[category]}</span>
      {detail && <span className="gear-source-detail"> · {detail}</span>}
    </span>
  )
}
