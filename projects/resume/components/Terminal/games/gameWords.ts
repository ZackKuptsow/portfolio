import { keyBarText } from './keyBarRows'
import { GAME_LEVELS } from './types'
import { WINDOW_TOO_NARROW } from '../shell/eggCommands'

import type { KeyBar } from './types'

/**
 * What every game prints, as `<name>: window too short`, where a board is narrow enough for the
 * room and none fits for its rows (decision 6 of the minigames design, Zack's pick of 2026-11-30).
 * The too-narrow line is the drawings' own, `WINDOW_TOO_NARROW` in `shell/eggCommands.ts`.
 */
export const WINDOW_TOO_SHORT = 'window too short'

/** The opening menu's bar, as `↑↓ choose   enter start   esc quit`. */
export const OPENING_MENU_KEY_BAR: KeyBar = [
  { keys: '↑↓', word: 'choose' },
  { keys: 'enter', word: 'start' },
  { keys: 'esc', word: 'quit' },
]

/** The bar while the keyboard is away, even in a window too small, since no key reaches the game. */
export const PAUSED_KEY_BAR: KeyBar = [{ keys: '', word: 'paused' }]

/**
 * The bar while the window is too small for a game that is up and the keyboard is in it, as
 * `paused   3 quit`, so the way to quit stays on the screen (Zack's pick of 2026-11-30).
 */
export const PAUSED_FOR_ROOM_KEY_BAR: KeyBar = [
  { keys: '', word: 'paused' },
  { keys: '3', word: 'quit' },
]

/** What stands between the game's name and its level over the board, as `maze   medium`. */
export const GAME_TITLE_GAP = '   '

/** Every bar in this file, so one check walks them all. Each game's ticket adds its own bars. */
export const ALL_KEY_BARS: readonly KeyBar[] = [
  OPENING_MENU_KEY_BAR,
  PAUSED_KEY_BAR,
  PAUSED_FOR_ROOM_KEY_BAR,
]

/**
 * Every string a game prints: each bar as `keyBarText` gives it, the level words, the too-narrow
 * line's words and the too-short line's words. The dash check of decision 9 reads it, so each
 * game's ticket adds its own words here and raises the count that check asserts.
 */
export const ALL_GAME_WORDS: readonly string[] = [
  ...ALL_KEY_BARS.map(keyBarText),
  ...GAME_LEVELS,
  WINDOW_TOO_NARROW,
  WINDOW_TOO_SHORT,
]
