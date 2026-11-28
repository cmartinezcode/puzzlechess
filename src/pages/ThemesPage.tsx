import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import { useAppStore } from '../store/useAppStore'
import { THEME_GROUPS, themeLabel } from '../lib/themes'
import type { ThemeGroup } from '../lib/themes'

type GroupWithThemes = ThemeGroup & {
  available: string[]
  total: number
}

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
