import { createContext, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Consumable, Enchant, Item } from '../../coac-spellbook/schema/schema.ts'
import { ConsumableTooltip } from './ConsumableTooltip.tsx'
import { EnchantTooltip } from './EnchantTooltip.tsx'
import { ItemTooltip, RefTooltip, type ItemRefInfo } from './ItemTooltip.tsx'

/** Gap between the cursor and the tooltip, in pixels. */
const OFFSET = 16
/** Minimum distance from the viewport edge. */
const MARGIN = 8
/** Gap between an element and a tooltip placed beside it. */
const GAP = 10

interface HoverHandlers {
  onMouseEnter: (e: React.MouseEvent) => void
  onMouseMove: (e: React.MouseEvent) => void
  onMouseLeave: () => void
}

/** What a tooltip shows: a full item, an enchant, a consumable, or an item only known by name and icon (a material). */
type Content = { item: Item; enchant?: Enchant } | { ref: ItemRefInfo } | { enchantOnly: Enchant } | { consumable: Consumable }

/** Which side of the hovered element a tooltip opens on, instead of following the cursor. */
export type TooltipSide = 'left' | 'right' | 'above'

interface TooltipApi {
  /**
   * Event handlers that show `item`'s tooltip while the pointer is over the element: next to the
   * cursor, or on `side` of the element (the planner's gear slots open theirs inward), with the
   * enchant on it.
   */
  bind: (item: Item, side?: TooltipSide, enchant?: Enchant) => HoverHandlers
  /** The same for an enchant on its own: an enchant list's row, a gear slot's enchant button. */
  bindEnchant: (enchant: Enchant, side?: TooltipSide) => HoverHandlers
  /** The same for a consumable's row. */
  bindConsumable: (consumable: Consumable) => HoverHandlers
  /**
   * Handlers for something inside a bound element (a material icon in a row): its own tooltip
   * wins while the pointer is over it, and the row's comes back when it leaves.
   */
  bindRef: (ref: ItemRefInfo) => HoverHandlers
  hide: () => void
}

const noop: HoverHandlers = { onMouseEnter: () => {}, onMouseMove: () => {}, onMouseLeave: () => {} }
const TooltipContext = createContext<TooltipApi>({
  bind: () => noop,
  bindEnchant: () => noop,
  bindConsumable: () => noop,
  bindRef: () => noop,
  hide: () => {},
})

/** Only devices with a real hover (a mouse or trackpad) get hover tooltips. */
const canHover = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches

/**
 * Where to put a box of `size` next to the cursor at (x, y) so it stays on screen: to the right and
 * below by default, flipped to the left near the right edge, and pushed up near the bottom.
 */
