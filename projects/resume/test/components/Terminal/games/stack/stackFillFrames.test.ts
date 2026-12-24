import { describe, expect, it } from 'vitest'

import { drawStack, FULL_BOARD_SIZE } from '@/components/Terminal/games/stack/stackBoard'
import { playFill } from '@/components/Terminal/games/stack/stackFill'
import type { FillPlacement } from '@/components/Terminal/games/stack/stackFill'
import { fillFrames } from '@/components/Terminal/games/stack/stackFillFrames'
import type { FillFrame } from '@/components/Terminal/games/stack/stackFillFrames'
import type { Square } from '@/components/Terminal/games/stack/stackPlay'

import { emptyWell, expectNothingBeside, markNames, names } from './stackBoardReaders'
import { seededRandom } from '../maze/seededRandom'

const SEED = 78
const SQUARES_IN_A_PIECE = 4
// Decision 4: the fill's tick starts at 80 and shrinks by 0.88 a piece.
const FIRST_TICK = 80
const SECOND_TICK = 70
// Zack's pick of 2026-12-10: a fill that clears the well first shows it empty for 240 ms.
const EMPTIED_WELL_BEAT = 240
const FIRST_FILL_PIECE = 7

// An L where it appears, then after one and two quarter turns clockwise, read off the rules'
// own turn by hand: it keeps its top row, and its middle stays where it was.
const L_AS_IT_APPEARS: readonly Square[] = [
  { column: 6, row: 0 },
  { column: 4, row: 1 },
  { column: 5, row: 1 },
  { column: 6, row: 1 },
]
const L_TURNED_ONCE: readonly Square[] = [
  { column: 5, row: 0 },
  { column: 5, row: 1 },
  { column: 5, row: 2 },
  { column: 6, row: 2 },
]
const L_TURNED_TWICE: readonly Square[] = [
  { column: 4, row: 0 },
  { column: 5, row: 0 },
  { column: 6, row: 0 },
  { column: 4, row: 1 },
]
const O_AS_IT_APPEARS: readonly Square[] = [
  { column: 5, row: 0 },
  { column: 6, row: 0 },
  { column: 5, row: 1 },
  { column: 6, row: 1 },
]
// Each falls to the floor: the L's foot and the O's lower row in the bottom row.
const L_FALLS_ROWS = 10
const O_FALLS_ROWS = 10
// Rows short of the floor a placement is put that the rules would drop further: one, so the
// placement and the landing share a row, and only a check of every square tells them apart.
const ROWS_IN_THE_AIR = 1
// A landed square in the O's way down to the right wall's corner.
const SQUARE_IN_THE_WAY: Square = { column: 10, row: 5 }
// A landed square in the first of the columns the O appears in, which its first column right frees.
const SQUARE_WHERE_IT_APPEARS: Square = { column: 5, row: 0 }

function moved(squares: readonly Square[], columns: number, rows: number): Square[] {
  return squares.map(({ column, row }) => ({ column: column + columns, row: row + rows }))
}

/** The squares a piece shows at each of `count` steps, each one more column or row on. */
function steps(from: readonly Square[], count: number, columns: number, rows: number): Square[][] {
  return Array.from({ length: count }, (_, index) =>
    moved(from, columns * (index + 1), rows * (index + 1)),
  )
}

// The L turns twice, slides four columns left and falls to the floor; the O slides five right and
// falls into the right wall's corner.
const L_PLACEMENT: FillPlacement = {
  columns: -4,
  quarterTurns: 2,
  shade: 2,
  shape: 'L',
  squares: moved(L_TURNED_TWICE, -4, L_FALLS_ROWS),
}
const O_PLACEMENT: FillPlacement = {
  columns: 5,
  quarterTurns: 0,
  shade: 1,
  shape: 'O',
  squares: moved(O_AS_IT_APPEARS, 5, O_FALLS_ROWS),
}

/** The falling piece's squares, by name, in each frame, or `null` in a frame where none falls. */
function fallingNames(frames: readonly FillFrame[]): (string[] | null)[] {
  return frames.map(({ picture }) => (picture.falling ? names(picture.falling.squares) : null))
}

