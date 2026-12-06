import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { TABS } from './tabs'
import TabBar from './TabBar'
import UpdatePrompt from './UpdatePrompt'

// HashRouter: GitHub Pages has no server-side routing, so URLs look like /gym-fuel/#/log.
export default function App() {
  return (
    <HashRouter>
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
        <main className="flex-1 pb-24">
          <Routes>
            {TABS.map(({ path, Component }) => (
              <Route key={path} path={path} element={<Component />} />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <TabBar />
        <UpdatePrompt />
      </div>
    </HashRouter>
  )
}
