import type { Item, ItemDataFile, ItemSource, PreviewDataFile } from '../../coac-spellbook/schema/schema.ts'

/**
 * The coming phase's gear, in Spellbook's preview.json. Its records join the live data's lookups
 * whether or not the preview is on, so a character or link with a preview item always loads; the
 * lists offer them only while it's on. `ItemDataFile.phase` stays the live phase, which is how a
 * preview record is told from a live one.
 */
export function mergePreview(file: ItemDataFile, preview: PreviewDataFile): ItemDataFile {
  return {
    ...file,
    maps: [...file.maps, ...preview.maps],
    items: [...file.items, ...preview.items],
    enchants: [...(file.enchants ?? []), ...preview.enchants],
    consumables: [...(file.consumables ?? []), ...preview.consumables],
    spells: { ...preview.spells, ...file.spells },
    ...((file.procs || preview.procs) && { procs: { ...preview.procs, ...file.procs } }),
    enchantments: { ...preview.enchantments, ...file.enchantments },
    randomEnchants: { ...preview.randomEnchants, ...file.randomEnchants },
    randomSuffixes: { ...preview.randomSuffixes, ...file.randomSuffixes },
    itemSets: { ...preview.itemSets, ...file.itemSets },
    itemRefs: { ...preview.itemRefs, ...file.itemRefs },
    factions: { ...preview.factions, ...file.factions },
  }
}

/** Whether an item, enchant or consumable comes with a later phase than the live one. */
export function isPreview(record: { phase: number }, file: Pick<ItemDataFile, 'phase'>): boolean {
  return record.phase > file.phase
}

/**
 * What a live item gains with the phase. The data restates a collapsed source with the new places
 * counted in ("874 creatures" for a live "853 creatures"); this keeps only what's new about it
 * (21 creatures, in the new raid), so it reads as an addition to the live source.
 */
export function addedSources(item: Pick<Item, 'sources'>, sources: ItemSource[]): ItemSource[] {
  return sources.map((source) => {
    const live = item.sources.find((s) => restates(source, s))
    if (!live) return source
    const added: ItemSource = { ...source, maps: source.maps.filter((m) => !live.maps.includes(m)) }
    const more = (source.count ?? 0) - (live.count ?? 0)
    if (more > 0) added.count = more
    return added
  })
}

function restates(source: ItemSource, live: ItemSource): boolean {
  return (
    source.type === live.type &&
    source.via === live.via &&
    source.difficulty === live.difficulty &&
    (source.count ? !!live.count : source.id === live.id) &&
    live.maps.every((m) => source.maps.includes(m))
  )
}

const KEY = 'coa-preview'

/** Whether the visitor has this phase's preview on. Kept by name, so the next phase's starts off. */
export function loadPreviewShown(name: string): boolean {
  try {
    return localStorage.getItem(KEY) === name
  } catch {
    return false
  }
}

export function savePreviewShown(name: string, shown: boolean): void {
  try {
    if (shown) localStorage.setItem(KEY, name)
    else localStorage.removeItem(KEY)
  } catch {
    // Private browsing: the switch still works until the page closes.
  }
}
