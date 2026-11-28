import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import type { Config } from '@lichess-org/chessground/config'
import type { DrawShape } from '@lichess-org/chessground/draw'
import type { Key } from '@lichess-org/chessground/types'
import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'
import { BOARD_THEMES } from '../lib/boardThemes'
import type { BoardTheme, Side } from '../lib/types'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1] as const

type BoardProps = {
  fen: string
  orientation: Side
  turn: Side
  lastMove?: [Key, Key] | null
  check: boolean
  movable: boolean
  dests: Map<Key, Key[]>
  autoShapes: DrawShape[]
  coordinates: boolean
  showDests: boolean
  boardTheme: BoardTheme
  resetKey: number
  onMove: (from: Key, to: Key) => void
  onPromotion: (from: Key, to: Key) => boolean
}

export function Board({
  fen,
  orientation,
  turn,
  lastMove,
  check,
  movable,
  dests,
  autoShapes,
  coordinates,
  showDests,
  boardTheme,
  resetKey,
  onMove,
  onPromotion,
}: BoardProps) {
  const elementRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<Api | null>(null)
  const fenRef = useRef(fen)
  const onMoveRef = useRef(onMove)
  const onPromotionRef = useRef(onPromotion)
  fenRef.current = fen
  onMoveRef.current = onMove
  onPromotionRef.current = onPromotion

  useEffect(() => {
    const element = elementRef.current
    if (!element) return

    const initial: Config = {
      fen: fenRef.current,
      orientation,
      turnColor: turn,
      coordinates: false,
      animation: { enabled: true, duration: 180 },
      highlight: { lastMove: true, check: true },
      movable: {
        free: false,
        color: movable ? turn : undefined,
        dests,
        showDests,
      },
      premovable: { enabled: false },
      draggable: { enabled: true, showGhost: true },
      selectable: { enabled: true },
      drawable: { enabled: true, visible: true, autoShapes },
      events: {
        move: (from, to) => {
          if (onPromotionRef.current(from, to)) {
            apiRef.current?.set({ fen: fenRef.current })
            return
          }
          onMoveRef.current(from, to)
        },
      },
    }

    const api = Chessground(element, initial)
    apiRef.current = api

    const observer = new ResizeObserver(() => api.redrawAll())
    observer.observe(element)

    return () => {
      observer.disconnect()
      api.destroy()
      apiRef.current = null
    }
    // The board is created once; the effect below keeps it in sync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const api = apiRef.current
    if (!api) return
    api.cancelMove()
    api.set({
      fen,
      orientation,
      turnColor: turn,
      lastMove: lastMove ?? undefined,
      check: check ? turn : false,
      movable: {
        free: false,
        color: movable ? turn : undefined,
        dests: movable ? dests : new Map<Key, Key[]>(),
        showDests,
      },
      premovable: { enabled: false },
      drawable: { enabled: true, visible: true, autoShapes },
    })
  }, [
    fen,
    orientation,
    lastMove,
    check,
    turn,
    dests,
    showDests,
    movable,
    autoShapes,
    resetKey,
  ])

  const colors = BOARD_THEMES[boardTheme]
  const rankLabels = orientation === 'white' ? RANKS : [...RANKS].reverse()
  const fileLabels = orientation === 'white' ? FILES : [...FILES].reverse()

  return (
    <div
      className={`board-shell${coordinates ? ' board-shell--coords' : ''}`}
      style={
        {
          '--board-light': colors.light,
          '--board-dark': colors.dark,
        } as CSSProperties
      }
    >
      {coordinates && (
        <>
          <div className="board-coords board-coords--ranks" aria-hidden="true">
            {rankLabels.map((rank) => (
              <span key={rank}>{rank}</span>
            ))}
          </div>
          <div className="board-coords board-coords--files" aria-hidden="true">
            {fileLabels.map((file) => (
              <span key={file}>{file.toUpperCase()}</span>
            ))}
          </div>
        </>
      )}
      <div
        ref={elementRef}
        className="cg-wrap"
        role="application"
        aria-label="Tablero de ajedrez"
      />
    </div>
  )
}
