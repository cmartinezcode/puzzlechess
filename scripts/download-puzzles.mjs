#!/usr/bin/env node
/**
 * Downloads the Lichess puzzle database (CC0) into .cache/.
 * Re-running resumes an interrupted download.
 */
import { mkdir, stat } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CACHE = path.join(ROOT, '.cache')
const FILE = path.join(CACHE, 'lichess_db_puzzle.csv.zst')
const URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst'
const MIN_SIZE = 250 * 1024 * 1024

await mkdir(CACHE, { recursive: true })

try {
  const info = await stat(FILE)
  if (info.size >= MIN_SIZE) {
    console.log(`✓ Base de datos ya descargada (${(info.size / 1024 / 1024).toFixed(1)} MB)`)
    process.exit(0)
  }
} catch {
  // File does not exist yet.
}

console.log('Descargando la base de datos de puzzles de Lichess (~310 MB)…')
const child = spawn(
  'curl',
  ['-L', '-C', '-', '--retry', '3', '--retry-delay', '5', '-o', FILE, URL],
  { stdio: 'inherit' },
)

child.on('exit', (code) => {
  if (code === 0) {
    console.log('✓ Descarga completa')
  } else {
    console.error(`curl terminó con código ${code}`)
    process.exit(code ?? 1)
  }
})

child.on('error', (error) => {
  console.error('No se pudo ejecutar curl. Instala curl o descarga el archivo manualmente:', URL)
  console.error(error.message)
  process.exit(1)
})
