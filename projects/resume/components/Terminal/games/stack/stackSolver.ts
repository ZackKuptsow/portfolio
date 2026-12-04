import { SHAPE_NAMES, SHAPES, WELL_SIZE } from '@/components/Terminal/games/stack/stackPlay'
import type { Shade, ShapeName, Square, Well } from '@/components/Terminal/games/stack/stackPlay'
import { shadesFor } from '@/components/Terminal/games/stack/stackShades'

/** How one try of the search ended: the well full, every choice tried, or the step limit passed. */
export type TryEnding = 'filled' | 'outOfChoices' | 'pastTheLimit'

/**
 * The search's limits. From an empty well a try passing `stepsFromFloor` starts over, as often as
 * it takes. On a board a try passing `stepsOnBoard` starts over, and after `triesOnBoard` such
 * tries the search gives up.
 */
export type SolveLimits = { stepsFromFloor: number; stepsOnBoard: number; triesOnBoard: number }

/** One piece of a solve: the shade it falls with, its shape, and the squares it lands on. */
export type SolverPlacement = { shade: Shade; shape: ShapeName; squares: readonly Square[] }

/**
 * A solve: the pieces in the order they fall, each at its landing squares, filling the well.
 * `emptiesFirst` is true when the board had a gap or the search gave up on it, and the placements
 * then fill an empty well.
 */
export type StackSolve = { emptiesFirst: boolean; placements: readonly SolverPlacement[] }

/**
 * The limits as measured (spec decision 4): 197 of 200 tries on an empty well finished inside
 * 20,000 steps, and three tries of 4,000 steps finished every board with 12 pieces down.
 */
export const SOLVE_LIMITS: SolveLimits = {
  stepsFromFloor: 20_000,
  stepsOnBoard: 4_000,
  triesOnBoard: 3,
}

// A square of a piece in the search's frame, rows counting up from the floor, as in the brainstorm's
// `falling_pieces.py`.
type FloorSquare = { column: number; rowUp: number }

// Per column of a turn, left to right: its lowest row and how many squares it has there.
type ColumnRun = { lowest: number; squares: number }

type Turn = { profile: readonly ColumnRun[]; shape: ShapeName; squares: readonly FloorSquare[] }

// A turn set down flush: its leftmost column and the row its own row 0 sits in.
type Landing = { floor: number; left: number; turn: Turn }

type Search = { ending: TryEnding; landings: readonly Landing[] }

function normalised(squares: readonly FloorSquare[]): FloorSquare[] {
  const left = Math.min(...squares.map(({ column }) => column))
  const low = Math.min(...squares.map(({ rowUp }) => rowUp))
  return squares
    .map(({ column, rowUp }) => ({ column: column - left, rowUp: rowUp - low }))
    .sort((one, other) => one.rowUp - other.rowUp || one.column - other.column)
}

function columnProfile(squares: readonly FloorSquare[]): ColumnRun[] {
  const width = Math.max(...squares.map(({ column }) => column)) + 1
  return Array.from({ length: width }, (_, column) => {
    const rows = squares.filter((square) => square.column === column).map(({ rowUp }) => rowUp)
    return { lowest: Math.min(...rows), squares: rows.length }
  })
}

/** Each different way round a shape can be, by quarter turns. */
function turnsOf(shape: ShapeName): Turn[] {
  const top = Math.max(...SHAPES[shape].map(({ row }) => row))
  let current = normalised(SHAPES[shape].map(({ column, row }) => ({ column, rowUp: top - row })))
  const seen = new Map<string, Turn>()
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const key = JSON.stringify(current)
    if (!seen.has(key)) {
      seen.set(key, { profile: columnProfile(current), shape, squares: current })
    }
    current = normalised(current.map(({ column, rowUp }) => ({ column: rowUp, rowUp: -column })))
  }
  return [...seen.values()]
}

const TURNS: readonly Turn[] = SHAPE_NAMES.flatMap(turnsOf)

/** Every place a turn lands flush on the stack and stays inside the well. */
function flushLandings(heights: readonly number[], turn: Turn): Landing[] {
  const found: Landing[] = []
  for (let left = 0; left + turn.profile.length <= WELL_SIZE; left += 1) {
    const floor = heights[left] - turn.profile[0].lowest
    const isFlush = turn.profile.every(({ lowest }, at) => heights[left + at] - lowest === floor)
    const fits = turn.profile.every(({ lowest, squares }) => floor + lowest + squares <= WELL_SIZE)
    if (floor >= 0 && isFlush && fits) {
      found.push({ floor, left, turn })
    }
  }
  return found
}

function stackAfter(heights: readonly number[], { floor, left, turn }: Landing): number[] {
  const after = [...heights]
  for (const { column, rowUp } of turn.squares) {
    after[left + column] = Math.max(after[left + column], floor + rowUp + 1)
  }
  return after
}

function coversSquare({ floor, left, turn }: Landing, column: number, rowUp: number): boolean {
  return turn.squares.some(
    (square) => left + square.column === column && floor + square.rowUp === rowUp,
  )
}

