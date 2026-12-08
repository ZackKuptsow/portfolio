import { MAZE_LIST_TITLE } from '../gameWords'
import { SEARCH_NAMES } from './mazeLogic'

/*
 * The list reuses the frame's classes, since a game adds no class of its own but its lit kinds:
 * the title is muted and two rows high, as page 6 drew ` solve with` over an empty row, and each
 * search is a row of the opening menu, the chosen one lit.
 */
const TITLE_CLASS = 'terminal-game-title-level'
const ROW_CLASS = 'terminal-game-menu-row'
const CHOSEN_CLASS = 'terminal-game-chosen'
/** Each row is padded to the longest name, so the lit row is one width whichever it is. */
const ROW_WIDTH = Math.max(...SEARCH_NAMES.map((name) => name.length))
/** What stands on each side of a word in its row, so the lit row frames the word. */
const ROW_PAD = ' '

function titleRow(document: Document): HTMLElement {
  const row = document.createElement('div')
  const title = document.createElement('span')
  title.className = TITLE_CLASS
  title.textContent = `${ROW_PAD}${MAZE_LIST_TITLE}`
  row.append(title)
  return row
}

function searchRow(document: Document, name: string, isChosen: boolean): HTMLElement {
  const row = document.createElement('div')
  row.className = ROW_CLASS
  row.classList.toggle(CHOSEN_CLASS, isChosen)
  row.textContent = `${ROW_PAD}${name.padEnd(ROW_WIDTH)}${ROW_PAD}`
  return row
}

/** Draws the list of searches in place of the board, `solve with` over the three, one lit. */
export function drawSearchList(board: HTMLElement, chosenIndex: number): void {
  const document = board.ownerDocument
  board.replaceChildren(
    titleRow(document),
    ...SEARCH_NAMES.map((name, index) => searchRow(document, name, index === chosenIndex)),
  )
}
