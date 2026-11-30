import { createContext, use, useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Item } from '../data/schema.ts'
import { ItemTooltip } from './ItemTooltip.tsx'

/** Gap between the cursor and the tooltip, in pixels. */
const OFFSET = 16
/** Minimum distance from the viewport edge. */
const MARGIN = 8

interface HoverHandlers {
  onMouseEnter: (e: React.MouseEvent) => void
  onMouseMove: (e: React.MouseEvent) => void
  onMouseLeave: () => void
}

interface TooltipApi {
  /** Event handlers that show `item`'s tooltip while the pointer is over the element. */
  bind: (item: Item) => HoverHandlers
  hide: () => void
}

const TooltipContext = createContext<TooltipApi>({
  bind: () => ({ onMouseEnter: () => {}, onMouseMove: () => {}, onMouseLeave: () => {} }),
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

/** Provides hover tooltips to everything below it. Renders the single floating tooltip. */
export function HoverTooltipProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ item: Item; x: number; y: number } | undefined>()
  const box = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()
  const enabled = useMemo(canHover, [])

  const hide = useCallback(() => setState(undefined), [])
  const bind = useCallback(
    (item: Item): HoverHandlers => ({
      onMouseEnter: (e) => enabled && setState({ item, x: e.clientX, y: e.clientY }),
      onMouseMove: (e) => enabled && setState({ item, x: e.clientX, y: e.clientY }),
      onMouseLeave: hide,
    }),
    [enabled, hide],
  )

  // Measure the rendered tooltip, then place it so it stays on screen.
  useLayoutEffect(() => {
    if (!state || !box.current) {
      setPosition(undefined)
      return
    }
    const rect = box.current.getBoundingClientRect()
    setPosition(
      placeTooltip(
        { x: state.x, y: state.y },
        { width: rect.width, height: rect.height },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    )
  }, [state])

  const api = useMemo(() => ({ bind, hide }), [bind, hide])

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
            <ItemTooltip item={state.item} />
          </div>,
          document.body,
        )}
    </TooltipContext>
  )
}

export function useItemTooltip(): TooltipApi {
  return use(TooltipContext)
}