export function placeTooltip(
  cursor: { x: number; y: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): { left: number; top: number } {
  let left = cursor.x + OFFSET
  if (left + size.width > viewport.width - MARGIN) left = cursor.x - OFFSET - size.width
  left = Math.max(MARGIN, left)
  let top = cursor.y + OFFSET
  if (top + size.height > viewport.height - MARGIN) top = viewport.height - MARGIN - size.height
  top = Math.max(MARGIN, top)
  return { left, top }
}

/**
 * Where to put a box of `size` on `side` of an element, so it stays on screen: beside it, top
 * edges aligned, or above it, left edges aligned; flipped to the other side when there's no room.
 */
export function placeBeside(
  rect: { left: number; right: number; top: number; bottom: number },
  side: TooltipSide,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): { left: number; top: number } {
  const clamp = (v: number, max: number) => Math.max(MARGIN, Math.min(v, max - MARGIN))
  if (side === 'above') {
    let top = rect.top - GAP - size.height
    if (top < MARGIN) top = rect.bottom + GAP
    return { left: clamp(rect.left, viewport.width - size.width), top: clamp(top, viewport.height - size.height) }
  }
  let left = side === 'right' ? rect.right + GAP : rect.left - GAP - size.width
  if (side === 'right' && left + size.width > viewport.width - MARGIN) left = rect.left - GAP - size.width
  if (side === 'left' && left < MARGIN) left = rect.right + GAP
  return { left: clamp(left, viewport.width - size.width), top: clamp(rect.top, viewport.height - size.height) }
}

/** Provides hover tooltips to everything below it. Renders the single floating tooltip. */
export function HoverTooltipProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<
    { content: Content; x: number; y: number; anchor?: { rect: DOMRect; side: TooltipSide } } | undefined
  >()
  const box = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()
  const enabled = useMemo(canHover, [])

  const hide = useCallback(() => setState(undefined), [])
  const bindContent = useCallback(
    (content: Content, side?: TooltipSide): HoverHandlers => {
      const show = (e: React.MouseEvent) => {
        if (!enabled) return
        const anchor = side && { rect: e.currentTarget.getBoundingClientRect(), side }
        setState({ content, x: e.clientX, y: e.clientY, ...(anchor && { anchor }) })
      }
      return {
        onMouseEnter: show,
        // A tooltip beside its element stays put; one at the cursor follows it.
        onMouseMove: (e) => {
          if (!side) show(e)
        },
        onMouseLeave: hide,
      }
    },
    [enabled, hide],
  )
  const bind = useCallback(
    (item: Item, side?: TooltipSide, enchant?: Enchant) => bindContent({ item, ...(enchant && { enchant }) }, side),
    [bindContent],
  )
  const bindEnchant = useCallback((enchant: Enchant, side?: TooltipSide) => bindContent({ enchantOnly: enchant }, side), [bindContent])
  const bindConsumable = useCallback((consumable: Consumable) => bindContent({ consumable }), [bindContent])
  const bindRef = useCallback(
    (ref: ItemRefInfo): HoverHandlers => {
      const show = (e: React.MouseEvent) => {
        // Mouse moves bubble: stop the row underneath from taking the tooltip back.
        e.stopPropagation()
        if (enabled) setState({ content: { ref }, x: e.clientX, y: e.clientY })
      }
      // Inside a row, the row's own mouse moves bring its tooltip back after this hides.
      return { onMouseEnter: show, onMouseMove: show, onMouseLeave: hide }
    },
    [enabled, hide],
  )

  // A click, a key or a scroll puts the tooltip away. Clicking a row often closes the list it's in,
  // and a row that goes away never gets its mouse leave. One at the cursor comes back on the next move.
  const open = !!state
  useEffect(() => {
    if (!open) return
    const out = (e: MouseEvent) => {
      if (!e.relatedTarget) hide() // left the window
    }
    document.addEventListener('pointerdown', hide, true)
    document.addEventListener('keydown', hide, true)
    document.addEventListener('mouseout', out)
    window.addEventListener('scroll', hide, true)
    return () => {
      document.removeEventListener('pointerdown', hide, true)
      document.removeEventListener('keydown', hide, true)
      document.removeEventListener('mouseout', out)
      window.removeEventListener('scroll', hide, true)
    }
  }, [open, hide])

  // Measure the rendered tooltip, then place it so it stays on screen.
  useLayoutEffect(() => {
    if (!state || !box.current) {
      setPosition(undefined)
      return
    }
    const rect = box.current.getBoundingClientRect()
    const size = { width: rect.width, height: rect.height }
    const viewport = { width: window.innerWidth, height: window.innerHeight }
    setPosition(
      state.anchor
        ? placeBeside(state.anchor.rect, state.anchor.side, size, viewport)
        : placeTooltip({ x: state.x, y: state.y }, size, viewport),
    )
  }, [state])

  const api = useMemo(() => ({ bind, bindEnchant, bindConsumable, bindRef, hide }), [bind, bindEnchant, bindConsumable, bindRef, hide])

  return (
    <TooltipContext value={api}>
      {children}
      {state &&
        createPortal(
          <div
            ref={box}
            className="hover-tooltip"
            role="tooltip"
            style={position ? { left: position.left, top: position.top } : { left: 0, top: 0, visibility: 'hidden' }}
          >
            {'item' in state.content ? (
              <ItemTooltip item={state.content.item} enchant={state.content.enchant} />
            ) : 'enchantOnly' in state.content ? (
              <EnchantTooltip enchant={state.content.enchantOnly} />
            ) : 'consumable' in state.content ? (
              <ConsumableTooltip consumable={state.content.consumable} />
            ) : (
              <RefTooltip info={state.content.ref} />
            )}
          </div>,
          document.body,
        )}
    </TooltipContext>
  )
}

export function useItemTooltip(): TooltipApi {
  return use(TooltipContext)
}
