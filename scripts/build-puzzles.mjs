#!/usr/bin/env node
/**
 * Builds the compact puzzle packs consumed by the app.
 *
 * Source: https://database.lichess.org/#puzzles (CC0)
 * Output: public/data/index.json, public/data/chunks/*.json, public/data/daily.json
 *
 * Run: npm run data:build
 */
import { createInterface } from 'node:readline'
import { spawn } from 'node:child_process'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { Chess } from 'chess.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DB = path.join(ROOT, '.cache', 'lichess_db_puzzle.csv.zst')
const OUT = path.join(ROOT, 'public', 'data')
const CHUNKS = path.join(OUT, 'chunks')

const TARGET = 30_000
const CHUNK_SIZE = 500
const BAND_SIZE = 200
const FIRST_BAND = 400
const BAND_COUNT = 12
const BACKUP_PER_BAND = 120
const DAILY_TARGET = 366
const DAILY_RESERVOIR = 1_200

const BANDS = Array.from({ length: BAND_COUNT }, (_, i) => FIRST_BAND + i * BAND_SIZE)

// --- Deterministic RNG ------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rng = mulberry32(0x5eed1234)

// --- CSV helpers ------------------------------------------------------------
function parseCsvLine(line) {
  const fields = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else {
        quoted = !quoted
      }
    } else if (char === ',' && !quoted) {
      fields.push(current)
      current = ''
    } else {
      current += char
    }
  }
  fields.push(current)
  return fields
}

function bandOf(rating) {
  const start = Math.max(FIRST_BAND, Math.floor(rating / BAND_SIZE) * BAND_SIZE)
  return Math.min(FIRST_BAND + (BAND_COUNT - 1) * BAND_SIZE, start)
}

function parseRow(line) {
  if (!line || line.startsWith('PuzzleId,')) return null
  const fields = parseCsvLine(line)
  if (fields.length < 8) return null
  const [id, fen, movesRaw, ratingRaw, rdRaw, popularityRaw, playsRaw, themesRaw] = fields
  if (!id || !fen || !movesRaw) return null

  const rating = Number(ratingRaw)
  const rd = Number(rdRaw)
  const popularity = Number(popularityRaw)
  const plays = Number(playsRaw)
  if (!Number.isFinite(rating) || rating < 400 || rating > 3200) return null
  if (!Number.isFinite(rd) || rd > 100) return null
  if (!Number.isFinite(popularity) || popularity < 90) return null
  if (!Number.isFinite(plays) || plays < 500) return null

  const moves = movesRaw.trim().split(/\s+/).filter(Boolean)
  if (moves.length < 2 || moves.length % 2 !== 0) return null

  const themes = themesRaw ? themesRaw.trim().split(/\s+/).filter(Boolean) : []
  return {
    id,
    fen,
    moves,
    rating,
    themes,
    band: bandOf(rating),
  }
}

async function* readRows() {
  let child
  try {
    child = spawn('zstd', ['-dc', DB], { stdio: ['ignore', 'pipe', 'inherit'] })
  } catch (error) {
    throw new Error(`No se pudo ejecutar zstd: ${error.message}`)
  }
  const rl = createInterface({ input: child.stdout, crlfDelay: Infinity })
  try {
    for await (const line of rl) yield line
  } finally {
    rl.close()
    child.kill()
  }
}

function log(message) {
  console.log(message)
}

// --- Pass 1: count eligible puzzles per band and theme ----------------------
log('Pasada 1/2: contando puzzles elegibles…')
const counts = new Map(BANDS.map((band) => [band, 0]))
const themeFrequency = new Map()
let totalRows = 0
let eligible = 0

for await (const line of readRows()) {
  totalRows += 1
  if (totalRows % 500_000 === 0) log(`  ${(totalRows / 1_000_000).toFixed(1)}M filas leídas…`)
  const puzzle = parseRow(line)
  if (!puzzle) continue
  eligible += 1
  counts.set(puzzle.band, (counts.get(puzzle.band) ?? 0) + 1)
  for (const theme of puzzle.themes) {
    themeFrequency.set(theme, (themeFrequency.get(theme) ?? 0) + 1)
  }
}

log(`  Filas totales: ${totalRows.toLocaleString('es-CO')}`)
log(`  Elegibles: ${eligible.toLocaleString('es-CO')}`)
for (const band of BANDS) {
  log(`  ${band}–${band + BAND_SIZE - 1}: ${(counts.get(band) ?? 0).toLocaleString('es-CO')}`)
}
if (eligible < 5_000) {
  throw new Error('Muy pocos puzzles elegibles. Revisa la base de datos o los filtros.')
}

