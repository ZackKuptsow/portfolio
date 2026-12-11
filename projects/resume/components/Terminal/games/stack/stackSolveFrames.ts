import type { StackPicture } from '@/components/Terminal/games/stack/stackBoard'
import type { Square, Well } from '@/components/Terminal/games/stack/stackPlay'
import type { SolverPlacement } from '@/components/Terminal/games/stack/stackSolver'
import {
  EMPTIED_WELL_BEAT_MILLISECONDS,
  LANDING_MARK_TICKS,
  solveTickMilliseconds,
} from '@/components/Terminal/games/stack/stackTiming'

/** One moment of a solve: what the board shows, and how long it shows it before the next. */
export type SolveFrame = { milliseconds: number; picture: StackPicture }

function lifted(squares: readonly Square[], rows: number): Square[] {
  return squares.map(({ column, row }) => ({ column, row: row - rows }))
}

function withLanded(well: Well, { shade, squares }: SolverPlacement, piece: number): Well {
  return well.map((line, row) =>
    line.map((square, column) =>
      squares.some((covered) => covered.column === column && covered.row === row)
        ? { piece, shade }
        : square,
    ),
  )
}

/**
 * A solve as the frames it plays from a well, nothing beside it (decision 4, "What plays"). Where
 * the well was cleared to start, it first shows empty, with no mark, for
 * `EMPTIED_WELL_BEAT_MILLISECONDS`, so the board going and the first mark read as two steps (Zack's
 * pick of 2026-12-10). Then for each piece in falling order: its landing squares marked `··` for
 * three of its ticks, then the piece from the top of the well down into them, a row a tick, its
 * spot still marked where the piece has not reached, so a piece landing low takes longer than one
 * landing high (decision 12). No row clears. The last frame is the filled well, and its time is
 * never waited. `firstPiece` numbers the solver's pieces apart from the board's.
 */
export function solveFrames(
  start: Well,
  placements: readonly SolverPlacement[],
  firstPiece: number,
  isWellCleared: boolean,
): SolveFrame[] {
  const frames: SolveFrame[] = isWellCleared
    ? [
        {
          milliseconds: EMPTIED_WELL_BEAT_MILLISECONDS,
          picture: { falling: null, marks: [], next: null, well: start },
        },
      ]
    : []
  let well = start
  placements.forEach((placement, index) => {
    const tick = solveTickMilliseconds(index)
    const marks = placement.squares
    const landingTop = Math.min(...marks.map(({ row }) => row))
    frames.push({
      milliseconds: LANDING_MARK_TICKS * tick,
      picture: { falling: null, marks, next: null, well },
    })
    for (let rowsAbove = landingTop; rowsAbove > 0; rowsAbove -= 1) {
      frames.push({
        milliseconds: tick,
        picture: {
          falling: { shade: placement.shade, squares: lifted(marks, rowsAbove) },
          marks,
          next: null,
          well,
        },
      })
    }
    well = withLanded(well, placement, firstPiece + index)
    frames.push({ milliseconds: tick, picture: { falling: null, marks: [], next: null, well } })
  })
  return frames.length > 0
    ? frames
    : [{ milliseconds: 0, picture: { falling: null, marks: [], next: null, well } }]
}
