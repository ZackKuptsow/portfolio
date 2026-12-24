/** Squares across and down: the well is a square, one size at every level. */
export const WELL_SIZE = 12

/** The seven four-square shapes, by the letter each one looks like. */
export const SHAPE_NAMES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'] as const

/** One of the seven shapes. */
export type ShapeName = (typeof SHAPE_NAMES)[number]

/** One square of the well, counted from the top left: row 0 is the top row, as drawn. */
export type Square = { column: number; row: number }

/**
 * Each shape as it appears, lying flat, its top row and leftmost column 0. These are the offsets of
 * `FOUR_SQUARE_SHAPES` in the brainstorm's `falling_pieces.py`, with the rows turned over, since
 * there rows count up from the floor.
 */
export const SHAPES: Readonly<Record<ShapeName, readonly Square[]>> = {
  I: [
    { column: 0, row: 0 },
    { column: 1, row: 0 },
    { column: 2, row: 0 },
    { column: 3, row: 0 },
  ],
  J: [
    { column: 0, row: 0 },
    { column: 0, row: 1 },
    { column: 1, row: 1 },
    { column: 2, row: 1 },
  ],
  L: [
    { column: 2, row: 0 },
    { column: 0, row: 1 },
    { column: 1, row: 1 },
    { column: 2, row: 1 },
  ],
  O: [
    { column: 0, row: 0 },
    { column: 1, row: 0 },
    { column: 0, row: 1 },
    { column: 1, row: 1 },
  ],
  S: [
    { column: 1, row: 0 },
    { column: 2, row: 0 },
    { column: 0, row: 1 },
    { column: 1, row: 1 },
  ],
  T: [
    { column: 1, row: 0 },
    { column: 0, row: 1 },
    { column: 1, row: 1 },
    { column: 2, row: 1 },
  ],
  Z: [
    { column: 0, row: 0 },
    { column: 1, row: 0 },
    { column: 1, row: 1 },
    { column: 2, row: 1 },
  ],
}

/**
 * A piece's shade, by number and never a colour, so the theme switch recolours a board with nothing
 * for the game to do: 0 is the arrows' colour, 1 primary, 2 foreground and 3 muted-foreground.
 */
export type Shade = 0 | 1 | 2 | 3

/** A landed square: which piece it came from, by number, and the shade that piece fell with. */
export type WellSquare = { piece: number; shade: Shade } | null

/** The landed squares, read as `well[row][column]`, row 0 at the top. */
export type Well = readonly (readonly WellSquare[])[]

/** The piece falling now: its number, its shade, its shape and the squares it covers. */
export type FallingPiece = {
  piece: number
  shade: Shade
  shape: ShapeName
  squares: readonly Square[]
}

/**
 * What steering a piece needs: the piece falling, or `null` where none is, and the well it is in.
 * Your own play steers a `StackState`, and the fill steers its pieces over a well with nothing
 * dealt after them.
 */
export type SteeredPiece = { falling: FallingPiece | null; well: Well }

/**
 * One moment of a game. `falling` is `null` once the game is over. `piecesDealt` counts the pieces
 * that have appeared, so it is the number the next one gets, and the number picks its shade.
 */
export type StackState = {
  falling: FallingPiece | null
  isOver: boolean
  next: ShapeName
  piecesDealt: number
  well: Well
}

// The shades in the order new pieces take them in your own play, round and round.
const SHADES: readonly Shade[] = [0, 1, 2, 3]

/**
 * The shade a piece of this number takes in your own play: the next of four in turn (decision 4).
 * The game draws the piece under `next` in it, the shade that piece then falls with.
 */
export function shadeInTurn(piece: number): Shade {
  return SHADES[piece % SHADES.length]
}

function emptyWell(): Well {
  return Array.from({ length: WELL_SIZE }, () => Array<WellSquare>(WELL_SIZE).fill(null))
}

/**
 * One of the seven shapes, picked by a random source that returns a number in [0, 1). Your own
 * play and the fill deal with it alike.
 */
export function pickShape(random: () => number): ShapeName {
  return SHAPE_NAMES[Math.floor(random() * SHAPE_NAMES.length)]
}

function shifted(squares: readonly Square[], columns: number, rows: number): Square[] {
  return squares.map(({ column, row }) => ({ column: column + columns, row: row + rows }))
}

function widthOf(squares: readonly Square[]): number {
  const columns = squares.map(({ column }) => column)
  return Math.max(...columns) - Math.min(...columns) + 1
}

/**
 * A new piece of this shape, its top row in the well's top row and in the middle. Twelve less an
 * odd width does not halve, so a piece of odd width has one square fewer on its left than on its
 * right (spec decision 12).
 */
export function appearing(shape: ShapeName, piece: number): FallingPiece {
  const left = Math.floor((WELL_SIZE - widthOf(SHAPES[shape])) / 2)
  return {
    piece,
    shade: shadeInTurn(piece),
    shape,
    squares: shifted(SHAPES[shape], left, 0),
  }
}

/** Whether every square is inside the well and empty. */
export function fits(well: Well, squares: readonly Square[]): boolean {
  return squares.every(({ column, row }) => well[row]?.[column] === null)
}

