import { vi } from 'vitest'

import { CommandClock } from '@/components/Terminal/engine/commandClock'
import type { Maze, Square } from '@/components/Terminal/games/maze/mazeLogic'
import type { GameScreen } from '@/components/Terminal/games/types'

const KIND_CLASS_PREFIX = 'terminal-game-'
const EDGE_CLASS_PREFIX = 'terminal-game-edge-'
const ROW_SELECTOR = '.terminal-game-row'
const WALL_KIND = 'wall'
const PLAYER_KIND = 'player'

/** A `GameScreen` whose `playOnClock` resets the clock and runs the work, as the frame's does. */
export type FakeMazeScreen = GameScreen & {
  /** Whether the last search's `done` has been called. */
  isSearchDone: () => boolean
}

export function makeFakeScreen(): FakeMazeScreen {
  const clock = new CommandClock()
  let isSearchDone = true
  return {
    board: document.createElement('div'),
    clock,
    isSearchDone: () => isSearchDone,
    later: vi.fn(() => () => undefined),
    playOnClock: vi.fn((work: (done: () => void) => void) => {
      clock.reset()
      isSearchDone = false
      work(() => {
        isSearchDone = true
      })
    }),
    setKeyBar: vi.fn(),
  }
}

/** The board's square elements, row by row, read off the drawn rows. */
function squareElements(board: HTMLElement): readonly (readonly HTMLElement[])[] {
  return [...board.querySelectorAll<HTMLElement>(ROW_SELECTOR)].map(
    (row) => [...row.children] as HTMLElement[],
  )
}

/** The kind of a square element, from its `terminal-game-<kind>` class. */
function kindOf(element: HTMLElement): string {
  const kindClass = [...element.classList].find(
    (name) => name.startsWith(KIND_CLASS_PREFIX) && !name.startsWith(EDGE_CLASS_PREFIX),
  )
  return kindClass?.slice(KIND_CLASS_PREFIX.length) ?? ''
}

/** The sides of a square drawn with a line, from its `terminal-game-edge-<side>` classes. */
export function edgesAt(board: HTMLElement, { column, row }: Square): readonly string[] {
  return [...squareElements(board)[row][column].classList].flatMap((name) =>
    name.startsWith(EDGE_CLASS_PREFIX) ? [name.slice(EDGE_CLASS_PREFIX.length)] : [],
  )
}

/** Each drawn square's kind, read as `kinds[row][column]`. */
export function boardKinds(board: HTMLElement): readonly (readonly string[])[] {
  return squareElements(board).map((row) => row.map(kindOf))
}

/**
 * Everything the board shows, each element as its tag, classes and own text, so two moments of the
 * board compare whole.
 */
export function boardPicture(board: HTMLElement): string {
  return [...board.querySelectorAll('*')]
    .map(
      (element) =>
        `${element.tagName}.${element.className}:${element.childElementCount ? '' : element.textContent}`,
    )
    .join('\n')
}

/** The text a square shows, two characters. */
export function textAt(board: HTMLElement, { column, row }: Square): string {
  return squareElements(board)[row][column].textContent ?? ''
}

/** Every square of a kind, top row first. */
export function squaresOfKind(board: HTMLElement, kind: string): readonly Square[] {
  return boardKinds(board).flatMap((line, row) =>
    line.flatMap((squareKind, column) => (squareKind === kind ? [{ column, row }] : [])),
  )
}

/** Every square whose text is `text`, top row first. */
export function squaresShowing(board: HTMLElement, text: string): readonly Square[] {
  return squareElements(board).flatMap((line, row) =>
    line.flatMap((element, column) => (element.textContent === text ? [{ column, row }] : [])),
  )
}

/** The one square the player is drawn on. */
export function playerSquare(board: HTMLElement): Square {
  const squares = squaresOfKind(board, PLAYER_KIND)
  if (squares.length !== 1) {
    throw new Error(`expected one player square, found ${squares.length}`)
  }
  return squares[0]
}

/** The maze the board shows: every square that is not a wall is open, in at the top left. */
export function mazeOnBoard(board: HTMLElement): Maze {
  const open = boardKinds(board).map((line) => line.map((kind) => kind !== WALL_KIND))
  const rows = open.length
  const columns = open[0].length
  return {
    columns,
    exit: { column: columns - 1, row: rows - 2 },
    open,
    rows,
    start: { column: 1, row: 1 },
  }
}

/** The board's walls as one string, so two mazes can be told apart. */
export function wallsText(board: HTMLElement): string {
  return boardKinds(board)
    .map((line) => line.map((kind) => (kind === WALL_KIND ? '#' : '.')).join(''))
    .join('\n')
}

/** The arrow that takes one square to the next one beside it. */
export function arrowBetween(from: Square, to: Square): string {
  if (to.column > from.column) {
    return 'ArrowRight'
  }
  if (to.column < from.column) {
    return 'ArrowLeft'
  }
  return to.row > from.row ? 'ArrowDown' : 'ArrowUp'
}

/** The arrows that walk a route, square by square. */
export function arrowsAlong(route: readonly Square[]): readonly string[] {
  return route.slice(1).map((square, index) => arrowBetween(route[index], square))
}

/** A square as one string, so sets of squares compare as sets. */
export function squareName({ column, row }: Square): string {
  return `${row},${column}`
}
