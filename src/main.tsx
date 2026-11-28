import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './styles/global.css'
import { loadSettings, saveProgressNow } from './lib/storage'
import { useAppStore } from './store/useAppStore'

const initialSettings = loadSettings()
const resolvedTheme =
  initialSettings.theme === 'system'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
    : initialSettings.theme
document.documentElement.dataset.theme = resolvedTheme
document.documentElement.style.colorScheme = resolvedTheme

registerSW({ immediate: true })

const flushProgress = () => {
  void saveProgressNow(useAppStore.getState().progress)
}
window.addEventListener('pagehide', flushProgress)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushProgress()
})

const container = document.getElementById('root')
if (!container) throw new Error('Root element not found')

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
