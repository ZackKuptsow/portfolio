import { describe, expect, it } from 'vitest'

import { WELL_SIZE } from '@/components/Terminal/games/stack/stackPlay'
import type { Shade, Square, Well, WellSquare } from '@/components/Terminal/games/stack/stackPlay'
import { landsFlush, SOLVE_LIMITS, solveWell } from '@/components/Terminal/games/stack/stackSolver'
import type { StackSolve, TryEnding } from '@/components/Terminal/games/stack/stackSolver'

import { seededRandom } from '../maze/seededRandom'

const SEED = 51
const BOTTOM_ROW = WELL_SIZE - 1
const SQUARES_IN_A_PIECE = 4
const PIECES_IN_A_FULL_WELL = (WELL_SIZE * WELL_SIZE) / SQUARES_IN_A_PIECE
// The pieces of the board with no gap that the checks finish: a quarter of a well, the most at
// which the measured search finished all 40 boards in three tries (decision 4, "Your board").
const PIECES_ON_THE_BOARD = 6
// The solver's pieces get numbers from here on, so they never meet a board piece's number.
const FIRST_SOLVER_PIECE = 1000
// Too few steps for most tries to fill an empty well (36 at the least), so the first try with
// this seed passes it and a later one fills.
const SHORT_LIMIT = 60
// More tries than any check expects: the watcher stops a solve that loops past them.
const MOST_TRIES_WATCHED = 50
const TIME_LIMIT_MS = 5000

// Right and down: each side two squares share, counted once.
const SIDES = [
  { column: 1, row: 0 },
  { column: 0, row: 1 },
] as const

function emptyWell(): WellSquare[][] {
  return Array.from({ length: WELL_SIZE }, () => Array<WellSquare>(WELL_SIZE).fill(null))
}

/** A well with each square given filled by one piece, so a check can build any board by hand. */
function wellWith(squares: readonly Square[], piece = 0, shade: Shade = 0): Well {
  const well = emptyWell()
  for (const { column, row } of squares) {
    well[row][column] = { piece, shade }
  }
  return well
}

// An O on the floor in the two left columns.
const O_ON_THE_FLOOR: readonly Square[] = [
  { column: 0, row: BOTTOM_ROW - 1 },
  { column: 1, row: BOTTOM_ROW - 1 },
  { column: 0, row: BOTTOM_ROW },
  { column: 1, row: BOTTOM_ROW },
]

describe('landsFlush', () => {
  it('accepts a piece flush on the floor', () => {
    expect(landsFlush(wellWith([]), O_ON_THE_FLOOR)).toBe(true)
  })

  it('accepts a piece flush on the stack', () => {
    const onTheO = O_ON_THE_FLOOR.map(({ column, row }) => ({ column, row: row - 2 }))
    expect(landsFlush(wellWith(O_ON_THE_FLOOR), onTheO)).toBe(true)
  })

  it('refuses a landing that would leave a gap under the piece', () => {
    // An I lying flat across the O and the two empty columns beside it: columns 2 and 3 have a
    // gap of two squares under it.
    const flatI = [0, 1, 2, 3].map((column) => ({ column, row: BOTTOM_ROW - 2 }))
    expect(landsFlush(wellWith(O_ON_THE_FLOOR), flatI)).toBe(false)
  })

  it('refuses a piece hanging above the floor of an empty well', () => {
    const raised = O_ON_THE_FLOOR.map(({ column, row }) => ({ column, row: row - 1 }))
    expect(landsFlush(wellWith([]), raised)).toBe(false)
  })

  it('refuses a piece outside the well or on a filled square', () => {
    const pastTheRight = O_ON_THE_FLOOR.map(({ column, row }) => ({ column: column + 11, row }))
    expect(landsFlush(wellWith([]), pastTheRight)).toBe(false)
    expect(landsFlush(wellWith(O_ON_THE_FLOOR), O_ON_THE_FLOOR)).toBe(false)
  })
})

/** Collects how each try of the search ended, and throws past `MOST_TRIES_WATCHED`, so a loop ends. */
function watchedTries(): { endings: TryEnding[]; onTryEnded: (ending: TryEnding) => void } {
  const endings: TryEnding[] = []
  return {
    endings,
    onTryEnded: (ending) => {
      endings.push(ending)
      if (endings.length > MOST_TRIES_WATCHED) {
        throw new Error(`the search was tried more than ${MOST_TRIES_WATCHED} times`)
      }
    },
  }
}

