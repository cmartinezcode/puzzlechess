import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { Color, Square } from 'chess.js'
import type { DrawShape } from '@lichess-org/chessground/draw'
import type { Key } from '@lichess-org/chessground/types'
import { Board } from './Board'
import { Icon } from './Icon'
import { useAppStore } from '../store/useAppStore'
import { getDailyPuzzle, pickPuzzle } from '../lib/puzzleSource'
import { nextReview, nextReviewCount } from '../lib/srs'
import { playSound, vibrate } from '../lib/sound'
import { formatDuration, formatTime, todayLabel } from '../lib/format'
import { themeLabel, primaryTheme } from '../lib/themes'
import { analyzePosition } from '../lib/engine'
import type { EngineAnalysis } from '../lib/engine'
import { formatRatingDelta, ratingLevel } from '../lib/rating'
import { todayKey } from '../lib/storage'
import type { Mode, Puzzle, Side } from '../lib/types'

type GameStatus =
  | 'loading'
  | 'playing'
  | 'solved'
  | 'failed'
  | 'finished'
  | 'empty'
  | 'error'

type PuzzlePlayerProps = {
  mode: Mode
  theme?: string
  rushMinutes?: 3 | 5
}

type PromotionPiece = 'q' | 'r' | 'b' | 'n'

const PROMOTION_GLYPHS: Record<Side, Record<PromotionPiece, string>> = {
  white: { q: '♕', r: '♖', b: '♗', n: '♘' },
  black: { q: '♛', r: '♜', b: '♝', n: '♞' },
}

function toMove(uci: string) {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  }
}

function sideOf(color: Color): Side {
  return color === 'w' ? 'white' : 'black'
}

function sanOf(fen: string, uci: string): string {
  try {
    const chess = new Chess(fen)
    return chess.move(toMove(uci))?.san ?? ''
  } catch {
    return ''
  }
}

function evalLabel(analysis: EngineAnalysis): string {
  if (analysis.mate !== null) {
    const moves = Math.abs(analysis.mate)
    return analysis.mate > 0 ? `Mate en ${moves}` : `Mate en contra en ${moves}`
  }
  if (analysis.cp !== null) {
    const value = analysis.cp
    return `${value > 0 ? '+' : ''}${value.toFixed(2)}`
  }
  return '—'
}

