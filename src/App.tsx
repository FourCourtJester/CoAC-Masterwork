import { createHashRouter, Link, NavLink, Outlet, RouterProvider, useParams } from 'react-router'
import { ItemBrowser } from './browser/ItemBrowser.tsx'
import { ItemDataProvider, RequireItemData, useItemData, useItemDataState } from './data/ItemDataContext.tsx'
import { HoverTooltipProvider } from './items/HoverTooltip.tsx'
import { ItemDetail } from './items/ItemDetail.tsx'
import { Planner } from './planner/Planner.tsx'

function Layout() {
  const state = useItemDataState()
  const info = state.status === 'ready' ? state.data.file : undefined
  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="app-title">
          CoA Gear Planner
        </Link>
        <nav className="app-nav" aria-label="Pages">
          <NavLink to="/" end>
            Planner
          </NavLink>
          <NavLink to="/items">Items</NavLink>
        </nav>
        <div className="app-header-end">
          {info && (
            <span className="app-data" title={`Data version ${info.dataVersion}`}>
              Phase {info.phase} · server {info.source.serverCommit?.slice(0, 7) ?? info.source.sourceRevision.slice(0, 7)}
            </span>
          )}
          <a
            className="app-github"
            href="https://github.com/FourCourtJester/CoA-BiS"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Source code on GitHub"
            title="Source code on GitHub"
          >
            <GitHubMark />
          </a>
        </div>
      </header>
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

/** GitHub's mark (from GitHub's Octicons, MIT). */
function GitHubMark() {
  return (
    <svg viewBox="0 0 16 16" width="22" height="22" aria-hidden="true" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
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
