import { useEffect, useId, useState, type ReactNode } from 'react'
import type { ClassInfo, RaceInfo } from '../../coac-spellbook/schema/schema.ts'
import { ItemIcon } from '../items/ItemIcon.tsx'
import { DESCRIPTION_MAX } from './build.ts'

/** The colour classes without one from the client fall back to. */
export const DEFAULT_CLASS_COLOR = '#c8ccd4'

/**
 * A class colour for text on the dark page: the colour itself when it reads well, else mixed with
 * white until it does (Barbarian's dark red). Frames and borders keep the exact colour.
 */
export function readableColor(hex: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) return hex
  const rgb = m.slice(1).map((h) => parseInt(h, 16))
  const lum = (c: number[]) => {
    const [r, g, b] = c.map((v) => {
      const s = v / 255
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  // At least about 4.5:1 against the page (#0f1115).
  const target = 0.21
  let mixed = rgb
  for (let t = 0; lum(mixed) < target && t <= 1; t += 0.05) mixed = rgb.map((v) => Math.round(v + (255 - v) * t))
  return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

/** Alliance races; the rest are Horde. */
const ALLIANCE = new Set([1, 3, 4, 7, 11])

type RaceSort = 'name' | 'faction'

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name)

export interface CharacterDraft {
  name: string
  /** Empty when the player gives none. */
  description?: string
  classId: number
  raceId: number
  specId?: number
}

/** A step after the character's own (name, race, class, spec), as in the add-on's import. */
export interface CreatorStep {
  label: string
  content: (draft: CharacterDraft) => ReactNode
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
  /** A second way out of the dialog beside the submit button, such as updating a saved character. */
  altAction?: { label: string; tip?: string; onClick: () => void }
  /** More steps after the character's: the dialog becomes a wizard, saving from the last. */
  steps?: CreatorStep[]
  /** Called with the character as it leaves the first step for the next. */
  onLeaveCharacter?: (draft: CharacterDraft) => void
  /** A line under the title on the character's step, such as where the character came from. */
  hint?: ReactNode
}

/**
 * The character creator: a name and an optional description, then race, class and spec as icon
 * grids, in the game's colours.
 * A modal: the page behind it can't be used until it is done (or cancelled, when allowed).
 */
export function CharacterCreator({
  classes,
  races,
  initial,
  title,
  submitLabel,
  closable,
  onSubmit,
  onCancel,
  altAction,
  steps = [],
  onLeaveCharacter,
  hint,
}: Props) {
  const titleId = useId()
  const [step, setStep] = useState(0)
  const last = steps.length
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [raceId, setRaceId] = useState(initial?.raceId)
  const [classId, setClassId] = useState(initial?.classId)
  const [specId, setSpecId] = useState(initial?.specId)
  const [raceSort, setRaceSort] = useState<RaceSort>('name')
  const sortedClasses = [...classes].sort(byName)
  const sortedRaces =
    raceSort === 'name'
      ? [...races].sort(byName)
      : [...races].sort((a, b) => Number(!ALLIANCE.has(a.id)) - Number(!ALLIANCE.has(b.id)) || byName(a, b))
  const cls = classes.find((c) => c.id === classId)
  const specs = cls?.specs ?? []
  const valid = name.trim() !== '' && raceId !== undefined && cls !== undefined && (specs.length === 0 || specId !== undefined)

  useEffect(() => {
    if (!closable) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel?.()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [closable, onCancel])

  const draft = (): CharacterDraft | undefined =>
    valid
      ? {
          name: name.trim(),
          ...(description.trim() && { description: description.trim() }),
          classId: cls.id,
          raceId,
          ...(specId !== undefined && { specId }),
        }
      : undefined
  const current = draft()

  const pickClass = (next: ClassInfo) => {
    setClassId(next.id)
    // Keep the race and spec only if they still fit.
    if (raceId !== undefined && !next.races.includes(raceId)) setRaceId(undefined)
    if (!next.specs?.some((s) => s.id === specId)) setSpecId(next.specs?.length === 1 ? next.specs[0]!.id : undefined)
  }

  return (
    <div className="modal-backdrop">
      <form
        className={`modal creator${steps.length ? ' creator-wizard' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={(e) => {
          e.preventDefault()
          if (!current) return
          // Enter, or the button, goes on to the next step until the last.
          if (step < last) {
            if (step === 0) onLeaveCharacter?.(current)
            setStep(step + 1)
          } else onSubmit(current)
        }}
      >
        <header className="modal-head">
          <h2 id={titleId}>{title}</h2>
          {steps.length > 0 && (
            <ol className="creator-steps" aria-label="Steps">
              {['Character', ...steps.map((s) => s.label)].map((label, i) => (
                <li key={label} className={i === step ? 'current' : i < step ? 'done' : undefined} aria-current={i === step ? 'step' : undefined}>
                  <span className="creator-step-number">{i + 1}</span>
                  {label}
                </li>
              ))}
            </ol>
          )}
          {closable && (
            <button type="button" className="close" aria-label="Cancel" onClick={onCancel}>
              ×
            </button>
          )}
        </header>

        {step > 0 && current ? (
          steps[step - 1]!.content(current)
        ) : (
          <>
            {hint && <p className="creator-hint">{hint}</p>}
            <label className="creator-name">
              <span className="creator-label">Name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Character name"
                autoFocus
                required
              />
            </label>

            <label className="creator-name creator-description">
              <span className="creator-label">Description</span>
              <input
                value={description}
                maxLength={DESCRIPTION_MAX}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional: tells versions apart, like “ZG set” or “More hit”"
              />
            </label>

            <fieldset className="creator-section">
              <div className="creator-section-head">
                <legend className="creator-label">Race</legend>
                <div className="segmented" role="group" aria-label="Sort races">
                  {(['name', 'faction'] as const).map((s) => (
                    <button key={s} type="button" aria-pressed={raceSort === s} onClick={() => setRaceSort(s)}>
                      {s === 'name' ? 'A–Z' : 'Faction'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="choice-grid choice-races">
                {sortedRaces.map((r) => {
                  const allowed = !cls || cls.races.includes(r.id)
                  // In faction order, Alliance tiles are tinted blue and Horde red.
                  const faction = raceSort === 'faction' ? (ALLIANCE.has(r.id) ? ' faction-alliance' : ' faction-horde') : ''
                  return (
                    <button
                      key={r.id}
                      type="button"
                      className={`choice${faction}`}
                      aria-pressed={raceId === r.id}
                      disabled={!allowed}
                      data-tip={allowed ? r.name : `${r.name} can't be a ${cls?.name}`}
                      onClick={() => setRaceId(r.id)}
                    >
                      <ItemIcon icon={r.icon} size="medium" />
                      <span className="choice-name">{r.name}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <fieldset className="creator-section">
              <legend className="creator-label">Class</legend>
              <div className="choice-grid choice-classes">
                {sortedClasses.map((c) => {
                  const color = c.color ?? DEFAULT_CLASS_COLOR
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className="choice"
                      aria-pressed={classId === c.id}
                      style={{ '--class-color': color, '--class-text': readableColor(color) } as React.CSSProperties}
                      onClick={() => pickClass(c)}
                    >
                      <ItemIcon icon={c.icon} size="medium" color={color} />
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
                      style={
                        {
                          '--class-color': cls.color ?? DEFAULT_CLASS_COLOR,
                          '--class-text': readableColor(cls.color ?? DEFAULT_CLASS_COLOR),
                        } as React.CSSProperties
                      }
                      onClick={() => setSpecId(s.id)}
                    >
                      <ItemIcon icon={s.icon} size="medium" color={cls.color ?? DEFAULT_CLASS_COLOR} />
                      <span className="choice-text">
                        <span className="choice-name">{s.name}</span>
                        {s.description && <span className="choice-desc">{s.description}</span>}
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
          </>
        )}

        <footer className="modal-foot">
          {closable && (
            <button type="button" className="button-secondary" onClick={onCancel}>
              Cancel
            </button>
          )}
          {altAction && (
            <button type="button" className="button-secondary" data-tip={altAction.tip} onClick={altAction.onClick}>
              {altAction.label}
            </button>
          )}
          {step > 0 && (
            <button type="button" className="button-secondary" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
          <button type="submit" className="button-primary" disabled={!valid}>
            {step < last ? 'Next' : submitLabel}
          </button>
        </footer>
      </form>
    </div>
  )
}
