import { expect } from 'vitest'

import { SHAPES, WELL_SIZE } from '@/components/Terminal/games/stack/stackPlay'
import type {
  Square,
  StackState,
  Well,
  WellSquare,
} from '@/components/Terminal/games/stack/stackPlay'
import type { BoardSize } from '@/components/Terminal/games/types'

import { boardKinds } from '../maze/fakeMazeScreen'

/** The well with `next` beside it, and the well alone (decision 4). */
export const FULL_BOARD = { columns: 34, rows: 12 }
export const NARROW_BOARD = { columns: 24, rows: 12 }
export const SHADE_KIND_PREFIX = 'shade-'
const LANDING_MARK = '··'
const BLANK_TEXT = '  '
// Decision 4: four shades, which new pieces take in turn in your own play.
const SHADE_COUNT = 4
// Beside the well on the full board: a square of gap, then `next` over the next piece.
const SIDE_SQUARES = 5
export const NEXT_SIDE_COLUMN = 1
export const NEXT_WORD = ['ne', 'xt']
const ROW_CLASS = 'terminal-game-row'

export function emptyWell(): WellSquare[][] {
  return Array.from({ length: WELL_SIZE }, () => Array<WellSquare>(WELL_SIZE).fill(null))
}

function squareName({ column, row }: Square): string {
  return `${row},${column}`
}

/** Squares by name, sorted, so two sets of squares compare as sets. */
export function names(squares: readonly Square[]): string[] {
  return squares.map(squareName).sort()
}

export function covers(squares: readonly Square[], column: number, row: number): boolean {
  return squares.some((square) => square.column === column && square.row === row)
}

/** The board's square elements, row by row. */
export function squareElements(board: HTMLElement): HTMLElement[][] {
  return Array.from(board.children).map((row) => Array.from(row.children) as HTMLElement[])
}

/** Each square's kind in the well, the board's first twelve squares of each row. */
export function wellKinds(board: HTMLElement): string[][] {
  return boardKinds(board).map((line) => line.slice(0, WELL_SIZE))
}

/** The kinds the rules' state draws in the well: each landed square, then the falling piece. */
export function modelWellKinds(state: StackState): string[][] {
  return state.well.map((line, row) =>
    line.map((square, column) => {
      if (square) {
        return `${SHADE_KIND_PREFIX}${square.shade}`
      }
      const { falling } = state
      return falling && covers(falling.squares, column, row)
        ? `${SHADE_KIND_PREFIX}${falling.shade}`
        : 'empty'
    }),
  )
}

/** The squares of the well drawn as bricks, by name. */
export function brickNames(board: HTMLElement): string[] {
  return wellKinds(board)
    .flatMap((line, row) =>
      line.flatMap((kind, column) =>
        kind.startsWith(SHADE_KIND_PREFIX) ? [squareName({ column, row })] : [],
      ),
    )
    .sort()
}

/** The squares of the well showing a landing mark, by name. */
export function markNames(board: HTMLElement): string[] {
  return squareElements(board)
    .flatMap((line, row) =>
      line
        .slice(0, WELL_SIZE)
        .flatMap((element, column) =>
          element.textContent === LANDING_MARK ? [squareName({ column, row })] : [],
        ),
    )
    .sort()
}

/** Every square's text beside the well, row by row. */
export function sideTexts(board: HTMLElement): string[][] {
  return squareElements(board).map((line) =>
    line.slice(WELL_SIZE).map((element) => element.textContent ?? ''),
  )
}

/** Every square's kind beside the well, row by row. */
export function sideKinds(board: HTMLElement): string[][] {
  return boardKinds(board).map((line) => line.slice(WELL_SIZE))
}

/** The board is rows of squares the size given, and nothing else: nothing printed. */
export function expectBoardSize(board: HTMLElement, size: BoardSize): void {
  const rows = Array.from(board.children)
  expect(rows).toHaveLength(size.rows)
  rows.forEach((row) => {
    expect(row.className).toBe(ROW_CLASS)
    expect(row.textContent).toHaveLength(size.columns)
  })
}

/** `next` over the next piece, in the shade it will take in turn, and nothing else beside the well. */
export function expectNextBeside(board: HTMLElement, state: StackState): void {
  const expected = Array.from({ length: WELL_SIZE }, () =>
    Array<string>(SIDE_SQUARES).fill('empty'),
  )
  NEXT_WORD.forEach((_, index) => {
    expected[0][NEXT_SIDE_COLUMN + index] = 'next'
  })
  SHAPES[state.next].forEach(({ column, row }) => {
    expected[1 + row][NEXT_SIDE_COLUMN + column] =
      `${SHADE_KIND_PREFIX}${state.piecesDealt % SHADE_COUNT}`
  })
  expect(sideKinds(board)).toEqual(expected)
  expect(sideTexts(board)[0].slice(NEXT_SIDE_COLUMN, NEXT_SIDE_COLUMN + 2)).toEqual(NEXT_WORD)
}

/** The full board's columns beside the well, all empty: neither the word nor a piece. */
export function expectNothingBeside(board: HTMLElement): void {
  expectBoardSize(board, FULL_BOARD)
  sideKinds(board).forEach((line) => expect(line).toEqual(Array(SIDE_SQUARES).fill('empty')))
  sideTexts(board).forEach((line) => expect(line).toEqual(Array(SIDE_SQUARES).fill(BLANK_TEXT)))
}

/**
 * How many squares beside the well are not the screen, read with one query, so a check can look at
 * every frame of a solve without drawing the whole board into arrays each time.
 */
export function filledSquaresBeside(board: HTMLElement): number {
  return board.querySelectorAll(
    `.${ROW_CLASS} > span:nth-child(n+${WELL_SIZE + 1}):not(.terminal-game-empty)`,
  ).length
}

/** How many squares of the well are bricks, read with one query, as `filledSquaresBeside` is. */
export function brickCount(board: HTMLElement): number {
  return board.querySelectorAll(
    `.${ROW_CLASS} > span:nth-child(-n+${WELL_SIZE})[class*="terminal-game-${SHADE_KIND_PREFIX}"]`,
  ).length
}

/** Whether an open square has a filled one above it in its column. */
export function hasGap(well: Well): boolean {
  return Array.from({ length: WELL_SIZE }, (_, column) => column).some((column) => {
    const top = well.findIndex((line) => line[column] !== null)
    return top >= 0 && well.slice(top).some((line) => line[column] === null)
  })
}

export function topRow(squares: readonly Square[]): number {
  return Math.min(...squares.map(({ row }) => row))
}

/** The squares moved up a number of rows. */
export function lifted(squares: readonly Square[], rows: number): Square[] {
  return squares.map(({ column, row }) => ({ column, row: row - rows }))
}
