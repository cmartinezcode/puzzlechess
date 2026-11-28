import { get, set } from 'idb-keyval'
import type { Progress, Settings } from './types'

const PROGRESS_KEY = 'puzzlechess:progress:v1'
const SETTINGS_KEY = 'puzzlechess:settings:v1'

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  board: 'green',
  sound: true,
  coordinates: true,
  autoNext: false,
  showLegal: true,
  haptics: true,
}

export function createDefaultProgress(): Progress {
  const now = Date.now()
  return {
    onboarded: false,
    rating: 1200,
    games: 0,
    solved: 0,
    failed: 0,
    streak: 0,
    bestStreak: 0,
    totalTimeMs: 0,
    ratingHistory: [],
    themeStats: {},
    seen: [],
    reviews: [],
    daily: null,
    rushBest: { 3: 0, 5: 0 },
    streakBest: 0,
    createdAt: now,
    updatedAt: now,
  }
}

export function normalizeProgress(input: Partial<Progress> | null | undefined): Progress {
  const base = createDefaultProgress()
  if (!input || typeof input !== 'object') return base
  return {
    ...base,
    ...input,
    rating: clampNumber(input.rating, 400, 3000, base.rating),
    games: clampNumber(input.games, 0, 10_000_000, 0),
    solved: clampNumber(input.solved, 0, 10_000_000, 0),
    failed: clampNumber(input.failed, 0, 10_000_000, 0),
    streak: clampNumber(input.streak, 0, 10_000_000, 0),
    bestStreak: clampNumber(input.bestStreak, 0, 10_000_000, 0),
    totalTimeMs: clampNumber(input.totalTimeMs, 0, Number.MAX_SAFE_INTEGER, 0),
    ratingHistory: Array.isArray(input.ratingHistory) ? input.ratingHistory.slice(-300) : [],
    themeStats:
      input.themeStats && typeof input.themeStats === 'object' ? input.themeStats : {},
    seen: Array.isArray(input.seen) ? [...new Set(input.seen.filter((id) => typeof id === 'string'))] : [],
    reviews: Array.isArray(input.reviews)
      ? input.reviews.filter((item) => item && item.puzzle && typeof item.puzzle.id === 'string')
      : [],
    daily: input.daily && typeof input.daily.date === 'string' ? input.daily : null,
    rushBest: {
      3: clampNumber(input.rushBest?.[3], 0, 1_000_000, 0),
      5: clampNumber(input.rushBest?.[5], 0, 1_000_000, 0),
    },
    streakBest: clampNumber(input.streakBest, 0, 1_000_000, 0),
    onboarded: Boolean(input.onboarded),
    createdAt: clampNumber(input.createdAt, 0, Number.MAX_SAFE_INTEGER, base.createdAt),
    updatedAt: Date.now(),
  }
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

export async function loadProgress(): Promise<Progress | null> {
  try {
    const stored = await get<Progress>(PROGRESS_KEY)
    return stored ? normalizeProgress(stored) : null
  } catch {
    return null
  }
}

let saveTimer: number | undefined

export function saveProgress(progress: Progress): void {
  if (typeof window === 'undefined') return
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    void set(PROGRESS_KEY, progress).catch(() => undefined)
  }, 300)
}

export function saveProgressNow(progress: Progress): Promise<void> {
  if (typeof window !== 'undefined') window.clearTimeout(saveTimer)
  return set(PROGRESS_KEY, progress).catch(() => undefined)
}

export function loadSettings(): Settings {
  if (typeof localStorage === 'undefined') return DEFAULT_SETTINGS
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<Settings>
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      theme: parsed.theme === 'light' || parsed.theme === 'system' ? parsed.theme : 'dark',
      board:
        parsed.board === 'brown' ||
        parsed.board === 'blue' ||
        parsed.board === 'slate' ||
        parsed.board === 'green'
          ? parsed.board
          : 'green',
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Storage can be unavailable in private mode; settings simply won't persist.
  }
}

export function exportProgress(progress: Progress): string {
  return JSON.stringify(
    {
      app: 'PuzzleChess',
      version: 1,
      exportedAt: new Date().toISOString(),
      progress,
    },
    null,
    2,
  )
}

export function importProgress(raw: string): Progress {
  const parsed = JSON.parse(raw) as { progress?: Partial<Progress> } | Partial<Progress>
  const candidate =
    parsed && typeof parsed === 'object' && 'progress' in parsed && parsed.progress
      ? parsed.progress
      : (parsed as Partial<Progress>)
  if (!candidate || typeof candidate !== 'object' || !('rating' in candidate)) {
    throw new Error('El archivo no contiene un progreso válido de PuzzleChess.')
  }
  return normalizeProgress(candidate)
}

export function todayKey(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function dayNumber(date = new Date()): number {
  // Local calendar day: the daily puzzle changes at local midnight, not at
  // midnight UTC.
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
}

export function resetSettings(): Settings {
  return { ...DEFAULT_SETTINGS }
}
