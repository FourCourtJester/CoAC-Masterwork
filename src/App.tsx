import { createHashRouter, Link, Outlet, RouterProvider, useParams } from 'react-router'
import { ItemBrowser } from './browser/ItemBrowser.tsx'
import { ItemDataProvider, RequireItemData, useItemData, useItemDataState } from './data/ItemDataContext.tsx'
import { HoverTooltipProvider } from './items/HoverTooltip.tsx'
import { ItemDetail } from './items/ItemDetail.tsx'

function Layout() {
  const state = useItemDataState()
  const info = state.status === 'ready' ? state.data.file : undefined
  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="app-title">
          CoA Gear Planner
        </Link>
        {info && (
          <span className="app-data" title={`Data version ${info.dataVersion}`}>
            Phase {info.phase} · server {info.source.serverCommit?.slice(0, 7) ?? info.source.sourceRevision.slice(0, 7)}
          </span>
        )}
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

function ItemPage() {
  const { id } = useParams()
  const { itemsById } = useItemData()
  const item = itemsById.get(Number(id))
  return (
    <div className="item-page">
      <Link to="/">← All items</Link>
      {item ? <ItemDetail item={item} /> : <p className="status">No item with ID {id} in this phase's data.</p>}
    </div>
  )
}

// Hash routing works on GitHub Pages without a server-side fallback for deep links.
const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <ItemBrowser /> },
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
