import { keyBarText } from './keyBarRows'
import { SEARCH_NAMES } from './maze/mazeLogic'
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

/** The maze's bar, as `←↑↓→ move   1 solve   2 new maze   3 quit` (decision 6). */
export const MAZE_KEY_BAR: KeyBar = [
  { keys: '←↑↓→', word: 'move' },
  { keys: '1', word: 'solve' },
  { keys: '2', word: 'new maze' },
  { keys: '3', word: 'quit' },
]

/** The bar over the maze's list of searches, as `↑↓ choose   enter watch   esc back`. */
export const MAZE_LIST_KEY_BAR: KeyBar = [
  { keys: '↑↓', word: 'choose' },
  { keys: 'enter', word: 'watch' },
  { keys: 'esc', word: 'back' },
]

/** The row over the maze's list of searches, whose rows are `SEARCH_NAMES`. */
export const MAZE_LIST_TITLE = 'solve with'

/** The stack's bar, as `←→ move   ↑ turn   ↓ drop   1 solve   2 new game   3 quit` (decision 6). */
export const STACK_KEY_BAR: KeyBar = [
  { keys: '←→', word: 'move' },
  { keys: '↑', word: 'turn' },
  { keys: '↓', word: 'drop' },
  { keys: '1', word: 'solve' },
  { keys: '2', word: 'new game' },
  { keys: '3', word: 'quit' },
]

/** The word over the next piece, beside the well in your own play where the board has 34 columns. */
export const STACK_NEXT = 'next'

/** Every bar in this file, so one check walks them all. Each game's ticket adds its own bars. */
export const ALL_KEY_BARS: readonly KeyBar[] = [
  OPENING_MENU_KEY_BAR,
  PAUSED_KEY_BAR,
  PAUSED_FOR_ROOM_KEY_BAR,
  MAZE_KEY_BAR,
  MAZE_LIST_KEY_BAR,
  STACK_KEY_BAR,
]

/**
 * Every string a game prints: each bar as `keyBarText` gives it, the level words, the too-narrow
 * line's words, the too-short line's words, the maze's list title and search names, and the
 * stack's `next`. The dash check of decision 9 reads it, so each game's ticket adds its own words
 * here and raises the count that check asserts.
 */
export const ALL_GAME_WORDS: readonly string[] = [
  ...ALL_KEY_BARS.map(keyBarText),
  ...GAME_LEVELS,
  WINDOW_TOO_NARROW,
  WINDOW_TOO_SHORT,
  MAZE_LIST_TITLE,
  ...SEARCH_NAMES,
  STACK_NEXT,
]
