import { create } from 'zustand'
import { getDataIndex } from '../lib/puzzleSource'
import { updateRating } from '../lib/rating'
import { registerReview } from '../lib/srs'
import {
  createDefaultProgress,
  loadProgress,
  loadSettings,
  saveProgress,
  saveProgressNow,
  saveSettings,
  todayKey,
} from '../lib/storage'
import type { DataIndex, Progress, SessionResult, Settings } from '../lib/types'

type RatingChange = { before: number; after: number }

type AppState = {
  hydrated: boolean
  progress: Progress
  settings: Settings
  index: DataIndex | null
  dataError: string | null
  init: () => Promise<void>
  retryData: () => Promise<void>
  setOnboarded: (rating: number) => void
  updateSettings: (patch: Partial<Settings>) => void
  recordResult: (result: SessionResult) => RatingChange
  recordRushScore: (minutes: 3 | 5, score: number) => void
  recordStreakScore: (score: number) => void
  resetProgress: () => void
  importProgressData: (progress: Progress) => void
}

const RATED_MODES = new Set(['train', 'theme', 'daily', 'review'])

export const useAppStore = create<AppState>()((set, get) => ({
  hydrated: false,
  progress: createDefaultProgress(),
  settings: loadSettings(),
  index: null,
  dataError: null,

  init: async () => {
    if (get().hydrated) return
    // IndexedDB y el índice se necesitan para arrancar, pero son independientes:
    // pedirlos en paralelo ahorra un viaje de red en la primera visita.
    const storedPromise = loadProgress().catch(() => null)
    const indexPromise = getDataIndex()
      .then((value) => ({ value, error: null as string | null }))
      .catch((error: unknown) => ({
        value: null,
        error:
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los puzzles. Revisa tu conexión.',
      }))
    const [stored, indexResult] = await Promise.all([storedPromise, indexPromise])
    set({
      hydrated: true,
      progress: stored ?? createDefaultProgress(),
      index: indexResult.value,
      dataError: indexResult.error,
    })
  },

  retryData: async () => {
    set({ dataError: null })
    try {
      const index = await getDataIndex()
      set({ index })
    } catch (error) {
      set({
        dataError:
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los puzzles. Revisa tu conexión.',
      })
    }
  },

  setOnboarded: (rating) => {
    const current = get().progress
    const next: Progress = {
      ...current,
      onboarded: true,
      rating: Math.min(3000, Math.max(400, Math.round(rating))),
      updatedAt: Date.now(),
    }
    set({ progress: next })
    void saveProgressNow(next)
  },

  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch }
    set({ settings })
    saveSettings(settings)
  },

  recordResult: (result) => {
    const current = get().progress
    const rated = RATED_MODES.has(result.mode)
    const score = result.solved ? (result.hints > 0 ? 0.5 : 1) : 0
    const before = current.rating
    const after = rated
      ? updateRating(current.rating, result.puzzle.rating, score, current.games)
      : current.rating
    const solved = result.solved
    const streak = solved ? current.streak + 1 : 0

    const themeStats = { ...current.themeStats }
    for (const theme of result.puzzle.themes) {
      const stat = themeStats[theme] ?? { solved: 0, failed: 0 }
      themeStats[theme] = solved
        ? { ...stat, solved: stat.solved + 1 }
        : { ...stat, failed: stat.failed + 1 }
    }

    const reviews = rated
      ? registerReview(current.reviews, result.puzzle, solved)
      : current.reviews

    const daily =
      result.mode === 'daily'
        ? {
            date: todayKey(),
            puzzleId: result.puzzle.id,
            solved:
              solved ||
              (current.daily?.date === todayKey() && current.daily.solved === true),
          }
        : current.daily

    const next: Progress = {
      ...current,
      rating: after,
      games: current.games + (rated ? 1 : 0),
      solved: current.solved + (solved ? 1 : 0),
      failed: current.failed + (solved ? 0 : 1),
      streak,
      bestStreak: Math.max(current.bestStreak, streak),
      totalTimeMs: current.totalTimeMs + result.timeMs,
      ratingHistory: rated
        ? [...current.ratingHistory, { t: Date.now(), r: after }].slice(-300)
        : current.ratingHistory,
      themeStats,
      seen: current.seen.includes(result.puzzle.id)
        ? current.seen
        : [...current.seen, result.puzzle.id],
      reviews,
      daily,
      updatedAt: Date.now(),
    }

    set({ progress: next })
    saveProgress(next)
    return { before, after }
  },

  recordRushScore: (minutes, score) => {
    const current = get().progress
    if (score <= current.rushBest[minutes]) return
    const next: Progress = {
      ...current,
      rushBest: { ...current.rushBest, [minutes]: score },
      updatedAt: Date.now(),
    }
    set({ progress: next })
    saveProgress(next)
  },

  recordStreakScore: (score) => {
    const current = get().progress
    if (score <= current.streakBest) return
    const next: Progress = {
      ...current,
      streakBest: score,
      updatedAt: Date.now(),
    }
    set({ progress: next })
    saveProgress(next)
  },

  resetProgress: () => {
    const fresh: Progress = { ...createDefaultProgress(), onboarded: true }
    set({ progress: fresh })
    void saveProgressNow(fresh)
  },

  importProgressData: (progress) => {
    set({ progress })
    void saveProgressNow(progress)
  },
}))
