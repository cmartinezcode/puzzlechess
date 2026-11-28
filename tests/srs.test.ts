import { describe, expect, it } from 'vitest'
import {
  DAY_MS,
  MAX_REVIEWS,
  advanceReview,
  createReview,
  dueReviews,
  nextReview,
  nextReviewCount,
  registerReview,
  resetReview,
} from '../src/lib/srs'
import type { Progress, Puzzle, ReviewItem } from '../src/lib/types'

const NOW = Date.UTC(2026, 0, 15, 12, 0, 0)

const puzzle: Puzzle = {
  id: 'p1',
  fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  moves: ['e2e4', 'e7e5'],
  rating: 1200,
  themes: ['fork'],
}

function item(overrides: Partial<ReviewItem> = {}): ReviewItem {
  return {
    puzzle,
    due: NOW,
    interval: 1,
    ease: 2.5,
    fails: 0,
    ...overrides,
  }
}

function progress(reviews: ReviewItem[]): Progress {
  return {
    onboarded: true,
    rating: 1200,
    games: 1,
    solved: 0,
    failed: 0,
    streak: 0,
    bestStreak: 0,
    totalTimeMs: 0,
    ratingHistory: [],
    themeStats: {},
    seen: [],
    reviews,
    daily: null,
    rushBest: { 3: 0, 5: 0 },
    streakBest: 0,
    createdAt: NOW,
    updatedAt: NOW,
  }
}

describe('createReview', () => {
  it('schedules the first review one day later', () => {
    const review = createReview(puzzle, NOW)
    expect(review.puzzle.id).toBe('p1')
    expect(review.interval).toBe(1)
    expect(review.ease).toBe(2.5)
    expect(review.fails).toBe(0)
    expect(review.due).toBe(NOW + DAY_MS)
  })
})

describe('advanceReview', () => {
  it('jumps from one day to three days', () => {
    const next = advanceReview(item({ due: NOW }), NOW)
    expect(next.interval).toBe(3)
    expect(next.ease).toBeCloseTo(2.6, 10)
    expect(next.due).toBe(NOW + 3 * DAY_MS)
  })

  it('multiplies the interval by the ease on later reviews', () => {
    const next = advanceReview(item({ interval: 3, ease: 2.6 }), NOW)
    expect(next.interval).toBe(8)
    expect(next.ease).toBeCloseTo(2.7, 10)
  })

  it('caps the interval at 120 days and ease at 3', () => {
    const next = advanceReview(item({ interval: 100, ease: 3 }), NOW)
    expect(next.interval).toBe(120)
    expect(next.ease).toBe(3)
  })
})

describe('resetReview', () => {
  it('returns to one day and lowers the ease', () => {
    const next = resetReview(item({ interval: 21, ease: 2.5, fails: 2 }), NOW)
    expect(next.interval).toBe(1)
    expect(next.ease).toBeCloseTo(2.3, 10)
    expect(next.fails).toBe(3)
    expect(next.due).toBe(NOW + DAY_MS)
  })

  it('never lowers the ease below 1.3', () => {
    const next = resetReview(item({ ease: 1.4 }), NOW)
    expect(next.ease).toBe(1.3)
  })
})

describe('registerReview', () => {
  it('creates a review after a first failure', () => {
    const reviews = registerReview([], puzzle, false, NOW)
    expect(reviews).toHaveLength(1)
    expect(reviews[0].fails).toBe(1)
    expect(reviews[0].due).toBe(NOW + DAY_MS)
  })

  it('resets an existing review after a failure', () => {
    const reviews = registerReview(
      [item({ interval: 21, ease: 2.8, fails: 1 })],
      puzzle,
      false,
      NOW,
    )
    expect(reviews[0].interval).toBe(1)
    expect(reviews[0].fails).toBe(2)
    expect(reviews[0].due).toBe(NOW + DAY_MS)
  })

  it('advances an existing review after a success', () => {
    const reviews = registerReview([item()], puzzle, true, NOW)
    expect(reviews[0].interval).toBe(3)
    expect(reviews[0].due).toBe(NOW + 3 * DAY_MS)
  })

  it('does not create a review for a new puzzle solved cleanly', () => {
    expect(registerReview([], puzzle, true, NOW)).toEqual([])
  })

  it('sorts by due date and keeps at most 300 reviews', () => {
    const many = Array.from({ length: MAX_REVIEWS + 5 }, (_, index) =>
      item({
        puzzle: { ...puzzle, id: `p${index}` },
        due: NOW + index * 1000,
      }),
    )
    const reviews = registerReview(many, { ...puzzle, id: 'p0' }, false, NOW)
    expect(reviews).toHaveLength(MAX_REVIEWS)
    for (let index = 1; index < reviews.length; index += 1) {
      expect(reviews[index - 1].due).toBeLessThanOrEqual(reviews[index].due)
    }
  })
})

describe('dueReviews', () => {
  it('returns due reviews sorted by date', () => {
    const reviews = [
      item({ puzzle: { ...puzzle, id: 'late' }, due: NOW + 1000 }),
      item({ puzzle: { ...puzzle, id: 'now' }, due: NOW }),
      item({ puzzle: { ...puzzle, id: 'future' }, due: NOW + DAY_MS }),
    ]
    expect(dueReviews(reviews, NOW).map((review) => review.puzzle.id)).toEqual(['now'])
    expect(dueReviews(reviews, NOW + 2000).map((review) => review.puzzle.id)).toEqual([
      'now',
      'late',
    ])
  })

  it('picks the earliest due review and counts pending reviews', () => {
    const reviews = [
      item({ puzzle: { ...puzzle, id: 'b' }, due: NOW + 500 }),
      item({ puzzle: { ...puzzle, id: 'a' }, due: NOW + 100 }),
      item({ puzzle: { ...puzzle, id: 'c' }, due: NOW + DAY_MS }),
    ]
    expect(nextReview(reviews, NOW)).toBeNull()
    expect(nextReview(reviews, NOW + 1000)?.puzzle.id).toBe('a')
    expect(nextReviewCount(progress(reviews), NOW + 1000)).toBe(2)
    expect(nextReview([], NOW)).toBeNull()
  })
})
