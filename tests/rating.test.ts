import { describe, expect, it } from 'vitest'
import {
  expectedScore,
  formatRatingDelta,
  kFactor,
  ratingLevel,
  updateRating,
} from '../src/lib/rating'

describe('expectedScore', () => {
  it('is 0.5 between equal ratings', () => {
    expect(expectedScore(1200, 1200)).toBe(0.5)
  })

  it('favours the higher-rated player', () => {
    expect(expectedScore(1400, 1200)).toBeGreaterThan(0.5)
    expect(expectedScore(1000, 1200)).toBeLessThan(0.5)
  })

  it('matches the Elo formula for a 400-point gap', () => {
    expect(expectedScore(1600, 1200)).toBeCloseTo(10 / 11, 10)
    expect(expectedScore(1200, 1600)).toBeCloseTo(1 / 11, 10)
  })
})

describe('kFactor', () => {
  it('uses K=32 for the first 30 games', () => {
    expect(kFactor(0)).toBe(32)
    expect(kFactor(29)).toBe(32)
  })

  it('uses K=24 between 30 and 99 games', () => {
    expect(kFactor(30)).toBe(24)
    expect(kFactor(99)).toBe(24)
  })

  it('uses K=16 from 100 games', () => {
    expect(kFactor(100)).toBe(16)
    expect(kFactor(1000)).toBe(16)
  })
})

describe('updateRating', () => {
  it('adds 16 points for a win against an equal puzzle', () => {
    expect(updateRating(1200, 1200, 1, 0)).toBe(1216)
  })

  it('subtracts 16 points for a loss against an equal puzzle', () => {
    expect(updateRating(1200, 1200, 0, 0)).toBe(1184)
  })

  it('does not change the rating for a hinted solve against an equal puzzle', () => {
    expect(updateRating(1200, 1200, 0.5, 0)).toBe(1200)
  })

  it('rewards a win against a much stronger puzzle more', () => {
    expect(updateRating(1200, 1600, 1, 0)).toBe(1229)
  })

  it('uses the smaller K factor after many games', () => {
    expect(updateRating(1200, 1200, 1, 100)).toBe(1208)
  })

  it('clamps the result between 400 and 3000', () => {
    expect(updateRating(3000, 400, 1, 0)).toBe(3000)
    expect(updateRating(400, 3000, 0, 0)).toBe(400)
  })

  it('rounds to the nearest integer', () => {
    expect(Number.isInteger(updateRating(1234, 1287, 1, 45))).toBe(true)
  })
})

describe('ratingLevel', () => {
  it.each([
    [400, 'Principiante'],
    [899, 'Principiante'],
    [900, 'Aprendiz'],
    [1299, 'Aprendiz'],
    [1300, 'Intermedio'],
    [1699, 'Intermedio'],
    [1700, 'Avanzado'],
    [2099, 'Avanzado'],
    [2100, 'Experto'],
    [2399, 'Experto'],
    [2400, 'Maestro'],
    [3000, 'Maestro'],
  ])('maps %i to %s', (rating, label) => {
    expect(ratingLevel(rating).label).toBe(label)
  })

  it('returns a colour for every level', () => {
    expect(ratingLevel(1500).color).toMatch(/^#/)
  })
})

describe('formatRatingDelta', () => {
  it('adds an explicit plus sign for gains', () => {
    expect(formatRatingDelta(1200, 1205)).toBe('+5')
  })

  it('keeps the minus sign for losses', () => {
    expect(formatRatingDelta(1205, 1200)).toBe('-5')
  })

  it('returns zero for unchanged ratings', () => {
    expect(formatRatingDelta(1200, 1200)).toBe('0')
  })
})