// --- Quotas ----------------------------------------------------------------
const target = Math.min(TARGET, eligible)
const fairShare = Math.floor(target / BANDS.length)
const quotas = new Map()
let assigned = 0
for (const band of BANDS) {
  const quota = Math.min(counts.get(band) ?? 0, fairShare)
  quotas.set(band, quota)
  assigned += quota
}
let remaining = target - assigned
while (remaining > 0) {
  let progressed = false
  for (const band of BANDS) {
    if (remaining <= 0) break
    const count = counts.get(band) ?? 0
    const quota = quotas.get(band) ?? 0
    if (quota < count) {
      quotas.set(band, quota + 1)
      remaining -= 1
      progressed = true
    }
  }
  if (!progressed) break
}

log('Pasada 2/2: muestreando y validando…')
const reservoirs = new Map(BANDS.map((band) => [band, []]))
const seenCounts = new Map(BANDS.map((band) => [band, 0]))
const dailyReservoir = []
let dailySeen = 0
let processed = 0

for await (const line of readRows()) {
  processed += 1
  if (processed % 500_000 === 0) log(`  ${(processed / 1_000_000).toFixed(1)}M filas procesadas…`)
  const puzzle = parseRow(line)
  if (!puzzle) continue

  const quota = quotas.get(puzzle.band) ?? 0
  if (quota > 0) {
    const n = (seenCounts.get(puzzle.band) ?? 0) + 1
    seenCounts.set(puzzle.band, n)
    const reservoir = reservoirs.get(puzzle.band)
    const limit = quota + BACKUP_PER_BAND
    if (reservoir.length < limit) {
      reservoir.push(puzzle)
    } else {
      const j = Math.floor(rng() * n)
      if (j < limit) reservoir[j] = puzzle
    }
  }

  if (puzzle.rating >= 1000 && puzzle.rating <= 2100 && puzzle.themes.length > 0) {
    dailySeen += 1
    if (dailyReservoir.length < DAILY_RESERVOIR) {
      dailyReservoir.push(puzzle)
    } else {
      const j = Math.floor(rng() * dailySeen)
      if (j < DAILY_RESERVOIR) dailyReservoir[j] = puzzle
    }
  }
}

// --- Validate with chess.js -------------------------------------------------
function validatePuzzle(puzzle) {
  try {
    const chess = new Chess(puzzle.fen)
    for (let i = 0; i < puzzle.moves.length; i += 1) {
      const uci = puzzle.moves[i]
      const move = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      })
      if (!move) return false
      if (i === 0 && chess.isGameOver()) return false
    }
    return true
  } catch {
    return false
  }
}

const valid = []
const seenPositions = new Set()
let invalid = 0
let duplicates = 0

for (const band of BANDS) {
  const quota = quotas.get(band) ?? 0
  if (quota === 0) continue
  const reservoir = reservoirs.get(band)
  // Shuffle before validation so the backup pool is not biased.
  shuffle(reservoir)
  let accepted = 0
  for (const puzzle of reservoir) {
    if (accepted >= quota) break
    const key = `${puzzle.fen}|${puzzle.moves.join(' ')}`
    if (seenPositions.has(key)) {
      duplicates += 1
      continue
    }
    if (!validatePuzzle(puzzle)) {
      invalid += 1
      continue
    }
    seenPositions.add(key)
    valid.push(puzzle)
    accepted += 1
  }
  if (accepted < quota) {
    log(`  Aviso: banda ${band} solo aportó ${accepted}/${quota} puzzles válidos`)
  }
}

log(`  Válidos: ${valid.length.toLocaleString('es-CO')} (descartados: ${invalid} inválidos, ${duplicates} duplicados)`)

// --- Theme index ------------------------------------------------------------
const themeCounts = new Map()
for (const puzzle of valid) {
  for (const theme of puzzle.themes) {
    themeCounts.set(theme, (themeCounts.get(theme) ?? 0) + 1)
  }
}
const themes = [...themeCounts.keys()]
  .sort((a, b) => (themeCounts.get(b) ?? 0) - (themeCounts.get(a) ?? 0) || a.localeCompare(b))
  .slice(0, 64)
const themeIndex = new Map(themes.map((theme, index) => [theme, index]))

function themeMasks(puzzle) {
  let mask0 = 0
  let mask1 = 0
  for (const theme of puzzle.themes) {
    const index = themeIndex.get(theme)
    if (index === undefined) continue
    if (index < 32) mask0 = (mask0 | (1 << index)) >>> 0
    else mask1 = (mask1 | (1 << (index - 32))) >>> 0
  }
  return [mask0, mask1]
}

// --- Write chunks -----------------------------------------------------------
await mkdir(CHUNKS, { recursive: true })
// Clean previous generated chunks.
const { readdir } = await import('node:fs/promises')
for (const entry of await readdir(CHUNKS).catch(() => [])) {
  if (entry.endsWith('.json')) await rm(path.join(CHUNKS, entry), { force: true })
}