/**
 * The well after each placement lands in turn, checking that each lands flush on the well the ones
 * before it left. The solver's pieces are numbered from `FIRST_SOLVER_PIECE`, in landing order.
 */
function playedOut(start: Well, { placements }: StackSolve): Well {
  let well = start
  placements.forEach(({ shade, squares }, index) => {
    expect(squares).toHaveLength(SQUARES_IN_A_PIECE)
    expect(landsFlush(well, squares)).toBe(true)
    well = well.map((line, row) =>
      line.map((square, column) =>
        squares.some((covered) => covered.column === column && covered.row === row)
          ? { piece: FIRST_SOLVER_PIECE + index, shade }
          : square,
      ),
    )
  })
  return well
}

function isFull(well: Well): boolean {
  return well.every((line) => line.every((square) => square !== null))
}

/** The solve's first frame is an empty well and its last a full one, every square covered once. */
function expectFillsAnEmptyWell(solve: StackSolve): Well {
  expect(solve.placements).toHaveLength(PIECES_IN_A_FULL_WELL)
  const covered = new Set(
    solve.placements.flatMap(({ squares }) => squares.map(({ column, row }) => `${column},${row}`)),
  )
  expect(covered.size).toBe(WELL_SIZE * WELL_SIZE)
  const full = playedOut(wellWith([]), solve)
  expect(isFull(full)).toBe(true)
  return full
}

/** Every pair of different pieces with a square of one sharing a side with a square of the other. */
function touchingPairs(well: Well): [NonNullable<WellSquare>, NonNullable<WellSquare>][] {
  const pairs: [NonNullable<WellSquare>, NonNullable<WellSquare>][] = []
  well.forEach((line, row) =>
    line.forEach((square, column) => {
      for (const side of SIDES) {
        const beside = well[row + side.row]?.[column + side.column]
        if (square && beside && square.piece !== beside.piece) {
          pairs.push([square, beside])
        }
      }
    }),
  )
  return pairs
}

function isSolverPiece({ piece }: NonNullable<WellSquare>): boolean {
  return piece >= FIRST_SOLVER_PIECE
}

/** A board with no gap: the first pieces of a solve from an empty well, numbered from 0. */
function boardWithNoGap(): Well {
  const { placements } = solveWell(wellWith([]), seededRandom(SEED))
  const board = emptyWell()
  placements.slice(0, PIECES_ON_THE_BOARD).forEach(({ shade, squares }, piece) => {
    for (const { column, row } of squares) {
      board[row][column] = { piece, shade }
    }
  })
  return board
}

/** Each column filled from the floor to its height, every square its own piece of shade 0. */
function wellOfHeights(heights: readonly number[]): Well {
  const well = emptyWell()
  heights.forEach((height, column) => {
    for (let row = WELL_SIZE - height; row < WELL_SIZE; row += 1) {
      well[row][column] = { piece: row * WELL_SIZE + column, shade: 0 }
    }
  })
  return well
}

