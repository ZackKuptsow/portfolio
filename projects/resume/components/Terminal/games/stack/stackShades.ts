import type { Shade, Square, Well } from '@/components/Terminal/games/stack/stackPlay'

const SHADES: readonly Shade[] = [0, 1, 2, 3]
// Steps the strict shading may take before it settles for letting a piece match a board piece.
const STRICT_SHADING_STEP_LIMIT = 10_000

// Right and down: each side two squares share, counted once.
const SIDES = [
  { column: 1, row: 0 },
  { column: 0, row: 1 },
] as const

// What touches each of the solver's pieces: the other solver pieces, by index, and the shades of
// the board pieces.
type Neighbours = { boardShades: Set<Shade>; solverPieces: Set<number> }

/**
 * Who owns each square once every piece has landed: a board piece by its number, or a solver piece
 * by its index. Board pieces are kept apart from solver pieces by the `isSolver` flag.
 */
function neighboursOf(board: Well, pieces: readonly (readonly Square[])[]): Neighbours[] {
  const owner = board.map((line) =>
    line.map((square) =>
      square ? { isSolver: false, number: square.piece, shade: square.shade } : null,
    ),
  )
  pieces.forEach((squares, index) => {
    for (const { column, row } of squares) {
      owner[row][column] = { isSolver: true, number: index, shade: 0 }
    }
  })
  const neighbours = pieces.map(() => ({
    boardShades: new Set<Shade>(),
    solverPieces: new Set<number>(),
  }))
  owner.forEach((line, row) =>
    line.forEach((one, column) => {
      for (const side of SIDES) {
        const other = owner[row + side.row]?.[column + side.column]
        if (!one || !other || (one.isSolver === other.isSolver && one.number === other.number)) {
          continue
        }
        for (const [mine, theirs] of [
          [one, other],
          [other, one],
        ]) {
          if (mine.isSolver && theirs.isSolver) {
            neighbours[mine.number].solverPieces.add(theirs.number)
          } else if (mine.isSolver) {
            neighbours[mine.number].boardShades.add(theirs.shade)
          }
        }
      }
    }),
  )
  return neighbours
}

/**
 * A backtracking search over the solver's pieces, the most touched first, as the brainstorm's
 * `tones` shades. Two touching solver pieces never share a shade. When `isStrict`, no piece takes
 * the shade of a board piece it touches either, and the search stops past its step limit;
 * otherwise those shades are tried last.
 */
function shadeBacktracking(neighbours: readonly Neighbours[], isStrict: boolean): Shade[] | null {
  const order = neighbours
    .map((_, index) => index)
    .sort(
      (one, other) =>
        neighbours[other].solverPieces.size +
        neighbours[other].boardShades.size -
        (neighbours[one].solverPieces.size + neighbours[one].boardShades.size),
    )
  const shades = new Map<number, Shade>()
  let steps = 0

  function shadeFrom(at: number): boolean {
    if (at === order.length) {
      return true
    }
    steps += 1
    if (isStrict && steps > STRICT_SHADING_STEP_LIMIT) {
      return false
    }
    const piece = order[at]
    const { boardShades, solverPieces } = neighbours[piece]
    const free = SHADES.filter(
      (shade) => ![...solverPieces].some((other) => shades.get(other) === shade),
    )
    const unmatched = free.filter((shade) => !boardShades.has(shade))
    const tried = isStrict
      ? unmatched
      : [...unmatched, ...free.filter((shade) => boardShades.has(shade))]
    for (const shade of tried) {
      shades.set(piece, shade)
      if (shadeFrom(at + 1)) {
        return true
      }
      shades.delete(piece)
    }
    return false
  }

  return shadeFrom(0) ? neighbours.map((_, index) => shades.get(index) ?? 0) : null
}

/**
 * A shade for each of the solver's pieces, in their order. No two of them that touch share one, and
 * one takes the shade of a board piece it touches only when no shade is left for it (decision 4,
 * "Shades"). The board's pieces keep theirs.
 */
export function shadesFor(board: Well, pieces: readonly (readonly Square[])[]): Shade[] {
  const neighbours = neighboursOf(board, pieces)
  return shadeBacktracking(neighbours, true) ?? shadeBacktracking(neighbours, false) ?? []
}
