import { useMemo } from 'react'
import { Icon } from '../components/Icon'
import { useAppStore } from '../store/useAppStore'
import { formatDuration, formatNumber, percent } from '../lib/format'
import { ratingLevel } from '../lib/rating'
import { nextReviewCount } from '../lib/srs'
import { themeLabel } from '../lib/themes'

export function StatsPage() {
  const progress = useAppStore((state) => state.progress)
  const level = ratingLevel(progress.rating)
  const attempts = progress.solved + progress.failed
  const accuracy = percent(progress.solved, attempts)
  const averageTime = attempts > 0 ? progress.totalTimeMs / attempts : 0
  const due = nextReviewCount(progress)

  const chart = useMemo(() => {
    const points = progress.ratingHistory.slice(-80)
    if (points.length < 2) return null
    const width = 320
    const height = 100
    const padding = 10
    const values = points.map((point) => point.r)
    const min = Math.min(...values) - 30
    const max = Math.max(...values) + 30
    const span = Math.max(1, max - min)
    const coords = points.map((point, index) => {
      const x = padding + (index / (points.length - 1)) * (width - padding * 2)
      const y = height - padding - ((point.r - min) / span) * (height - padding * 2)
      return [x, y] as const
    })
    const line = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
    const area = `M ${coords[0][0].toFixed(1)} ${height - padding} L ${line.replace(
      / /g,
      ' L ',
    )} L ${coords[coords.length - 1][0].toFixed(1)} ${height - padding} Z`
    return { line, area, min, max, last: points[points.length - 1].r }
  }, [progress.ratingHistory])

  const themes = useMemo(() => {
    return Object.entries(progress.themeStats)
      .map(([theme, stat]) => {
        const total = stat.solved + stat.failed
        return { theme, ...stat, total, rate: percent(stat.solved, total) }
      })
      .filter((entry) => entry.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 12)
  }, [progress.themeStats])

  if (attempts === 0) {
    return (
      <div className="page stats-page">
        <div className="page-head">
          <div>
            <p className="eyebrow">Tu progreso</p>
            <h1>Estadísticas</h1>
          </div>
        </div>
        <div className="panel-card empty-card">
          <span className="empty-icon">
            <Icon name="chart" size={28} />
          </span>
          <h3>Aún no hay datos</h3>
          <p className="muted">
            Resuelve tu primer puzzle para empezar a construir tu historial, tu rating y tus
            estadísticas por tema.
          </p>
          <div className="result-actions">
            <a className="btn btn-primary" href="#/train">
              <Icon name="play" size={18} />
              Entrenar
            </a>
            <a className="btn btn-ghost" href="#/daily">
              Puzzle del día
            </a>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page stats-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Tu progreso</p>
          <h1>Estadísticas</h1>
          <p className="lead">
            Todo se guarda en este dispositivo. Sin cuentas, sin rastreo.
          </p>
        </div>
        <div className="rating-chip rating-chip--large">
          <span className="rating-chip__value">{progress.rating}</span>
          <span className="rating-chip__label" style={{ color: level.color }}>
            {level.label}
          </span>
        </div>
      </div>

      <div className="stats-grid">
        <div className="panel-card stat-card">
          <span className="stat-icon">
            <Icon name="target" size={20} />
          </span>
          <strong>{formatNumber(progress.solved)}</strong>
          <span>puzzles resueltos</span>
        </div>
        <div className="panel-card stat-card">
          <span className="stat-icon">
            <Icon name="chart" size={20} />
          </span>
          <strong>{accuracy}%</strong>
          <span>precisión</span>
        </div>
        <div className="panel-card stat-card">
          <span className="stat-icon">
            <Icon name="flame" size={20} />
          </span>
          <strong>{progress.streak}</strong>
          <span>racha actual</span>
        </div>
        <div className="panel-card stat-card">
          <span className="stat-icon">
            <Icon name="trophy" size={20} />
          </span>
          <strong>{progress.bestStreak}</strong>
          <span>mejor racha</span>
        </div>
        <div className="panel-card stat-card">
          <span className="stat-icon">
            <Icon name="clock" size={20} />
          </span>
          <strong>{formatDuration(averageTime)}</strong>
          <span>tiempo medio</span>
        </div>
        <div className="panel-card stat-card">
          <span className="stat-icon">
            <Icon name="refresh" size={20} />
          </span>
          <strong>{due}</strong>
          <span>repasos pendientes</span>
        </div>
      </div>

      <div className="stats-two-col">
        <section className="panel-card chart-card">
          <div className="section-head section-head--compact">
            <h2>Evolución del rating</h2>
            <span className="muted small">
              {progress.ratingHistory.length}{' '}
              {progress.ratingHistory.length === 1 ? 'partida' : 'partidas'}
            </span>
          </div>
          {chart ? (
            <>
              <svg
                className="rating-chart"
                viewBox="0 0 320 100"
                role="img"
                aria-label={`Gráfica de rating. Actual: ${chart.last}`}
              >
                <defs>
                  <linearGradient id="rating-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={chart.area} fill="url(#rating-fill)" />
                <polyline
                  points={chart.line}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
              <div className="chart-labels">
                <span>{chart.min + 30}</span>
                <span className="chart-current">{chart.last}</span>
                <span>{chart.max - 30}</span>
              </div>
            </>
          ) : (
            <p className="muted">
              La gráfica aparecerá cuando tengas al menos dos puzzles puntuados.
            </p>
          )}
        </section>

        <section className="panel-card rush-best-card">
          <h2>Mejores marcas</h2>
          <div className="rush-best-row">
            <span>
              <Icon name="zap" size={20} /> Rush 3 min
            </span>
            <strong>{progress.rushBest[3]}</strong>
          </div>
          <div className="rush-best-row">
            <span>
              <Icon name="clock" size={20} /> Rush 5 min
            </span>
            <strong>{progress.rushBest[5]}</strong>
          </div>
          <div className="rush-best-row">
            <span>
              <Icon name="flame" size={20} /> Mejor racha
            </span>
            <strong>{progress.streakBest}</strong>
          </div>
          <a className="btn btn-ghost btn-sm" href="#/rush/3">
            Mejorar mis marcas
            <Icon name="arrowRight" size={16} />
          </a>
        </section>
      </div>

      <section className="panel-card theme-stats-card">
        <div className="section-head section-head--compact">
          <h2>Rendimiento por tema</h2>
          <a className="text-link" href="#/themes">
            Entrenar un tema <Icon name="chevronRight" size={16} />
          </a>
        </div>
        <div className="theme-stats">
          {themes.map((entry) => (
            <a
              className="theme-stat"
              key={entry.theme}
              href={`#/theme/${encodeURIComponent(entry.theme)}`}
            >
              <div className="theme-stat-head">
                <span>{themeLabel(entry.theme)}</span>
                <span className="muted small">
                  {entry.solved}/{entry.total} · {entry.rate}%
                </span>
              </div>
              <div className="theme-stat-bar">
                <span style={{ width: `${entry.rate}%` }} />
              </div>
            </a>
          ))}
        </div>
      </section>
    </div>
  )
}