export function PuzzlePlayer({ mode, theme, rushMinutes }: PuzzlePlayerProps) {
  const settings = useAppStore((state) => state.settings)
  const progress = useAppStore((state) => state.progress)
  const recordResult = useAppStore((state) => state.recordResult)
  const recordRushScore = useAppStore((state) => state.recordRushScore)
  const recordStreakScore = useAppStore((state) => state.recordStreakScore)

  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [fen, setFen] = useState(() => new Chess().fen())
  const [orientation, setOrientation] = useState<Side>('white')
  const [playerColor, setPlayerColor] = useState<Side>('white')
  const [turn, setTurn] = useState<Side>('white')
  const [lastMove, setLastMove] = useState<[Key, Key] | null>(null)
  const [check, setCheck] = useState(false)
  const [status, setStatus] = useState<GameStatus>('loading')
  const [step, setStep] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [hints, setHints] = useState(0)
  const [timeMs, setTimeMs] = useState(0)
  const [hintShapes, setHintShapes] = useState<DrawShape[]>([])
  const [solutionShapes, setSolutionShapes] = useState<DrawShape[]>([])
  const [solutionText, setSolutionText] = useState('')
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Key
    to: Key
  } | null>(null)
  const [result, setResult] = useState<{ before: number; after: number } | null>(null)
  const [message, setMessage] = useState('')
  const [boardReset, setBoardReset] = useState(0)
  const [rushScore, setRushScore] = useState(0)
  const [strikes, setStrikes] = useState(0)
  const [rushEndsAt, setRushEndsAt] = useState<number | null>(null)
  const [rushEndReason, setRushEndReason] = useState<'time' | 'strikes'>('time')
  const [now, setNow] = useState(() => Date.now())
  const [streakScore, setStreakScore] = useState(0)
  const [analysis, setAnalysis] = useState<EngineAnalysis | null>(null)
  const [analysisError, setAnalysisError] = useState('')
  const [analysisLoading, setAnalysisLoading] = useState(false)

  const chessRef = useRef<Chess | null>(null)
  const puzzleRef = useRef<Puzzle | null>(null)
  const moveIndexRef = useRef(1)
  const sessionRef = useRef(0)
  const startTimeRef = useRef(Date.now())
  const hintsRef = useRef(0)
  const resultRecordedRef = useRef(false)
  const recentIdsRef = useRef<string[]>([])
  const rushEndsAtRef = useRef<number | null>(null)
  const rushScoreRef = useRef(0)
  const strikesRef = useRef(0)
  const rushEndedRef = useRef(false)
  const streakScoreRef = useRef(0)
  const nextTimerRef = useRef<number | null>(null)
  const replyTimerRef = useRef<number | null>(null)

  const sfx = useCallback((name: Parameters<typeof playSound>[0]) => {
    if (useAppStore.getState().settings.sound) playSound(name)
  }, [])

  const buzz = useCallback((pattern: number | number[]) => {
    if (useAppStore.getState().settings.haptics) vibrate(pattern)
  }, [])

  const clearNextTimer = useCallback(() => {
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current)
      nextTimerRef.current = null
    }
  }, [])

  const clearReplyTimer = useCallback(() => {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current)
      replyTimerRef.current = null
    }
  }, [])

  const loadPuzzle = useCallback(async () => {
    clearNextTimer()
    clearReplyTimer()
    sessionRef.current += 1
    const token = sessionRef.current

    puzzleRef.current = null
    chessRef.current = null
    setPuzzle(null)
    setStatus('loading')
    setMessage('')
    setResult(null)
    setMistakes(0)
    setHints(0)
    setTimeMs(0)
    setStep(0)
    setHintShapes([])
    setSolutionShapes([])
    setSolutionText('')
    setPendingPromotion(null)
    setAnalysis(null)
    setAnalysisError('')
    setAnalysisLoading(false)
    hintsRef.current = 0
    resultRecordedRef.current = false

    const current = useAppStore.getState().progress
    let next: Puzzle | null = null
    try {
      if (mode === 'daily') {
        next = await getDailyPuzzle()
      } else if (mode === 'review') {
        next = nextReview(current.reviews)?.puzzle ?? null
      } else {
        next = await pickPuzzle({
          rating: current.rating,
          theme: mode === 'theme' ? theme : undefined,
          seen: current.seen,
          exclude: recentIdsRef.current,
        })
      }
    } catch (error) {
      if (sessionRef.current !== token) return
      setStatus('error')
      setMessage(
        error instanceof Error ? error.message : 'No se pudo cargar el puzzle. Inténtalo de nuevo.',
      )
      return
    }

    if (sessionRef.current !== token) return
    if (!next) {
      setStatus(mode === 'review' ? 'empty' : 'error')
      setMessage(
        mode === 'review'
          ? 'No tienes repasos pendientes. Vuelve mañana o entrena un puzzle nuevo.'
          : 'No se encontraron puzzles. Revisa los datos e inténtalo de nuevo.',
      )
      return
    }

    const chess = new Chess(next.fen)
    const first = next.moves[0]
    const applied = chess.move(toMove(first))
    if (!applied) {
      setStatus('error')
      setMessage('Este puzzle contiene una jugada inválida.')
      return
    }

    chessRef.current = chess
    puzzleRef.current = next
    moveIndexRef.current = 1
    startTimeRef.current = Date.now()
    recentIdsRef.current = [...recentIdsRef.current.slice(-24), next.id]

    setPuzzle(next)
    setFen(chess.fen())
    setTurn(sideOf(chess.turn()))
    setPlayerColor(sideOf(chess.turn()))
    setOrientation(sideOf(chess.turn()))
    setLastMove([first.slice(0, 2) as Key, first.slice(2, 4) as Key])
    setCheck(chess.inCheck())
    setStatus('playing')
  }, [clearNextTimer, clearReplyTimer, mode, theme])

  const scheduleNext = useCallback(
    (delay: number) => {
      clearNextTimer()
      nextTimerRef.current = window.setTimeout(() => {
        nextTimerRef.current = null
        void loadPuzzle()
      }, delay)
    },
    [clearNextTimer, loadPuzzle],
  )

  const finishRush = useCallback(
    (reason?: string) => {
      if (rushEndedRef.current) return
      rushEndedRef.current = true
      clearNextTimer()
      clearReplyTimer()
      const score = rushScoreRef.current
      if (rushMinutes) recordRushScore(rushMinutes, score)
      setStatus('finished')
      setRushEndsAt(null)
      rushEndsAtRef.current = null
      setRushEndReason(reason ? 'strikes' : 'time')
      setMessage(
        reason ??
          `Tiempo agotado. Resolviste ${score} ${score === 1 ? 'puzzle' : 'puzzles'}.`,
      )
      sfx('success')
    },
    [clearNextTimer, clearReplyTimer, recordRushScore, rushMinutes, sfx],
  )

  const finishStreak = useCallback(() => {
    clearNextTimer()
    clearReplyTimer()
    recordStreakScore(streakScoreRef.current)
    setStatus('finished')
  }, [clearNextTimer, clearReplyTimer, recordStreakScore])

  const handleFail = useCallback(
    (reason: string) => {
      const currentPuzzle = puzzleRef.current
      if (!currentPuzzle || resultRecordedRef.current) return
      resultRecordedRef.current = true
      const elapsed = Date.now() - startTimeRef.current
      const rating = recordResult({
        puzzle: currentPuzzle,
        solved: false,
        hints: hintsRef.current,
        timeMs: elapsed,
        mode,
      })
      setResult(rating)
      setTimeMs(elapsed)
      setStatus('failed')
      setMessage(reason)
      sfx('error')
      buzz(90)
    },
    [buzz, mode, recordResult, sfx],
  )

  const handleSolved = useCallback(() => {
    const currentPuzzle = puzzleRef.current
    if (!currentPuzzle || resultRecordedRef.current) return
    resultRecordedRef.current = true
    const elapsed = Date.now() - startTimeRef.current
    const rating = recordResult({
      puzzle: currentPuzzle,
      solved: true,
      hints: hintsRef.current,
      timeMs: elapsed,
      mode,
    })
    setResult(rating)
    setTimeMs(elapsed)
    setStatus('solved')
    setMessage(hintsRef.current > 0 ? '¡Resuelto con ayuda!' : '¡Correcto!')
    sfx('success')
    buzz([25, 35, 25])

    if (mode === 'rush') {
      const nextScore = rushScoreRef.current + 1
      rushScoreRef.current = nextScore
      setRushScore(nextScore)
      if (rushMinutes) recordRushScore(rushMinutes, nextScore)
      if (Date.now() >= (rushEndsAtRef.current ?? 0)) {
        finishRush()
      } else {
        scheduleNext(550)
      }
      return
    }

    if (mode === 'streak') {
      const nextScore = streakScoreRef.current + 1
      streakScoreRef.current = nextScore
      setStreakScore(nextScore)
      recordStreakScore(nextScore)
      scheduleNext(650)
      return
    }

    if (mode !== 'daily' && useAppStore.getState().settings.autoNext) {
      scheduleNext(1200)
    }
  }, [
    buzz,
    finishRush,
    mode,
    recordResult,
    recordRushScore,
    recordStreakScore,
    rushMinutes,
    scheduleNext,
    sfx,
  ])

  const handleWrongMove = useCallback(() => {
    setMistakes((value) => value + 1)
    setBoardReset((value) => value + 1)
    sfx('error')
    buzz(80)

    if (mode === 'rush') {
      strikesRef.current += 1
      setStrikes(strikesRef.current)
      if (strikesRef.current >= 3) {
        handleFail('Tres fallos. Fin de la partida.')
        finishRush(
          `Tres fallos. Resolviste ${rushScoreRef.current} ${
            rushScoreRef.current === 1 ? 'puzzle' : 'puzzles'
          }.`,
        )
      } else {
        handleFail('Fallaste. Siguiente puzzle…')
        scheduleNext(900)
      }
      return
    }

    if (mode === 'streak') {
      handleFail('Fallaste. Fin de la racha.')
      finishStreak()
      return
    }

    setMessage('Esa no es la jugada. Prueba otra vez.')
  }, [buzz, finishRush, finishStreak, handleFail, mode, scheduleNext, sfx])

  const attemptMove = useCallback(
    (from: Key, to: Key, promotion?: string) => {
      const chess = chessRef.current
      const currentPuzzle = puzzleRef.current
      if (
        !chess ||
        !currentPuzzle ||
        status !== 'playing' ||
        turn !== playerColor
      ) {
        return
      }

      const legal = chess
        .moves({ square: from as Square, verbose: true })
        .find(
          (move) => move.to === to && (move.promotion ?? '') === (promotion ?? ''),
        )
      if (!legal) return

      const expected = currentPuzzle.moves[moveIndexRef.current]
      if (`${from}${to}${promotion ?? ''}` !== expected) {
        handleWrongMove()
        return
      }

      const applied = chess.move({ from, to, promotion })
      if (!applied) return

      const nextIndex = moveIndexRef.current + 1
      moveIndexRef.current = nextIndex
      setFen(chess.fen())
      setTurn(sideOf(chess.turn()))
      setLastMove([from, to])
      setCheck(chess.inCheck())
      setHintShapes([])
      setStep((value) => value + 1)
      sfx(applied.captured ? 'capture' : 'move')

      if (nextIndex >= currentPuzzle.moves.length) {
        handleSolved()
        return
      }

      const token = sessionRef.current
      clearReplyTimer()
      replyTimerRef.current = window.setTimeout(() => {
        replyTimerRef.current = null
        if (sessionRef.current !== token) return
        const reply = currentPuzzle.moves[nextIndex]
        const replyMove = chess.move(toMove(reply))
        if (!replyMove) return
        moveIndexRef.current = nextIndex + 1
        setFen(chess.fen())
        setTurn(sideOf(chess.turn()))
        setLastMove([reply.slice(0, 2) as Key, reply.slice(2, 4) as Key])
        setCheck(chess.inCheck())
        sfx(replyMove.captured ? 'capture' : 'move')
      }, 340)
    },
    [
      clearReplyTimer,
      handleSolved,
      handleWrongMove,
      playerColor,
      sfx,
      status,
      turn,
    ],
  )

  const onPromotion = useCallback(
    (from: Key, to: Key): boolean => {
      const chess = chessRef.current
      if (!chess || status !== 'playing' || turn !== playerColor) return false
      const promotions = chess
        .moves({ square: from as Square, verbose: true })
        .filter((move) => move.to === to && move.promotion)
      if (promotions.length === 0) return false
      setPendingPromotion({ from, to })
      setMessage('Elige la pieza de promoción.')
      sfx('click')
      return true
    },
    [playerColor, sfx, status, turn],
  )

  const choosePromotion = useCallback(
    (piece: PromotionPiece) => {
      const pending = pendingPromotion
      setPendingPromotion(null)
      if (!pending) return
      attemptMove(pending.from, pending.to, piece)
    },
    [attemptMove, pendingPromotion],
  )

  const showHint = useCallback(() => {
    const currentPuzzle = puzzleRef.current
    const chess = chessRef.current
    if (
      !currentPuzzle ||
      !chess ||
      status !== 'playing' ||
      turn !== playerColor ||
      mode === 'rush' ||
      mode === 'streak'
    ) {
      return
    }
    const expected = currentPuzzle.moves[moveIndexRef.current]
    if (!expected) return

    const nextHints = hintsRef.current + 1
    hintsRef.current = nextHints
    setHints(nextHints)

    const from = expected.slice(0, 2) as Key
    const to = expected.slice(2, 4) as Key
    if (nextHints === 1) {
      setHintShapes([{ orig: from, brush: 'green' }])
      setMessage('Mueve la pieza de la casilla resaltada.')
    } else if (nextHints === 2) {
      setHintShapes([{ orig: from, dest: to, brush: 'green' }])
      setMessage('La jugada va de la casilla de origen a la de destino.')
    } else {
      const san = sanOf(chess.fen(), expected)
      setHintShapes([{ orig: from, dest: to, brush: 'green' }])
      setMessage(san ? `La jugada es ${san}.` : 'Sigue la flecha.')
    }
    sfx('click')
  }, [mode, playerColor, sfx, status, turn])

  const revealSolution = useCallback(() => {
    const currentPuzzle = puzzleRef.current
    const chess = chessRef.current
    if (!currentPuzzle || !chess) return
    if (status === 'solved' || status === 'finished' || status === 'loading') return
    if (status === 'playing' && turn !== playerColor) return

    if (!resultRecordedRef.current) {
      handleFail('Solución mostrada. Este puzzle cuenta como fallado.')
    }

    const startIndex = moveIndexRef.current
    const copy = new Chess(chess.fen())
    const shapes: DrawShape[] = []
    const sans: string[] = []
    for (let index = startIndex; index < currentPuzzle.moves.length; index += 1) {
      const uci = currentPuzzle.moves[index]
      const move = copy.move(toMove(uci))
      if (!move) break
      sans.push(move.san)
      if (index === startIndex) {
        shapes.push({
          orig: uci.slice(0, 2) as Key,
          dest: uci.slice(2, 4) as Key,
          brush: 'blue',
        })
      }
    }
    setSolutionShapes(shapes)
    setSolutionText(sans.join(' '))
    setHintShapes([])
    if (sans.length > 0) {
      setMessage(`Solución: ${sans.join(' ')}`)
    }
  }, [handleFail, playerColor, status, turn])

  const restart = useCallback(() => {
    clearNextTimer()
    clearReplyTimer()
    if (mode === 'rush' && rushMinutes) {
      rushEndedRef.current = false
      rushScoreRef.current = 0
      setRushScore(0)
      strikesRef.current = 0
      setStrikes(0)
      setRushEndReason('time')
      const end = Date.now() + rushMinutes * 60_000
      rushEndsAtRef.current = end
      setRushEndsAt(end)
      setNow(Date.now())
    }
    if (mode === 'streak') {
      streakScoreRef.current = 0
      setStreakScore(0)
    }
    void loadPuzzle()
  }, [clearNextTimer, clearReplyTimer, loadPuzzle, mode, rushMinutes])

  const runAnalysis = useCallback(async () => {
    if (analysisLoading) return
    setAnalysisLoading(true)
    setAnalysisError('')
    try {
      const value = await analyzePosition(fen, 14)
      setAnalysis(value)
    } catch (error) {
      setAnalysisError(
        error instanceof Error ? error.message : 'No se pudo analizar la posición.',
      )
    } finally {
      setAnalysisLoading(false)
    }
  }, [analysisLoading, fen])

  useEffect(() => {
    if (mode !== 'rush' || !rushMinutes) return
    const end = Date.now() + rushMinutes * 60_000
    rushEndsAtRef.current = end
    setRushEndsAt(end)
    setNow(Date.now())
    rushEndedRef.current = false
    rushScoreRef.current = 0
    setRushScore(0)
    strikesRef.current = 0
    setStrikes(0)
    setRushEndReason('time')
  }, [mode, rushMinutes])

  useEffect(() => {
    if (mode !== 'streak') return
    streakScoreRef.current = 0
    setStreakScore(0)
  }, [mode])

  useEffect(() => {
    void loadPuzzle()
    return () => {
      sessionRef.current += 1
      clearNextTimer()
      clearReplyTimer()
    }
  }, [clearNextTimer, clearReplyTimer, loadPuzzle])

  useEffect(() => {
    if (mode !== 'rush' || !rushEndsAt) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [mode, rushEndsAt])

  const remaining =
    status === 'finished'
      ? 0
      : rushEndsAt
        ? Math.max(0, rushEndsAt - now)
        : rushMinutes
          ? rushMinutes * 60_000
          : 0

  useEffect(() => {
    if (mode === 'rush' && rushEndsAt && remaining <= 0 && status === 'playing') {
      finishRush()
    }
  }, [finishRush, mode, remaining, rushEndsAt, status])

  const isPlayerTurn =
    status === 'playing' && turn === playerColor && pendingPromotion === null

  const dests = useMemo(() => {
    const map = new Map<Key, Key[]>()
    const chess = chessRef.current
    if (!chess || !isPlayerTurn) return map
    for (const move of chess.moves({ verbose: true })) {
      const from = move.from as Key
      const to = move.to as Key
      const list = map.get(from)
      if (list) {
        if (!list.includes(to)) list.push(to)
      } else {
        map.set(from, [to])
      }
    }
    return map
  }, [fen, isPlayerTurn])

  const autoShapes = useMemo(
    () => (solutionShapes.length > 0 ? solutionShapes : hintShapes),
    [hintShapes, solutionShapes],
  )

  const pvSan = useMemo(() => {
    if (!analysis || analysis.pv.length === 0) return ''
    const chess = new Chess(fen)
    const sans: string[] = []
    for (const uci of analysis.pv) {
      const move = chess.move(toMove(uci))
      if (!move) break
      sans.push(move.san)
    }
    return sans.join(' ')
  }, [analysis, fen])

  const modeTitle =
    mode === 'train'
      ? 'Entrenamiento'
      : mode === 'theme'
        ? theme
          ? themeLabel(theme)
          : 'Tema'
        : mode === 'daily'
          ? 'Puzzle del día'
          : mode === 'review'
            ? 'Repaso espaciado'
            : mode === 'rush'
              ? `Puzzle Rush · ${rushMinutes} min`
              : 'Racha'

  const modeSubtitle =
    mode === 'train'
      ? 'Puzzles a tu medida'
      : mode === 'theme'
        ? 'Práctica por tema'
        : mode === 'daily'
          ? todayLabel()
          : mode === 'review'
            ? `${nextReviewCount(progress)} repasos pendientes`
            : mode === 'rush'
              ? 'Resuelve todo lo que puedas'
              : 'Un fallo y se acaba'

  const totalSteps = puzzle ? puzzle.moves.length / 2 : 0
  const level = ratingLevel(progress.rating)
  const isDailySolved =
    progress.daily?.date === todayKey() && progress.daily.solved === true
  const showRatedDelta =
    result !== null && mode !== 'rush' && mode !== 'streak' && result.after !== result.before

  return (
    <div className="page train-page">
      <div className="page-head train-head">
        <div>
          <p className="eyebrow">{modeSubtitle}</p>
          <h1>{modeTitle}</h1>
        </div>
        <div className="head-hud">
          <div className="rating-chip" title={`Nivel: ${level.label}`}>
            <span className="rating-chip__value">{progress.rating}</span>
            <span className="rating-chip__label">{level.label}</span>
          </div>
          <div className="streak-chip" title="Racha actual">
            <Icon name="flame" size={18} />
            <span>{progress.streak}</span>
          </div>
        </div>
      </div>

      {mode === 'rush' && (
        <div className="rush-bar">
          <div className="rush-bar__row">
            <span className="rush-timer">
              <Icon name="clock" size={18} />
              {formatTime(remaining)}
            </span>
            <span className="rush-score">
              <Icon name="zap" size={18} />
              {rushScore}
            </span>
            <span className="rush-strikes" aria-label={`${strikes} de 3 fallos`}>
              {[0, 1, 2].map((index) => (
                <span
                  key={index}
                  className={`strike${index < strikes ? ' is-lost' : ''}`}
                />
              ))}
            </span>
          </div>
          <div className="rush-progress">
            <span
              style={{
                width: `${rushMinutes ? (remaining / (rushMinutes * 60_000)) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      )}

      {mode === 'streak' && (
        <div className="rush-bar rush-bar--streak">
          <div className="rush-bar__row">
            <span className="rush-score">
              <Icon name="flame" size={18} />
              Racha: {streakScore}
            </span>
            <span className="muted">Récord: {progress.streakBest}</span>
          </div>
        </div>
      )}

      <div className="train-layout">
        <section className="board-column" aria-label="Tablero y controles">
          <div className="board-controls">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={showHint}
              disabled={!isPlayerTurn || mode === 'rush' || mode === 'streak'}
              title="Pista (no disponible en Rush ni Racha)"
            >
              <Icon name="bulb" size={18} />
              Pista
              {hints > 0 && <span className="btn-count">{hints}</span>}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={revealSolution}
              disabled={
                status !== 'playing' ||
                !isPlayerTurn ||
                mode === 'rush' ||
                mode === 'streak'
              }
            >
              <Icon name="eye" size={18} />
              Solución
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setOrientation((value) => (value === 'white' ? 'black' : 'white'))}
            >
              <Icon name="rotate" size={18} />
              Girar
            </button>
          </div>

          {(status === 'solved' || status === 'failed') && (
            <div className="result-next-bar">
              {mode === 'daily' ? (
                <>
                  <a className="btn btn-primary" href="#/train">
                    Entrenar ahora
                    <Icon name="arrowRight" size={18} />
                  </a>
                  <a className="btn btn-ghost" href="#/">
                    Inicio
                  </a>
                </>
              ) : (
                <button type="button" className="btn btn-primary" onClick={() => void loadPuzzle()}>
                  Siguiente <span className="next-word">puzzle</span>
                  <Icon name="arrowRight" size={18} />
                </button>
              )}
            </div>
          )}

          <div className="board-frame">
            <Board
              fen={fen}
              orientation={orientation}
              turn={turn}
              lastMove={lastMove}
              check={check}
              movable={isPlayerTurn}
              dests={dests}
              autoShapes={autoShapes}
              coordinates={settings.coordinates}
              showDests={settings.showLegal}
              boardTheme={settings.board}
              resetKey={boardReset}
              onMove={(from, to) => attemptMove(from, to)}
              onPromotion={onPromotion}
            />
            {status === 'loading' && (
              <div className="board-overlay">
                <span className="spinner" />
                <span>Cargando puzzle…</span>
              </div>
            )}
            {pendingPromotion && (
              <div className="promotion-overlay" role="dialog" aria-label="Elige la pieza">
                <div className="promotion-title">Promociona a</div>
                <div className="promotion-options">
                  {(['q', 'r', 'b', 'n'] as PromotionPiece[]).map((piece) => (
                    <button
                      key={piece}
                      type="button"
                      className="promotion-piece"
                      onClick={() => choosePromotion(piece)}
                      aria-label={
                        piece === 'q'
                          ? 'Dama'
                          : piece === 'r'
                            ? 'Torre'
                            : piece === 'b'
                              ? 'Alfil'
                              : 'Caballo'
                      }
                    >
                      {PROMOTION_GLYPHS[playerColor][piece]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {(status === 'solved' || status === 'failed') && (
            <div className={`panel-card result-card ${status === 'solved' ? 'is-success' : 'is-fail'}`}>
              <div className="result-head">
                <span className="result-icon">
                  <Icon name={status === 'solved' ? 'check' : 'x'} size={22} />
                </span>
                <div>
                  <h3>{status === 'solved' ? '¡Resuelto!' : 'No resuelto'}</h3>
                  <p className="muted">
                    {status === 'solved'
                      ? hints > 0
                        ? 'Buen trabajo, aunque usaste pistas.'
                        : 'Solución perfecta.'
                      : 'Revisa la solución y vuelve a intentarlo.'}
                  </p>
                </div>
                {showRatedDelta && result && (
                  <span
                    className={`delta ${result.after > result.before ? 'is-up' : 'is-down'}`}
                  >
                    {formatRatingDelta(result.before, result.after)}
                  </span>
                )}
              </div>

              <div className="result-stats">
                <span>
                  <Icon name="clock" size={16} /> {formatDuration(timeMs)}
                </span>
                <span>
                  <Icon name="bulb" size={16} /> {hints} pista{hints === 1 ? '' : 's'}
                </span>
                <span>
                  <Icon name="target" size={16} /> {mistakes} fallo{mistakes === 1 ? '' : 's'}
                </span>
              </div>

              {solutionText && (
                <div className="solution-box">
                  <span className="solution-label">Solución</span>
                  <strong>{solutionText}</strong>
                </div>
              )}

              <div className="result-actions">
                {mode === 'daily' ? (
                  <>
                    <a className="btn btn-primary" href="#/train">
                      Entrenar ahora
                      <Icon name="arrowRight" size={18} />
                    </a>
                    <a className="btn btn-ghost" href="#/">
                      Inicio
                    </a>
                  </>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={() => void loadPuzzle()}>
                    Siguiente puzzle
                    <Icon name="arrowRight" size={18} />
                  </button>
                )}
              </div>
            </div>
          )}

          {message && status === 'playing' && (
            <div className="message-bar" role="status">
              {message}
            </div>
          )}

          <div className="board-caption">
            <span>
              <Icon name="target" size={16} /> {puzzle ? puzzle.rating : '—'} ELO
            </span>
            <span>
              <Icon name="board" size={16} /> Juegas con{' '}
              {playerColor === 'white' ? 'blancas' : 'negras'}
            </span>
            <span>
              <Icon name="bulb" size={16} /> {mistakes} fallo{mistakes === 1 ? '' : 's'}
            </span>
          </div>
        </section>

        <aside className="train-panel" aria-label="Información del puzzle">
          {puzzle ? (
            <div className="panel-card puzzle-meta">
              <div className="meta-top">
                <span className="rating-badge">{puzzle.rating}</span>
                <span className="turn-pill">
                  {isPlayerTurn ? 'Tu turno' : status === 'playing' ? 'Turno rival' : 'Puzzle'}
                </span>
                {isDailySolved && mode === 'daily' && (
                  <span className="solved-pill">
                    <Icon name="check" size={14} /> Hoy
                  </span>
                )}
              </div>
              <div className="chips">
                {puzzle.themes.slice(0, 4).map((item) => (
                  <a
                    key={item}
                    className="chip"
                    href={`#/theme/${encodeURIComponent(item)}`}
                    title={`Entrenar ${themeLabel(item)}`}
                  >
                    {themeLabel(item)}
                  </a>
                ))}
              </div>
              <div className="step-row">
                <span>
                  Paso {step} de {totalSteps}
                </span>
                <div className="step-dots" aria-hidden="true">
                  {Array.from({ length: totalSteps }, (_, index) => (
                    <span
                      key={index}
                      className={`step-dot${index < step ? ' is-done' : ''}`}
                    />
                  ))}
                </div>
              </div>
              <div className="meta-foot">
                <span>
                  <Icon name="flame" size={16} /> Racha {progress.streak}
                </span>
                <span>
                  <Icon name="trophy" size={16} /> Mejor {progress.bestStreak}
                </span>
                <span>
                  <Icon name="chart" size={16} /> {progress.solved} resueltos
                </span>
              </div>
            </div>
          ) : (
            <div className="panel-card skeleton-card">
              <span className="skeleton-line" />
              <span className="skeleton-line short" />
              <span className="skeleton-line" />
            </div>
          )}

          {status === 'playing' && (
            <div className="panel-card tips-card">
              <h3>
                <Icon name="bulb" size={18} /> Cómo resolver
              </h3>
              <p>
                {mode === 'rush'
                  ? `Tienes ${rushMinutes} minutos. Cada acierto suma; tres fallos terminan la partida.`
                  : mode === 'streak'
                    ? 'Resuelve seguidos sin fallar. Un solo error termina la racha.'
                    : mode === 'review'
                      ? 'Estás repasando un puzzle que fallaste. Si aciertas, volverá más adelante.'
                      : mode === 'daily'
                        ? 'El rival ya movió. Encuentra la mejor jugada para tu color.'
                        : 'El rival ya movió. Encuentra la mejor jugada para tu color.'}
              </p>
              <p className="muted">
                {primaryTheme(puzzle?.themes ?? [])
                  ? `Tema principal: ${themeLabel(primaryTheme(puzzle?.themes ?? []) ?? '')}.`
                  : 'Arrastra o toca una pieza para mover.'}
              </p>
            </div>
          )}

          {status === 'finished' && (
            <div className="panel-card summary-card">
              <span className="summary-icon">
                <Icon
                  name={
                    mode === 'rush'
                      ? rushEndReason === 'strikes'
                        ? 'x'
                        : 'clock'
                      : 'flame'
                  }
                  size={26}
                />
              </span>
              <h3>
                {mode === 'rush'
                  ? rushEndReason === 'strikes'
                    ? 'Tres fallos'
                    : 'Tiempo agotado'
                  : 'Fin de la racha'}
              </h3>
              <p className="summary-score">{mode === 'rush' ? rushScore : streakScore}</p>
              <p className="muted">
                {mode === 'rush'
                  ? `Puzzles resueltos · Mejor: ${rushMinutes ? progress.rushBest[rushMinutes] : 0}`
                  : `Aciertos seguidos · Récord: ${progress.streakBest}`}
              </p>
              {mode === 'rush' && (
                <p className="muted small">Fallos: {strikes} de 3</p>
              )}
              <div className="result-actions">
                <button type="button" className="btn btn-primary" onClick={restart}>
                  <Icon name="refresh" size={18} />
                  Otra vez
                </button>
                <a className="btn btn-ghost" href="#/">
                  Inicio
                </a>
              </div>
            </div>
          )}

          {(status === 'empty' || status === 'error') && (
            <div className="panel-card empty-card">
              <span className="empty-icon">
                <Icon name={status === 'error' ? 'alert' : 'check'} size={26} />
              </span>
              <h3>{status === 'error' ? 'Algo salió mal' : 'Todo al día'}</h3>
              <p className="muted">{message}</p>
              <div className="result-actions">
                {status === 'error' && (
                  <button type="button" className="btn btn-primary" onClick={() => void loadPuzzle()}>
                    <Icon name="refresh" size={18} />
                    Reintentar
                  </button>
                )}
                <a className="btn btn-ghost" href="#/train">
                  Entrenar
                </a>
                <a className="btn btn-ghost" href="#/">
                  Inicio
                </a>
              </div>
            </div>
          )}

          {(status === 'solved' || status === 'failed') &&
            mode !== 'rush' &&
            mode !== 'streak' && (
              <div className="panel-card analysis-card">
                <div className="analysis-head">
                  <h3>
                    <Icon name="target" size={18} /> Análisis
                  </h3>
                  <span className="muted small">Stockfish 19 · GPLv3</span>
                </div>
                {analysis ? (
                  <>
                    <div className="eval-row">
                      <span className="eval-value">{evalLabel(analysis)}</span>
                      <span className="muted small">Mejor jugada</span>
                    </div>
                    {analysis.bestMove && (
                      <p className="analysis-line">
                        <strong>{sanOf(fen, analysis.bestMove) || analysis.bestMove}</strong>
                        {pvSan ? <span className="muted"> · {pvSan}</span> : null}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="muted small">
                    Carga el motor solo cuando quieras ver la evaluación de la posición final.
                  </p>
                )}
                {analysisError && <p className="form-error">{analysisError}</p>}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => void runAnalysis()}
                  disabled={analysisLoading}
                >
                  {analysisLoading ? (
                    <>
                      <span className="spinner spinner--sm" /> Analizando…
                    </>
                  ) : (
                    <>
                      <Icon name="zap" size={16} />
                      {analysis ? 'Analizar de nuevo' : 'Analizar con Stockfish'}
                    </>
                  )}
                </button>
              </div>
            )}
        </aside>
      </div>
    </div>
  )
}
