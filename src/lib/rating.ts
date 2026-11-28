export function expectedScore(playerRating: number, puzzleRating: number): number {
  return 1 / (1 + Math.pow(10, (puzzleRating - playerRating) / 400))
}

export function kFactor(games: number): number {
  if (games < 30) return 32
  if (games < 100) return 24
  return 16
}

/**
 * Elo-style rating update. `score` is 1 for a clean solve, 0.5 when the
 * player needed hints, and 0 for a failure.
 */
export function updateRating(
  rating: number,
  puzzleRating: number,
  score: number,
  games: number,
): number {
  const k = kFactor(games)
  const next = rating + k * (score - expectedScore(rating, puzzleRating))
  return Math.round(Math.min(3000, Math.max(400, next)))
}

export function ratingLevel(rating: number): {
  label: string
  color: string
} {
  if (rating < 900) return { label: 'Principiante', color: '#7dd3fc' }
  if (rating < 1300) return { label: 'Aprendiz', color: '#6ee7a8' }
  if (rating < 1700) return { label: 'Intermedio', color: '#fbbf24' }
  if (rating < 2100) return { label: 'Avanzado', color: '#fb923c' }
  if (rating < 2400) return { label: 'Experto', color: '#f472b6' }
  return { label: 'Maestro', color: '#c084fc' }
}

export function formatRatingDelta(before: number, after: number): string {
  const delta = after - before
  if (delta > 0) return `+${delta}`
  return `${delta}`
}
