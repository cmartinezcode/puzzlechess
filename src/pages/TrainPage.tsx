import { PuzzlePlayer } from '../components/PuzzlePlayer'
import type { Mode } from '../lib/types'

type TrainPageProps = {
  mode: Mode
  theme?: string
  rushMinutes?: 3 | 5
}

export function TrainPage({ mode, theme, rushMinutes }: TrainPageProps) {
  return (
    <PuzzlePlayer
      key={`${mode}-${theme ?? ''}-${rushMinutes ?? ''}`}
      mode={mode}
      theme={theme}
      rushMinutes={rushMinutes}
    />
  )
}
