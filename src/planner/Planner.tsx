import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useItemData } from '../data/ItemDataContext.tsx'
import type { ClassInfo, Enchant, Item, MapInfo } from '../../coac-spellbook/schema/schema.ts'
import { parseQuery, serializeQuery } from '../browser/query.ts'
import { HoverTooltipProvider, useItemTooltip, type TooltipSide } from '../items/HoverTooltip.tsx'
import { type WornSets, WornSetsContext } from '../items/wornSets.ts'
import { ItemIcon } from '../items/ItemIcon.tsx'
import { UpcomingTag } from '../items/Upcoming.tsx'
import { iconUrl } from '../data/icons.ts'
import { sourceSummary, type SourceSummary } from '../items/sourceSummary.ts'
import { itemStatsShort } from '../items/statText.ts'
import { difficultyLabel, itemDifficulty } from '../items/versions.ts'
import { SOURCE_CATEGORY_LABELS, sourceCategory } from '../items/sourceCategory.ts'
import {
  type Build,
  equip,
  GEAR_SLOTS,
  isEmptyBuild,
  linkIds,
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
  matchCharacter,
  newCharacterId,
  removeCharacter,
  type Roster,
  saveRoster,
  upsertCharacter,
} from './characters.ts'
import { hasWeights } from './statLines.ts'
import { SlotPicker } from './SlotPicker.tsx'
import { deletePickerFilters } from './pickerFilters.ts'
import { PanelVideo } from './PanelVideo.tsx'
import { type StatView, StatSummary } from './StatSummary.tsx'
import { SideBoxes } from './SideBoxes.tsx'
import { classBuffEffects, conditionalBuffs, type TalentChoices, talentEffects, talentWield, trackTalents } from './talents.ts'
import { activeConsumables, chooseConsumable, type ConsumableChoices, consumableStatEffects } from './consumables.ts'
import { equippedItems, rollIds } from './rolls.ts'
import { appliedEnchants, enchantFits, enchantItem, enchantShort } from './enchants.ts'
import { setBonusItems, setCounts } from './sets.ts'
import { EnchantPicker } from './EnchantPicker.tsx'
import { ImportWizard } from './ImportWizard.tsx'
import { parseGameState } from './fromGame.ts'
import { Icon } from '../ui/icons.tsx'
import { HOURGLASS_LIVE, hourglassSims, hourglassSimUrl } from '../data/links.ts'
import { ENCHANT_ICON } from '../items/EnchantList.tsx'

type Dialog = { mode: 'create' } | { mode: 'edit' } | { mode: 'shared'; build: Build }

/** Tooltips open inward from each column of the sheet, over the middle. */
const TOOLTIP_SIDE: Record<GearSlot['column'], TooltipSide> = { left: 'right', right: 'left', weapons: 'above' }

/**
 * The gear planner: saved characters, each with a class, race, spec and gear, shown as a character
 * sheet. The first visit asks for a character before anything else; later visits open the last one.
 */
