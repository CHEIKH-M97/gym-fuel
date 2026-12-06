import type { ComponentType } from 'react'
import { BarChart3, Home, Plus, Settings, Sparkles, type LucideIcon } from 'lucide-react'
import TodayPage from '../features/today/TodayPage'
import LogPage from '../features/log/LogPage'
import HistoryPage from '../features/history/HistoryPage'
import CoachPage from '../features/coach/CoachPage'
import SettingsPage from '../features/settings/SettingsPage'

export interface Tab {
  path: string
  label: string
  icon: LucideIcon
  Component: ComponentType
}

// The bottom tab bar is generated from this list.
// v2: add `{ path: '/gym', label: 'Gym', icon: Dumbbell, Component: GymPage }`.
export const TABS: Tab[] = [
  { path: '/', label: 'Today', icon: Home, Component: TodayPage },
  { path: '/log', label: 'Log', icon: Plus, Component: LogPage },
  { path: '/history', label: 'History', icon: BarChart3, Component: HistoryPage },
  { path: '/coach', label: 'Coach', icon: Sparkles, Component: CoachPage },
  { path: '/settings', label: 'Settings', icon: Settings, Component: SettingsPage },
]
