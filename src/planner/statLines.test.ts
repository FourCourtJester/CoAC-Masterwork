import { describe, expect, it } from 'vitest'
import type { Item } from '../../coac-spellbook/schema/schema.ts'
import { parseBuild, serializeBuild } from './build.ts'
import type { StatTotals } from './build.ts'
import { STAT_GROUPS, STAT_LINE_IDS, WEIGHT_CODES, cleanWeights, groupStatKeys, itemScore, parseWeights, serializeWeights } from './statLines.ts'

const item = (extra: Partial<Item>): Item => ({ stats: {}, ...extra }) as Item

describe('item scores', () => {
  it('adds up each stat times its weight, ratings summed across their forms', () => {
    const ring = item({
      stats: { strength: 10, stamina: 8, hitRating: 5, hitMeleeRating: 5, critRating: 4 },
      armor: 0,
      resistances: { fire: 10 },
    })
    expect(itemScore(ring, { strength: 2, hit: 1.5, fireResistance: 0.5 })).toBe(20 + 15 + 5)
    expect(itemScore(ring, {})).toBe(0)
  })

  it('weighs armor and health from the item itself', () => {
    expect(itemScore(item({ stats: { health: 100 }, armor: 300 }), { armor: 0.1, health: 0.5 })).toBe(30 + 50)
  })

  describe("a weapon's DPS, by the slot it's scored for", () => {
    // 50 DPS each: (100 + 200) / 2 over 3 seconds.
    const damage = [{ min: 100, max: 200 }]
    const oneHand = item({ class: 2, inventoryType: 13, damage, delay: 3000 } as Partial<Item>)
    const twoHand = item({ class: 2, inventoryType: 17, damage, delay: 3000 } as Partial<Item>)
    const bow = item({ class: 2, inventoryType: 15, damage, delay: 3000 } as Partial<Item>)
    const wand = item({ class: 2, inventoryType: 26, damage, delay: 3000 } as Partial<Item>)
    // Primal Ekawa, as Hourglass measured her: she never shoots, so no ranged weight.
    const ekawa = { mainHandDps: 2.93, offHandDps: 1.04, weaponDps: 0.5 }

    it("goes by the hand's own weight", () => {
      expect(itemScore(oneHand, ekawa, 'mainHand')).toBeCloseTo(50 * 2.93)
      expect(itemScore(oneHand, ekawa, 'offHand')).toBeCloseTo(50 * 1.04)
      expect(itemScore(twoHand, ekawa, 'mainHand')).toBeCloseTo(50 * 2.93)
      expect(itemScore(twoHand, ekawa, 'offHand')).toBeCloseTo(50 * 1.04)
      expect(itemScore(bow, { rangedDps: 0.3, mainHandDps: 2 }, 'ranged')).toBeCloseTo(50 * 0.3)
      expect(itemScore(wand, { rangedDps: 0.3, mainHandDps: 2 }, 'ranged')).toBeCloseTo(50 * 0.3)
    })

    it('falls back to Weapon DPS where the slot has no weight of its own', () => {
      expect(itemScore(bow, ekawa, 'ranged')).toBeCloseTo(50 * 0.5)
      expect(itemScore(oneHand, { weaponDps: 1, offHandDps: 0.4 }, 'mainHand')).toBeCloseTo(50)
      expect(itemScore(oneHand, { weaponDps: 1, mainHandDps: 3 }, 'offHand')).toBeCloseTo(50)
      expect(itemScore(oneHand, { mainHandDps: 3 }, 'offHand')).toBe(0)
    })

    it('scores without a slot as the main hand, and never counts DPS twice', () => {
      expect(itemScore(oneHand, ekawa)).toBeCloseTo(50 * 2.93)
      expect(itemScore(oneHand, { weaponDps: 1 })).toBeCloseTo(50)
      expect(itemScore(item({ stats: { strength: 10 } }), ekawa, 'mainHand')).toBe(0)
    })
  })
})

