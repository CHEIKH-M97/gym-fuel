import { lazy, type ComponentType } from 'react'
import { BarChart3, Dumbbell, Home, Plus, Sparkles, type LucideIcon } from 'lucide-react'
import TodayPage from '../features/today/TodayPage'
import LogPage from '../features/log/LogPage'
import HistoryPage from '../features/history/HistoryPage'
import CoachPage from '../features/coach/CoachPage'

// Loaded when first opened: it brings the whole exercise library with it.
const GymPage = lazy(() => import('../features/gym/GymPage'))

export interface Tab {
  path: string
  label: string
  icon: LucideIcon
  Component: ComponentType
}

// The bottom tab bar is generated from this list. Settings opens from the gear on Today.
export const TABS: Tab[] = [
  { path: '/', label: 'Today', icon: Home, Component: TodayPage },
  { path: '/log', label: 'Log', icon: Plus, Component: LogPage },
  { path: '/history', label: 'History', icon: BarChart3, Component: HistoryPage },
  { path: '/gym', label: 'Gym', icon: Dumbbell, Component: GymPage },
  { path: '/coach', label: 'Coach', icon: Sparkles, Component: CoachPage },
]
