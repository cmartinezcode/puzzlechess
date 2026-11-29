import { dayNumber } from './storage'
import type { ChunkMeta, DataIndex, PackedPuzzle, Puzzle, PuzzleSelection } from './types'

const DATA_BASE = `${import.meta.env.BASE_URL}data/`
const CHUNK_CACHE_LIMIT = 8
const TARGET_CANDIDATES = 12
const MAX_CHUNKS = 6

let indexPromise: Promise<DataIndex> | null = null
const chunkCache = new Map<string, Puzzle[]>()
let dailyPromise: Promise<Puzzle[]> | null = null

function rememberChunk(file: string, puzzles: Puzzle[]): void {
  chunkCache.delete(file)
  chunkCache.set(file, puzzles)
  while (chunkCache.size > CHUNK_CACHE_LIMIT) {
    const oldest = chunkCache.keys().next().value
    if (!oldest) break
    chunkCache.delete(oldest)
  }
}

export function getDataIndex(): Promise<DataIndex> {
  if (!indexPromise) {
    indexPromise = fetch(`${DATA_BASE}index.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`No se pudo cargar el índice (${response.status})`)
        return response.json() as Promise<DataIndex>
      })
      .catch((error: unknown) => {
        indexPromise = null
        throw error
      })
  }
  return indexPromise
}

function unpackPuzzle(packed: PackedPuzzle, themeNames: string[]): Puzzle {
  const [id, fen, moves, rating, mask0, mask1] = packed
  const themes: string[] = []
  for (let i = 0; i < 32; i += 1) {
    if (((mask0 >>> i) & 1) === 1 && themeNames[i]) themes.push(themeNames[i])
  }
  for (let i = 0; i < 32; i += 1) {
    if (((mask1 >>> i) & 1) === 1 && themeNames[32 + i]) themes.push(themeNames[32 + i])
  }
  return {
    id,
    fen,
    moves: moves.split(' ').filter(Boolean),
    rating,
    themes,
  }
}

async function loadChunk(chunk: ChunkMeta, index: DataIndex): Promise<Puzzle[]> {
  const cached = chunkCache.get(chunk.file)
  if (cached) {
    rememberChunk(chunk.file, cached)
    return cached
  }
  const response = await fetch(`${DATA_BASE}${chunk.file}`)
  if (!response.ok) throw new Error(`No se pudo cargar el bloque ${chunk.file}`)
  const packed = (await response.json()) as PackedPuzzle[]
  const puzzles = packed.map((entry) => unpackPuzzle(entry, index.themes))
  rememberChunk(chunk.file, puzzles)
  return puzzles
}

function bandDistance(band: { min: number; max: number }, rating: number): number {
  if (rating < band.min) return band.min - rating
  if (rating > band.max) return rating - band.max
  return 0
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function hasTheme(chunk: ChunkMeta, mask: [number, number] | null): boolean {
  if (!mask) return true
  return ((chunk.themes[0] & mask[0]) >>> 0) !== 0 || ((chunk.themes[1] & mask[1]) >>> 0) !== 0
}

function weightedPick(candidates: Puzzle[], rating: number): Puzzle {
  const weights = candidates.map((puzzle) =>
    Math.max(0.15, 1 - Math.abs(puzzle.rating - rating) / 450),
  )
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let ticket = Math.random() * total
  for (let i = 0; i < candidates.length; i += 1) {
    ticket -= weights[i]
    if (ticket <= 0) return candidates[i]
  }
  return candidates[candidates.length - 1]
}

/**
 * Pick a puzzle near the player's rating. It loads chunks lazily and only
 * widens the search when the current band is exhausted.
 */
export async function pickPuzzle(selection: PuzzleSelection): Promise<Puzzle | null> {
  const index = await getDataIndex()
  const seen = new Set(selection.seen)
  const excluded = new Set(selection.exclude ?? [])
  const themeIndex = selection.theme ? index.themes.indexOf(selection.theme) : -1
  const themeMask: [number, number] | null =
    themeIndex >= 0
      ? themeIndex < 32
        ? [(1 << themeIndex) >>> 0, 0]
        : [0, (1 << (themeIndex - 32)) >>> 0]
      : null

  const bands = [...index.bands].sort(
    (a, b) => bandDistance(a, selection.rating) - bandDistance(b, selection.rating),
  )
  const loaded = new Set<string>()
  const candidates: Puzzle[] = []

  const collect = async (band: (typeof bands)[number], strictRating: boolean) => {
    const chunks = shuffle(band.chunks.filter((chunk) => hasTheme(chunk, themeMask)))
    for (const chunk of chunks) {
      if (loaded.has(chunk.file)) continue
      loaded.add(chunk.file)
      let puzzles: Puzzle[]
      try {
        puzzles = await loadChunk(chunk, index)
      } catch {
        // Si un bloque no está disponible (por ejemplo, sin conexión y sin
        // caché), probamos con el siguiente en vez de romper la selección.
        continue
      }
      for (const puzzle of puzzles) {
        if (seen.has(puzzle.id) || excluded.has(puzzle.id)) continue
        if (selection.theme && !puzzle.themes.includes(selection.theme)) continue
        if (strictRating && Math.abs(puzzle.rating - selection.rating) > 220) continue
        candidates.push(puzzle)
      }
      if (candidates.length >= TARGET_CANDIDATES || loaded.size >= MAX_CHUNKS) return
    }
  }

  for (const band of bands) {
    await collect(band, true)
    if (candidates.length >= TARGET_CANDIDATES || loaded.size >= MAX_CHUNKS) break
  }

  if (candidates.length === 0) {
    // Nothing unseen nearby: widen to the whole collection.
    for (const band of bands) {
      await collect(band, false)
      if (candidates.length >= TARGET_CANDIDATES) break
    }
  }

  if (candidates.length === 0) {
    // The player has seen everything (or the theme is exhausted). Repeat old
    // puzzles, but avoid the most recent ones.
    for (const band of bands) {
      for (const chunk of shuffle(band.chunks.filter((entry) => hasTheme(entry, themeMask)))) {
        let puzzles: Puzzle[]
        try {
          puzzles = await loadChunk(chunk, index)
        } catch {
          continue
        }
        for (const puzzle of puzzles) {
          if (excluded.has(puzzle.id)) continue
          if (selection.theme && !puzzle.themes.includes(selection.theme)) continue
          candidates.push(puzzle)
        }
        if (candidates.length >= TARGET_CANDIDATES) break
      }
      if (candidates.length >= TARGET_CANDIDATES) break
    }
  }

  if (candidates.length === 0) return null
  return weightedPick(candidates, selection.rating)
}

export async function getDailyPuzzles(): Promise<Puzzle[]> {
  if (!dailyPromise) {
    const index = await getDataIndex()
    dailyPromise = fetch(`${DATA_BASE}${index.daily}`)
      .then((response) => {
        if (!response.ok) throw new Error('No se pudo cargar el puzzle diario')
        return response.json() as Promise<PackedPuzzle[]>
      })
      .then((packed) => packed.map((entry) => unpackPuzzle(entry, index.themes)))
      .catch((error: unknown) => {
        dailyPromise = null
        throw error
      })
  }
  return dailyPromise
}

export async function getDailyPuzzle(date = new Date()): Promise<Puzzle | null> {
  const puzzles = await getDailyPuzzles()
  if (puzzles.length === 0) return null
  const index = ((dayNumber(date) % puzzles.length) + puzzles.length) % puzzles.length
  return puzzles[index]
}

export function clearDataCache(): void {
  chunkCache.clear()
  indexPromise = null
  dailyPromise = null
}