/**
 * One try at filling the well from these column heights. It always fills the lowest, leftmost open
 * square, trying each flush landing that covers it, the shape used least so far first with a random
 * tie-break, and backs up when a choice cannot be finished. It is not complete: some boards with no
 * gap can be filled and not by this search, so running out of choices proves nothing.
 */
function searchOnce(start: readonly number[], random: () => number, stepLimit: number): Search {
  const landings: Landing[] = []
  const used = new Map<ShapeName, number>(SHAPE_NAMES.map((shape) => [shape, 0]))
  let steps = 0

  function fillFrom(heights: readonly number[]): TryEnding {
    if (heights.every((height) => height === WELL_SIZE)) {
      return 'filled'
    }
    steps += 1
    if (steps > stepLimit) {
      return 'pastTheLimit'
    }
    const lowest = heights.indexOf(Math.min(...heights))
    const choices = TURNS.flatMap((turn) => flushLandings(heights, turn))
      .filter((landing) => coversSquare(landing, lowest, heights[lowest]))
      .map((landing) => ({ landing, order: (used.get(landing.turn.shape) ?? 0) + random() }))
      .sort((one, other) => one.order - other.order)
    for (const { landing } of choices) {
      const { shape } = landing.turn
      landings.push(landing)
      used.set(shape, (used.get(shape) ?? 0) + 1)
      const ending = fillFrom(stackAfter(heights, landing))
      if (ending !== 'outOfChoices') {
        return ending
      }
      used.set(shape, (used.get(shape) ?? 0) - 1)
      landings.pop()
    }
    return 'outOfChoices'
  }

  const ending = fillFrom(start)
  return { ending, landings: ending === 'filled' ? landings : [] }
}

/** Each column's height from the floor: the rows from its top filled square down. */
function columnHeights(well: Well): number[] {
  return Array.from({ length: WELL_SIZE }, (_, column) => {
    const top = well.findIndex((line) => line[column] !== null)
    return top < 0 ? 0 : WELL_SIZE - top
  })
}

/** Whether an open square has a filled one above it in its column. */
function hasGapUnderAPiece(well: Well): boolean {
  const heights = columnHeights(well)
  return heights.some((height, column) =>
    well.slice(WELL_SIZE - height).some((line) => line[column] === null),
  )
}

function wellSquares({ floor, left, turn }: Landing): Square[] {
  return turn.squares.map(({ column, rowUp }) => ({
    column: left + column,
    row: WELL_SIZE - 1 - (floor + rowUp),
  }))
}

function shadedSolve(board: Well, landings: readonly Landing[], emptiesFirst: boolean): StackSolve {
  const pieces = landings.map((landing) => ({
    shape: landing.turn.shape,
    squares: wellSquares(landing),
  }))
  const shades = shadesFor(
    board,
    pieces.map(({ squares }) => squares),
  )
  return {
    emptiesFirst,
    placements: pieces.map((piece, index) => ({ ...piece, shade: shades[index] })),
  }
}

/** Tries from an empty well until one fills it, each try with fresh random numbers. */
function fillFromTheFloor(
  random: () => number,
  stepLimit: number,
  onTryEnded: (ending: TryEnding) => void,
): Landing[] {
  const floor = Array<number>(WELL_SIZE).fill(0)
  for (;;) {
    const search = searchOnce(floor, random, stepLimit)
    onTryEnded(search.ending)
    if (search.ending === 'filled') {
      return [...search.landings]
    }
  }
}

/**
 * The solve behind `stack`'s `1`, from the board left once the falling piece is taken away. With no
 * gap under a piece the search runs from the board; with a gap, or once the search gives up (out of
 * choices at once, or past its limit on every try), the well empties and the solve builds from the
 * floor. `onTryEnded` hears how each try ended, for the checks.
 */
export function solveWell(
  well: Well,
  random: () => number,
  limits: SolveLimits = SOLVE_LIMITS,
  onTryEnded: (ending: TryEnding) => void = () => {},
): StackSolve {
  const heights = columnHeights(well)
  const isEmpty = heights.every((height) => height === 0)
  if (!isEmpty && !hasGapUnderAPiece(well)) {
    for (let tries = 0; tries < limits.triesOnBoard; tries += 1) {
      const search = searchOnce(heights, random, limits.stepsOnBoard)
      onTryEnded(search.ending)
      if (search.ending === 'filled') {
        return shadedSolve(well, search.landings, false)
      }
      if (search.ending === 'outOfChoices') {
        break
      }
    }
  }
  const emptyWell = well.map((line) => line.map(() => null))
  return shadedSolve(
    emptyWell,
    fillFromTheFloor(random, limits.stepsFromFloor, onTryEnded),
    !isEmpty,
  )
}

/**
 * Whether a piece at these squares fits inside the well, on empty squares, and every column it
 * covers meets the stack, or the floor, with no gap under it (spec decision 4, "The search").
 */
export function landsFlush(well: Well, squares: readonly Square[]): boolean {
  const fitsInside = squares.every(({ column, row }) => well[row]?.[column] === null)
  return (
    fitsInside &&
    squares.every(({ column, row }) => {
      const below = row + 1
      const isLowestInColumn = !squares.some(
        (other) => other.column === column && other.row === below,
      )
      return !isLowestInColumn || below === WELL_SIZE || well[below][column] !== null
    })
  )
}
