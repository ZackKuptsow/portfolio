import {
  appearing,
  dropPiece,
  fits,
  moveSideways,
  pickShape,
  turnPiece,
  withPieceLanded,
} from '@/components/Terminal/games/stack/stackPlay'
import type {
  FallingPiece,
  Shade,
  ShapeName,
  Square,
  SteeredPiece,
  Well,
} from '@/components/Terminal/games/stack/stackPlay'
import { shadesFor } from '@/components/Terminal/games/stack/stackShades'

/**
 * How the fill's player scores the well a landing leaves, with no row cleared: each weight times
 * its count, added up, and the highest score wins (decision 4, "The fill"). These are Yiyuan Lee's
 * weights for height, holes and bumpiness, 0.510066, 0.35663 and 0.184483 in
 * https://github.com/LeeYiyuan/tetrisai/blob/gh-pages/js/game_manager.js, of
 * https://codemyroad.wordpress.com/2013/04/14/tetris-ai-the-near-perfect-player/. Only the numbers
 * are used, no code, and not his weight for complete lines, since no row clears. Zack's to tune
 * by feel.
 */
export const FILL_WEIGHTS = {
  /** Each column's height from the floor to its top filled square, added up. */
  aggregateHeight: -0.510066,
  /** How far each column's height is from its neighbor's, added up. */
  bumpiness: -0.184483,
  /** Empty squares with a filled one above them in their column. */
  holes: -0.35663,
} as const

/**
 * One piece of a fill, in the order the pieces play: its shape and shade, the quarter turns it
 * makes where it appears, the columns it then slides (less than 0 to the left), and the squares it
 * falls to and lands on.
 */
export type FillPlacement = {
  columns: number
  quarterTurns: number
  shade: Shade
  shape: ShapeName
  squares: readonly Square[]
}

/** A piece in the player's hand over the well it plays into, steered as you steer yours. */
export type PieceInHand = SteeredPiece & { falling: FallingPiece }

/** A placement the player weighs, before the fill shades it. */
type Candidate = Omit<FillPlacement, 'shade'> & { score: number }

// A fourth quarter turn brings a piece back to how it appeared.
const MOST_QUARTER_TURNS = 3
const SLIDE_DIRECTIONS = [-1, 1] as const
// No row clears, so each piece of a fill keeps four of the well's squares to the end.
const SQUARES_IN_A_PIECE = 4

/** Each column's height from the floor to its top filled square, 0 for an empty column. */
function columnHeights(well: Well): number[] {
  return well[0].map((_, column) => {
    const top = well.findIndex((line) => line[column] !== null)
    return top < 0 ? 0 : well.length - top
  })
}

/** The well as the player scores it: `FILL_WEIGHTS` times its height, holes and bumpiness. */
function wellScore(well: Well): number {
  const heights = columnHeights(well)
  const aggregateHeight = heights.reduce((sum, height) => sum + height, 0)
  const filledSquares = well.flat().filter((square) => square !== null).length
  // A column's height counts each of its squares from the floor up, filled or a hole.
  const holes = aggregateHeight - filledSquares
  const bumpiness = heights
    .slice(1)
    .reduce((sum, height, column) => sum + Math.abs(height - heights[column]), 0)
  return (
    FILL_WEIGHTS.aggregateHeight * aggregateHeight +
    FILL_WEIGHTS.holes * holes +
    FILL_WEIGHTS.bumpiness * bumpiness
  )
}

function movesOf({ columns, quarterTurns }: Candidate): number {
  return quarterTurns + Math.abs(columns)
}

function leftColumn(squares: readonly Square[]): number {
  return Math.min(...squares.map(({ column }) => column))
}

/** The higher score, then the fewer moves, then the landing further left (Claude's call). */
function isBetter(candidate: Candidate, best: Candidate | null): boolean {
  if (!best) {
    return true
  }
  if (candidate.score !== best.score) {
    return candidate.score > best.score
  }
  if (movesOf(candidate) !== movesOf(best)) {
    return movesOf(candidate) < movesOf(best)
  }
  return leftColumn(candidate.squares) < leftColumn(best.squares)
}

