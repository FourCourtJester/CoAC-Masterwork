import { describe, expect, it } from 'vitest'
import type { ItemDataFile, ItemSource, PreviewDataFile } from '../../coac-spellbook/schema/schema.ts'
import { addedSources, isPreview, mergePreview } from './preview.ts'

// The pinned data, as text so TypeScript doesn't type 6 MB of JSON. A release without a next phase
// has no preview.json: the checks against it are skipped then.
const files = import.meta.glob<string>('../../coac-spellbook/data/{items,preview}.json', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const live = JSON.parse(files['../../coac-spellbook/data/items.json']!) as ItemDataFile
const preview = JSON.parse(files['../../coac-spellbook/data/preview.json'] ?? 'null') as PreviewDataFile

describe.skipIf(!preview)('mergePreview', () => {
  const file = preview && mergePreview(live, preview)

  it('keeps the live phase and everything live as it was', () => {
    expect(file.phase).toBe(live.phase)
    expect(file.items.slice(0, live.items.length)).toEqual(live.items)
    expect(file.items).toHaveLength(live.items.length + preview.items.length)
    expect(file.spells).toMatchObject(live.spells)
  })

  it('tells preview gear from live gear by its phase', () => {
    const marked = <T extends { id: number; phase: number }>(all: T[] = []) => all.filter((x) => isPreview(x, file)).map((x) => x.id)
    expect(marked(file.items)).toEqual(preview.items.map((i) => i.id))
    expect(marked(file.enchants)).toEqual(preview.enchants.map((e) => e.id))
    expect(marked(file.consumables)).toEqual(preview.consumables.map((c) => c.id))
  })
})

describe('addedSources', () => {
  const drop = (over: Partial<ItemSource>): ItemSource => ({ type: 'drop', maps: [0], ...over })

  it('keeps only what is new about a restated source', () => {
    const item = { sources: [drop({ count: 853, maps: [0, 1] })] }
    expect(addedSources(item, [drop({ count: 874, maps: [0, 1, 309] })])).toEqual([drop({ count: 21, maps: [309] })])
    const box = { sources: [drop({ type: 'container', id: 16885, name: 'Heavy Junkbox', maps: [0] })] }
    expect(addedSources(box, [drop({ type: 'container', id: 16885, name: 'Heavy Junkbox', maps: [0, 309] })])[0]!.maps).toEqual([309])
  })

  it('leaves a new source as it is', () => {
    const boss = drop({ id: 39679, maps: [645], difficulty: 2 })
    expect(addedSources({ sources: [drop({ type: 'vendor', id: 1 })] }, [boss])).toEqual([boss])
  })

  it.skipIf(!preview)('never leaves a source of the real data without a place', () => {
    const items = new Map(live.items.map((i) => [i.id, i]))
    for (const [id, sources] of Object.entries(preview.sources)) {
      for (const s of addedSources(items.get(Number(id))!, sources)) expect(s.maps.length, `item ${id}`).toBeGreaterThan(0)
    }
  })
})
