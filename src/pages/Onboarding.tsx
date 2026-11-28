import { useState } from 'react'
import { Logo } from '../components/Logo'
import { Icon } from '../components/Icon'
import { useAppStore } from '../store/useAppStore'

const LEVELS = [
  {
    rating: 800,
    title: 'Principiante',
    description: 'Estoy aprendiendo las bases del ajedrez.',
    glyph: '♟',
  },
  {
    rating: 1400,
    title: 'Intermedio',
    description: 'Juego con frecuencia y quiero mejorar mi táctica.',
    glyph: '♞',
  },
  {
    rating: 1900,
    title: 'Avanzado',
    description: 'Busco puzzles exigentes y posiciones complejas.',
    glyph: '♛',
  },
]

export function Onboarding() {
  const setOnboarded = useAppStore((state) => state.setOnboarded)
  const [selected, setSelected] = useState(1400)

  const start = () => {
    setOnboarded(selected)
    window.location.hash = '#/train'
  }

  return (
    <div className="onboarding">
      <div className="onboarding-glow" aria-hidden="true" />
      <div className="onboarding-card">
        <Logo />
        <div className="onboarding-hero">
          <p className="eyebrow">Gratis · Sin anuncios · Offline</p>
          <h1>
            Mejora tu táctica,
            <br />
            <span className="text-accent">un puzzle a la vez.</span>
          </h1>
          <p className="lead">
            Miles de posiciones reales de Lichess, un entrenador que se adapta a tu nivel y
            repaso espaciado para que no olvides lo aprendido.
          </p>
        </div>

        <div className="onboarding-levels">
          {LEVELS.map((level) => (
            <button
              key={level.rating}
              type="button"
              className={`level-card${selected === level.rating ? ' is-selected' : ''}`}
              onClick={() => setSelected(level.rating)}
              aria-pressed={selected === level.rating}
            >
              <span className="level-glyph" aria-hidden="true">
                {level.glyph}
              </span>
              <span className="level-body">
                <strong>{level.title}</strong>
                <span>{level.description}</span>
              </span>
              <span className="level-rating">{level.rating}</span>
            </button>
          ))}
        </div>

        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={start}>
          Empezar gratis
          <Icon name="arrowRight" size={20} />
        </button>

        <div className="onboarding-features">
          <span>
            <Icon name="target" size={16} /> 30.000 puzzles
          </span>
          <span>
            <Icon name="zap" size={16} /> Rating adaptativo
          </span>
          <span>
            <Icon name="download" size={16} /> Funciona offline
          </span>
        </div>
        <p className="onboarding-note">
          Sin registro. Tu progreso se guarda en este dispositivo.
        </p>
      </div>
    </div>
  )
}
