import { createContext } from 'react'

/** What the character wears, for item tooltips: how many of each set, and which items. */
export interface WornSets {
  /** Worn items of each set, by set ID; two of one ring count twice. */
  counts: Map<number, number>
  /**
   * The worn items' names. A set lists its plain pieces, while the character may wear an upgraded
   * one (a Worldforged rank, a crafted upgrade) under another ID with the same name.
   */
  names: Set<string>
}

/**
 * The character's worn gear where there is one (the planner): an item's tooltip shows how many of
 * its set are worn, which pieces, and which bonuses are on. Elsewhere it shows none worn.
 */
export const WornSetsContext = createContext<WornSets | undefined>(undefined)
