/**
 * A tooltip with structure: a heading, a total with its sources under it, then (after a rule) the
 * game's own wording. Elements carry one as JSON in `data-tip-rich`, beside a plain `data-tip`.
 */
export interface RichTip {
  head: string
  /** The figure the stat comes to, first under the heading. */
  total?: { label: string; value: string }
  /** Where the total comes from, a row each. */
  rows?: { label: string; value: string; note?: string; zero?: boolean }[]
  /** After a rule: the game's text. An empty string is a gap. */
  text?: string[]
}

/** The same tip as plain lines, for `data-tip`: the heading first. */
export function richTipText(tip: RichTip): string {
  return [
    tip.head,
    ...(tip.total ? [`${tip.total.label}: ${tip.total.value}`] : []),
    ...(tip.rows ?? []).map((r) => `${r.label}: ${r.value}${r.note ? ` (${r.note})` : ''}`),
    ...(tip.text?.length ? ['', ...tip.text] : []),
  ].join('\n')
}

/** A tip read back from `data-tip-rich`; undefined when it isn't one. */
export function readRichTip(json: string | null | undefined): RichTip | undefined {
  if (!json) return undefined
  try {
    const tip = JSON.parse(json) as RichTip
    return typeof tip?.head === 'string' ? tip : undefined
  } catch {
    return undefined
  }
}