/** The piece as it appeared, then after each quarter turn that fits, where it appeared. */
function turnsWhereItAppears(appeared: PieceInHand) {
  const turns = [{ quarterTurns: 0, turned: appeared }]
  let turned = appeared
  for (let quarterTurns = 1; quarterTurns <= MOST_QUARTER_TURNS; quarterTurns += 1) {
    const next = turnPiece(turned)
    // A turn that does not fit does not happen, so no turn after it is reachable.
    if (next === turned) {
      break
    }
    turned = next
    turns.push({ quarterTurns, turned })
  }
  return turns
}

/** The piece where it is, then after each column it can slide to the left and to the right. */
function slidesFrom(turned: PieceInHand) {
  const slides = [{ columns: 0, slid: turned }]
  for (const direction of SLIDE_DIRECTIONS) {
    let slid = turned
    let columns = 0
    let next = moveSideways(slid, direction)
    while (next !== slid) {
      slid = next
      columns += direction
      slides.push({ columns, slid })
      next = moveSideways(slid, direction)
    }
  }
  return slides
}

/**
 * Every place the piece can reach as your pieces move, by turning where it appears, then sliding,
 * then dropping, each move made by the rules of `stackPlay.ts`, and the score of the well each
 * landing leaves.
 */
function reachablePlacements(appeared: PieceInHand): Candidate[] {
  return turnsWhereItAppears(appeared).flatMap(({ quarterTurns, turned }) =>
    slidesFrom(turned).map(({ columns, slid }) => {
      const { falling } = dropPiece(slid)
      return {
        columns,
        quarterTurns,
        score: wellScore(withPieceLanded(slid.well, falling)),
        shape: falling.shape,
        squares: falling.squares,
      }
    }),
  )
}

/**
 * The fill behind `stack`'s `1` (decision 4, "The fill"), from the well left once the falling
 * piece is taken away: pieces dealt at random as the game deals them, each put where the player's
 * `FILL_WEIGHTS` score the well it leaves highest, with no row cleared, until a piece has no room
 * to appear. That piece is left out, so the well can end with gaps. The player looks at the piece
 * in hand only, not the one after it (Claude's call). Every piece is shaded at the end by
 * `shadesFor`, so no two of its touching pieces share a shade and the well's pieces keep theirs.
 */
export function playFill(well: Well, random: () => number): FillPlacement[] {
  const played: Omit<FillPlacement, 'shade'>[] = []
  // A full well has no room for the next piece, so no fill plays more than this. A slip that let
  // one go on would fail loudly here rather than hang the page.
  const mostPieces = Math.floor((well.length * well[0].length) / SQUARES_IN_A_PIECE)
  let filling = well
  for (;;) {
    // The well the fill plays into reads only whether a square is taken, so a piece's number
    // and shade there are placeholders: the frames number the pieces and `shadesFor` shades them.
    const falling = appearing(pickShape(random), played.length)
    if (!fits(filling, falling.squares)) {
      break
    }
    if (played.length >= mostPieces) {
      throw new Error('stack: the fill has room for a piece more than the well holds')
    }
    const best = reachablePlacements({ falling, well: filling }).reduce<Candidate | null>(
      (chosen, candidate) => (isBetter(candidate, chosen) ? candidate : chosen),
      null,
    )
    if (!best) {
      throw new Error(`stack: no landing for a ${falling.shape} that has room to appear`)
    }
    const { columns, quarterTurns, shape, squares } = best
    played.push({ columns, quarterTurns, shape, squares })
    filling = withPieceLanded(filling, { ...falling, squares })
  }
  const shades = shadesFor(
    well,
    played.map(({ squares }) => squares),
  )
  return played.map((placement, index) => ({ ...placement, shade: shades[index] }))
}
