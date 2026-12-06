import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './app/App'
import { db } from './db/schema'

// Open the database early so seed data is written on first launch.
db.open().catch((err) => console.error('Failed to open database', err))

// Ask the browser not to evict our data under storage pressure (best effort on iOS).
navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
