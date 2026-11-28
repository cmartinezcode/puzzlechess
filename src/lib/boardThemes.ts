import type { BoardTheme } from './types'

export const BOARD_THEMES: Record<BoardTheme, { light: string; dark: string; label: string }> = {
  green: { light: '#eeeed2', dark: '#769656', label: 'Verde' },
  brown: { light: '#f0d9b5', dark: '#b58863', label: 'Madera' },
  blue: { light: '#dee3e6', dark: '#8ca2ad', label: 'Azul' },
  slate: { light: '#d7dde2', dark: '#5f7480', label: 'Pizarra' },
}
