import { useRef, useState, useSyncExternalStore } from 'react'
import type { ChangeEvent } from 'react'
import { Icon } from '../components/Icon'
import { useAppStore } from '../store/useAppStore'
import { BOARD_THEMES } from '../lib/boardThemes'
import {
  canInstall,
  getInstallVersion,
  isStandalone,
  promptInstall,
  subscribeInstallPrompt,
  wasInstalled,
} from '../lib/installPrompt'
import {
  exportProgress,
  importProgress,
  todayKey,
} from '../lib/storage'
import type { BoardTheme, ColorTheme } from '../lib/types'

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  hint?: string
}) {
  return (
    <div className="setting-row">
      <div>
        <strong>{label}</strong>
        {hint && <p className="muted small">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`toggle${checked ? ' is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle-track">
          <span />
        </span>
      </button>
    </div>
  )
}

export function SettingsPage() {
  const settings = useAppStore((state) => state.settings)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const progress = useAppStore((state) => state.progress)
  const index = useAppStore((state) => state.index)
  const resetProgress = useAppStore((state) => state.resetProgress)
  const importProgressData = useAppStore((state) => state.importProgressData)
  useSyncExternalStore(subscribeInstallPrompt, getInstallVersion, getInstallVersion)
  const installAvailable = canInstall()
  const installed = wasInstalled() || isStandalone()
  const [installMessage, setInstallMessage] = useState('')
  const [importMessage, setImportMessage] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const install = async () => {
    const outcome = await promptInstall()
    if (outcome === 'accepted') {
      setInstallMessage('PuzzleChess se está instalando en tu dispositivo.')
    } else if (outcome === 'dismissed') {
      setInstallMessage(
        'Instalación cancelada. Puedes intentarlo de nuevo desde el menú de Chrome.',
      )
    } else {
      setInstallMessage(
        'Chrome no ofrece la instalación en este momento. Usa el menú ⋮ → Instalar aplicación.',
      )
    }
  }

  const handleExport = () => {
    const blob = new Blob([exportProgress(progress)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `puzzlechess-${todayKey()}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const imported = importProgress(text)
      if (
        !window.confirm(
          '¿Reemplazar el progreso actual por el del archivo? Esta acción no se puede deshacer.',
        )
      ) {
        return
      }
      importProgressData(imported)
      setImportMessage('Progreso importado correctamente.')
    } catch (error) {
      setImportMessage(
        error instanceof Error ? error.message : 'No se pudo importar el archivo.',
      )
    }
  }

  const handleReset = () => {
    if (
      !window.confirm(
        '¿Borrar todo el progreso? Se eliminarán rating, estadísticas, repasos e historial. Los ajustes se conservan.',
      )
    ) {
      return
    }
    resetProgress()
  }

  const themes: { value: ColorTheme; label: string }[] = [
    { value: 'dark', label: 'Oscuro' },
    { value: 'light', label: 'Claro' },
    { value: 'system', label: 'Sistema' },
  ]

  return (
    <div className="page settings-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Preferencias</p>
          <h1>Ajustes</h1>
          <p className="lead">Personaliza el tablero y controla tus datos.</p>
        </div>
      </div>

      <section className="settings-section">
        <h2>Apariencia</h2>
        <div className="panel-card">
          <div className="setting-row">
            <div>
              <strong>Tema de la app</strong>
              <p className="muted small">Elige cómo se ve PuzzleChess.</p>
            </div>
            <div className="segmented">
              {themes.map((theme) => (
                <button
                  key={theme.value}
                  type="button"
                  className={settings.theme === theme.value ? 'is-active' : ''}
                  onClick={() => updateSettings({ theme: theme.value })}
                >
                  {theme.label}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row setting-row--stack">
            <div>
              <strong>Color del tablero</strong>
              <p className="muted small">El mismo tablero de Lichess, con cuatro paletas.</p>
            </div>
            <div className="board-swatches">
              {(Object.keys(BOARD_THEMES) as BoardTheme[]).map((board) => (
                <button
                  key={board}
                  type="button"
                  className={`board-swatch${settings.board === board ? ' is-active' : ''}`}
                  onClick={() => updateSettings({ board })}
                  aria-label={`Tablero ${BOARD_THEMES[board].label}`}
                  aria-pressed={settings.board === board}
                >
                  <span
                    className="swatch-preview"
                    style={{
                      background: `linear-gradient(135deg, ${BOARD_THEMES[board].light} 50%, ${BOARD_THEMES[board].dark} 50%)`,
                    }}
                  />
                  {BOARD_THEMES[board].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h2>Juego</h2>
        <div className="panel-card">
          <Toggle
            label="Sonidos"
            hint="Efectos al mover, capturar y resolver."
            checked={settings.sound}
            onChange={(sound) => updateSettings({ sound })}
          />
          <Toggle
            label="Vibración"
            hint="En móviles compatibles, al fallar o acertar."
            checked={settings.haptics}
            onChange={(haptics) => updateSettings({ haptics })}
          />
          <Toggle
            label="Coordenadas"
            hint="Letras y números alrededor del tablero."
            checked={settings.coordinates}
            onChange={(coordinates) => updateSettings({ coordinates })}
          />
          <Toggle
            label="Mostrar jugadas legales"
            hint="Puntos en las casillas a las que puedes mover."
            checked={settings.showLegal}
            onChange={(showLegal) => updateSettings({ showLegal })}
          />
          <Toggle
            label="Avanzar automáticamente"
            hint="Pasa al siguiente puzzle tras resolverlo."
            checked={settings.autoNext}
            onChange={(autoNext) => updateSettings({ autoNext })}
          />
        </div>
      </section>

      <section className="settings-section">
        <h2>Datos y respaldo</h2>
        <div className="panel-card">
          <div className="setting-row">
            <div>
              <strong>Exportar progreso</strong>
              <p className="muted small">
                Descarga un JSON con rating, estadísticas, repasos e historial.
              </p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleExport}>
              <Icon name="download" size={16} />
              Exportar
            </button>
          </div>
          <div className="setting-row">
            <div>
              <strong>Importar progreso</strong>
              <p className="muted small">Restaura un respaldo exportado desde esta app.</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => fileRef.current?.click()}
            >
              <Icon name="upload" size={16} />
              Importar
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImport}
            />
          </div>
          {importMessage && <p className="form-note">{importMessage}</p>}
          <div className="setting-row">
            <div>
              <strong>Reiniciar progreso</strong>
              <p className="muted small">
                Borra rating, estadísticas, repasos y puzzles vistos. No borra los ajustes.
              </p>
            </div>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleReset}>
              <Icon name="refresh" size={16} />
              Reiniciar
            </button>
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h2>App</h2>
        <div className="panel-card">
          <div className="setting-row">
            <div>
              <strong>Instalar PuzzleChess</strong>
              <p className="muted small">
                {installed
                  ? 'La app ya está instalada en este dispositivo.'
                  : installAvailable
                    ? 'Añádela a tu pantalla de inicio y úsala sin conexión.'
                    : 'En Chrome para Android: menú ⋮ → Instalar aplicación. En iPhone: Compartir → Añadir a pantalla de inicio.'}
              </p>
            </div>
            {installed ? (
              <span className="pill">
                <Icon name="check" size={14} /> Instalada
              </span>
            ) : installAvailable ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void install()}
              >
                <Icon name="download" size={16} />
                Instalar
              </button>
            ) : null}
          </div>
          {installMessage && <p className="form-note">{installMessage}</p>}
          <div className="setting-row">
            <div>
              <strong>Biblioteca</strong>
              <p className="muted small">
                {index?.total.toLocaleString('es-CO') ?? '30.000'} puzzles ·{' '}
                {index?.themes.length ?? 0} temas · {progress.seen.length} vistos
              </p>
            </div>
            <span className="pill">
              <Icon name="check" size={14} /> Offline
            </span>
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h2>Acerca de</h2>
        <div className="panel-card about-card">
          <p>
            <strong>PuzzleChess</strong> es una app gratuita, sin anuncios y de código abierto.
            Tu progreso nunca sale de este dispositivo.
          </p>
          <ul>
            <li>
              Puzzles: <a href="https://database.lichess.org/#puzzles" target="_blank" rel="noreferrer">Lichess puzzle database</a>{' '}
              (CC0).
            </li>
            <li>
              Tablero: <a href="https://github.com/lichess-org/chessground" target="_blank" rel="noreferrer">chessground</a>{' '}
              (GPL-3.0) y piezas cburnett (CC BY-SA 3.0).
            </li>
            <li>
              Motor: <a href="https://stockfishchess.org/" target="_blank" rel="noreferrer">Stockfish 19</a>{' '}
              (GPL-3.0), cargado solo al analizar.
            </li>
            <li>Versión 0.1.0 · Hecho con ♥ para jugadores de ajedrez.</li>
          </ul>
        </div>
      </section>
    </div>
  )
}
