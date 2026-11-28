import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { useAppStore } from '../store/useAppStore'
import { getDailyPuzzle } from '../lib/puzzleSource'
import { nextReviewCount } from '../lib/srs'
import { ratingLevel } from '../lib/rating'
import { percent, todayLabel } from '../lib/format'
import { primaryTheme, themeLabel } from '../lib/themes'
import { todayKey } from '../lib/storage'
import type { Puzzle } from '../lib/types'

const MODES = [
  {
    href: '#/train',
    icon: 'play' as const,
    title: 'Entrenar',
    text: 'Puzzles a tu nivel, sin límite.',
    accent: true,
  },
  {
    href: '#/rush/3',
    icon: 'zap' as const,
    title: 'Rush 3 min',
    text: 'Máxima puntuación en 3 minutos.',
  },
  {
    href: '#/rush/5',
    icon: 'clock' as const,
    title: 'Rush 5 min',
    text: 'Cinco minutos, tres fallos.',
  },
  {
    href: '#/streak',
    icon: 'flame' as const,
    title: 'Racha',
    text: 'Un fallo y se acaba.',
  },
  {
    href: '#/review',
    icon: 'refresh' as const,
    title: 'Repaso',
    text: 'Vuelve a lo que fallaste.',
    badgeKey: 'review',
  },
  {
    href: '#/themes',
    icon: 'grid' as const,
    title: 'Temas',
    text: 'Mates, clavadas, finales y más.',
  },
]

export function HomePage() {
  const progress = useAppStore((state) => state.progress)
  const index = useAppStore((state) => state.index)
  const [daily, setDaily] = useState<Puzzle | null>(null)
  const [dailyLoading, setDailyLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setDailyLoading(true)
    getDailyPuzzle()
      .then((puzzle) => {
        if (alive) setDaily(puzzle)
      })
      .catch(() => {
        if (alive) setDaily(null)
      })
      .finally(() => {
        if (alive) setDailyLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const level = ratingLevel(progress.rating)
  const due = nextReviewCount(progress)
  const solvedToday = progress.daily?.date === todayKey() && progress.daily.solved
  const accuracy = percent(progress.solved, progress.solved + progress.failed)
  const dailyTheme = daily ? primaryTheme(daily.themes) : undefined

  return (
    <div className="page home-page">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Ajedrez táctico · 100 % gratis</p>
          <h1>
            Piensa mejor.
            <br />
            <span className="text-accent">Juega mejor.</span>
          </h1>
          <p className="lead">
            Miles de puzzles reales, seleccionados para tu nivel. Sin anuncios, sin registro y
            disponibles incluso sin conexión.
          </p>
          <div className="hero-actions">
            <a className="btn btn-primary btn-lg" href="#/train">
              <Icon name="play" size={20} />
              Entrenar ahora
            </a>
            <a className="btn btn-ghost btn-lg" href="#/themes">
              <Icon name="grid" size={20} />
              Explorar temas
            </a>
          </div>
          <div className="hero-stats">
            <div>
              <strong>{index?.total.toLocaleString('es-CO') ?? '30.000'}</strong>
              <span>puzzles</span>
            </div>
            <div>
              <strong>{progress.solved.toLocaleString('es-CO')}</strong>
              <span>resueltos</span>
            </div>
            <div>
              <strong>{accuracy}%</strong>
              <span>precisión</span>
            </div>
          </div>
        </div>

        <div className="hero-rating-card">
          <div className="rating-orbit" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p className="eyebrow">Tu rating</p>
          <div className="hero-rating">{progress.rating}</div>
          <p className="hero-level" style={{ color: level.color }}>
            {level.label}
          </p>
          <div className="hero-mini-stats">
            <span>
              <Icon name="flame" size={16} /> {progress.streak} racha
            </span>
            <span>
              <Icon name="trophy" size={16} /> {progress.bestStreak} récord
            </span>
          </div>
          <div className="hero-progress">
            <span style={{ width: `${Math.min(100, (progress.rating / 2400) * 100)}%` }} />
          </div>
          <p className="muted small">El rating sube al resolver puzzles sin pistas.</p>
        </div>
      </section>

      <section className="daily-card" aria-labelledby="daily-title">
        <div className="daily-copy">
          <p className="eyebrow">{todayLabel()}</p>
          <h2 id="daily-title">Puzzle del día</h2>
          {dailyLoading ? (
            <p className="muted">Cargando la posición de hoy…</p>
          ) : daily ? (
            <>
              <p className="muted">
                {solvedToday
                  ? 'Ya lo resolviste hoy. Puedes volver a practicarlo.'
                  : 'Una posición nueva cada día. El rival ya hizo su jugada.'}
              </p>
              <div className="daily-meta">
                <span className="rating-badge">{daily.rating}</span>
                {dailyTheme && <span className="chip">{themeLabel(dailyTheme)}</span>}
                {solvedToday && (
                  <span className="solved-pill">
                    <Icon name="check" size={14} /> Resuelto
                  </span>
                )}
              </div>
            </>
          ) : (
            <p className="muted">No se pudo cargar el puzzle diario.</p>
          )}
        </div>
        <div className="daily-action">
          <div className="daily-glyph" aria-hidden="true">
            ♞
          </div>
          <a className="btn btn-primary" href="#/daily">
            {solvedToday ? 'Practicar de nuevo' : 'Resolver'}
            <Icon name="arrowRight" size={18} />
          </a>
        </div>
      </section>

      <section aria-labelledby="modes-title">
        <div className="section-head">
          <h2 id="modes-title">Elige tu modo</h2>
          <a href="#/themes" className="text-link">
            Ver todos los temas <Icon name="chevronRight" size={16} />
          </a>
        </div>
        <div className="mode-grid">
          {MODES.map((mode) => (
            <a
              key={mode.href}
              href={mode.href}
              className={`mode-card${mode.accent ? ' mode-card--accent' : ''}`}
            >
              <span className="mode-icon">
                <Icon name={mode.icon} size={22} />
              </span>
              <span className="mode-body">
                <strong>{mode.title}</strong>
                <span>{mode.text}</span>
              </span>
              {mode.badgeKey === 'review' && due > 0 && (
                <span className="mode-badge">{due}</span>
              )}
              <Icon name="chevronRight" size={18} className="mode-arrow" />
            </a>
          ))}
        </div>
      </section>

      <section className="home-bottom">
        <div className="panel-card home-feature">
          <h3>
            <Icon name="target" size={20} /> Entrenador adaptativo
          </h3>
          <p>
            Cada puzzle se elige cerca de tu rating. Aciertas, sube; fallas, baja. Así siempre
            trabajas en el borde de tu nivel.
          </p>
        </div>
        <div className="panel-card home-feature">
          <h3>
            <Icon name="refresh" size={20} /> Repaso espaciado
          </h3>
          <p>
            Los puzzles que fallas vuelven a los 1, 3, 7 y 21 días. La repetición inteligente
            convierte errores en patrones.
          </p>
        </div>
        <div className="panel-card home-feature">
          <h3>
            <Icon name="download" size={20} /> Offline de verdad
          </h3>
          <p>
            Instala la app y entrena sin conexión. Tus datos se quedan en tu dispositivo, sin
            cuentas ni rastreo.
          </p>
        </div>
      </section>
    </div>
  )
}
