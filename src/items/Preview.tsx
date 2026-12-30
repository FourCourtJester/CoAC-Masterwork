import { useItemData } from '../data/ItemDataContext.tsx'
import { isPreview } from '../data/preview.ts'
import { phaseLabel } from '../data/phase.ts'

/** Turns the coming phase's gear on or off in the lists. Nothing when the data has no preview. */
export function PreviewSwitch() {
  const { preview } = useItemData()
  if (!preview) return null
  const phase = phaseLabel(preview.phase)
  return (
    <label
      className="preview-switch"
      data-tip={`Also list what comes with ${preview.name} (Phase ${phase}).\nNone of it is in the game yet, and it may still change.`}
    >
      <input type="checkbox" role="switch" checked={preview.shown} onChange={(e) => preview.setShown(e.target.checked)} />
      Preview {preview.name}
    </label>
  )
}

/** Marks an item, enchant or consumable from the coming phase, wherever it shows. */
export function PreviewTag({ of }: { of: { phase: number } }) {
  const { file } = useItemData()
  return isPreview(of, file) ? <span className="preview-tag">Preview</span> : null
}

/** The tooltips' line for the coming phase's gear: that it isn't in the game yet, and when it comes. */
export function PreviewNote({ of }: { of: { phase: number } }) {
  const { file, preview } = useItemData()
  if (!isPreview(of, file)) return null
  return (
    <div className="preview-note">
      Preview: not in the game yet
      {preview && ` (${preview.name}, Phase ${phaseLabel(preview.phase)})`}
    </div>
  )
}
