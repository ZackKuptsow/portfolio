import { GAME_TITLE_GAP } from './gameWords'
import { GAME_LEVELS } from './types'

import type { GameLevel } from './types'

/** The class the frame puts on the element the engine hands it. */
const SCREEN_CLASS = 'terminal-game-screen'
const TITLE_CLASS = 'terminal-game-title'
const TITLE_LEVEL_CLASS = 'terminal-game-title-level'
const MENU_ROW_CLASS = 'terminal-game-menu-row'
const CHOSEN_CLASS = 'terminal-game-chosen'
const DIMMED_CLASS = 'terminal-game-dimmed'
/** The too-narrow line's class, which carries the too-short line as well. */
const SHORTFALL_LINE_CLASS = 'terminal-game-too-narrow'
/** Each menu row is padded to the longest level word, so the lit row is one width whichever it is. */
const MENU_ROW_WIDTH = Math.max(...GAME_LEVELS.map((level) => level.length))
/** What stands on each side of a level word in its row, so the lit row frames the word. */
const MENU_ROW_PAD = ' '

/** The elements the frame draws in, each a child of the element the engine hands it. */
export type FrameScreen = {
  board: HTMLElement
  drawn: HTMLElement
  menu: HTMLElement
  menuRows: Readonly<Record<GameLevel, HTMLElement>>
  /** Where the too-narrow or the too-short line shows while the room is too small. */
  shortfallLine: HTMLElement
  title: HTMLElement
  titleGap: Text
  titleLevel: HTMLElement
}

function menuRow(document: Document, level: GameLevel): HTMLElement {
  const row = document.createElement('div')
  row.className = MENU_ROW_CLASS
  row.textContent = `${MENU_ROW_PAD}${level.padEnd(MENU_ROW_WIDTH)}${MENU_ROW_PAD}`
  return row
}

/**
 * Builds the frame's elements in `drawn`: the title row (the name and the level, two spans with the
 * gap between them), the board, and the opening menu.
 */
export function buildFrameScreen(drawn: HTMLElement, name: string): FrameScreen {
  const document = drawn.ownerDocument
  const title = document.createElement('div')
  const titleName = document.createElement('span')
  titleName.className = TITLE_CLASS
  titleName.textContent = name
  const titleGap = document.createTextNode('')
  const titleLevel = document.createElement('span')
  titleLevel.className = TITLE_LEVEL_CLASS
  title.append(titleName, titleGap, titleLevel)
  const board = document.createElement('div')
  const menuRows = {
    easy: menuRow(document, 'easy'),
    hard: menuRow(document, 'hard'),
    medium: menuRow(document, 'medium'),
  }
  const menu = document.createElement('div')
  menu.append(...GAME_LEVELS.map((level) => menuRows[level]))
  const shortfallLine = document.createElement('div')
  shortfallLine.className = SHORTFALL_LINE_CLASS
  shortfallLine.hidden = true
  drawn.classList.add(SCREEN_CLASS)
  drawn.setAttribute('aria-hidden', 'true')
  drawn.replaceChildren(title, board, menu, shortfallLine)
  return { board, drawn, menu, menuRows, shortfallLine, title, titleGap, titleLevel }
}

/** Writes the level beside the name, as `maze   medium`. */
export function showTitleLevel(screen: FrameScreen, level: string): void {
  screen.titleGap.textContent = GAME_TITLE_GAP
  screen.titleLevel.textContent = level
}

/** The title over the opening menu: the name alone, with the menu under it and no board yet. */
export function showMenu(screen: FrameScreen): void {
  screen.title.hidden = false
  screen.menu.hidden = false
  screen.shortfallLine.hidden = true
}

/** The title over the board, with no menu. The board comes back as the game left it. */
export function showBoard(screen: FrameScreen): void {
  screen.title.hidden = false
  screen.board.hidden = false
  screen.menu.hidden = true
  screen.shortfallLine.hidden = true
}

/**
 * The too-narrow or too-short line in place of the title and the board or the menu, which are
 * hidden, not emptied, so they come back as they were.
 */
export function showShortfallLine(screen: FrameScreen, line: string): void {
  screen.title.hidden = true
  screen.board.hidden = true
  screen.menu.hidden = true
  screen.shortfallLine.hidden = false
  screen.shortfallLine.textContent = line
}

/** Dims each level that does not fit and lights the chosen one. */
export function drawMenu(
  screen: FrameScreen,
  fittingLevels: readonly GameLevel[],
  chosen: GameLevel,
): void {
  GAME_LEVELS.forEach((level) => {
    const row = screen.menuRows[level]
    row.classList.toggle(DIMMED_CLASS, !fittingLevels.includes(level))
    row.classList.toggle(CHOSEN_CLASS, level === chosen)
  })
}