const bands = []
for (const band of BANDS) {
  const puzzles = valid.filter((puzzle) => puzzle.band === band)
  if (puzzles.length === 0) continue
  shuffle(puzzles)
  const chunks = []
  for (let offset = 0; offset < puzzles.length; offset += CHUNK_SIZE) {
    const slice = puzzles.slice(offset, offset + CHUNK_SIZE)
    const file = `chunks/b${band}-${offset / CHUNK_SIZE}.json`
    const packed = slice.map((puzzle) => {
      const [mask0, mask1] = themeMasks(puzzle)
      return [puzzle.id, puzzle.fen, puzzle.moves.join(' '), puzzle.rating, mask0, mask1]
    })
    await writeFile(path.join(OUT, file), JSON.stringify(packed))
    const ratings = slice.map((puzzle) => puzzle.rating)
    let chunkMask0 = 0
    let chunkMask1 = 0
    for (const puzzle of slice) {
      const [mask0, mask1] = themeMasks(puzzle)
      chunkMask0 = (chunkMask0 | mask0) >>> 0
      chunkMask1 = (chunkMask1 | mask1) >>> 0
    }
    chunks.push({
      file,
      count: slice.length,
      themes: [chunkMask0, chunkMask1],
      min: Math.min(...ratings),
      max: Math.max(...ratings),
    })
  }
  // Ratings above the last band are clamped into it by bandOf(), so widen the
  // declared maximum to the accepted rating ceiling.
  const max = band === BANDS[BANDS.length - 1] ? 3200 : band + BAND_SIZE - 1
  bands.push({ id: `b${band}`, min: band, max, chunks })
}

// --- Daily pack -------------------------------------------------------------
const dailyCandidates = dailyReservoir.filter(validatePuzzle)
shuffle(dailyCandidates)
const daily = []
const dailyIds = new Set()
for (const puzzle of dailyCandidates) {
  if (daily.length >= DAILY_TARGET) break
  if (dailyIds.has(puzzle.id)) continue
  dailyIds.add(puzzle.id)
  const [mask0, mask1] = themeMasks(puzzle)
  daily.push([puzzle.id, puzzle.fen, puzzle.moves.join(' '), puzzle.rating, mask0, mask1])
}
if (daily.length < DAILY_TARGET) {
  for (const puzzle of valid) {
    if (daily.length >= DAILY_TARGET) break
    if (dailyIds.has(puzzle.id)) continue
    dailyIds.add(puzzle.id)
    const [mask0, mask1] = themeMasks(puzzle)
    daily.push([puzzle.id, puzzle.fen, puzzle.moves.join(' '), puzzle.rating, mask0, mask1])
  }
}
await writeFile(path.join(OUT, 'daily.json'), JSON.stringify(daily))

// --- Index ------------------------------------------------------------------
const index = {
  version: 1,
  generatedAt: new Date().toISOString(),
  total: valid.length,
  themes,
  themeCounts: Object.fromEntries(themes.map((theme) => [theme, themeCounts.get(theme) ?? 0])),
  bands,
  daily: 'daily.json',
  dailyCount: daily.length,
}
await writeFile(path.join(OUT, 'index.json'), JSON.stringify(index, null, 2))

// --- Report -----------------------------------------------------------------
const totalBytes = (
  await Promise.all(
    bands.flatMap((band) =>
      band.chunks.map(async (chunk) => (await readFile(path.join(OUT, chunk.file))).byteLength),
    ),
  )
).reduce((sum, bytes) => sum + bytes, 0)

const report = `# Datos de PuzzleChess

- Fuente: [Lichess puzzle database](https://database.lichess.org/#puzzles), licencia **CC0**.
- Generado: ${index.generatedAt}
- Puzzles: **${valid.length.toLocaleString('es-CO')}**
- Bandas de rating: ${bands.map((band) => `${band.min}–${band.max}`).join(', ')}
- Chunks: ${bands.reduce((sum, band) => sum + band.chunks.length, 0)} (máx. ${CHUNK_SIZE} puzzles)
- Tamaño de los chunks: ${(totalBytes / 1024 / 1024).toFixed(2)} MB
- Temas: ${themes.length}
- Puzzle diario: ${daily.length} posiciones
- Filtros: popularidad ≥ 90, ≥ 500 partidas, desviación de rating < 100, validación con chess.js.

Los archivos se generan con \`npm run data:build\`. No editar a mano.
`
await writeFile(path.join(OUT, 'README.md'), report)

log('')
log('✓ Datos generados')
log(`  Puzzles: ${valid.length.toLocaleString('es-CO')}`)
log(`  Chunks: ${bands.reduce((sum, band) => sum + band.chunks.length, 0)}`)
log(`  Tamaño: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`)
log(`  Temas: ${themes.length}`)
log(`  Salida: ${path.relative(ROOT, OUT)}/`)

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}
