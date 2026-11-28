export const THEME_LABELS: Record<string, string> = {
  mate: 'Mate',
  mateIn1: 'Mate en 1',
  mateIn2: 'Mate en 2',
  mateIn3: 'Mate en 3',
  mateIn4: 'Mate en 4',
  mateIn5: 'Mate en 5',
  anastasiaMate: 'Mate de Anastasia',
  arabianMate: 'Mate árabe',
  backRankMate: 'Mate del pasillo',
  bodenMate: 'Mate de Boden',
  doubleBishopMate: 'Mate de dos alfiles',
  dovetailMate: 'Mate de cola de milano',
  hookMate: 'Mate de gancho',
  smotheredMate: 'Mate ahogado',
  castling: 'Enroque',
  enPassant: 'Al paso',
  promotion: 'Promoción',
  underPromotion: 'Subpromoción',
  discoveredAttack: 'Ataque descubierto',
  doubleCheck: 'Jaque doble',
  skewer: 'Enfilada',
  fork: 'Horquilla',
  pin: 'Clavada',
  xRayAttack: 'Ataque de rayos X',
  deflection: 'Desviación',
  attraction: 'Atracción',
  clearance: 'Despeje',
  interference: 'Interferencia',
  intermezzo: 'Jugada intermedia',
  zugzwang: 'Zugzwang',
  quietMove: 'Jugada tranquila',
  sacrifice: 'Sacrificio',
  hangingPiece: 'Pieza colgada',
  trappedPiece: 'Pieza atrapada',
  capturingDefender: 'Capturar el defensor',
  defensiveMove: 'Jugada defensiva',
  desperateMove: 'Jugada desesperada',
  advantage: 'Ventaja',
  crushing: 'Posición ganadora',
  equality: 'Igualdad',
  endgame: 'Final',
  middlegame: 'Medio juego',
  opening: 'Apertura',
  rookEndgame: 'Final de torres',
  pawnEndgame: 'Final de peones',
  queenEndgame: 'Final de damas',
  bishopEndgame: 'Final de alfiles',
  knightEndgame: 'Final de caballos',
  kingEndgame: 'Final de reyes',
  short: 'Corto',
  long: 'Largo',
  veryLong: 'Muy largo',
  master: 'Partida magistral',
  masterVsMaster: 'Maestro vs maestro',
  superGM: 'SuperGM',
  exposedKing: 'Rey expuesto',
}

export type ThemeGroup = {
  id: string
  title: string
  description: string
  icon: string
  themes: string[]
}

export const THEME_GROUPS: ThemeGroup[] = [
  {
    id: 'mates',
    title: 'Mates',
    description: 'Encuentra el jaque mate, del más simple al más artístico.',
    icon: '♚',
    themes: [
      'mateIn1',
      'mateIn2',
      'mateIn3',
      'mateIn4',
      'mateIn5',
      'mate',
      'backRankMate',
      'smotheredMate',
      'anastasiaMate',
      'arabianMate',
      'bodenMate',
      'doubleBishopMate',
      'dovetailMate',
      'hookMate',
    ],
  },
  {
    id: 'tactics',
    title: 'Tácticas',
    description: 'Horquillas, clavadas, sacrificios y golpes tácticos.',
    icon: '♞',
    themes: [
      'fork',
      'pin',
      'skewer',
      'discoveredAttack',
      'doubleCheck',
      'xRayAttack',
      'deflection',
      'attraction',
      'clearance',
      'interference',
      'intermezzo',
      'zugzwang',
      'quietMove',
      'sacrifice',
      'hangingPiece',
      'trappedPiece',
      'capturingDefender',
      'defensiveMove',
      'desperateMove',
      'exposedKing',
    ],
  },
  {
    id: 'endgames',
    title: 'Finales',
    description: 'Convierte la ventaja en victoria en el final.',
    icon: '♜',
    themes: [
      'endgame',
      'rookEndgame',
      'pawnEndgame',
      'queenEndgame',
      'bishopEndgame',
      'knightEndgame',
      'kingEndgame',
    ],
  },
  {
    id: 'phases',
    title: 'Fases y duración',
    description: 'Aperturas, medio juego y puzzles cortos o largos.',
    icon: '♝',
    themes: ['opening', 'middlegame', 'short', 'long', 'veryLong'],
  },
  {
    id: 'evaluation',
    title: 'Evaluación',
    description: 'Posiciones ganadoras, ventajas e igualdad.',
    icon: '♛',
    themes: ['advantage', 'crushing', 'equality'],
  },
  {
    id: 'special',
    title: 'Jugadas especiales',
    description: 'Promociones, enroques y capturas al paso.',
    icon: '♟',
    themes: ['promotion', 'underPromotion', 'castling', 'enPassant'],
  },
  {
    id: 'quality',
    title: 'Calidad',
    description: 'Puzzles de partidas magistrales y SuperGM.',
    icon: '★',
    themes: ['master', 'masterVsMaster', 'superGM'],
  },
]

export function themeLabel(theme: string): string {
  if (THEME_LABELS[theme]) return THEME_LABELS[theme]
  const spaced = theme.replace(/([a-z])([A-Z])/g, '$1 $2')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

export function groupForTheme(theme: string): ThemeGroup | undefined {
  return THEME_GROUPS.find((group) => group.themes.includes(theme))
}

/** Primary theme shown on the puzzle card: mates first, then the rest. */
export function primaryTheme(themes: string[]): string | undefined {
  const priority = [
    'mateIn1',
    'mateIn2',
    'mateIn3',
    'mateIn4',
    'mateIn5',
    'mate',
    'fork',
    'pin',
    'skewer',
    'discoveredAttack',
    'sacrifice',
    'endgame',
    'opening',
    'middlegame',
  ]
  for (const theme of priority) {
    if (themes.includes(theme)) return theme
  }
  return themes[0]
}
