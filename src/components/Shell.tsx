import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icon'
import type { IconName } from './Icon'
import { Logo } from './Logo'
import { useAppStore } from '../store/useAppStore'
import { nextReviewCount } from '../lib/srs'
import { ratingLevel } from '../lib/rating'
import type { Route } from '../lib/router'

const NAV: { href: string; page: string; label: string; icon: IconName }[] = [
  { href: '#/', page: 'home', label: 'Inicio', icon: 'home' },
  { href: '#/train', page: 'train', label: 'Entrenar', icon: 'play' },
  { href: '#/themes', page: 'themes', label: 'Temas', icon: 'grid' },
  { href: '#/stats', page: 'stats', label: 'Progreso', icon: 'chart' },
  { href: '#/settings', page: 'settings', label: 'Ajustes', icon: 'settings' },
]

function isActive(route: Route, page: string): boolean {
  if (page === 'home') return route.page === 'home'
  if (page === 'train') {
    return ['train', 'theme', 'daily', 'review', 'rush', 'streak'].includes(route.page)
  }
  return route.page === page
}

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

export function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const progress = useAppStore((state) => state.progress)
  const level = ratingLevel(progress.rating)
  const due = nextReviewCount(progress)
  const online = useOnlineStatus()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <a href="#/" className="logo-link" aria-label="PuzzleChess, inicio">
            <Logo />
          </a>
          <nav className="nav" aria-label="Navegación principal">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`nav-link${isActive(route, item.page) ? ' is-active' : ''}`}
                aria-current={isActive(route, item.page) ? 'page' : undefined}
              >
                <Icon name={item.icon} size={19} />
                {item.label}
                {item.page === 'train' && due > 0 && (
                  <span className="nav-badge">{due}</span>
                )}
              </a>
            ))}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <a className="side-rating" href="#/stats">
            <span className="eyebrow">Tu rating</span>
            <strong>{progress.rating}</strong>
            <span className="side-level" style={{ color: level.color }}>
              {level.label}
            </span>
            <div className="side-rating-bar">
              <span style={{ width: `${Math.min(100, (progress.rating / 2400) * 100)}%` }} />
            </div>
            <div className="side-rating-foot">
              <span>
                <Icon name="flame" size={14} /> {progress.streak}
              </span>
              <span>
                <Icon name="trophy" size={14} /> {progress.bestStreak}
              </span>
            </div>
          </a>

          <a className="side-review" href="#/review">
            <Icon name="refresh" size={16} />
            Repaso espaciado
            <strong>{due}</strong>
          </a>

          <p className="sidebar-note">
            <span className={`online-dot${online ? '' : ' is-offline'}`} />
            {online ? 'Datos de Lichess · CC0' : 'Modo offline'}
            <br />
            PuzzleChess v0.1.0
          </p>
        </div>
      </aside>

      <div className="app-main">
        <header className="mobile-header">
          <a href="#/" className="logo-link" aria-label="PuzzleChess, inicio">
            <Logo />
          </a>
          <div className="mobile-actions">
            <span className={`online-dot${online ? '' : ' is-offline'}`} title={online ? 'En línea' : 'Sin conexión'} />
            <a className="rating-chip" href="#/stats" aria-label={`Rating ${progress.rating}`}>
              <span className="rating-chip__value">{progress.rating}</span>
              <span className="rating-chip__label">{level.label}</span>
            </a>
            <a className="streak-chip" href="#/stats" aria-label={`Racha ${progress.streak}`}>
              <Icon name="flame" size={16} />
              <span>{progress.streak}</span>
            </a>
          </div>
        </header>

        <main className="app-content">{children}</main>

        <nav className="bottom-nav" aria-label="Navegación">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`bottom-link${isActive(route, item.page) ? ' is-active' : ''}`}
              aria-current={isActive(route, item.page) ? 'page' : undefined}
            >
              <Icon name={item.icon} size={21} />
              {item.label}
              {item.page === 'train' && due > 0 && (
                <span className="nav-badge">{due}</span>
              )}
            </a>
          ))}
        </nav>
      </div>
    </div>
  )
}
