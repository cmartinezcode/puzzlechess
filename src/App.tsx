import { lazy, Suspense, useEffect } from 'react'
import { Shell } from './components/Shell'
import { Logo } from './components/Logo'
import { Icon } from './components/Icon'
import { Onboarding } from './pages/Onboarding'
import { HomePage } from './pages/HomePage'
import { useAppStore } from './store/useAppStore'
import { routeKey, useRoute } from './lib/router'
import type { Route } from './lib/router'

// El entrenamiento arrastra Chessground y chess.js. Cargarlo bajo demanda deja
// el arranque de Inicio mucho más ligero.
const TrainPage = lazy(() =>
  import('./pages/TrainPage').then((module) => ({ default: module.TrainPage })),
)
const ThemesPage = lazy(() =>
  import('./pages/ThemesPage').then((module) => ({ default: module.ThemesPage })),
)
const StatsPage = lazy(() =>
  import('./pages/StatsPage').then((module) => ({ default: module.StatsPage })),
)
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })),
)

function Splash() {
  return (
    <div className="splash">
      <Logo />
      <span className="spinner" />
      <p className="muted">Cargando tus puzzles…</p>
    </div>
  )
}

function PageLoading() {
  return (
    <div className="route-loading">
      <span className="spinner" />
      <p className="muted">Cargando…</p>
    </div>
  )
}

function DataError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div className="splash splash--error">
      <Logo />
      <span className="empty-icon">
        <Icon name="alert" size={28} />
      </span>
      <h1>No se pudieron cargar los puzzles</h1>
      <p className="muted">{message}</p>
      <p className="muted small">
        Si es la primera visita, necesitas conexión para descargar la biblioteca. Después
        funcionará offline.
      </p>
      <button type="button" className="btn btn-primary" onClick={onRetry}>
        <Icon name="refresh" size={18} />
        Reintentar
      </button>
    </div>
  )
}

function renderPage(route: Route) {
  switch (route.page) {
    case 'home':
      return <HomePage />
    case 'train':
      return <TrainPage mode="train" />
    case 'theme':
      return <TrainPage mode="theme" theme={route.theme} />
    case 'daily':
      return <TrainPage mode="daily" />
    case 'review':
      return <TrainPage mode="review" />
    case 'rush':
      return <TrainPage mode="rush" rushMinutes={route.minutes ?? 3} />
    case 'streak':
      return <TrainPage mode="streak" />
    case 'themes':
      return <ThemesPage />
    case 'stats':
      return <StatsPage />
    case 'settings':
      return <SettingsPage />
    default:
      return <HomePage />
  }
}

export default function App() {
  const route = useRoute()
  const hydrated = useAppStore((state) => state.hydrated)
  const progress = useAppStore((state) => state.progress)
  const settings = useAppStore((state) => state.settings)
  const index = useAppStore((state) => state.index)
  const dataError = useAppStore((state) => state.dataError)
  const init = useAppStore((state) => state.init)
  const retryData = useAppStore((state) => state.retryData)

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const resolved =
        settings.theme === 'system' ? (media.matches ? 'dark' : 'light') : settings.theme
      root.dataset.theme = resolved
      root.style.colorScheme = resolved
      const meta = document.querySelector('meta[name="theme-color"]')
      meta?.setAttribute('content', resolved === 'dark' ? '#101418' : '#f3f6f8')
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [settings.theme])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [routeKey(route)])

  useEffect(() => {
    if (!hydrated || !progress.onboarded) return
    const prefetchTrain = () => {
      void import('./pages/TrainPage')
    }
    let idleId: number | undefined
    let timeoutId: number | undefined
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(prefetchTrain, { timeout: 2500 })
    } else {
      timeoutId = window.setTimeout(prefetchTrain, 1500)
    }
    return () => {
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId)
      }
      if (timeoutId !== undefined) window.clearTimeout(timeoutId)
    }
  }, [hydrated, progress.onboarded])

  if (!hydrated) return <Splash />
  if (dataError && !index) {
    return <DataError message={dataError} onRetry={() => void retryData()} />
  }
  if (!progress.onboarded) return <Onboarding />

  return (
    <Shell route={route}>
      <Suspense fallback={<PageLoading />}>
        <div key={routeKey(route)} className="route-view">
          {renderPage(route)}
        </div>
      </Suspense>
    </Shell>
  )
}
