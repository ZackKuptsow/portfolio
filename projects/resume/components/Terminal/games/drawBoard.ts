import type { BoardSquare } from './types'

const ROW_CLASS = 'terminal-game-row'
const KIND_CLASS_PREFIX = 'terminal-game-'
const EDGE_CLASS_PREFIX = 'terminal-game-edge-'
/** A square with no text shows the screen, two characters wide. */
const BLANK_SQUARE_TEXT = '  '
/** What follows a one-character text, so the square stays two characters wide. */
const SQUARE_PAD = ' '
/** A square's four sides, in the order the edge classes are added, and the square across each. */
const SIDES = [
  { column: 0, name: 'top', row: -1 },
  { column: 1, name: 'right', row: 0 },
  { column: 0, name: 'bottom', row: 1 },
  { column: -1, name: 'left', row: 0 },
] as const

/**
 * The kinds drawn as lit cells. Each game's ticket that adds a lit kind adds it here. `stack`'s
 * shades are not lit kinds: every square of a brick draws its own four sides (decision 2). The
 * maze's walker's head is a kind of its own, apart from its trail, which is the way out (call 24).
 */
export const LIT_KINDS: readonly string[] = ['wall', 'way-out', 'player', 'walker-head']

/** Two spaces for no text, a one-character text padded with one space, any other as it is given. */
function squareText(text: string | undefined): string {
  if (text === undefined || text === '') {
    return BLANK_SQUARE_TEXT
  }
  return text.length === 1 ? `${text}${SQUARE_PAD}` : text
}

/**
 * The edge class of each side a lit square shares with a lit square of another kind (decision 2,
 * "Where lit squares meet"). A side against its own kind, an unlit square or the board's edge has
 * none, so the walls stay one solid shape.
 */
function edgeClasses(
  squares: readonly (readonly BoardSquare[])[],
  row: number,
  column: number,
): readonly string[] {
  const { kind } = squares[row][column]
  if (!LIT_KINDS.includes(kind)) {
    return []
  }
  return SIDES.filter((side) => {
    const across = squares[row + side.row]?.[column + side.column]
    return across !== undefined && across.kind !== kind && LIT_KINDS.includes(across.kind)
  }).map((side) => `${EDGE_CLASS_PREFIX}${side.name}`)
}

function squareElement(
  board: HTMLElement,
  squares: readonly (readonly BoardSquare[])[],
  row: number,
  column: number,
): HTMLSpanElement {
  const square = squares[row][column]
  const element = board.ownerDocument.createElement('span')
  element.classList.add(`${KIND_CLASS_PREFIX}${square.kind}`, ...edgeClasses(squares, row, column))
  element.textContent = squareText(square.text)
  return element
}

function rowElement(
  board: HTMLElement,
  squares: readonly (readonly BoardSquare[])[],
  row: number,
): HTMLDivElement {
  const element = board.ownerDocument.createElement('div')
  element.className = ROW_CLASS
  element.append(...squares[row].map((_, column) => squareElement(board, squares, row, column)))
  return element
}

/**
 * Draws a board of two-character squares into `board`, replacing whatever it held: a row element
 * per row, a span per square with the class of its kind, its edge classes, and its text through
 * `textContent`. Keeping a square to two characters is the caller's. It hides nothing from screen
 * readers: the frame hides the whole element it draws in.
 */
export function drawBoard(board: HTMLElement, squares: readonly (readonly BoardSquare[])[]): void {
  board.replaceChildren(...squares.map((_, row) => rowElement(board, squares, row)))
}
