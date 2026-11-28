import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import { useAppStore } from '../store/useAppStore'
import { THEME_GROUPS, themeLabel } from '../lib/themes'
import type { ThemeGroup } from '../lib/themes'

type GroupWithThemes = ThemeGroup & {
  available: string[]
  total: number
}

const MATE_MODES = [
  {
    moves: 2,
    theme: 'mateIn2',
    text: 'Dos jugadas exactas para cerrar la partida.',
  },
  {
    moves: 3,
    theme: 'mateIn3',
    text: 'Calcula la secuencia completa con réplica rival.',
  },
  {
    moves: 4,
    theme: 'mateIn4',
    text: 'Mates largos para entrenar visión y cálculo.',
  },
] as const

export function ThemesPage() {
  const index = useAppStore((state) => state.index)
  const [query, setQuery] = useState('')

  const groups = useMemo<GroupWithThemes[]>(() => {
    if (!index) return []
    const normalized = query.trim().toLowerCase()
    const known = new Set(THEME_GROUPS.flatMap((group) => group.themes))
    const others = index.themes.filter((theme) => !known.has(theme))

    const allGroups: ThemeGroup[] = [
      ...THEME_GROUPS,
      {
        id: 'others',
        title: 'Otros temas',
        description: 'Temas adicionales detectados en la base de datos.',
        icon: '✦',
        themes: others,
      },
    ]

    return allGroups
      .map((group) => {
        const available = group.themes
          .filter((theme) => (index.themeCounts[theme] ?? 0) > 0)
          .filter(
            (theme) =>
              !normalized ||
              themeLabel(theme).toLowerCase().includes(normalized) ||
              theme.toLowerCase().includes(normalized),
          )
          .sort(
            (a, b) => (index.themeCounts[b] ?? 0) - (index.themeCounts[a] ?? 0),
          )
        const total = available.reduce(
          (sum, theme) => sum + (index.themeCounts[theme] ?? 0),
          0,
        )
        return { ...group, available, total }
      })
      .filter((group) => group.available.length > 0)
      .sort((a, b) => b.total - a.total)
  }, [index, query])

  return (
    <div className="page themes-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Biblioteca táctica</p>
          <h1>Temas</h1>
          <p className="lead">
            Elige un patrón y entrena puzzles de ese tipo. Hay {index?.themes.length ?? 0}{' '}
            temas distintos.
          </p>
        </div>
      </div>

      {index && !query && (
        <section className="mate-spotlight" aria-labelledby="mate-spotlight-title">
          <div className="mate-spotlight-head">
            <div>
              <p className="eyebrow">Cálculo forzado</p>
              <h2 id="mate-spotlight-title">Mates en 2, 3 y 4</h2>
              <p className="muted">
                Secuencias exactas hasta el jaque mate. Elige la profundidad y entrena el
                cálculo.
              </p>
            </div>
            <a className="btn btn-ghost btn-sm" href="#/theme/mate">
              Todos los mates
              <Icon name="arrowRight" size={16} />
            </a>
          </div>
          <div className="mate-grid">
            {MATE_MODES.map((mode) => {
              const count = index.themeCounts[mode.theme] ?? 0
              return (
                <a
                  key={mode.theme}
                  className="mate-card"
                  href={`#/theme/${mode.theme}`}
                  aria-label={`Entrenar mates en ${mode.moves}`}
                >
                  <span className="mate-card__glyph" aria-hidden="true">
                    ♚
                  </span>
                  <span className="mate-card__kicker">Mate en</span>
                  <span className="mate-card__number">{mode.moves}</span>
                  <span className="mate-card__text">{mode.text}</span>
                  <span className="mate-card__foot">
                    {count.toLocaleString('es-CO')} puzzles
                    <Icon name="arrowRight" size={16} />
                  </span>
                </a>
              )
            })}
          </div>
        </section>
      )}

      <div className="search-box">
        <Icon name="target" size={18} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar tema: mate, clavada, final…"
          aria-label="Buscar tema"
        />
        {query && (
          <button
            type="button"
            className="search-clear"
            onClick={() => setQuery('')}
            aria-label="Borrar búsqueda"
          >
            <Icon name="x" size={16} />
          </button>
        )}
      </div>

      {!index ? (
        <div className="panel-card">
          <p className="muted">Cargando temas…</p>
        </div>
      ) : groups.length === 0 ? (
        <div className="panel-card empty-card">
          <h3>Sin resultados</h3>
          <p className="muted">No hay temas que coincidan con “{query}”.</p>
          <button type="button" className="btn btn-ghost" onClick={() => setQuery('')}>
            Ver todos
          </button>
        </div>
      ) : (
        <div className="theme-groups">
          {groups.map((group) => (
            <section className="theme-group" key={group.id}>
              <div className="theme-group-head">
                <span className="theme-group-icon" aria-hidden="true">
                  {group.icon}
                </span>
                <div>
                  <h2>{group.title}</h2>
                  <p className="muted">{group.description}</p>
                </div>
                <span className="theme-group-count">
                  {group.total.toLocaleString('es-CO')} puzzles
                </span>
              </div>
              <div className="theme-chips">
                {group.available.map((theme) => (
                  <a
                    key={theme}
                    href={`#/theme/${encodeURIComponent(theme)}`}
                    className="theme-chip"
                  >
                    <span>{themeLabel(theme)}</span>
                    <span className="theme-chip-count">
                      {(index.themeCounts[theme] ?? 0).toLocaleString('es-CO')}
                    </span>
                    <Icon name="chevronRight" size={14} />
                  </a>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