/**
 * The state with the falling piece's squares changed, or the same state, unchanged, when nothing is
 * falling or the changed squares do not fit. `fallOneRow` reads that sameness as "cannot fall", and
 * the fill as a move that cannot be made.
 */
function withFallingChanged<State extends SteeredPiece>(
  state: State,
  change: (squares: readonly Square[]) => Square[],
): State {
  const { falling, well } = state
  if (!falling) {
    return state
  }
  const squares = change(falling.squares)
  return fits(well, squares) ? { ...state, falling: { ...falling, squares } } : state
}

/**
 * The falling piece a row lower, or the same state, unchanged, where that row does not fit or
 * nothing is falling: the fall of a tick, and of each row the fill's frames show.
 */
export function moveDown<State extends SteeredPiece>(state: State): State {
  return withFallingChanged(state, (squares) => shifted(squares, 0, 1))
}

/**
 * A new game: an empty well, the first piece appearing and the next one picked. The checks pass a
 * seeded `random` and the game passes `Math.random`.
 */
export function startStack(random: () => number): StackState {
  const first = pickShape(random)
  return {
    falling: appearing(first, 0),
    isOver: false,
    next: pickShape(random),
    piecesDealt: 1,
    well: emptyWell(),
  }
}

/** The well with a piece's squares landed in it, each holding the piece's number and shade. */
export function withPieceLanded(
  well: Well,
  { piece, shade, squares }: Pick<FallingPiece, 'piece' | 'shade' | 'squares'>,
): Well {
  return well.map((line, row) =>
    line.map((square, column) =>
      squares.some((covered) => covered.column === column && covered.row === row)
        ? { piece, shade }
        : square,
    ),
  )
}

/**
 * The well with every full row taken out and the rows above moved down to fill the gap, each
 * square keeping its piece and shade. Empty rows come in at the top, never from below.
 */
function withFullRowsCleared(well: Well): Well {
  const kept = well.filter((line) => line.some((square) => square === null))
  const cleared = WELL_SIZE - kept.length
  return [...emptyWell().slice(0, cleared), ...kept]
}

/**
 * One tick: the falling piece falls a row, or, when it cannot, lands, full rows clear, and the
 * next piece appears at the top. The game calls this on its own time; the timer is not here.
 */
export function fallOneRow(state: StackState, random: () => number): StackState {
  const fallen = moveDown(state)
  if (fallen !== state || !state.falling) {
    return fallen
  }
  const well = withFullRowsCleared(withPieceLanded(state.well, state.falling))
  const arriving = appearing(state.next, state.piecesDealt)
  // No room for the new piece: the board rests as it is, and nothing of the new piece shows.
  if (!fits(well, arriving.squares)) {
    return { ...state, falling: null, isOver: true, well }
  }
  return {
    falling: arriving,
    isOver: false,
    next: pickShape(random),
    piecesDealt: state.piecesDealt + 1,
    well,
  }
}

/**
 * Left or Right: the falling piece moves a square. Where it would cross a side or a landed square,
 * or nothing is falling, the same state comes back, unchanged.
 */
export function moveSideways<State extends SteeredPiece>(state: State, step: -1 | 1): State {
  return withFallingChanged(state, (squares) => shifted(squares, step, 0))
}

/**
 * How far a turned piece's left column moves, so it stays in the middle of the columns it had.
 * When width and height differ by an odd number the half square goes right as a piece stands up
 * and back left as it lies down, so four turns bring back the squares it started with.
 */
function turnShiftAcross(width: number, height: number): number {
  const difference = width - height
  return Math.sign(difference) * Math.ceil(Math.abs(difference) / 2)
}

/** The squares a quarter turn clockwise as drawn: what pointed right points down. */
function turnedClockwise(squares: readonly Square[]): Square[] {
  const columns = squares.map(({ column }) => column)
  const rows = squares.map(({ row }) => row)
  const left = Math.min(...columns)
  const top = Math.min(...rows)
  const width = Math.max(...columns) - left + 1
  const height = Math.max(...rows) - top + 1
  const turnedLeft = left + turnShiftAcross(width, height)
  return squares.map(({ column, row }) => ({
    column: turnedLeft + height - 1 - (row - top),
    row: top + column - left,
  }))
}

/**
 * Up: the falling piece turns a quarter turn clockwise as drawn, keeping its top row, if the
 * turned piece fits where it is. A turn that does not fit does not happen, with no shift to make it
 * fit (Claude's call 18), and the same state comes back, unchanged, as it does when nothing is
 * falling.
 */
export function turnPiece<State extends SteeredPiece>(state: State): State {
  return withFallingChanged(state, turnedClockwise)
}

/**
 * Down: the falling piece drops straight down to where it lands, or the same state comes back,
 * unchanged, where it cannot fall a row. The next tick lands it.
 */
export function dropPiece<State extends SteeredPiece>(state: State): State {
  let dropped = state
  let fallen = moveDown(dropped)
  while (fallen !== dropped) {
    dropped = fallen
    fallen = moveDown(dropped)
  }
  return dropped
}
