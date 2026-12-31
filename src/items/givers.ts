/**
 * Who hands out a container that isn't looted or bought: the data's source names the container, not
 * the creature whose script gives it. Keyed by the container's item ID.
 */
import type { ItemSource } from '../../coac-spellbook/schema/schema.ts'

export interface Giver {
  name: string
  /** The zone the giver is in, which says more than the source's continent. */
  zone: string
  /**
   * A pool the server picks one item from to suit the player's class and spec: the data splits the
   * pool's chance evenly over its items, which isn't the chance of any one of them. Recognised by
   * a chance below `under`.
   */
  pool?: { under: number; note: string }
}

const GIVERS: Record<number, Giver> = {
  // Greench's Returned Present.
  9426001: {
    name: 'The Abominable Greench',
    zone: 'Winterspring',
    pool: { under: 1, note: '20% chance of an epic like this one, picked to suit your class and spec' },
  },
}

/** Who gives the container this source is, if it's one a script hands out. */
export function giverOf(source: ItemSource): Giver | undefined {
  return source.type === 'container' && source.id !== undefined ? GIVERS[source.id] : undefined
}

/** What to say instead of the source's chance, when that's only a share of a pool. */
export function poolNote(source: ItemSource): string | undefined {
  const pool = giverOf(source)?.pool
  return pool && source.chance !== undefined && source.chance < pool.under ? pool.note : undefined
}