describe('weights in storage and links', () => {
  it('keeps known stats with a real, non-zero weight', () => {
    expect(cleanWeights({ hit: 1.5, crit: 0, nonsense: 3, strength: 'x', agility: Number.NaN })).toEqual({ hit: 1.5 })
    expect(cleanWeights({})).toBeUndefined()
    expect(cleanWeights(null)).toBeUndefined()
  })

  it('round-trips through a share link', () => {
    const weights = { strength: 2, hit: 1.5, fireResistance: -0.25 }
    expect(serializeWeights(weights)).toBe('str2_hit1.5_rfi-0.25')
    expect(parseWeights(serializeWeights(weights))).toEqual(weights)
    const params = serializeBuild({ classId: 12, raceId: 1, gear: { head: 100 }, weights })
    expect(parseBuild(new URLSearchParams(params))).toEqual({ classId: 12, raceId: 1, gear: { head: 100 }, weights })
  })

  it("reads Hourglass's weapon DPS weights for each slot", () => {
    expect(parseWeights('mhd2.93_ohd1.04_dps0.5_rgd0.2')).toEqual({ mainHandDps: 2.93, offHandDps: 1.04, weaponDps: 0.5, rangedDps: 0.2 })
    expect(serializeWeights({ mainHandDps: 2.93, offHandDps: 1.04 })).toBe('mhd2.93_ohd1.04')
    expect(cleanWeights({ mainHandDps: 2.93, rangedDps: 0 })).toEqual({ mainHandDps: 2.93 })
  })

  it('reads weights from links made before the short codes', () => {
    expect(parseWeights('strength:2,hit:1.5,fireResistance:-0.25')).toEqual({ strength: 2, hit: 1.5, fireResistance: -0.25 })
  })

  it('gives every stat its own short code, made of letters', () => {
    const codes = [...STAT_LINE_IDS].map((id) => WEIGHT_CODES[id])
    expect(codes.every((c) => c && /^[a-z]+$/.test(c))).toBe(true)
    expect(new Set(codes).size).toBe(STAT_LINE_IDS.size)
  })

  it('ignores a garbled weights parameter', () => {
    expect(parseWeights('hit:abc,crit,:3')).toBeUndefined()
    expect(parseWeights('hitabc_crit_3_zzz2')).toBeUndefined()
  })
})

