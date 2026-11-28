import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import type { DataIndex, PackedPuzzle } from '../src/lib/types'

const DATA_DIR = join(process.cwd(), 'public', 'data')
const index = JSON.parse(readFileSync(join(DATA_DIR, 'index.json'), 'utf8')) as DataIndex

function readPacked(file: string): PackedPuzzle[] {
  return JSON.parse(readFileSync(join(DATA_DIR, file), 'utf8')) as PackedPuzzle[]
}

function popcount(mask: number): number {
  let value = mask >>> 0
  let count = 0
  while (value) {
    count += value & 1
    value >>>= 1
  }
  return count
}

function validatePuzzle([id, fen, moves, rating, mask0, mask1]: PackedPuzzle, label: string) {
  expect(id, `${label}: id`).toMatch(/^[A-Za-z0-9]{5}$/)
  expect(rating, `${label}: rating`).toBeGreaterThanOrEqual(400)
  expect(rating, `${label}: rating`).toBeLessThanOrEqual(3200)
  expect(fen.split(' '), `${label}: fen`).toHaveLength(6)

  const list = moves.split(' ').filter(Boolean)
  expect(list.length, `${label}: moves`).toBeGreaterThan(0)
  for (const uci of list) {
    expect(uci, `${label}: uci`).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/)
  }

  // Theme bits must reference themes that exist in the index.
  const bits0 = popcount(mask0)
  const bits1 = popcount(mask1)
  expect(bits0 + bits1, `${label}: themes`).toBeGreaterThan(0)
  for (let bit = 0; bit < 32; bit += 1) {
    if (((mask0 >>> bit) & 1) === 1) expect(index.themes[bit], `${label}: theme ${bit}`).toBeTruthy()
    if (((mask1 >>> bit) & 1) === 1) expect(index.themes[32 + bit], `${label}: theme ${32 + bit}`).toBeTruthy()
  }
}

/** Play every move with chess.js to prove the solution line is legal. */
function validateLegalLine([id, fen, moves]: PackedPuzzle, label: string) {
  const chess = new Chess(fen)
  for (const uci of moves.split(' ').filter(Boolean)) {
    expect(
      () => chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }),
      `${label}: ${uci}`,
    ).not.toThrow()
  }
  expect(chess.history().length, `${label}: history`).toBeGreaterThan(0)
  expect(id).toBeTruthy()
}

const FULL_CHECK = process.env.FULL_DATA_CHECK === '1'

/** Deterministic spread of puzzles per chunk (or all of them in full mode). */
function sampleChunk(puzzles: PackedPuzzle[]): PackedPuzzle[] {
  if (FULL_CHECK) return puzzles
  const step = Math.max(1, Math.floor(puzzles.length / 20))
  const sample: PackedPuzzle[] = []
  for (let index = 0; index < puzzles.length; index += step) sample.push(puzzles[index])
  sample.push(puzzles[puzzles.length - 1])
  return sample
}

describe('data index', () => {
  it('describes the bundled collection', () => {
    expect(index.version).toBe(1)
    expect(index.total).toBe(30_000)
    expect(index.themes).toHaveLength(64)
    expect(index.dailyCount).toBe(366)
    expect(index.bands).toHaveLength(12)
  })

  it('covers ratings from 400 to 3200 without gaps', () => {
    expect(index.bands[0].min).toBe(400)
    expect(index.bands[index.bands.length - 1].max).toBe(3200)
    for (let i = 1; i < index.bands.length; i += 1) {
      expect(index.bands[i].min).toBe(index.bands[i - 1].max + 1)
    }
  })

  it('has chunks whose counts add up to the total', () => {
    const chunks = index.bands.flatMap((band) => band.chunks)
    expect(chunks).toHaveLength(60)
    expect(chunks.reduce((sum, chunk) => sum + chunk.count, 0)).toBe(index.total)
    expect(new Set(chunks.map((chunk) => chunk.file)).size).toBe(60)
  })

  it('has a count for every theme', () => {
    for (const theme of index.themes) {
      expect(index.themeCounts[theme], theme).toBeGreaterThan(0)
    }
    expect(Object.keys(index.themeCounts)).toHaveLength(64)
  })
})

describe('puzzle chunks', () => {
  it('contain valid, legal puzzles within their rating band', () => {
    for (const band of index.bands) {
      for (const chunk of band.chunks) {
        const puzzles = readPacked(chunk.file)
        expect(puzzles.length, chunk.file).toBe(chunk.count)
        for (const puzzle of puzzles) {
          const label = `${chunk.file} ${puzzle[0]}`
          validatePuzzle(puzzle, label)
          expect(puzzle[3], `${label}: band`).toBeGreaterThanOrEqual(band.min)
          expect(puzzle[3], `${label}: band`).toBeLessThanOrEqual(band.max)
          expect(puzzle[3], `${label}: chunk range`).toBeGreaterThanOrEqual(chunk.min)
          expect(puzzle[3], `${label}: chunk range`).toBeLessThanOrEqual(chunk.max)
        }
        for (const puzzle of sampleChunk(puzzles)) {
          validateLegalLine(puzzle, `${chunk.file} ${puzzle[0]}`)
        }
      }
    }
  })

  it('does not repeat puzzle ids', () => {
    const ids = new Set<string>()
    for (const band of index.bands) {
      for (const chunk of band.chunks) {
        for (const puzzle of readPacked(chunk.file)) {
          expect(ids.has(puzzle[0]), puzzle[0]).toBe(false)
          ids.add(puzzle[0])
        }
      }
    }
    expect(ids.size).toBe(index.total)
  })
})

describe('daily puzzles', () => {
  it('has one valid puzzle for each day of the year', () => {
    const daily = readPacked(index.daily)
    expect(daily).toHaveLength(index.dailyCount)
    for (const puzzle of daily) {
      validatePuzzle(puzzle, `daily ${puzzle[0]}`)
      validateLegalLine(puzzle, `daily ${puzzle[0]}`)
    }
    expect(new Set(daily.map((puzzle) => puzzle[0])).size).toBe(daily.length)
  })
})
