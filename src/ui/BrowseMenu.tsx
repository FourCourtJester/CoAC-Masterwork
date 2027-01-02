import { useId } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation } from 'react-router'
import { usePopover } from './usePopover.ts'

/** The lists the top bar leads to, in its order. */
export const LIST_PAGES = [
  { to: '/items', name: 'Items' },
  { to: '/enchants', name: 'Enchants' },
  { to: '/consumables', name: 'Consumables' },
]

/** The top bar's lists in a narrow window, where their links don't fit: one button, named for the list it's on. */
export function BrowseMenu() {
  const { pathname } = useLocation()
  const { open, setOpen, button, panel, style } = usePopover('left')
  const id = useId()
  // An item's own page is under Items.
  const current = LIST_PAGES.find((p) => pathname.startsWith(p.to) || (p.to === '/items' && pathname.startsWith('/item/')))
  return (
    <>
      <button
        ref={button}
        type="button"
        className={`app-nav-browse${current ? ' active' : ''}`}
        aria-expanded={open}
        {...(open && { 'aria-controls': id })}
        onClick={() => setOpen(!open)}
      >
        {current?.name ?? 'Browse'} <span aria-hidden="true">▾</span>
      </button>
      {open &&
        createPortal(
          <div ref={panel} id={id} className="upcoming-menu browse-menu" style={style}>
            {LIST_PAGES.map((p) => (
              <NavLink key={p.to} to={p.to} onClick={() => setOpen(false)}>
                {p.name}
              </NavLink>
            ))}
          </div>,
          document.body,
        )}
    </>
  )
}
