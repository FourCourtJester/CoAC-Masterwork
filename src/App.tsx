import { createHashRouter, Link, NavLink, Outlet, RouterProvider, useParams } from 'react-router'
import { EnchantBrowser } from './browser/EnchantBrowser.tsx'
import { ItemBrowser } from './browser/ItemBrowser.tsx'
import { ItemDataProvider, RequireItemData, useItemData, useItemDataState } from './data/ItemDataContext.tsx'
import { HoverTooltipProvider } from './items/HoverTooltip.tsx'
import { ItemDetail } from './items/ItemDetail.tsx'
import { Planner } from './planner/Planner.tsx'
import { phaseLabel } from './data/phase.ts'
import { ADDON_URL, COAC_CREST, COAC_DOMAIN, COAC_SITE, HOURGLASS_LIVE, HOURGLASS_URL, REPO_URL } from './data/links.ts'
import { useState } from 'react'
import { HelpDialog } from './ui/HelpDialog.tsx'
import { Icon } from './ui/icons.tsx'
import { TipLayer } from './ui/TipLayer.tsx'

function Layout() {
  const state = useItemDataState()
  const info = state.status === 'ready' ? state.data.file : undefined
  const [help, setHelp] = useState(false)
  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="app-title">
          <img className="app-logo" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" />
          <span>
            Masterwork<span className="app-title-rest"> Gear Planner</span>
          </span>
        </Link>
        <nav className="app-nav" aria-label="Pages">
          <NavLink to="/" end>
            Planner
          </NavLink>
          <NavLink to="/items">Items</NavLink>
          <NavLink to="/enchants">Enchants</NavLink>
          {HOURGLASS_LIVE ? (
            <a
              className="app-nav-external"
              href={HOURGLASS_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-tip={'CoA Hourglass Raid Sim\nA raid simulator for Conquest of AzerothCore, in a new tab. Paste a share link from here to sim your build.'}
            >
              Hourglass <Icon name="external" size={12} />
            </a>
          ) : (
            // Not a link yet: the raid sim is nearly ready. Focusable so its tip shows by keyboard too.
            <span
              className="app-nav-soon"
              role="link"
              aria-disabled="true"
              tabIndex={0}
              data-tip={'CoA Hourglass Raid Sim\nComing soon: a raid simulator for Conquest of AzerothCore, which will sim your builds from here.'}
            >
              Hourglass <span className="app-nav-badge">Soon</span>
            </span>
          )}
          <a
            className="app-nav-external"
            href={ADDON_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-tip={'Masterwork add-on\nA game add-on that copies your character as a planner link: type /mw copy in the game. Download it from GitHub, in a new tab.'}
          >
            Add-on <Icon name="external" size={12} />
          </a>
        </nav>
        <div className="app-header-end">
          {info && (
            <span
              className="app-data"
              data-tip={[
                info.release
                  ? `Data ${info.release}\nServer ${info.source.serverTag} (${info.source.serverCommit?.slice(0, 7)})`
                  : `Server ${info.source.serverCommit?.slice(0, 7) ?? info.source.sourceRevision.slice(0, 7)}`,
                `Data version ${info.dataVersion}`,
                `Server release stage ${info.phase}`,
              ].join('\n')}
            >
              Phase {phaseLabel(info.phase)}
            </span>
          )}
          <button type="button" className="app-help" aria-label="How to use the planner" data-tip="How to use the planner" onClick={() => setHelp(true)}>
            <Icon name="question" size={20} />
          </button>
          <a
            className="app-site"
            href={COAC_SITE}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Conquest of AzerothCore's site, ${COAC_DOMAIN}`}
            data-tip={`Conquest of AzerothCore (${COAC_DOMAIN})`}
          >
            <img className="app-crest" src={COAC_CREST} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />
          </a>
          <a
            className="app-github"
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Source code on GitHub"
            data-tip="Source code on GitHub"
          >
            <Icon name="github" size={22} />
          </a>
        </div>
      </header>
      {help && <HelpDialog onClose={() => setHelp(false)} />}
      <TipLayer />
      <main className="app-main">
        <RequireItemData>
          <HoverTooltipProvider>
            <Outlet />
          </HoverTooltipProvider>
        </RequireItemData>
      </main>
    </div>
  )
}

function ItemPage() {
  const { id } = useParams()
  const { itemsById } = useItemData()
  const item = itemsById.get(Number(id))
  return (
    <div className="item-page">
      <Link to="/items">← All items</Link>
      {item ? <ItemDetail item={item} /> : <p className="status">No item with ID {id} in this phase's data.</p>}
    </div>
  )
}

// Hash routing works on GitHub Pages without a server-side fallback for deep links.
const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Planner /> },
      { path: '/items', element: <ItemBrowser /> },
      { path: '/enchants', element: <EnchantBrowser /> },
      { path: '/item/:id', element: <ItemPage /> },
    ],
  },
])

export function App() {
  return (
    <ItemDataProvider>
      <RouterProvider router={router} />
    </ItemDataProvider>
  )
}
