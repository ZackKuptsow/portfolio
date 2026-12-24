import { describe, expect, it } from 'vitest'

import { playFill } from '@/components/Terminal/games/stack/stackFill'
import type { FillPlacement, PieceInHand } from '@/components/Terminal/games/stack/stackFill'
import {
  appearing,
  dropPiece,
  fits,
  moveSideways,
  pickShape,
  turnPiece,
  WELL_SIZE,
  withPieceLanded,
} from '@/components/Terminal/games/stack/stackPlay'
import type { Square, Well, WellSquare } from '@/components/Terminal/games/stack/stackPlay'

import { picking } from './pickingRandom'
import { covers, emptyWell, names } from './stackBoardReaders'
import { seededRandom } from '../maze/seededRandom'

const SEED = 78
const BOTTOM_ROW = WELL_SIZE - 1
const SQUARES_IN_A_PIECE = 4
// The columns a piece appears over, which a board blocks to leave no room for any shape.
const APPEARING_COLUMNS = [3, 4, 5, 6, 7, 8]
// The middle column a flat I stands up in when it turns where it appears.
const COLUMN_AN_I_TURNS_INTO = 6
// The fill's pieces get numbers from here on, so they never meet a board piece's number.
const FIRST_FILL_PIECE = 1000
// A ledge over the four left columns, two rows up, with the two rows under it empty.
const LEDGE_COLUMNS = [0, 1, 2, 3]
const LEDGE_ROW = BOTTOM_ROW - 2
// The columns an O falls into beside the ledge, one left of where it appears.
const BESIDE_THE_LEDGE = [4, 5]

/** A well with each column filled from the floor to its height, every square its own piece. */
function wellOfHeights(heights: readonly number[]): Well {
  const well = emptyWell()
  heights.forEach((height, column) => {
    for (let row = WELL_SIZE - height; row < WELL_SIZE; row += 1) {
      well[row][column] = { piece: row * WELL_SIZE + column, shade: 0 }
    }
  })
  return well
}

/** A well with these squares filled by one piece. */
function wellWith(squares: readonly Square[]): Well {
  const well: WellSquare[][] = emptyWell()
  squares.forEach(({ column, row }) => {
    well[row][column] = { piece: 0, shade: 0 }
  })
  return well
}

/** The well with every placement of a fill landed on it in turn, each its own piece. */
function playedOut(start: Well, placements: readonly FillPlacement[]): Well {
  return placements.reduce(
    (well, { shade, squares }, index) =>
      well.map((line, row) =>
        line.map((square, column) => {
          const isCovered = squares.some(
            (covered) => covered.column === column && covered.row === row,
          )
          if (isCovered) {
            expect(square).toBeNull()
          }
          return isCovered ? { piece: FIRST_FILL_PIECE + index, shade } : square
        }),
      ),
    start,
  )
}

function filledCount(well: Well): number {
  return well.flat().filter((square) => square !== null).length
}

/**
 * Where the rules drop a placement's piece on this well, turned and slid as the placement says
 * from where the piece appears. Each of those moves must happen.
 */
function droppedByTheRules(well: Well, { columns, quarterTurns, shape }: FillPlacement): Square[] {
  let piece: PieceInHand = { falling: appearing(shape, 0), well }
  const make = (moved: PieceInHand): void => {
    expect(moved).not.toBe(piece)
    piece = moved
  }
  for (let turn = 0; turn < quarterTurns; turn += 1) {
    make(turnPiece(piece))
  }
  for (let column = 0; column < Math.abs(columns); column += 1) {
    make(moveSideways(piece, columns < 0 ? -1 : 1))
  }
  return [...dropPiece(piece).falling.squares]
}

/** Each placement of a fill from this well lands where the rules drop it, in turn. */
function expectDroppedByTheRules(start: Well, placements: readonly FillPlacement[]): void {
  expect(placements.length).toBeGreaterThan(1)
  placements.reduce((well, placement, piece) => {
    expect(names(droppedByTheRules(well, placement))).toEqual(names(placement.squares))
    return withPieceLanded(well, { ...placement, piece })
  }, start)
}

