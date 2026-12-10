import { lazy, Suspense, useLayoutEffect } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { TABS } from './tabs'
import TabBar from './TabBar'
import UpdatePrompt from './UpdatePrompt'
import DayPage from '../features/history/DayPage'
import RemindersPage from '../features/reminders/RemindersPage'
import SettingsPage from '../features/settings/SettingsPage'
import PushSync from '../push/PushSync'

const ExercisePage = lazy(() => import('../features/gym/ExercisePage'))

// HashRouter: GitHub Pages has no server-side routing, so URLs look like /gym-fuel/#/log.
export default function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
        <main className="flex-1 pb-24">
          <Suspense>
            <Routes>
              {TABS.map(({ path, Component }) => (
                <Route key={path} path={path} element={<Component />} />
              ))}
              <Route path="/history/:date" element={<DayPage />} />
              <Route path="/gym/:id" element={<ExercisePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/settings/reminders" element={<RemindersPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
        <TabBar />
        <UpdatePrompt />
        <PushSync />
      </div>
    </HashRouter>
  )
}

/** New screen → start at the top (the browser keeps the old scroll position otherwise). */
function ScrollToTop() {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}
