import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './styles/global.css'
import { initInstallPrompt } from './lib/installPrompt'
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

initInstallPrompt()

function whenIdle(callback: () => void): void {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(callback, { timeout: 2500 })
  } else {
    window.setTimeout(callback, 1200)
  }
}

function startServiceWorker(): void {
  registerSW({ immediate: true })
}

// Registrar el service worker después de la carga evita que la descarga de
// la biblioteca compita con el primer puzzle. La precarga completa se mantiene
// para conservar el funcionamiento offline.
if (document.readyState === 'complete') {
  whenIdle(startServiceWorker)
} else {
  window.addEventListener('load', () => whenIdle(startServiceWorker), { once: true })
}

// Chrome concede almacenamiento persistente a las PWA instaladas o usadas con
// frecuencia; pedirlo tras el primer toque reduce el riesgo de que borre la
// biblioteca por falta de espacio.
window.addEventListener(
  'pointerdown',
  () => {
    if (typeof navigator.storage?.persist === 'function') {
      void navigator.storage.persist().catch(() => undefined)
    }
  },
  { once: true },
)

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