export function Planner() {
  const { items, itemsById, file, mapsById, enchants, enchantsById, consumablesById } = useItemData()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { classes, races, level } = file.characters ?? { level: 60, classes: [], races: [] }
  const [roster, setRosterState] = useState<Roster>(loadRoster)
  const [dialog, setDialog] = useState<Dialog>()
  const [picking, setPickingState] = useState<GearSlot>()
  // The slot whose enchants are listed, in place of the item picker.
  const [enchanting, setEnchantingState] = useState<GearSlot>()
  const setPicking = (slot: GearSlot | undefined) => {
    setPickingState(slot)
    setEnchantingState(undefined)
  }
  const setEnchanting = (slot: GearSlot | undefined) => {
    setEnchantingState(slot)
    setPickingState(undefined)
  }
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
  const ids = useMemo(() => rollIds(itemsById, file), [itemsById, file])
  const fromGame = useMemo(() => linkIds(file, itemsById), [file, itemsById])
  const shared = useMemo(() => {
    const b = parseBuild(params, ids, fromGame)
    return isEmptyBuild(b) ? undefined : b
  }, [params, ids, fromGame])
  const sharedFromAddon = params.get('src') === 'addon'
  const gameState = useMemo(() => parseGameState(params), [params])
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
  const equipped = equippedItems(active?.gear ?? {}, active?.rolls, itemsById, file)
  // Enchants count while their slot's item can take them.
  const enchanted = appliedEnchants(active?.enchants, equipped, enchantsById)
  // Set bonuses count once enough of a set is worn: their item stats, like gear.
  const worn: WornSets = {
    counts: setCounts(equipped.values()),
    names: new Set([...equipped.values()].map((i) => i.name)),
  }
  const gearItems = [
    ...equipped.values(),
    ...[...enchanted.values()].map(enchantItem),
    ...setBonusItems(worn.counts, file.itemSets),
  ]
  // Slots whose item some enchant fits, or that have one: they get an enchant button.
  const enchantable = new Set(
    [...equipped]
      .filter(([key, item]) => enchanted.has(key) || enchants.some((e) => enchantFits(e, item)))
      .map(([key]) => key),
  )
  // What the talents let the character wield: two-handers in both hands, or with a shield.
  const wield = talentWield(cls, active?.specId, active?.talents)
  // The class's stances and buffs, and consumables, count like talents: buffs on top of the gear.
  const consumed = activeConsumables(active?.consumables, consumablesById, active?.classId, equipped)
  const buffs = [
    ...talentEffects(cls, active?.specId, active?.talents),
    ...classBuffEffects(cls, active?.specId, active?.talents),
    ...consumableStatEffects(consumed),
  ]
  const totals = statTotals(cls, race, gearItems, buffs, level, {
    mainHand: equipped.get('mainHand'),
    offHand: equipped.get('offHand'),
    ranged: equipped.get('ranged'),
  })
  const enchantingItem = enchanting && equipped.get(enchanting.key)
  const clearShared = () => setParams(new URLSearchParams(), { replace: true })

  // The first visit: a character is needed before anything else.
  const firstCharacter = roster.characters.length === 0 && !dialog
  const creator: Dialog | undefined = firstCharacter ? { mode: 'create' } : dialog
  // A link back from a simulator is the player's own character with new weights: offer to put
  // them on the saved one instead of making a copy.
  const sharedMatch =
    creator?.mode === 'shared' && hasWeights(creator.build.weights) ? matchCharacter(roster, creator.build) : undefined
  const updateWeights = () => {
    if (creator?.mode !== 'shared' || !sharedMatch || !creator.build.weights) return
    setRoster(upsertCharacter(roster, { ...sharedMatch, weights: creator.build.weights }))
    clearShared()
    setDialog(undefined)
    setPicking(undefined)
  }

  // The add-on's own export: a wizard through the character, then its conditionals and consumables.
  const importing = creator?.mode === 'shared' && sharedFromAddon && !sharedMatch ? creator.build : undefined

  /** Saves the dialog's character; an import brings its reviewed talents and consumables. */
  const submit = (draft: CharacterDraft, reviewed?: { talents: TalentChoices; consumables: ConsumableChoices }) => {
    if (!creator) return
    if (creator.mode === 'edit' && active) {
      // A new class or race may not allow the gear: keep it anyway, the slots show what's equipped.
      // A cleared description goes, rather than the old one staying.
      const { description: _old, ...kept } = active
      setRoster(upsertCharacter(roster, { ...kept, ...draft, specId: draft.specId }))
    } else {
      const sharedBuild = creator.mode === 'shared' ? creator.build : undefined
      setRoster(
        upsertCharacter(roster, {
          id: newCharacterId(),
          ...draft,
          gear: sharedBuild?.gear ?? {},
          ...(sharedBuild?.weights && { weights: sharedBuild.weights }),
          ...(sharedBuild?.rolls && { rolls: sharedBuild.rolls }),
          ...(sharedBuild?.enchants && { enchants: sharedBuild.enchants }),
          ...(reviewed
            ? {
                ...(Object.keys(reviewed.talents).length && { talents: reviewed.talents }),
                ...(Object.keys(reviewed.consumables).length && { consumables: reviewed.consumables }),
              }
            : {
                ...(sharedBuild?.talents && { talents: sharedBuild.talents }),
                ...(sharedBuild?.consumables && { consumables: sharedBuild.consumables }),
              }),
        }),
      )
      if (creator.mode === 'shared') clearShared()
    }
    setDialog(undefined)
    setPicking(undefined)
  }

  const setConsumables = (consumables: ConsumableChoices) => {
    if (!active) return
    const { consumables: _old, ...rest } = active
    setRoster(upsertCharacter(roster, Object.keys(consumables).length ? { ...rest, consumables } : rest))
  }

  const equipItem = (slot: GearSlot, item: Item | undefined, roll?: string) => {
    if (!active) return
    const { gear, rolls, enchants } = equip(characterBuild(active), slot.key, item, itemsById, roll, wield)
    const { rolls: _old, enchants: _oldEnchants, ...rest } = active
    setRoster(upsertCharacter(roster, { ...rest, gear, ...(rolls && { rolls }), ...(enchants && { enchants }) }))
    setPicking(undefined)
  }

  const enchantSlot = (slot: GearSlot, enchant: Enchant | undefined) => {
    if (!active) return
    const { enchants: _old, ...rest } = active
    const enchants = { ...active.enchants }
    if (enchant) enchants[slot.key] = enchant.id
    else delete enchants[slot.key]
    setRoster(upsertCharacter(roster, Object.keys(enchants).length ? { ...rest, enchants } : rest))
    setEnchanting(undefined)
  }

  /** The active character's share link. */
  const buildLink = () => {
    const url = new URL(window.location.href)
    url.hash = `#/?${serializeBuild(characterBuild(active!), ids, file.dataVersion)}`
    return url.toString()
  }
  const shareLink = async () => {
    if (!active) return
    const link = buildLink()
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link to share the character:', link)
    }
  }
  // Hourglass opens in a new tab from the link itself (a click, so no popup blocker), and the
  // share link is copied too, for a Hourglass that doesn't read it from its address yet.
  const simLink = HOURGLASS_LIVE && active ? hourglassSimUrl(active.specId, buildLink()) : undefined
  // Hourglass sims nearly every spec on its own page; the rest open its front page.
  const sims = hourglassSims(active?.specId)
  const simLabel = sims ? 'Sim this build in Hourglass' : 'Open in Hourglass'
  const simTip = sims
    ? `${simLabel}\nOpens ${spec?.name ?? 'this spec'}’s sim in a new tab with this character, and copies its share link.`
    : `${simLabel}\nHourglass has no sim for ${spec?.name ?? 'this spec'} yet. Opens it in a new tab with this character, and copies its share link.`
  const copyForSim = () => {
    if (!active) return
    navigator.clipboard?.writeText(buildLink()).catch(() => {})
  }

  // The planner's own tooltips, so its items' tooltips know what the character wears.
  return (
    <WornSetsContext value={worn}>
      <HoverTooltipProvider>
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
                          {c.name}
                          {c.description ? ` (${c.description})` : ''} · {classes.find((k) => k.id === c.classId)?.name ?? 'Unknown class'}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <button
                  type="button"
                  className="icon-button icon-button-share"
                  data-tip={copied ? 'Link copied' : 'Copy a link to share this character'}
                  aria-label="Copy a share link"
                  onClick={shareLink}
                >
                  <Icon name={copied ? 'check' : 'link'} />
                </button>
                {simLink ? (
                  <a
                    className="icon-button icon-button-sim"
                    href={simLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-tip={simTip}
                    aria-label={simLabel}
                    onClick={copyForSim}
                  >
                    <Icon name="hourglass" />
                  </a>
                ) : (
                  <span
                    className="icon-button icon-button-off"
                    role="img"
                    data-tip={
                      HOURGLASS_LIVE
                        ? 'Open in Hourglass\nChoose a spec first: Hourglass opens on its page.'
                        : 'Sim this build in Hourglass\nComing soon: Hourglass, the raid sim, isn’t open yet.'
                    }
                    aria-label={HOURGLASS_LIVE ? 'Choose a spec to open this build in Hourglass' : 'Hourglass is coming soon'}
                  >
                    <Icon name="hourglass" />
                  </span>
                )}
                <button
                  type="button"
                  className="icon-button icon-button-danger"
                  data-tip={`Delete ${active.name}`}
                  aria-label={`Delete ${active.name}`}
                  onClick={() => {
                    if (window.confirm(`Delete ${active.name}? This can't be undone.`)) {
                      setRoster(removeCharacter(roster, active.id))
                      deletePickerFilters(active.id)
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
                      enchant={enchanted.get(slot.key)}
                      canEnchant={enchantable.has(slot.key)}
                      enchanting={enchanting?.key === slot.key}
                      onEnchant={() => setEnchanting(enchanting?.key === slot.key ? undefined : slot)}
                    />
                  ))}
                  {/* Two boxes under the left column's six slots: both sides hold eight. */}
                  {column === 'left' && <SideBoxes />}
                </div>
              ))}
              <div className="sheet-mid">
                <div className={picking || enchantingItem ? 'sheet-panel picking' : 'sheet-panel'}>
                  <PanelVideo />
                  {enchanting && enchantingItem ? (
                    <EnchantPicker
                      key={enchanting.key}
                      slot={enchanting}
                      item={enchantingItem}
                      enchantId={active.enchants?.[enchanting.key]}
                      weights={active.weights}
                      onPick={(enchant) => enchantSlot(enchanting, enchant)}
                      onClose={() => setEnchanting(undefined)}
                    />
                  ) : picking ? (
                    <SlotPicker
                      key={`${active.id}:${picking.key}`}
                      characterId={active.id}
                      slot={picking}
                      items={items}
                      classId={active.classId}
                      raceId={active.raceId}
                      proficiency={cls?.proficiency}
                      wield={wield}
                      equippedId={active.gear[picking.key]}
                      equippedRoll={active.rolls?.[picking.key]}
                      otherSets={setCounts([...equipped].flatMap(([key, item]) => (key === picking.key ? [] : [item])))}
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
                        ...((cls?.proficiency?.dualWield || wield.dualWield) && { dualWield: true }),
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
                        ...(cls && { cls }),
                        ...(active.specId !== undefined && { specId: active.specId }),
                        ...trackTalents(cls, active.specId),
                        conditional: conditionalBuffs(cls, active.specId, active.talents),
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
                      consumables={{
                        list: [...consumablesById.values()],
                        choices: active.consumables ?? {},
                        onChoose: (slot, id) => setConsumables(chooseConsumable(active.consumables ?? {}, slot, id)),
                        onClear: () => setConsumables({}),
                        classId: active.classId,
                        equipped,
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
                      enchant={enchanted.get(slot.key)}
                      canEnchant={enchantable.has(slot.key)}
                      enchanting={enchanting?.key === slot.key}
                      onEnchant={() => setEnchanting(enchanting?.key === slot.key ? undefined : slot)}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {importing ? (
            <ImportWizard
              classes={classes}
              races={races}
              build={importing}
              state={gameState}
              equipped={equippedItems(importing.gear, importing.rolls, itemsById, file)}
              consumables={[...consumablesById.values()]}
              title="Save your character from the game"
              closable={!firstCharacter}
              onSubmit={(draft, talents, consumables) => submit(draft, { talents, consumables })}
              onCancel={() => {
                clearShared()
                setDialog(undefined)
              }}
            />
          ) : creator && (
            <CharacterCreator
              key={creator.mode}
              classes={classes}
              races={races}
              title={
                creator.mode === 'edit'
                  ? `Edit ${active?.name ?? 'character'}`
                  : creator.mode === 'shared'
                    ? sharedMatch
                      ? `New stat weights for ${sharedMatch.name}${sharedMatch.description ? ` (${sharedMatch.description})` : ''}`
                      : 'Save this shared character'
                    : roster.characters.length === 0
                      ? 'Create your first character'
                      : 'New character'
              }
              submitLabel={creator.mode === 'edit' ? 'Save' : sharedMatch ? 'Save as new' : 'Create'}
              {...(sharedMatch && {
                altAction: {
                  label: `Update ${sharedMatch.name}'s weights`,
                  tip: `Keep ${sharedMatch.name} as saved and take only the stat weights from this link`,
                  onClick: updateWeights,
                },
              })}
              initial={
                creator.mode === 'edit' && active
                  ? active
                  : creator.mode === 'shared'
                    ? {
                        ...(creator.build.name && { name: creator.build.name }),
                        ...(creator.build.description && { description: creator.build.description }),
                        ...(creator.build.classId !== undefined && { classId: creator.build.classId }),
                        ...(creator.build.raceId !== undefined && { raceId: creator.build.raceId }),
                        ...(creator.build.specId !== undefined && { specId: creator.build.specId }),
                      }
                    : undefined
              }
              closable={!firstCharacter}
              onSubmit={(draft) => submit(draft)}
              onCancel={() => {
                if (creator.mode === 'shared') clearShared()
                setDialog(undefined)
              }}
            />
          )}
        </div>
      </HoverTooltipProvider>
    </WornSetsContext>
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
          <span className="character-name-text">{character.name}</span>
          {character.description && <span className="character-tagline">{character.description}</span>}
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
  enchant,
  canEnchant,
  enchanting,
  onEnchant,
}: {
  slot: GearSlot
  /** The equipped item, as rolled. */
  item?: Item
  /** An equipped item ID this phase's data doesn't have. */
  missingId?: number
  mapsById: Map<number, MapInfo>
  active: boolean
  onClick: () => void
  /** The slot's enchant, while its item can take it. */
  enchant?: Enchant
  /** Whether any enchant fits the slot's item. */
  canEnchant: boolean
  /** Whether the slot's enchants are listed. */
  enchanting: boolean
  onEnchant: () => void
}) {
  const tooltip = useItemTooltip()
  return (
    <div className={`gear-slot-wrap gear-slot-wrap-${slot.column}${canEnchant ? ' can-enchant' : ''}`}>
      <button
        type="button"
        className={`gear-slot gear-slot-${slot.column}${active || enchanting ? ' active' : ''}${item ? '' : ' empty'}`}
        onClick={onClick}
        aria-pressed={active}
        {...(item ? tooltip.bind(item, TOOLTIP_SIDE[slot.column], enchant) : {})}
      >
        {item ? (
          <ItemIcon icon={item.icon} quality={item.quality} size="large" />
        ) : (
          <span className="gear-slot-blank" aria-hidden="true">
            <img
              src={iconUrl(slot.emptyIcon)}
              alt=""
              className={slot.emptySilhouette ? 'slot-silhouette' : undefined}
              draggable={false}
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
            />
          </span>
        )}
        <span className="gear-slot-text">
          <span className="gear-slot-head">
            <span className="gear-slot-label">{slot.label}</span>
            {item && (
              <span className="gear-slot-ilvl">
                {enchant && <EnchantGlyph icon={enchant.icon} />}
                {!!itemDifficulty(item) && <span className="gear-slot-difficulty">{difficultyLabel(item)}</span>}
                {item.itemLevel}
              </span>
            )}
          </span>
          {item ? (
            <>
              <span className={`gear-slot-name q${item.quality}`}>{item.name}</span>
              <GearStats item={item} enchant={enchant} />
              <GearSource item={item} mapsById={mapsById} />
            </>
          ) : (
            <span className="gear-slot-name muted">{missingId ? `Item ${missingId} isn't in this phase` : 'Empty'}</span>
          )}
        </span>
      </button>
      {/* A sibling over the item level (buttons can't nest): shown on hover, it opens the slot's enchants. */}
      {canEnchant && (
        <button
          type="button"
          className={`gear-slot-enchant${enchanting ? ' active' : ''}`}
          aria-pressed={enchanting}
          aria-label={enchant ? `${slot.label} enchant: ${enchant.name}. Change it` : `Enchant ${slot.label}`}
          {...(enchant ? tooltip.bindEnchant(enchant, TOOLTIP_SIDE[slot.column]) : { 'data-tip': `Enchant ${slot.label}` })}
          onClick={onEnchant}
        >
          <EnchantGlyph icon={enchant?.icon} />
        </button>
      )}
    </div>
  )
}

/** The enchant's icon, or Enchanting's; a sparkle while the data has neither. */
function EnchantGlyph({ icon }: { icon?: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <span className="enchant-glyph enchant-glyph-sparkle">
        <Icon name="sparkle" size={14} />
      </span>
    )
  }
  return (
    <img
      className="enchant-glyph"
      src={iconUrl(icon ?? ENCHANT_ICON)}
      alt=""
      draggable={false}
      onError={(e) => {
        const img = e.currentTarget
        if (icon && !img.dataset.fallback) {
          img.dataset.fallback = 'true'
          img.src = iconUrl(ENCHANT_ICON)
        } else setFailed(true)
      }}
    />
  )
}

/** The item's stats short, after its enchant's in green. */
function GearStats({ item, enchant }: { item: Item; enchant?: Enchant }) {
  const stats = itemStatsShort(item)
  return (
    <span className="gear-slot-stats">
      {enchant && <UpcomingTag of={enchant} />}
      {enchant && <span className="gear-slot-enchant-text">{enchantShort(enchant)}</span>}
      {enchant && stats && ' · '}
      {stats || (enchant ? '' : '\u00a0')}
    </span>
  )
}

/** "Dungeon · Emperor Dagran Thaurissan", "Quest · Saving Yenniku", "Crafted". */
function GearSource({ item, mapsById }: { item: Item; mapsById: Map<number, MapInfo> }) {
  const { category, detail } = sourceCategory(item, mapsById)
  return (
    <span className="gear-slot-meta">
      <UpcomingTag of={item} />
      <span className={`gear-source gear-source-${category}`}>{SOURCE_CATEGORY_LABELS[category]}</span>
      {detail && <span className="gear-source-detail"> · {detail}</span>}
    </span>
  )
}
