import { drawBoard } from '@/components/Terminal/games/drawBoard'
import { STACK_NEXT } from '@/components/Terminal/games/gameWords'
import { SHAPES, WELL_SIZE } from '@/components/Terminal/games/stack/stackPlay'
import type { Shade, ShapeName, Square, Well } from '@/components/Terminal/games/stack/stackPlay'
import type { BoardSize, BoardSquare } from '@/components/Terminal/games/types'

const CHARACTERS_PER_SQUARE = 2
/** Beside the well: a square of gap, then four, as wide as the widest piece lying flat. */
const SIDE_SQUARES = 5
/** Where `next` and the piece under it start, counted from the side's first square. */
const NEXT_SIDE_COLUMN = 1
/** The row of the word `next`; the next piece is drawn on the rows under it, as page 6 drew it. */
const NEXT_WORD_ROW = 0
const NEXT_PIECE_FIRST_ROW = NEXT_WORD_ROW + 1
const EMPTY_KIND = 'empty'
const MARK_KIND = 'mark'
const NEXT_KIND = 'next'
const SHADE_KIND_PREFIX = 'shade-'
/** A landing spot in the solve, as the maze's searches mark a square. */
const LANDING_MARK_TEXT = '··'
const WELL_EDGE_CLASS = 'terminal-game-well-edge'
const WELL_EDGE_SIDE_CLASS_PREFIX = 'terminal-game-well-edge-'
/** The well's three edges drawn in the arrows' colour, and which of its squares lie along each. */
const WELL_EDGE_SIDES = [
  { isAlong: ({ column }: Square) => column === 0, name: 'left' },
  { isAlong: ({ column }: Square) => column === WELL_SIZE - 1, name: 'right' },
  { isAlong: ({ row }: Square) => row === WELL_SIZE - 1, name: 'bottom' },
] as const

/** The well with `next` beside it, 34 columns by 12 rows, the same at every level (decision 4). */
export const FULL_BOARD_SIZE: BoardSize = {
  columns: (WELL_SIZE + SIDE_SQUARES) * CHARACTERS_PER_SQUARE,
  rows: WELL_SIZE,
}

/** The well alone, 24 columns by 12 rows, for a room where the full board does not fit. */
export const NARROW_BOARD_SIZE: BoardSize = {
  columns: WELL_SIZE * CHARACTERS_PER_SQUARE,
  rows: WELL_SIZE,
}

/** A piece drawn on the board: the shade it holds and the squares it covers. */
export type PieceOnBoard = { shade: Shade; squares: readonly Square[] }

/** The piece to fall next, in the shade it will fall with. */
export type NextPiece = { shade: Shade; shape: ShapeName }

/**
 * What the board shows at one moment: the landed squares, the piece falling, the landing spots
 * marked, and the piece under `next`, which is `null` where nothing is drawn beside the well.
 */
export type StackPicture = {
  falling: PieceOnBoard | null
  marks: readonly Square[]
  next: NextPiece | null
  well: Well
}

/** The kind of a brick: its shade by number, so the theme switch recolours it. */
export function shadeKind(shade: Shade): string {
  return `${SHADE_KIND_PREFIX}${shade}`
}

function covers(squares: readonly Square[], column: number, row: number): boolean {
  return squares.some((square) => square.column === column && square.row === row)
}

/** A landed square, else the falling piece, else a landing mark, else the screen. */
function wellSquare(
  { falling, marks, well }: StackPicture,
  column: number,
  row: number,
): BoardSquare {
  const landed = well[row][column]
  if (landed) {
    return { kind: shadeKind(landed.shade) }
  }
  if (falling && covers(falling.squares, column, row)) {
    return { kind: shadeKind(falling.shade) }
  }
  return covers(marks, column, row)
    ? { kind: MARK_KIND, text: LANDING_MARK_TEXT }
    : { kind: EMPTY_KIND }
}

/** A word cut into squares of two characters each, so every square stays two wide. */
function wordSquares(word: string): BoardSquare[] {
  return Array.from({ length: Math.ceil(word.length / CHARACTERS_PER_SQUARE) }, (_, index) => ({
    kind: NEXT_KIND,
    text: word.slice(index * CHARACTERS_PER_SQUARE, (index + 1) * CHARACTERS_PER_SQUARE),
  }))
}

/** The columns beside the well: empty, or `next` with the next piece under it. */
function sideSquares(next: NextPiece | null): BoardSquare[][] {
  const side = Array.from({ length: WELL_SIZE }, () =>
    Array.from({ length: SIDE_SQUARES }, (): BoardSquare => ({ kind: EMPTY_KIND })),
  )
  if (!next) {
    return side
  }
  wordSquares(STACK_NEXT).forEach((square, index) => {
    side[NEXT_WORD_ROW][NEXT_SIDE_COLUMN + index] = square
  })
  SHAPES[next.shape].forEach(({ column, row }) => {
    side[NEXT_PIECE_FIRST_ROW + row][NEXT_SIDE_COLUMN + column] = { kind: shadeKind(next.shade) }
  })
  return side
}

/**
 * Lays the arrows' colour line along the well's left, right and bottom edges. A square has one
 * kind, and the edge runs along squares of every kind, a brick, a mark or the screen, so it is a
 * class added over the squares `drawBoard` drew, with a class for each side it lies on.
 */
function addWellEdges(board: HTMLElement): void {
  Array.from(board.children).forEach((rowElement, row) => {
    Array.from(rowElement.children)
      .slice(0, WELL_SIZE)
      .forEach((squareElement, column) => {
        const sides = WELL_EDGE_SIDES.filter((side) => side.isAlong({ column, row }))
        if (sides.length > 0) {
          squareElement.classList.add(
            WELL_EDGE_CLASS,
            ...sides.map((side) => `${WELL_EDGE_SIDE_CLASS_PREFIX}${side.name}`),
          )
        }
      })
  })
}

/**
 * Draws the picture into `board` at a size: the well, and on the full board the columns beside it,
 * holding `next` and the next piece where the picture has one and empty where it has none, so the
 * well stays where it is. The narrow board is the well alone.
 */
export function drawStack(board: HTMLElement, picture: StackPicture, size: BoardSize): void {
  const hasSide = size.columns === FULL_BOARD_SIZE.columns
  const side = hasSide ? sideSquares(picture.next) : []
  const rows = Array.from({ length: WELL_SIZE }, (_, row) => [
    ...Array.from({ length: WELL_SIZE }, (_, column) => wellSquare(picture, column, row)),
    ...(side[row] ?? []),
  ])
  drawBoard(board, rows)
  addWellEdges(board)
}