describe('solveWell', () => {
  it('fills an empty well with 36 pieces, each landing flush on the well the ones before it left', () => {
    const solve = solveWell(wellWith([]), seededRandom(SEED))
    expect(solve.emptiesFirst).toBe(false)
    expectFillsAnEmptyWell(solve)
  })

  it('starts over with a fresh order on an empty well when a try passes its limit, and fills it', () => {
    const { endings, onTryEnded } = watchedTries()
    const limits = { ...SOLVE_LIMITS, stepsFromFloor: SHORT_LIMIT }
    const solve = solveWell(wellWith([]), seededRandom(SEED), limits, onTryEnded)
    expect(endings[0]).toBe('pastTheLimit')
    expect(endings.at(-1)).toBe('filled')
    expect(solve.emptiesFirst).toBe(false)
    expectFillsAnEmptyWell(solve)
  })

  it('passes a one-step limit on every try on a board with no gap, gives up, and fills an empty well', () => {
    const { endings, onTryEnded } = watchedTries()
    const limits = { ...SOLVE_LIMITS, stepsOnBoard: 1 }
    const solve = solveWell(boardWithNoGap(), seededRandom(SEED), limits, onTryEnded)
    expect(SOLVE_LIMITS.triesOnBoard).toBeGreaterThan(1)
    expect(endings).toEqual([
      ...Array<TryEnding>(SOLVE_LIMITS.triesOnBoard).fill('pastTheLimit'),
      'filled',
    ])
    expect(solve.emptiesFirst).toBe(true)
    expectFillsAnEmptyWell(solve)
  })

  it('finishes a board with no gap under its pieces where it is, its squares untouched', () => {
    const board = boardWithNoGap()
    const solve = solveWell(board, seededRandom(SEED))
    expect(solve.emptiesFirst).toBe(false)
    expect(solve.placements).toHaveLength(PIECES_IN_A_FULL_WELL - PIECES_ON_THE_BOARD)
    const full = playedOut(board, solve)
    expect(isFull(full)).toBe(true)
    board.forEach((line, row) =>
      line.forEach((square, column) => {
        if (square) {
          expect(full[row][column]).toEqual(square)
        }
      }),
    )
  })

  it('empties first when the board has a gap under a piece', () => {
    const raisedI = [0, 1, 2, 3].map((column) => ({ column, row: BOTTOM_ROW - 1 }))
    const solve = solveWell(wellWith(raisedI), seededRandom(SEED))
    expect(solve.emptiesFirst).toBe(true)
    expectFillsAnEmptyWell(solve)
  })

  it(
    'gives up after one try on four lone open squares, with no start over, and fills an empty well',
    () => {
      const loneSquares = wellOfHeights([11, 12, 11, 12, 11, 12, 11, 12, 12, 12, 12, 12])
      const { endings, onTryEnded } = watchedTries()
      const solve = solveWell(loneSquares, seededRandom(SEED), SOLVE_LIMITS, onTryEnded)
      expect(endings).toEqual(['outOfChoices', 'filled'])
      expect(solve.emptiesFirst).toBe(true)
      expectFillsAnEmptyWell(solve)
    },
    TIME_LIMIT_MS,
  )
})

describe("solveWell's shades", () => {
  it('gives no two touching pieces one shade from an empty well', () => {
    const full = expectFillsAnEmptyWell(solveWell(wellWith([]), seededRandom(SEED)))
    for (const [one, other] of touchingPairs(full)) {
      expect(one.shade).not.toBe(other.shade)
    }
  })

  it("keeps the board's shades and gives no two of its own touching pieces one shade", () => {
    const board = boardWithNoGap()
    const full = playedOut(board, solveWell(board, seededRandom(SEED)))
    board.forEach((line, row) =>
      line.forEach((square, column) => {
        if (square) {
          expect(full[row][column]?.shade).toBe(square.shade)
        }
      }),
    )
    const solverPairs = touchingPairs(full).filter(
      ([one, other]) => isSolverPiece(one) && isSolverPiece(other),
    )
    expect(solverPairs.length).toBeGreaterThan(0)
    for (const [one, other] of solverPairs) {
      expect(one.shade).not.toBe(other.shade)
    }
  })

  it('gives no piece of its own the shade of a board piece it touches where no match is forced', () => {
    // Two touching Os on the floor, shades 0 and 1. Any shading of the full well in four shades
    // can have its shades renamed so these two hold 0 and 1, so no match with them is forced.
    const leftO = wellWith(O_ON_THE_FLOOR, 0, 0)
    const board = leftO.map((line, row) =>
      line.map((square, column) =>
        O_ON_THE_FLOOR.some((covered) => covered.column + 2 === column && covered.row === row)
          ? { piece: 1, shade: 1 as Shade }
          : square,
      ),
    )
    const solve = solveWell(board, seededRandom(SEED))
    expect(solve.emptiesFirst).toBe(false)
    const mixedPairs = touchingPairs(playedOut(board, solve)).filter(
      ([one, other]) => isSolverPiece(one) !== isSolverPiece(other),
    )
    expect(mixedPairs.length).toBeGreaterThan(0)
    for (const [one, other] of mixedPairs) {
      expect(one.shade).not.toBe(other.shade)
    }
  })
})
