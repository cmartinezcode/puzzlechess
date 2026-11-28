import type { Progress, Puzzle, ReviewItem } from './types'

export const DAY_MS = 24 * 60 * 60 * 1000
export const MAX_REVIEWS = 300

export function createReview(puzzle: Puzzle, now = Date.now()): ReviewItem {
  return {
    puzzle,
    due: now + DAY_MS,
    interval: 1,
    ease: 2.5,
    fails: 0,
  }
}

/** Advance a review after a successful solve. */
export function advanceReview(item: ReviewItem, now = Date.now()): ReviewItem {
  const interval = item.interval <= 1 ? 3 : Math.min(120, Math.round(item.interval * item.ease))
  return {
    ...item,
    interval,
    ease: Math.min(3, item.ease + 0.1),
    due: now + interval * DAY_MS,
  }
}

/** Reset a review after a failure. */
export function resetReview(item: ReviewItem, now = Date.now()): ReviewItem {
  return {
    ...item,
    interval: 1,
    ease: Math.max(1.3, item.ease - 0.2),
    fails: item.fails + 1,
    due: now + DAY_MS,
  }
}

/**
 * Register the outcome of a puzzle in the spaced-repetition queue.
 * Failures create or reset an item; successes advance an existing one.
 */
export function registerReview(
  reviews: ReviewItem[],
  puzzle: Puzzle,
  solved: boolean,
  now = Date.now(),
): ReviewItem[] {
  const existing = reviews.find((item) => item.puzzle.id === puzzle.id)

  if (!solved) {
    const next = existing
      ? resetReview(existing, now)
      : { ...createReview(puzzle, now), fails: 1 }
    return upsert(reviews, next)
  }

  if (existing) {
    return upsert(reviews, advanceReview(existing, now))
  }

  return reviews
}

function upsert(reviews: ReviewItem[], item: ReviewItem): ReviewItem[] {
  const rest = reviews.filter((entry) => entry.puzzle.id !== item.puzzle.id)
  return [...rest, item]
    .sort((a, b) => a.due - b.due)
    .slice(0, MAX_REVIEWS)
}

export function dueReviews(reviews: ReviewItem[], now = Date.now()): ReviewItem[] {
  return reviews.filter((item) => item.due <= now).sort((a, b) => a.due - b.due)
}

export function nextReview(reviews: ReviewItem[], now = Date.now()): ReviewItem | null {
  return dueReviews(reviews, now)[0] ?? null
}

export function nextReviewCount(progress: Progress, now = Date.now()): number {
  return dueReviews(progress.reviews, now).length
}
