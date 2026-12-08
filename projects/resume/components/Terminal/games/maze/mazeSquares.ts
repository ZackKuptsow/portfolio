import type { BoardSquare } from '../types'
import type { Maze, SearchMark, Square } from './mazeLogic'

const PLAYER_SQUARE: BoardSquare = { kind: 'player', text: '@ ' }
/** Your walked path, lit as a search's way out is (Zack, 2026-12-07). */
const TRAIL_SQUARE: BoardSquare = { kind: 'way-out' }
const WALL_SQUARE: BoardSquare = { kind: 'wall' }
const OPEN_SQUARE: BoardSquare = { kind: 'empty' }

/**
 * How each mark a search makes is drawn (decision 2): the walker's trail is lit as the way out,
 * which it becomes, and its head is a lit kind of its own (call 24).
 */
const SEARCH_MARK_SQUARES: Readonly<Record<SearchMark, BoardSquare>> = {
  filled: { kind: 'mark', text: '××' },
  head: { kind: 'walker-head' },
  lit: { kind: 'way-out' },
  seen: { kind: 'mark', text: '··' },
}

/** What is drawn over a maze's walls and open squares. */
export type MazeMarks = {
  player: Square
  /** The last mark the search played made on each square, by `squareKey`. */
  searchMarks: ReadonlyMap<number, SearchMark>
  /** Every square the player has stepped off since the maze was carved or a search began. */
  trail: ReadonlySet<number>
}

/** A number for each square of a maze, counted along each row from the top left. */
export function squareKey(maze: Maze, { column, row }: Square): number {
  return row * maze.columns + column
}

function isSameSquare(square: Square, other: Square): boolean {
  return square.column === other.column && square.row === other.row
}

/**
 * The maze as board squares. On an open square the player shows over a search's mark, as page 2's
 * solved still drew you on the way out. Your trail is lit as the way out is, and a search clears
 * it when it begins, so the two are never on the board together.
 */
export function mazeSquares(
  maze: Maze,
  { player, searchMarks, trail }: MazeMarks,
): BoardSquare[][] {
  return maze.open.map((line, row) =>
    line.map((open, column) => {
      const square = { column, row }
      if (!open) {
        return WALL_SQUARE
      }
      if (isSameSquare(square, player)) {
        return PLAYER_SQUARE
      }
      const searchMark = searchMarks.get(squareKey(maze, square))
      if (searchMark) {
        return SEARCH_MARK_SQUARES[searchMark]
      }
      return trail.has(squareKey(maze, square)) ? TRAIL_SQUARE : OPEN_SQUARE
    }),
  )
}
