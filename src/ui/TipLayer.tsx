import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { placeBeside } from '../items/HoverTooltip.tsx'
import { type RichTip, readRichTip } from './richTip.ts'

/** How long the pointer rests on something before its tip shows, in milliseconds. */
const DELAY = 250

/**
 * The site's own tooltips, in place of the browser's: any element with a `data-tip` shows it while
 * the pointer is over it or it has keyboard focus, above it (below when there's no room). Moving
 * from one to the next while a tip is up shows the next at once. A tip with several lines (`\n`)
 * shows its first line as a heading. An element with a `data-tip-rich` as well shows that
 * instead: a heading, a total with its sources, then the game's text (see RichTip).
 */
export function TipLayer() {
  const [tip, setTip] = useState<{ text: string; rich?: RichTip; rect: DOMRect }>()
  const box = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()

  useEffect(() => {
    let timer: number | undefined
    let current: Element | null = null
    let showing = false
    const show = (el: Element | null, delay: number) => {
      if (el === current) return
      current = el
      window.clearTimeout(timer)
      const text = el?.getAttribute('data-tip')
      if (!el || !text) {
        showing = false
        return setTip(undefined)
      }
      timer = window.setTimeout(() => {
        showing = true
        setTip({ text, rich: readRichTip(el.getAttribute('data-tip-rich')), rect: el.getBoundingClientRect() })
      }, delay)
    }
    const find = (target: EventTarget | null) => (target instanceof Element ? target.closest('[data-tip]') : null)
    const over = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') show(find(e.target), showing ? 0 : DELAY)
    }
    const focus = (e: FocusEvent) => {
      // Only keyboard focus: a click's focus would bring the tip back on what was just clicked.
      if (e.target instanceof Element && e.target.matches(':focus-visible')) show(find(e.target), 0)
    }
    const away = () => show(null, 0)
    const out = (e: MouseEvent) => {
      if (!e.relatedTarget) away() // left the window
    }
    document.addEventListener('pointerover', over)
    document.addEventListener('mouseout', out)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', away)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', away)
    window.addEventListener('scroll', away, true)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('pointerover', over)
      document.removeEventListener('mouseout', out)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', away)
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', away)
      window.removeEventListener('scroll', away, true)
    }
  }, [])

  // Measure the tip, then place it so it stays on screen.
  useLayoutEffect(() => {
    if (!tip || !box.current) return setPosition(undefined)
    const size = box.current.getBoundingClientRect()
    setPosition(placeBeside(tip.rect, 'above', size, { width: window.innerWidth, height: window.innerHeight }))
  }, [tip])

  if (!tip) return null
  const [head, ...rest] = tip.text.split('\n')
  return createPortal(
    <div
      ref={box}
      className={tip.rich ? 'tip tip-rich' : 'tip'}
      role="tooltip"
      style={position ? { left: position.left, top: position.top } : { left: 0, top: 0, visibility: 'hidden' }}
    >
      {tip.rich ? (
        <RichTipBody tip={tip.rich} />
      ) : rest.length ? (
        <>
          <div className="tip-head">{head}</div>
          {rest.map((line, i) => (line ? <div key={i}>{line}</div> : <div key={i} className="tip-gap" />))}
        </>
      ) : (
        head
      )}
    </div>,
    document.body,
  )
}

function RichTipBody({ tip }: { tip: RichTip }) {
  return (
    <>
      <div className="tip-title">{tip.head}</div>
      <TipTable total={tip.total} rows={tip.rows} />
      {tip.more?.map((m) => (
        <div key={m.total.label} className="tip-more">
          <TipTable total={m.total} rows={m.rows} />
        </div>
      ))}
      {!!tip.text?.length && (
        <>
          <hr className="tip-rule" />
          {tip.text.map((line, i) => (line ? <div key={i}>{greenNumbers(line)}</div> : <div key={i} className="tip-gap" />))}
        </>
      )}
    </>
  )
}

/** A figure and the rows it comes from. */
function TipTable({ total, rows }: Pick<RichTip, 'total' | 'rows'>) {
  return (
    <>
      {total && (
        <div className="tip-total">
          <span>{total.label}</span>
          <span className="tip-num">{total.value}</span>
        </div>
      )}
      {rows?.map((r) => (
        <div key={r.label} className={r.zero ? 'tip-source tip-source-zero' : 'tip-source'}>
          <span>
            {r.label}
            {r.note && <span className="tip-note"> {r.note}</span>}
          </span>
          <span className="tip-num">{r.value}</span>
        </div>
      ))}
    </>
  )
}

/** The line with its numbers ("17.00%", "60") picked out. */
function greenNumbers(line: string) {
  return line.split(/(\d+(?:\.\d+)?%?)/).map((part, i) => (i % 2 ? <span key={i} className="tip-num">{part}</span> : part))
}
