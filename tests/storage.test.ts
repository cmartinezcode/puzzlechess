import { describe, expect, it } from 'vitest'
import {
  createDefaultProgress,
  dayNumber,
  exportProgress,
  importProgress,
  normalizeProgress,
  todayKey,
} from '../src/lib/storage'
import type { Progress } from '../src/lib/types'

describe('createDefaultProgress', () => {
  it('starts at 1200 without onboarding', () => {
    const progress = createDefaultProgress()
    expect(progress.rating).toBe(1200)
    expect(progress.onboarded).toBe(false)
    expect(progress.games).toBe(0)
    expect(progress.seen).toEqual([])
    expect(progress.reviews).toEqual([])
    expect(progress.rushBest).toEqual({ 3: 0, 5: 0 })
  })
})

describe('normalizeProgress', () => {
  it('returns defaults for missing or invalid input', () => {
    expect(normalizeProgress(null).rating).toBe(1200)
    expect(normalizeProgress(undefined).rating).toBe(1200)
  })

  it('clamps the rating to the supported range', () => {
    expect(normalizeProgress({ rating: 100 }).rating).toBe(400)
    expect(normalizeProgress({ rating: 9999 }).rating).toBe(3000)
    expect(normalizeProgress({ rating: Number.NaN }).rating).toBe(1200)
  })

  it('clamps counters and rejects negative values', () => {
    const progress = normalizeProgress({
      games: -5,
      solved: -1,
      failed: -2,
      streak: -3,
      bestStreak: -4,
      totalTimeMs: -5,
    })
    expect(progress.games).toBe(0)
    expect(progress.solved).toBe(0)
    expect(progress.failed).toBe(0)
    expect(progress.streak).toBe(0)
    expect(progress.bestStreak).toBe(0)
    expect(progress.totalTimeMs).toBe(0)
  })

  it('deduplicates seen ids and drops non-strings', () => {
    const progress = normalizeProgress({
      seen: ['a', 'a', 'b', 42 as unknown as string, null as unknown as string],
    })
    expect(progress.seen).toEqual(['a', 'b'])
  })

  it('keeps only the last 300 rating entries', () => {
    const ratingHistory = Array.from({ length: 350 }, (_, index) => ({ t: index, r: 1200 }))
    expect(normalizeProgress({ ratingHistory }).ratingHistory).toHaveLength(300)
  })

  it('drops malformed reviews and daily results', () => {
    const progress = normalizeProgress({
      reviews: [
        { puzzle: { id: 'ok' }, due: 1, interval: 1, ease: 2.5, fails: 0 },
        { due: 1 } as unknown as Progress['reviews'][number],
      ],
      daily: { solved: true } as unknown as Progress['daily'],
    })
    expect(progress.reviews).toHaveLength(1)
    expect(progress.daily).toBeNull()
  })

  it('clamps rush and streak records', () => {
    const progress = normalizeProgress({
      rushBest: { 3: -1, 5: 2_000_000 },
      streakBest: -10,
    })
    expect(progress.rushBest).toEqual({ 3: 0, 5: 1_000_000 })
    expect(progress.streakBest).toBe(0)
  })
})

describe('export and import', () => {
  it('round-trips a progress object', () => {
    const progress = { ...createDefaultProgress(), rating: 1732, games: 40, solved: 30 }
    const imported = importProgress(exportProgress(progress))
    expect(imported.rating).toBe(1732)
    expect(imported.games).toBe(40)
    expect(imported.solved).toBe(30)
  })

  it('rejects files that are not PuzzleChess progress', () => {
    expect(() => importProgress('{"foo":1}')).toThrow()
    expect(() => importProgress('not json')).toThrow()
  })
})

describe('local day helpers', () => {
  it('formats the local calendar date', () => {
    expect(todayKey(new Date(2026, 10, 27, 12, 0, 0))).toBe('2026-11-27')
    expect(todayKey(new Date(2026, 0, 5, 23, 59, 0))).toBe('2026-01-05')
  })

  it('uses the same day number from morning to night', () => {
    const morning = new Date(2026, 10, 27, 8, 0, 0)
    const night = new Date(2026, 10, 27, 23, 59, 0)
    expect(dayNumber(morning)).toBe(dayNumber(night))
  })

  it('advances exactly one day at local midnight', () => {
    const today = new Date(2026, 10, 27, 23, 59, 0)
    const tomorrow = new Date(2026, 10, 28, 0, 1, 0)
    expect(dayNumber(tomorrow) - dayNumber(today)).toBe(1)
  })
})
