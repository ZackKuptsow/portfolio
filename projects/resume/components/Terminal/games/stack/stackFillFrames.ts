import type { StackPicture } from '@/components/Terminal/games/stack/stackBoard'
import type { FillPlacement, PieceInHand } from '@/components/Terminal/games/stack/stackFill'
import {
  appearing,
  fits,
  moveDown,
  moveSideways,
  turnPiece,
  withPieceLanded,
} from '@/components/Terminal/games/stack/stackPlay'
import type { Square, Well } from '@/components/Terminal/games/stack/stackPlay'
import {
  EMPTIED_WELL_BEAT_MILLISECONDS,
  fillTickMilliseconds,
} from '@/components/Terminal/games/stack/stackTiming'

/** One moment of a fill: what the board shows, and how long it shows it before the next. */
export type FillFrame = { milliseconds: number; picture: StackPicture }

function coverTheSameSquares(one: readonly Square[], other: readonly Square[]): boolean {
  return (
    one.length === other.length &&
    one.every((square) =>
      other.some(({ column, row }) => column === square.column && row === square.row),
    )
  )
}

/**
 * The squares a piece covers at each step of its play into the well, each move made again by the
 * rules of `stackPlay.ts`: where it appears, after each quarter turn, after each column, and after
 * each row it falls until it rests, the last where it lands. A piece with no room where it appears,
 * a turn or a column that does not happen, or a piece that rests anywhere but where the fill landed
 * it, means the fill and the rules disagree, and fails loudly.
 */
function stepsOf(well: Well, { columns, quarterTurns, shape, squares }: FillPlacement): Square[][] {
  let steered: PieceInHand = { falling: appearing(shape, 0), well }
  if (!fits(well, steered.falling.squares)) {
    throw new Error(`stack: the fill's ${shape} has no room to appear`)
  }
  const steps = [[...steered.falling.squares]]
  const step = (move: (piece: PieceInHand) => PieceInHand): void => {
    const moved = move(steered)
    if (moved === steered) {
      throw new Error(`stack: the fill's ${shape} cannot make a move it chose`)
    }
    steered = moved
    steps.push([...moved.falling.squares])
  }
  const direction = columns < 0 ? -1 : 1
  for (let turn = 0; turn < quarterTurns; turn += 1) {
    step(turnPiece)
  }
  for (let column = 0; column < Math.abs(columns); column += 1) {
    step((piece) => moveSideways(piece, direction))
  }
  for (let fallen = moveDown(steered); fallen !== steered; fallen = moveDown(steered)) {
    steered = fallen
    steps.push([...fallen.falling.squares])
  }
  if (!coverTheSameSquares(steered.falling.squares, squares)) {
    throw new Error(`stack: the fill's ${shape} does not land where the fill put it`)
  }
  return steps
}

/**
 * A fill as the frames it plays from a well, nothing beside it and no mark (decision 4, "What
 * plays"). Where the well was cleared to start, it first shows empty for
 * `EMPTIED_WELL_BEAT_MILLISECONDS` (Zack's pick of 2026-12-10). Then each piece in turn plays in as
 * yours do: a frame where it appears at the top, then one for each quarter turn, each column and
 * each row it falls, the last showing it landed, each shown for that piece's tick. No row clears.
 * The last frame is the fill's last board, and its time is never waited. `firstPiece` numbers the
 * fill's pieces apart from the board's.
 */
export function fillFrames(
  start: Well,
  placements: readonly FillPlacement[],
  firstPiece: number,
  isWellCleared: boolean,
): FillFrame[] {
  const frames: FillFrame[] = isWellCleared
    ? [
        {
          milliseconds: EMPTIED_WELL_BEAT_MILLISECONDS,
          picture: { falling: null, next: null, well: start },
        },
      ]
    : []
  let well = start
  placements.forEach((placement, index) => {
    const milliseconds = fillTickMilliseconds(index)
    const { shade } = placement
    stepsOf(well, placement)
      .slice(0, -1)
      .forEach((squares) =>
        frames.push({ milliseconds, picture: { falling: { shade, squares }, next: null, well } }),
      )
    well = withPieceLanded(well, { ...placement, piece: firstPiece + index })
    frames.push({ milliseconds, picture: { falling: null, next: null, well } })
  })
  return frames.length > 0
    ? frames
    : [{ milliseconds: 0, picture: { falling: null, next: null, well } }]
}
