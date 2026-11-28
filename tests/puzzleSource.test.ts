import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearDataCache,
  getDailyPuzzle,
  getDailyPuzzles,
  getDataIndex,
  pickPuzzle,
} from '../src/lib/puzzleSource'

const PUBLIC_DIR = join(process.cwd(), 'public')

function servePublic(url: string): { ok: boolean; status: number; json: () => Promise<unknown> } {
  const path = join(PUBLIC_DIR, url.replace(/^\//, '').split('?')[0])
  try {
    const body = readFileSync(path, 'utf8')
    return { ok: true, status: 200, json: async () => JSON.parse(body) }
  } catch {
    return { ok: false, status: 404, json: async () => null }
  }
}

beforeEach(() => {
  clearDataCache()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => servePublic(String(input))),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getDataIndex', () => {
  it('loads and caches the index', async () => {
    const first = await getDataIndex()
    const second = await getDataIndex()
    expect(first.total).toBe(30_000)
    expect(second).toBe(first)
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})

describe('pickPuzzle', () => {
  it('returns an unseen puzzle near the requested rating', async () => {
    const puzzle = await pickPuzzle({ rating: 1500, seen: [] })
    expect(puzzle).not.toBeNull()
    expect(puzzle!.rating).toBeGreaterThanOrEqual(400)
    expect(puzzle!.rating).toBeLessThanOrEqual(2799)
    expect(puzzle!.moves.length).toBeGreaterThan(0)
    expect(Math.abs(puzzle!.rating - 1500)).toBeLessThanOrEqual(220)
  })

  it('skips puzzles the player has already seen', async () => {
    const seen: string[] = []
    for (let round = 0; round < 5; round += 1) {
      const puzzle = await pickPuzzle({ rating: 1600, seen })
      expect(puzzle).not.toBeNull()
      expect(seen).not.toContain(puzzle!.id)
      seen.push(puzzle!.id)
    }
  })

  it('honours the excluded ids', async () => {
    const first = await pickPuzzle({ rating: 1400, seen: [] })
    const second = await pickPuzzle({ rating: 1400, seen: [], exclude: [first!.id] })
    expect(second).not.toBeNull()
    expect(second!.id).not.toBe(first!.id)
  })

  it('filters by theme', async () => {
    const puzzle = await pickPuzzle({ rating: 1500, seen: [], theme: 'fork' })
    expect(puzzle).not.toBeNull()
    expect(puzzle!.themes).toContain('fork')
  })

  it('falls back to old puzzles when everything has been seen', async () => {
    const index = await getDataIndex()
    const allIds: string[] = []
    for (const band of index.bands) {
      for (const chunk of band.chunks) {
        const body = servePublic(`/data/${chunk.file}`)
        const packed = (await body.json()) as unknown as [string][]
        for (const entry of packed) allIds.push(entry[0])
      }
    }
    expect(allIds).toHaveLength(30_000)

    const excluded = allIds.slice(0, 29_990)
    const puzzle = await pickPuzzle({ rating: 1500, seen: allIds, exclude: excluded })
    expect(puzzle).not.toBeNull()
    expect(excluded).not.toContain(puzzle!.id)
  })

  it('returns null for an unknown theme', async () => {
    await expect(pickPuzzle({ rating: 1500, seen: [], theme: 'no-existe' })).resolves.toBeNull()
  })
})

describe('daily puzzles', () => {
  it('loads 366 puzzles and caches them', async () => {
    const first = await getDailyPuzzles()
    const second = await getDailyPuzzles()
    expect(first).toHaveLength(366)
    expect(second).toBe(first)
  })

  it('picks the same puzzle for the same date', async () => {
    const date = new Date(2026, 10, 27, 12, 0, 0)
    const a = await getDailyPuzzle(date)
    const b = await getDailyPuzzle(new Date(2026, 10, 27, 23, 59, 0))
    expect(a).not.toBeNull()
    expect(a!.id).toBe(b!.id)
  })

  it('changes the puzzle the next day', async () => {
    const a = await getDailyPuzzle(new Date(2026, 10, 27))
    const b = await getDailyPuzzle(new Date(2026, 10, 28))
    expect(a!.id).not.toBe(b!.id)
  })
})
