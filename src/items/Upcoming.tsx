import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useItemData } from '../data/ItemDataContext.tsx'
import { isPreview } from '../data/preview.ts'
import { phaseLabel } from '../data/phase.ts'
import { Icon } from '../ui/icons.tsx'

/**
 * A cog after a list's filters, opening what the lists may use beyond the live game: for now, the
 * coming phase's gear. The choice is one for all lists. Nothing when the data has no preview.
 */
export function UpcomingMenu() {
  const { preview } = useItemData()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()
  const [position, setPosition] = useState<{ left: number; top: number }>()

  // Under the cog, kept on the screen. It isn't inside the filters, which scroll and cut it off.
  useLayoutEffect(() => {
    if (!open || !button.current || !panel.current) return
    const at = button.current.getBoundingClientRect()
    const box = panel.current.getBoundingClientRect()
    const below = at.bottom + 6
    setPosition({
      left: Math.max(8, Math.min(at.right - box.width, window.innerWidth - box.width - 8)),
      top: below + box.height > window.innerHeight - 8 ? Math.max(8, at.top - 6 - box.height) : below,
    })
    panel.current.querySelector('input')?.focus({ preventScroll: true })
  }, [open])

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
      // Only the menu closes, not the picker or the item panel it's over.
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

  if (!preview) return null
  return (
    <>
      <button
        ref={button}
        type="button"
        className={`upcoming-button${preview.shown ? ' on' : ''}`}
        aria-label={`Upcoming gear: ${preview.shown ? 'on' : 'off'}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        {...(open && { 'aria-controls': id })}
        data-tip={preview.shown ? `Using upcoming: ${preview.name}` : 'Upcoming gear'}
        onClick={() => setOpen(!open)}
      >
        <Icon name="gear" />
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            id={id}
            role="dialog"
            aria-label="Upcoming gear"
            className="upcoming-menu"
            style={position ?? { left: 0, top: 0, visibility: 'hidden' }}
          >
            <label>
              <input type="checkbox" checked={preview.shown} onChange={(e) => preview.setShown(e.target.checked)} />
              Use upcoming: {preview.name}
            </label>
            <p>Adds what comes in Phase {phaseLabel(preview.phase)}. None of it is in the game yet, and it may still change.</p>
          </div>,
          document.body,
        )}
    </>
  )
}

/** Marks an item, enchant or consumable from the coming phase, wherever it shows. */
export function UpcomingTag({ of }: { of: { phase: number } }) {
  const { file } = useItemData()
  return isPreview(of, file) ? <span className="upcoming-tag">Upcoming</span> : null
}

/** The tooltips' line for the coming phase's gear: that it isn't in the game yet, and when it comes. */
export function UpcomingNote({ of }: { of: { phase: number } }) {
  const { file, preview } = useItemData()
  if (!isPreview(of, file)) return null
  return (
    <div className="upcoming-note">
      Upcoming: not in the game yet
      {preview && ` (${preview.name}, Phase ${phaseLabel(preview.phase)})`}
    </div>
  )
}
