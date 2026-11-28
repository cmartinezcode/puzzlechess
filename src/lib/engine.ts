export type EngineAnalysis = {
  cp: number | null
  mate: number | null
  bestMove: string | null
  pv: string[]
}

let worker: Worker | null = null
let readyPromise: Promise<void> | null = null
let chain: Promise<unknown> = Promise.resolve()

function workerUrl(): string {
  return `${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`
}

function ensureWorker(): Promise<void> {
  if (readyPromise) return readyPromise
  readyPromise = new Promise<void>((resolve, reject) => {
    try {
      worker = new Worker(workerUrl())
    } catch {
      reject(new Error('No se pudo iniciar Stockfish.'))
      return
    }

    const timeout = window.setTimeout(() => {
      cleanup()
      reject(new Error('Stockfish tardó demasiado en cargar.'))
    }, 20_000)

    const cleanup = () => {
      window.clearTimeout(timeout)
      worker?.removeEventListener('message', onMessage)
      worker?.removeEventListener('error', onError)
    }

    const onError = () => {
      cleanup()
      worker?.terminate()
      worker = null
      readyPromise = null
      reject(new Error('No se pudo cargar Stockfish.'))
    }

    const onMessage = (event: MessageEvent) => {
      const text = typeof event.data === 'string' ? event.data : ''
      if (text.includes('uciok')) {
        worker?.postMessage('isready')
      }
      if (text.includes('readyok')) {
        cleanup()
        resolve()
      }
    }

    worker.addEventListener('message', onMessage)
    worker.addEventListener('error', onError)
    worker.postMessage('uci')
  }).catch((error: unknown) => {
    worker?.terminate()
    worker = null
    readyPromise = null
    throw error
  })

  return readyPromise
}

async function runAnalysis(fen: string, depth: number): Promise<EngineAnalysis> {
  await ensureWorker()
  const engine = worker
  if (!engine) throw new Error('El motor no está disponible.')

  return new Promise<EngineAnalysis>((resolve, reject) => {
    let cp: number | null = null
    let mate: number | null = null
    let bestMove: string | null = null
    let pv: string[] = []

    const timeout = window.setTimeout(() => {
      cleanup()
      reject(new Error('El análisis tardó demasiado.'))
    }, 25_000)

    const cleanup = () => {
      window.clearTimeout(timeout)
      engine.removeEventListener('message', onMessage)
      engine.removeEventListener('error', onError)
    }

    const onError = () => {
      cleanup()
      reject(new Error('Stockfish dejó de responder.'))
    }

    const onMessage = (event: MessageEvent) => {
      const text = typeof event.data === 'string' ? event.data : ''
      for (const line of text.split('\n')) {
        if (line.startsWith('info') && line.includes(' pv ')) {
          const scoreMatch = line.match(/score (cp|mate) (-?\d+)/)
          if (scoreMatch) {
            if (scoreMatch[1] === 'cp') {
              cp = Number(scoreMatch[2]) / 100
              mate = null
            } else {
              mate = Number(scoreMatch[2])
              cp = null
            }
          }
          const pvMatch = line.match(/ pv (.+)$/)
          if (pvMatch) pv = pvMatch[1].trim().split(/\s+/).slice(0, 8)
        }
        if (line.startsWith('bestmove')) {
          const move = line.split(/\s+/)[1]
          bestMove = move && move !== '(none)' ? move : null
          cleanup()
          resolve({ cp, mate, bestMove, pv })
          return
        }
      }
    }

    engine.addEventListener('message', onMessage)
    engine.addEventListener('error', onError)
    engine.postMessage(`position fen ${fen}`)
    engine.postMessage(`go depth ${depth}`)
  })
}

/** Serialized so two quick requests never interleave UCI commands. */
export function analyzePosition(fen: string, depth = 14): Promise<EngineAnalysis> {
  const run = chain.then(() => runAnalysis(fen, depth))
  chain = run.catch(() => undefined)
  return run
}

export function destroyEngine(): void {
  worker?.terminate()
  worker = null
  readyPromise = null
}
