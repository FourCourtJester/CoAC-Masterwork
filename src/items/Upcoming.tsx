import { useId } from 'react'
import { createPortal } from 'react-dom'
import { useItemData } from '../data/ItemDataContext.tsx'
import { isPreview } from '../data/preview.ts'
import { phaseLabel } from '../data/phase.ts'
import { Icon } from '../ui/icons.tsx'
import { usePopover } from '../ui/usePopover.ts'

/**
 * A cog after a list's filters, opening what the lists may use beyond the live game: for now, the
 * coming phase's gear. The choice is one for all lists. Nothing when the data has no preview.
 */
export function UpcomingMenu() {
  const { preview } = useItemData()
  const { open, setOpen, button, panel, style } = usePopover('right')
  const id = useId()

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
            style={style}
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