describe('playFill', () => {
  it('places each piece where the weights score its landing highest', () => {
    // Columns of 10 and 9 in turn, so every flat I leaves a hole, around a slot four deep in the
    // column an I stands up in. Too high to stand an I up anywhere else, so the slot is the only
    // landing of an I with no hole.
    const slotted = wellOfHeights([10, 9, 10, 9, 10, 9, 4, 10, 9, 10, 9, 10])
    const [inTheSlot] = playFill(slotted, picking('I'))
    expect(inTheSlot).toMatchObject({ columns: 0, quarterTurns: 1, shape: 'I' })
    expect(names(inTheSlot.squares)).toEqual(
      names([4, 5, 6, 7].map((row) => ({ column: COLUMN_AN_I_TURNS_INTO, row }))),
    )

    // A floor one row deep with a pit two wide at the right wall, which an O fills flush.
    const pitted = wellOfHeights([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0])
    const [inThePit] = playFill(pitted, picking('O'))
    expect(inThePit).toMatchObject({ columns: 5, quarterTurns: 0, shape: 'O' })
    expect(names(inThePit.squares)).toEqual(
      names([
        { column: 10, row: BOTTOM_ROW - 1 },
        { column: 11, row: BOTTOM_ROW - 1 },
        { column: 10, row: BOTTOM_ROW },
        { column: 11, row: BOTTOM_ROW },
      ]),
    )

    // A floor two rows deep with a notch one deep at the left wall. An O over the notch leaves a
    // hole there, so it goes against the right wall, where it leaves none.
    const notched = wellOfHeights([1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2])
    const [besideTheNotch] = playFill(notched, picking('O'))
    expect(besideTheNotch).toMatchObject({ columns: 5, quarterTurns: 0, shape: 'O' })
  })

  it('breaks a tie by the fewer moves, then by the landing further left', () => {
    // Two pits two wide and two deep, alike: one two columns right of where an O appears, the
    // other four columns left of it. They score the same, and the nearer one takes fewer moves.
    const twoPits = wellOfHeights([2, 0, 0, 2, 2, 2, 2, 0, 0, 2, 2, 2])
    const [nearer] = playFill(twoPits, picking('O'))
    expect(nearer).toMatchObject({ columns: 2, quarterTurns: 0 })

    // On an empty floor an O against either wall scores the same, five moves away each.
    const [againstAWall] = playFill(emptyWell(), picking('O'))
    expect(againstAWall).toMatchObject({ columns: -5, quarterTurns: 0 })
  })

  it('lands each piece where the rules drop it, turned and slid where it appears', () => {
    // Under the ledge an O would leave fewer holes, but no turn or slide at the top reaches it,
    // so it falls beside the ledge, flat against it: one column left of where it appears.
    const ledged = wellWith(LEDGE_COLUMNS.map((column) => ({ column, row: LEDGE_ROW })))
    const besideTheLedge = playFill(ledged, picking('O'))
    expect(besideTheLedge[0]).toMatchObject({ columns: -1, quarterTurns: 0, shape: 'O' })
    expect(names(besideTheLedge[0].squares)).toEqual(
      names(
        BESIDE_THE_LEDGE.flatMap((column) =>
          [BOTTOM_ROW - 1, BOTTOM_ROW].map((row) => ({ column, row })),
        ),
      ),
    )

    expectDroppedByTheRules(ledged, besideTheLedge)
    expectDroppedByTheRules(emptyWell(), playFill(emptyWell(), seededRandom(SEED)))
  })

  it("deals the fill's pieces as the game deals them", () => {
    const placements = playFill(emptyWell(), seededRandom(SEED))
    const dealing = seededRandom(SEED)

    expect(placements.length).toBeGreaterThan(SQUARES_IN_A_PIECE)
    expect(placements.map(({ shape }) => shape)).toEqual(placements.map(() => pickShape(dealing)))
  })

  it('stops at the first piece that has no room to appear, leaving it out', () => {
    const blocked = wellWith(
      APPEARING_COLUMNS.flatMap((column) => [0, 1].map((row) => ({ column, row }))),
    )
    expect(playFill(blocked, seededRandom(SEED))).toEqual([])

    const placements = playFill(emptyWell(), seededRandom(SEED))
    const dealing = seededRandom(SEED)
    placements.forEach(() => pickShape(dealing))
    const leftOut = appearing(pickShape(dealing), placements.length)
    expect(fits(playedOut(emptyWell(), placements), leftOut.squares)).toBe(false)
  })

  it('clears no row', () => {
    // The bottom row but its first square: an L turned over fills that square flush.
    const oneShort = wellWith(
      Array.from({ length: WELL_SIZE - 1 }, (_, index) => ({ column: index + 1, row: BOTTOM_ROW })),
    )
    const placements = playFill(oneShort, picking('L'))
    const filled = playedOut(oneShort, placements)

    expect(covers(placements[0].squares, 0, BOTTOM_ROW)).toBe(true)
    expect(filled[BOTTOM_ROW].every((square) => square !== null)).toBe(true)
    expect(filledCount(filled)).toBe(filledCount(oneShort) + SQUARES_IN_A_PIECE * placements.length)
  })
})
