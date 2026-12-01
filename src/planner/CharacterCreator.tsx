import { useEffect, useId, useState } from 'react'
import type { ClassInfo, RaceInfo } from '../data/schema.ts'
import { ItemIcon } from '../items/ItemIcon.tsx'

/** The colour classes without one from the client fall back to. */
export const DEFAULT_CLASS_COLOR = '#c8ccd4'

export interface CharacterDraft {
  name: string
  classId: number
  raceId: number
  specId?: number
}

interface Props {
  classes: ClassInfo[]
  races: RaceInfo[]
  /** Values to start from: a character being edited, or a shared build. */
  initial?: Partial<CharacterDraft>
  title: string
  submitLabel: string
  /** False for the first character: the planner needs one, so the dialog can't be dismissed. */
  closable: boolean
  onSubmit: (draft: CharacterDraft) => void
  onCancel?: () => void
}

/**
 * The character creator: a name, then race, class and spec as icon grids, in the game's colours.
 * A modal: the page behind it can't be used until it is done (or cancelled, when allowed).
 */
export function CharacterCreator({ classes, races, initial, title, submitLabel, closable, onSubmit, onCancel }: Props) {
  const titleId = useId()
  const [name, setName] = useState(initial?.name ?? '')
  const [raceId, setRaceId] = useState(initial?.raceId)
  const [classId, setClassId] = useState(initial?.classId)
  const [specId, setSpecId] = useState(initial?.specId)
  const cls = classes.find((c) => c.id === classId)
  const specs = cls?.specs ?? []
  const valid = name.trim() !== '' && raceId !== undefined && cls !== undefined && (specs.length === 0 || specId !== undefined)

  useEffect(() => {
    if (!closable) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel?.()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [closable, onCancel])

  const pickClass = (next: ClassInfo) => {
    setClassId(next.id)
    // Keep the race and spec only if they still fit.
    if (raceId !== undefined && !next.races.includes(raceId)) setRaceId(undefined)
    if (!next.specs?.some((s) => s.id === specId)) setSpecId(next.specs?.length === 1 ? next.specs[0]!.id : undefined)
  }

  return (
    <div className="modal-backdrop">
      <form
        className="modal creator"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) onSubmit({ name: name.trim(), classId: cls.id, raceId, ...(specId !== undefined && { specId }) })
        }}
      >
        <header className="modal-head">
          <h2 id={titleId}>{title}</h2>
          {closable && (
            <button type="button" className="close" aria-label="Cancel" onClick={onCancel}>
              ×
            </button>
          )}
        </header>

        <label className="creator-name">
          <span className="creator-label">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            placeholder="Character name"
            autoFocus
            required
          />
        </label>

        <fieldset className="creator-section">
          <legend className="creator-label">Race</legend>
          <div className="choice-grid choice-races">
            {races.map((r) => {
              const allowed = !cls || cls.races.includes(r.id)
              return (
                <button
                  key={r.id}
                  type="button"
                  className="choice"
                  aria-pressed={raceId === r.id}
                  disabled={!allowed}
                  title={allowed ? r.name : `${r.name} can't be a ${cls?.name}`}
                  onClick={() => setRaceId(r.id)}
                >
                  <ItemIcon icon={r.icon} size="large" />
                  <span className="choice-name">{r.name}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="creator-section">
          <legend className="creator-label">Class</legend>
          <div className="choice-grid choice-classes">
            {classes.map((c) => {
              const color = c.color ?? DEFAULT_CLASS_COLOR
              return (
                <button
                  key={c.id}
                  type="button"
                  className="choice"
                  aria-pressed={classId === c.id}
                  style={{ '--class-color': color } as React.CSSProperties}
                  onClick={() => pickClass(c)}
                >
                  <ItemIcon icon={c.icon} size="large" color={color} />
                  <span className="choice-name class-name">{c.name}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        {cls && specs.length > 0 && (
          <fieldset className="creator-section">
            <legend className="creator-label">Spec</legend>
            <div className="choice-grid choice-specs">
              {specs.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="choice choice-spec"
                  aria-pressed={specId === s.id}
                  style={{ '--class-color': cls.color ?? DEFAULT_CLASS_COLOR } as React.CSSProperties}
                  onClick={() => setSpecId(s.id)}
                >
                  <ItemIcon icon={s.icon} size="large" color={cls.color ?? DEFAULT_CLASS_COLOR} />
                  <span className="choice-text">
                    <span className="choice-name">{s.name}</span>
                    {s.description && <span className="choice-desc">{s.description}</span>}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <footer className="modal-foot">
          {closable && (
            <button type="button" className="button-secondary" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button type="submit" className="button-primary" disabled={!valid}>
            {submitLabel}
          </button>
        </footer>
      </form>
    </div>
  )
}
