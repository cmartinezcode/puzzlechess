#!/usr/bin/env node
/**
 * Downloads the Stockfish 19 lite single-threaded WASM build (~1.9 MB).
 * It is loaded lazily, only when the user asks for engine analysis.
 *
 * Stockfish is GPL-3.0. Source: https://github.com/official-stockfish/Stockfish
 */
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'public', 'stockfish')
const VERSION = '19.0.1'
const BASE = `https://unpkg.com/stockfish@${VERSION}`

const FILES = [
  {
    url: `${BASE}/bin/stockfish-19-lite-single.js`,
    out: 'stockfish-19-lite-single.js',
    sha256: 'zLEw1/8pQIUxxH2Fmkn5HVnU9ILQWlPrGjIxpPYkyRo=',
  },
  {
    url: `${BASE}/bin/stockfish-19-lite-single.wasm`,
    out: 'stockfish-19-lite-single.wasm',
    sha256: '7k8RW9stMsrflsraEEoFtewlfXrW9XWCGQtJvHHwlt4=',
  },
  {
    url: `${BASE}/Copying.txt`,
    out: 'Copying.txt',
    sha256: 'Czg9WmPaZE9ijZnDOXbqZIftiaqlnwsyV5kt6sEXHms=',
  },
]

await mkdir(OUT, { recursive: true })

for (const file of FILES) {
  console.log(`Descargando ${file.out}…`)
  const response = await fetch(file.url)
  if (!response.ok) throw new Error(`HTTP ${response.status} al descargar ${file.url}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  const digest = createHash('sha256').update(bytes).digest('base64')
  if (digest !== file.sha256) {
    throw new Error(`SHA-256 no coincide para ${file.out}`)
  }
  await writeFile(path.join(OUT, file.out), bytes)
  console.log(`  ✓ ${(bytes.byteLength / 1024 / 1024).toFixed(2)} MB`)
}

console.log('✓ Stockfish listo en public/stockfish/')
