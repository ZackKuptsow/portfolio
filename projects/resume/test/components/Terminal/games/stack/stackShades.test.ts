import { describe, expect, it } from 'vitest'

import { playFill } from '@/components/Terminal/games/stack/stackFill'
import { WELL_SIZE } from '@/components/Terminal/games/stack/stackPlay'
import type { Shade, Square, Well, WellSquare } from '@/components/Terminal/games/stack/stackPlay'
import { shadesFor } from '@/components/Terminal/games/stack/stackShades'

import { emptyWell } from './stackBoardReaders'
import { seededRandom } from '../maze/seededRandom'

const SEED = 51
const BOTTOM_ROW = WELL_SIZE - 1
// The pieces of a fill kept as the board the next fill plays from.
const PIECES_ON_THE_BOARD = 6
// The fill's pieces get numbers from here on, so they never meet a board piece's number.
const FIRST_FILL_PIECE = 1000

// Right and down: each side two squares share, counted once.
const SIDES = [
  { column: 1, row: 0 },
  { column: 0, row: 1 },
] as const

// An O on the floor in the two left columns.
const O_ON_THE_FLOOR: readonly Square[] = [
  { column: 0, row: BOTTOM_ROW - 1 },
  { column: 1, row: BOTTOM_ROW - 1 },
  { column: 0, row: BOTTOM_ROW },
  { column: 1, row: BOTTOM_ROW },
]

/** The well with each piece landed on it, numbered from `FIRST_FILL_PIECE` in its shade. */
function withPieces(board: Well, pieces: readonly (readonly Square[])[], shades: Shade[]): Well {
  return board.map((line, row) =>
    line.map((square, column) => {
      const index = pieces.findIndex((squares) =>
        squares.some((covered) => covered.column === column && covered.row === row),
      )
      return index < 0 ? square : { piece: FIRST_FILL_PIECE + index, shade: shades[index] }
    }),
  )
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

function isFillPiece({ piece }: NonNullable<WellSquare>): boolean {
  return piece >= FIRST_FILL_PIECE
}

/** The squares of each piece a fill plays from this board. */
function fillPieces(board: Well): (readonly Square[])[] {
  return playFill(board, seededRandom(SEED)).map(({ squares }) => squares)
}

/** A board of the first pieces of a fill from an empty well, numbered from 0 in their shades. */
function boardOfAFill(): Well {
  const board: WellSquare[][] = emptyWell()
  playFill(emptyWell(), seededRandom(SEED))
    .slice(0, PIECES_ON_THE_BOARD)
    .forEach(({ shade, squares }, piece) => {
      for (const { column, row } of squares) {
        board[row][column] = { piece, shade }
      }
    })
  return board
}

describe('shadesFor', () => {
  it('gives no two touching pieces one shade from an empty well', () => {
    const pieces = fillPieces(emptyWell())
    const filled = withPieces(emptyWell(), pieces, shadesFor(emptyWell(), pieces))
    const pairs = touchingPairs(filled)

    expect(pairs.length).toBeGreaterThan(pieces.length)
    for (const [one, other] of pairs) {
      expect(one.shade).not.toBe(other.shade)
    }
  })

  it("keeps the board's shades and gives no two of its own touching pieces one shade", () => {
    const board = boardOfAFill()
    const asItWas = structuredClone(board)
    const pieces = fillPieces(board)
    const filled = withPieces(board, pieces, shadesFor(board, pieces))

    expect(board).toEqual(asItWas)
    board.forEach((line, row) =>
      line.forEach((square, column) => {
        if (square) {
          expect(filled[row][column]).toEqual(square)
        }
      }),
    )
    const fillPairs = touchingPairs(filled).filter(
      ([one, other]) => isFillPiece(one) && isFillPiece(other),
    )
    expect(fillPairs.length).toBeGreaterThan(0)
    for (const [one, other] of fillPairs) {
      expect(one.shade).not.toBe(other.shade)
    }
  })

  it('gives no piece of its own the shade of a board piece it touches where no match is forced', () => {
    // Two touching Os on the floor, shades 0 and 1. Any shading of the well in four shades can
    // have its shades renamed so these two hold 0 and 1, so no match with them is forced.
    const board = emptyWell().map((line, row) =>
      line.map((_, column): WellSquare => {
        if (O_ON_THE_FLOOR.some((covered) => covered.column === column && covered.row === row)) {
          return { piece: 0, shade: 0 }
        }
        const isRightO = O_ON_THE_FLOOR.some(
          (covered) => covered.column + 2 === column && covered.row === row,
        )
        return isRightO ? { piece: 1, shade: 1 } : null
      }),
    )
    const pieces = fillPieces(board)
    const mixedPairs = touchingPairs(withPieces(board, pieces, shadesFor(board, pieces))).filter(
      ([one, other]) => isFillPiece(one) !== isFillPiece(other),
    )

    expect(mixedPairs.length).toBeGreaterThan(0)
    for (const [one, other] of mixedPairs) {
      expect(one.shade).not.toBe(other.shade)
    }
  })
})

describe("playFill's shades", () => {
  it('gives no two touching pieces of a fill one shade, as playFill returns them', () => {
    for (const board of [emptyWell(), boardOfAFill()]) {
      const placements = playFill(board, seededRandom(SEED))
      const filled = withPieces(
        board,
        placements.map(({ squares }) => squares),
        placements.map(({ shade }) => shade),
      )
      const fillPairs = touchingPairs(filled).filter(
        ([one, other]) => isFillPiece(one) && isFillPiece(other),
      )

      expect(fillPairs.length).toBeGreaterThan(0)
      for (const [one, other] of fillPairs) {
        expect(one.shade).not.toBe(other.shade)
      }
    }
  })
})
