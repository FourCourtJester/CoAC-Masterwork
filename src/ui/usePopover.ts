import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/**
 * A small panel under the button that opens it, kept on the screen: `align` lines up their right or
 * left edges. It closes on Escape, a resize, and a press, focus or scroll elsewhere. Render the
 * panel in a portal, so nothing that scrolls cuts it off.
 */
export function usePopover(align: 'left' | 'right') {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()

  useLayoutEffect(() => {
    if (!open || !button.current || !panel.current) return
    const at = button.current.getBoundingClientRect()
    const box = panel.current.getBoundingClientRect()
    const below = at.bottom + 6
    const left = align === 'right' ? at.right - box.width : at.left
    setPosition({
      left: Math.max(8, Math.min(left, window.innerWidth - box.width - 8)),
      top: below + box.height > window.innerHeight - 8 ? Math.max(8, at.top - 6 - box.height) : below,
    })
    panel.current.querySelector<HTMLElement>('input, a')?.focus({ preventScroll: true })
  }, [open, align])

  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    const away = (e: Event) => {
      const target = e.target
      if (target instanceof Node && (panel.current?.contains(target) || button.current?.contains(target))) return
      close()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Only the panel closes, not the picker or the item panel it's over.
      e.stopPropagation()
      close()
      button.current?.focus()
    }
    window.addEventListener('keydown', key, true)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', away, true)
    document.addEventListener('pointerdown', away, true)
    document.addEventListener('focusin', away)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', away, true)
      document.removeEventListener('pointerdown', away, true)
      document.removeEventListener('focusin', away)
    }
  }, [open])

  return { open, setOpen, button, panel, style: position ?? ({ left: 0, top: 0, visibility: 'hidden' } as const) }
}
