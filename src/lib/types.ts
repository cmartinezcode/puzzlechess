export type Side = 'white' | 'black'

export type Mode = 'train' | 'rush' | 'streak' | 'theme' | 'daily' | 'review'

/**
 * Compact puzzle tuple stored in the generated data chunks:
 * [id, fen, moves (space separated UCI), rating, themeMask0, themeMask1]
 */
export type PackedPuzzle = [string, string, string, number, number, number]

export type Puzzle = {
  id: string
  fen: string
  moves: string[]
  rating: number
  themes: string[]
}

export type ChunkMeta = {
  file: string
  count: number
  themes: [number, number]
  min: number
  max: number
}

export type Band = {
  id: string
  min: number
  max: number
  chunks: ChunkMeta[]
}

export type DataIndex = {
  version: number
  generatedAt: string
  total: number
  themes: string[]
  themeCounts: Record<string, number>
  bands: Band[]
  daily: string
  dailyCount: number
}

export type ReviewItem = {
  puzzle: Puzzle
  due: number
  interval: number
  ease: number
  fails: number
}

export type ThemeStat = {
  solved: number
  failed: number
}

export type DailyResult = {
  date: string
  puzzleId: string
  solved: boolean
}

export type Progress = {
  onboarded: boolean
  rating: number
  games: number
  solved: number
  failed: number
  streak: number
  bestStreak: number
  totalTimeMs: number
  ratingHistory: { t: number; r: number }[]
  themeStats: Record<string, ThemeStat>
  seen: string[]
  reviews: ReviewItem[]
  daily: DailyResult | null
  rushBest: { 3: number; 5: number }
  streakBest: number
  createdAt: number
  updatedAt: number
}

export type BoardTheme = 'brown' | 'green' | 'blue' | 'slate'
export type ColorTheme = 'dark' | 'light' | 'system'

export type Settings = {
  theme: ColorTheme
  board: BoardTheme
  sound: boolean
  coordinates: boolean
  autoNext: boolean
  showLegal: boolean
  haptics: boolean
}

export type SessionResult = {
  puzzle: Puzzle
  solved: boolean
  hints: number
  timeMs: number
  mode: Mode
}

export type PuzzleSelection = {
  rating: number
  theme?: string
  seen: string[]
  exclude?: string[]
}