describe('fillFrames', () => {
  it('plays each piece in from the top, a turn, a column and a row a tick', () => {
    const frames = fillFrames(emptyWell(), [L_PLACEMENT, O_PLACEMENT], FIRST_FILL_PIECE, false)
    const lAtTheTop = moved(L_TURNED_TWICE, -4, 0)
    const oAtTheTop = moved(O_AS_IT_APPEARS, 5, 0)
    const lFrames = [
      L_AS_IT_APPEARS,
      L_TURNED_ONCE,
      L_TURNED_TWICE,
      ...steps(L_TURNED_TWICE, 4, -1, 0),
      ...steps(lAtTheTop, L_FALLS_ROWS - 1, 0, 1),
    ]
    const oFrames = [
      O_AS_IT_APPEARS,
      ...steps(O_AS_IT_APPEARS, 5, 1, 0),
      ...steps(oAtTheTop, O_FALLS_ROWS - 1, 0, 1),
    ]

    // The last row a piece falls is the frame that shows it landed.
    expect(fallingNames(frames)).toEqual([...lFrames.map(names), null, ...oFrames.map(names), null])
    expect(frames.map(({ milliseconds }) => milliseconds)).toEqual([
      ...Array<number>(lFrames.length + 1).fill(FIRST_TICK),
      ...Array<number>(oFrames.length + 1).fill(SECOND_TICK),
    ])
    frames.forEach(({ picture }, index) => {
      const { shade } = index <= lFrames.length ? L_PLACEMENT : O_PLACEMENT
      expect(picture.next).toBeNull()
      expect(picture.falling?.shade ?? shade).toBe(shade)
      const board = document.createElement('div')
      drawStack(board, picture, FULL_BOARD_SIZE)
      expect(markNames(board)).toEqual([])
      expectNothingBeside(board)
    })
    const lLanded = frames[lFrames.length].picture.well
    L_PLACEMENT.squares.forEach(({ column, row }) =>
      expect(lLanded[row][column]).toEqual({ piece: FIRST_FILL_PIECE, shade: L_PLACEMENT.shade }),
    )
    const last = frames[frames.length - 1].picture.well
    O_PLACEMENT.squares.forEach(({ column, row }) =>
      expect(last[row][column]).toEqual({ piece: FIRST_FILL_PIECE + 1, shade: O_PLACEMENT.shade }),
    )
  })

  it('shows a cleared well empty for the beat first, and a well with no piece once, unwaited', () => {
    const [beat, firstPiece] = fillFrames(emptyWell(), [L_PLACEMENT], 0, true)
    expect(beat).toEqual({
      milliseconds: EMPTIED_WELL_BEAT,
      picture: { falling: null, next: null, well: emptyWell() },
    })
    expect(names(firstPiece.picture.falling?.squares ?? [])).toEqual(names(L_AS_IT_APPEARS))

    const board = emptyWell()
    expect(fillFrames(board, [], 0, false)).toEqual([
      { milliseconds: 0, picture: { falling: null, next: null, well: board } },
    ])
  })

  it('plays every piece of a fill by the rules, each landing where the fill put it', () => {
    const placements = playFill(emptyWell(), seededRandom(SEED))
    const frames = fillFrames(emptyWell(), placements, 0, false)
    const last = frames[frames.length - 1].picture.well

    expect(placements.length).toBeGreaterThan(1)
    placements.forEach(({ shade, squares }, piece) =>
      squares.forEach(({ column, row }) => expect(last[row][column]).toEqual({ piece, shade })),
    )
    expect(last.flat().filter((square) => square !== null)).toHaveLength(
      SQUARES_IN_A_PIECE * placements.length,
    )
  })

  it('fails loudly on a landing the rules do not reach, in the air or past a square', () => {
    const inTheAir: FillPlacement = {
      ...O_PLACEMENT,
      squares: moved(O_AS_IT_APPEARS, 5, O_FALLS_ROWS - ROWS_IN_THE_AIR),
    }
    expect(() => fillFrames(emptyWell(), [inTheAir], 0, false)).toThrow(
      /does not land where the fill put it/,
    )

    // The rules stop the O on the square in its way, well above the corner the placement names.
    const inTheWay = emptyWell()
    inTheWay[SQUARE_IN_THE_WAY.row][SQUARE_IN_THE_WAY.column] = { piece: 0, shade: 0 }
    expect(() => fillFrames(inTheWay, [O_PLACEMENT], 1, false)).toThrow(
      /does not land where the fill put it/,
    )
  })

  it('fails loudly on a move the rules refuse, a column past the wall', () => {
    // Five columns take the O to the right wall; the sixth would cross it, and it lands in the
    // corner all the same, so only the check of each move can catch it.
    const pastTheWall: FillPlacement = { ...O_PLACEMENT, columns: O_PLACEMENT.columns + 1 }
    expect(() => fillFrames(emptyWell(), [pastTheWall], 0, false)).toThrow(
      /cannot make a move it chose/,
    )
  })

  it('fails loudly on a piece with no room where it appears', () => {
    // The O's first column right frees the square, and it falls to the corner all the same, so
    // only the check of where it appears can catch it.
    const taken = emptyWell()
    taken[SQUARE_WHERE_IT_APPEARS.row][SQUARE_WHERE_IT_APPEARS.column] = { piece: 0, shade: 0 }
    expect(() => fillFrames(taken, [O_PLACEMENT], 1, false)).toThrow(/has no room to appear/)
  })
})
