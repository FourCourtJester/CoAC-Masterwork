import { useEffect, useId, useState } from 'react'
import { CHANGELOG } from '../changelog.ts'
import { ISSUES_URL, SUPPORT_LINKS } from '../data/links.ts'
import { Icon } from '../ui/icons.tsx'

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

/**
 * Two boxes under the left column's slots, each a slot tall, so both sides of the sheet hold
 * eight: what's new (the full changelog a click away), and where to support the planner.
 */
export function SideBoxes() {
  const [open, setOpen] = useState(false)
  const latest = CHANGELOG[0]
  return (
    <>
      <section className="side-box" aria-label="What's new">
        <h3>
          What&apos;s new{latest && <span className="side-box-date"> · {formatDate(latest.date)}</span>}
        </h3>
        <p className="side-box-text">{latest?.headline ?? 'Nothing yet.'}</p>
        <div className="side-box-links">
          <button type="button" className="link-button" onClick={() => setOpen(true)}>
            All changes
          </button>
          <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
            Report a problem
          </a>
        </div>
      </section>
      <section className="side-box" aria-label="Support the planner">
        <h3>Support the planner</h3>
        <div className="side-box-buttons">
          <a className="support-button sponsors" href={SUPPORT_LINKS.sponsors} target="_blank" rel="noopener noreferrer">
            <Icon name="heart" /> Sponsor
          </a>
          <a className="support-button kofi" href={SUPPORT_LINKS.kofi} target="_blank" rel="noopener noreferrer">
            <Icon name="mug" /> Ko-fi
          </a>
        </div>
      </section>
      {open && <ChangelogDialog onClose={() => setOpen(false)} />}
    </>
  )
}

function ChangelogDialog({ onClose }: { onClose: () => void }) {
  const titleId = useId()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal changelog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="modal-head">
          <h2 id={titleId}>What&apos;s new</h2>
          <button type="button" className="close" aria-label="Close" onClick={onClose} autoFocus>
            ×
          </button>
        </header>
        {CHANGELOG.map((entry) => (
          <section key={entry.date + entry.headline} className="changelog-entry">
            <h3>
              {entry.headline} <span className="side-box-date">· {formatDate(entry.date)}</span>
            </h3>
            <ul>
              {entry.changes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