describe('rating details', () => {
  const ratings = { hitMelee: 10, hitRanged: 10, hitSpell: 8, critMelee: 14, critSpell: 14, hasteMelee: 7.6923, hasteSpell: 10, expertise: 2.5, defense: 1.5 }
  const totals = (other: Record<string, number>) =>
    ({ primary: {}, health: 0, mana: 0, armor: 0, resistances: {}, other, fromConsumables: {}, bonus: {}, bonusParts: {}, unheld: [], weaponDps: 0 }) as unknown as StatTotals
  const line = (id: string) => STAT_GROUPS.flatMap((g) => g.lines).find((l) => l.id === id)!

  it('shows melee hit against the boss cap for everyone, and spell hit in its own line', () => {
    const t = totals({ hitRating: 45, hitSpellRating: 0 })
    expect(line('hit').detail!(t, { ratings, caster: false })).toMatchObject({ text: '4.5 / 9%', capped: false })
    expect(line('hit').detail!(t, { ratings, caster: true })).toMatchObject({ text: '4.5 / 9%' })
    expect(line('hit').detail!(totals({ hitRating: 90 }), { ratings, caster: false })?.capped).toBe(true)
    expect(line('hit').detail!(t, { ratings, caster: false, dualWield: true })?.title).toContain('need 28.00% to never miss a raid boss')
    expect(line('hit').detail!(t, { ratings, caster: false })?.title).not.toContain('Dual wielding')
    // Two decimals, like the game's sheet (45 / 8 = 5.625).
    expect(line('spellHit').detail!(t, { ratings, caster: false })).toMatchObject({ text: '5.63 / 17%', capped: false })
    expect(line('spellHit').detail!(totals({ hitRating: 136 }), { ratings, caster: true })?.capped).toBe(true)
    expect(line('spellHit').detail!(totals({}), { ratings, caster: true })).toMatchObject({ text: '0 / 17%', zero: true })
    expect(line('spellHit').detail!(t, { ratings, caster: false })?.title).toContain('4.00% chance to hit is required to never miss a player')
  })

  it('breaks spell hit down by source in its tooltip, then gives the game text', () => {
    const t = {
      ...totals({ hitRating: 8, hitSpellRating: 8 }),
      bonus: { hitSpell: 4 },
      bonusParts: { hitSpell: [{ label: 'Talents', value: 3 }, { label: 'Heroic Presence (racial)', value: 1 }] },
    } as unknown as StatTotals
    const tip = line('spellHit').detail!(t, { ratings, caster: true, level: 60 })!.tip!
    expect(tip.head).toBe('Spell Hit')
    expect(tip.total).toEqual({ label: 'Total', value: '6.00%' })
    expect(tip.rows).toEqual([
      { label: 'Talents', value: '3.00%' },
      { label: 'Racials', value: '1.00%', note: 'Heroic Presence' },
      { label: 'Gear', value: '2.00%', note: '16 rating' },
    ])
    expect(tip.text).toEqual([
      '17.00% chance to hit is required to never miss a raid boss.',
      '4.00% chance to hit is required to never miss a player.',
    ])
    // Sources that give nothing are left out.
    expect(line('spellHit').detail!(totals({}), { ratings, caster: true })!.tip!.rows).toEqual([])
  })

  it("shows a school's spell power on its own line only when something adds to it for that school", () => {
    const t = { ...totals({}), spellPower: 100, schools: { holy: { spellPower: [{ label: 'From Attack Power', value: 40 }] } } } as unknown as StatTotals
    const holy = line('holySpellPower')
    expect(holy.hideWhenEmpty).toBe(true)
    const detail = holy.detail!(t, { ratings, caster: true })!
    expect(detail.text).toBe('140')
    expect(detail.tip!.rows).toEqual([
      { label: 'Spell Power', value: '100' },
      { label: 'From Attack Power', value: '40' },
    ])
    expect(detail.tip!.text).toEqual(['For Holy spells: 40 more than other spells.'])
    expect(line('fireSpellPower').detail!(t, { ratings, caster: true })).toBeUndefined()
  })

  it("gives the game sheet's dodge, before diminishing returns, when it differs", () => {
    const t = { ...totals({}), dodge: 13.3434, parts: { dodge: [{ label: 'Base', value: 13.3434 }] }, sheet: { dodge: 13.3244 } } as unknown as StatTotals
    const tip = line('dodge').detail!(t, { ratings, caster: false })!.tip!
    expect(tip.text?.[1]).toBe(
      'The game’s character sheet shows 13.32%: it adds these up before diminishing returns. 13.34% is the chance the server rolls when you’re hit.',
    )
    const same = { ...t, sheet: { dodge: 13.3412 } } as unknown as StatTotals
    expect(line('dodge').detail!(same, { ratings, caster: false })!.tip!.text).toHaveLength(1)
  })

  it('counts expertise and defense in points toward their caps', () => {
    expect(line('expertise').detail!(totals({ expertiseRating: 65 }), { ratings, caster: false })).toMatchObject({
      text: '26 / 26',
      capped: true,
    })
    expect(line('defense').detail!(totals({ defenseRating: 30 }), { ratings, caster: false })?.text).toBe('320 / 440')
  })

  it('names where talent and racial bonuses come from, and racials waiting for a weapon', () => {
    const t = {
      ...totals({}),
      bonus: { hitMelee: 4, expertise: 3 },
      bonusParts: {
        hitMelee: [
          { label: 'Talents', value: 2 },
          { label: 'Heroic Presence (racial)', value: 1 },
          { label: 'Conditional', value: 1 },
        ],
        expertise: [{ label: 'Mace Specialization (racial)', value: 3 }],
      },
      unheld: [{ label: 'Sword Specialization (racial)', target: 'expertise', value: 3, weapons: (1 << 7) | (1 << 8), slot: 'mainHand' }],
    } as unknown as StatTotals
    expect(line('hit').detail!(t, { ratings, caster: false })?.tip?.rows).toEqual([
      { label: 'Conditional', value: '1.00%' },
      { label: 'Talents', value: '2.00%' },
      { label: 'Racials', value: '1.00%', note: 'Heroic Presence' },
    ])
    expect(line('expertise').detail!(t, { ratings, caster: false })?.tip?.rows).toEqual([
      { label: 'Racials', value: '3', note: 'Mace Specialization' },
      { label: 'Sword Specialization', value: '3', note: 'not counted: needs a sword', zero: true },
    ])
  })

  it("adds talents' armor penetration to the rating's, and names a bonus waiting for its weapon", () => {
    const t = {
      ...totals({}),
      bonus: { armorPenetration: 16 },
      bonusParts: { armorPenetration: [{ label: 'Talents', value: 16 }] },
      unheld: [{ label: 'Sword Training', target: 'hasteMelee', value: 2, weapons: 1 << 7, slot: 'held' }],
    } as unknown as StatTotals
    const armorPen = line('armorPenetration').detail!(t, { ratings, caster: false })
    expect(armorPen?.text).toBe('+16%')
    expect(armorPen?.tip?.rows).toContainEqual({ label: 'Talents', value: '16.00%' })
    expect(line('haste').detail!(t, { ratings, caster: false })?.tip?.rows).toContainEqual(
      expect.objectContaining({ label: 'Sword Training', note: 'not counted: needs a sword', zero: true }),
    )
  })

  it('turns haste into a percentage with the class scalar', () => {
    expect(line('haste').detail!(totals({ hasteRating: 28 }), { ratings, caster: false })?.text).toBe('+3.64%')
    expect(line('haste').detail!(totals({ hasteRating: 28 }), { ratings, caster: true })?.text).toBe('+2.8%')
  })

  it('multiplies haste rating with haste bonuses, as the game does', () => {
    // 100 rating is 10% spell haste; with a 10% buff the cast takes 1 / 1.21 of the time.
    const t = { ...totals({ hasteRating: 100 }), bonus: { hasteSpell: 10 }, bonusParts: { hasteSpell: [{ label: 'Boon of the Hawk', value: 10 }] } }
    const detail = line('haste').detail!(t, { ratings, caster: true })
    expect(detail?.text).toBe('+21%')
    expect(detail?.title).toContain('Each source multiplies the others')
    // One source: nothing to multiply, no note.
    expect(line('haste').detail!(totals({ hasteRating: 100 }), { ratings, caster: true })?.title).not.toContain('multiplies')
  })

  it('splits haste into a table each when only one of melee and spells gets a bonus', () => {
    // A Strength spec sees melee haste first; Boon of the Hawk only hastes spells.
    const t = { ...totals({ hasteRating: 100 }), bonus: { hasteSpell: 14 }, bonusParts: { hasteSpell: [{ label: 'Boon of the Hawk', value: 14 }] } }
    const tip = line('haste').detail!(t, { ratings, caster: false })?.tip
    expect(tip?.total).toEqual({ label: 'Melee and ranged', value: '13.00%' })
    expect(tip?.more).toEqual([
      {
        total: { label: 'Spells', value: '25.40%' },
        rows: [
          { label: 'Boon of the Hawk', value: '14.00%' },
          { label: 'Gear', value: '10.00%', note: '100 rating' },
        ],
      },
    ])
    // A caster sees spells first.
    const cast = line('haste').detail!(t, { ratings, caster: true })?.tip
    expect([cast?.total?.label, cast?.more?.[0]?.total.label]).toEqual(['Spells', 'Melee and ranged'])
    // With no split (a bonus both get, and no rating), one table.
    const both = [{ label: 'Bloodlust', value: 30 }]
    const even = { ...totals({}), bonus: { hasteMelee: 30, hasteSpell: 30 }, bonusParts: { hasteMelee: both, hasteSpell: both } }
    const one = line('haste').detail!(even, { ratings, caster: false })?.tip
    expect(one?.total?.label).toBe('Total')
    expect(one?.more).toBeUndefined()
  })

  it('shows PvE Power toward 495 points, as a percentage', () => {
    expect(line('pvePower').detail!(totals({ pvePower: 184 }), { caster: false })).toMatchObject({ text: '9.2 / 24.75%', capped: false })
    expect(line('pvePower').detail!(totals({ pvePower: 600 }), { caster: false })).toMatchObject({ text: '24.75 / 24.75%', capped: true })
  })

  it('works out spell crit from intellect, crit rating and talents', () => {
    const t = { ...totals({ critRating: 14, critSpellRating: 14 }), primary: { intellect: 300 }, bonus: { critSpell: 1 } } as unknown as StatTotals
    const crit = { spell: { base: 1.5, perPoint: 0.01 } }
    // 1.5 base + 3 from 300 intellect + 2 from 28 rating + 1 from talents.
    expect(line('spellCrit').detail!(t, { ratings, crit, caster: true })?.text).toBe('7.5%')
    // Without the crit tables, the rating and talents still count.
    expect(line('spellCrit').detail!(t, { ratings, caster: true })?.text).toBe('3%')
    expect(line('spellCrit').detail!(totals({}), { caster: true })).toBeUndefined()
  })

  it('splits rating between gear and consumables in its tooltip', () => {
    const t = { ...totals({ critRating: 28 }), fromConsumables: { critRating: 14 } } as unknown as StatTotals
    const tip = line('crit').detail!(t, { ratings, caster: false })?.tip
    expect(tip?.rows).toContainEqual(expect.objectContaining({ label: 'Gear', note: '14 rating' }))
    expect(tip?.rows).toContainEqual(expect.objectContaining({ label: 'Consumables', note: '14 rating' }))
  })

  it("doesn't weigh stats worked out from others", () => {
    expect(cleanWeights({ spellCrit: 2, crit: 1 })).toEqual({ crit: 1 })
  })

  it('shows 0%, dimmed, for a rating the gear has none of', () => {
    expect(line('haste').detail!(totals({}), { ratings, caster: false })).toMatchObject({ text: '0%', zero: true })
    expect(line('pvePower').detail!(totals({}), { caster: false })).toMatchObject({ zero: true })
  })

  it('shows only the rating without the class conversions', () => {
    expect(line('hit').detail!(totals({ hitRating: 45 }), { caster: false })).toBeUndefined()
  })

  it('counts spell power and healing-only gear as bonus healing', () => {
    const t = { ...totals({ spellHealing: 8 }), spellPower: 40, spellHealing: 48, parts: { spellHealing: [{ label: 'Spell Power', value: 40 }, { label: 'Gear', value: 8 }] } }
    const detail = line('spellHealing').detail!(t, { caster: true })
    expect(detail?.text).toBe('48')
    expect(detail?.tip?.rows).toEqual([
      { label: 'Spell Power', value: '40' },
      { label: 'Gear', value: '8' },
    ])
  })
})

describe('stat filter groups', () => {
  it("puts item stats under the character sheet's headings, in its order", () => {
    expect(groupStatKeys(['spirit', 'critRating', 'strength', 'spellHealing', 'hitTakenRating', 'attackPower'])).toEqual([
      { title: 'Attributes', keys: ['strength', 'spirit'] },
      { title: 'Physical', keys: ['attackPower'] },
      { title: 'Spell', keys: ['spellHealing'] },
      { title: 'Ratings', keys: ['critRating'] },
      { title: 'Other', keys: ['hitTakenRating'] },
    ])
  })
})
