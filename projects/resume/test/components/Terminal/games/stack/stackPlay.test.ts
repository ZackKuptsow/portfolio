import { describe, expect, it } from 'vitest'

import {
  dropPiece,
  fallOneRow,
  moveSideways,
  SHAPE_NAMES,
  SHAPES,
  startStack,
  turnPiece,
  WELL_SIZE,
} from '@/components/Terminal/games/stack/stackPlay'
import type {
  Shade,
  ShapeName,
  Square,
  StackState,
  Well,
  WellSquare,
} from '@/components/Terminal/games/stack/stackPlay'

import { applyMove, plannedMoves } from './seededPlayer'
import { seededRandom } from '../maze/seededRandom'

import type { Move } from './seededPlayer'

const SEED = 50
const SQUARES_IN_A_PIECE = 4

// Right, down, left, up: the four squares beside a square.
const STEPS = [
  { column: 1, row: 0 },
  { column: 0, row: 1 },
  { column: -1, row: 0 },
  { column: 0, row: -1 },
] as const

// Decision 4: every way to join four squares, a mirror image its own shape, and how many
// different ways round each one has.
const DISTINCT_TURNS: Readonly<Record<ShapeName, number>> = {
  I: 2,
  J: 4,
  L: 4,
  O: 1,
  S: 2,
  T: 4,
  Z: 2,
}

// The leftmost and rightmost columns of each shape as it appears: in the middle of twelve, and a
// shape of odd width one square left of the middle (spec decision 12).
const SPAWN_COLUMNS: Readonly<Record<ShapeName, readonly [number, number]>> = {
  I: [4, 7],
  J: [4, 6],
  L: [4, 6],
  O: [5, 6],
  S: [4, 6],
  T: [4, 6],
  Z: [4, 6],
}

/** A random source that picks these shapes in turn, over and over. */
function picking(...names: readonly ShapeName[]): () => number {
  let calls = 0
  return () => {
    const name = names[calls % names.length]
    calls += 1
    return (SHAPE_NAMES.indexOf(name) + 0.5) / SHAPE_NAMES.length
  }
}

function emptyWell(): Well {
  return Array.from({ length: WELL_SIZE }, () => Array<WellSquare>(WELL_SIZE).fill(null))
}

function below(square: Square, rows: number): Square {
  return { column: square.column, row: square.row + rows }
}

/** A shape as it appears, moved so its top left corner is at this column and row. */
function squaresOf(shape: ShapeName, column: number, row: number): Square[] {
  return SHAPES[shape].map((square) => ({ column: square.column + column, row: square.row + row }))
}

/** An empty well but for these squares, landed from one piece in shade 3. */
function wellWith(squares: readonly Square[], piece = 0): Well {
  return emptyWell().map((line, row) =>
    line.map((_, column) =>
      squares.some((square) => isSameSquare(square, { column, row }))
        ? { piece, shade: 3 as const }
        : null,
    ),
  )
}

/** The well with these squares landed from one piece. */
function withLanded(well: Well, squares: readonly Square[], piece: number, shade: Shade): Well {
  return well.map((line, row) =>
    line.map((square, column) =>
      squares.some((added) => isSameSquare(added, { column, row })) ? { piece, shade } : square,
    ),
  )
}

/** What a state shows: the landed squares with the falling piece's squares over them. */
function boardOf({ falling, well }: StackState): Well {
  return falling ? withLanded(well, falling.squares, falling.piece, falling.shade) : well
}

/** Every square of a row but these columns. */
function rowExcept(row: number, columns: readonly number[]): Square[] {
  return Array.from({ length: WELL_SIZE }, (_, column) => ({ column, row })).filter(
    ({ column }) => !columns.includes(column),
  )
}

/** Every landed square of a well row given this piece number and shade, for comparing wells. */
function shadedAs(piece: number, shade: Shade): (line: readonly WellSquare[]) => WellSquare[] {
  return (line) => line.map((square) => (square ? { piece, shade } : null))
}

/** A game in play: a piece of this shape falling, its top left corner here, over this well. */
function playing(shape: ShapeName, column: number, row: number, well = emptyWell()): StackState {
  return playingSquares(shape, squaresOf(shape, column, row), well)
}

/** A game in play: a piece of this shape falling in these squares, over this well. */
function playingSquares(
  shape: ShapeName,
  squares: readonly Square[],
  well = emptyWell(),
): StackState {
  return {
    falling: { piece: 1, shade: 1, shape, squares },
    isOver: false,
    next: 'O',
    piecesDealt: 2,
    well,
  }
}

function sortedSquares(squares: readonly Square[]): Square[] {
  return [...squares].sort(
    (square, other) => square.row - other.row || square.column - other.column,
  )
}

function isSameSquare(square: Square, other: Square): boolean {
  return square.column === other.column && square.row === other.row
}

/** The same squares moved so the top row and the leftmost column are 0, top row first. */
function normalised(squares: readonly Square[]): Square[] {
  const left = Math.min(...squares.map(({ column }) => column))
  const top = Math.min(...squares.map(({ row }) => row))
  return squares
    .map(({ column, row }) => ({ column: column - left, row: row - top }))
    .sort((square, other) => square.row - other.row || square.column - other.column)
}

/** A text naming a shape wherever it sits, so two shapes compare as strings. */
function shapeKey(squares: readonly Square[]): string {
  return normalised(squares)
    .map(({ column, row }) => `${column},${row}`)
    .join(' ')
}

/**
 * A quarter turn clockwise as drawn, row 0 at the top: what pointed right points down, and
 * what pointed down points left.
 */
function clockwise(squares: readonly Square[]): Square[] {
  return normalised(squares.map(({ column, row }) => ({ column: -row, row: column })))
}

/** The keys of each different way round a shape can be, by quarter turns clockwise. */
function turnKeys(squares: readonly Square[]): string[] {
  const keys: string[] = []
  let current = normalised(squares)
  for (let turn = 0; turn < STEPS.length; turn += 1) {
    if (!keys.includes(shapeKey(current))) {
      keys.push(shapeKey(current))
    }
    current = clockwise(current)
  }
  return keys
}

/** Every way to join four squares edge to edge, grown a square at a time from one. */
function everyFourSquareShape(): string[] {
  let shapes = new Map([['0,0', [{ column: 0, row: 0 }]]])
  for (let size = 1; size < SQUARES_IN_A_PIECE; size += 1) {
    const grown = new Map<string, Square[]>()
    for (const shape of shapes.values()) {
      for (const square of shape) {
        for (const step of STEPS) {
          const added = { column: square.column + step.column, row: square.row + step.row }
          if (!shape.some((taken) => isSameSquare(taken, added))) {
            grown.set(shapeKey([...shape, added]), normalised([...shape, added]))
          }
        }
      }
    }
    shapes = grown
  }
  return [...shapes.keys()]
}

describe('the well and the pieces', () => {
  it('is twelve squares wide and twelve tall', () => {
    expect(WELL_SIZE).toBe(12)
  })

  it('holds the seven shapes, whose turns are every way to join four squares, each once', () => {
    expect(Object.keys(SHAPES).sort()).toEqual([...SHAPE_NAMES])
    expect(SHAPE_NAMES).toEqual(['I', 'J', 'L', 'O', 'S', 'T', 'Z'])
    const everyTurn = SHAPE_NAMES.flatMap((name) => turnKeys(SHAPES[name]))
    const everyShape = everyFourSquareShape()
    expect(everyShape).toHaveLength(19)
    expect(everyTurn).toHaveLength(everyShape.length)
    expect([...everyTurn].sort()).toEqual([...everyShape].sort())
  })

  it.each(SHAPE_NAMES)('has %s with its number of distinct turns', (name) => {
    expect(SHAPES[name]).toHaveLength(SQUARES_IN_A_PIECE)
    expect(turnKeys(SHAPES[name])).toHaveLength(DISTINCT_TURNS[name])
  })
})

describe('a new piece', () => {
  it('starts a game with an empty well, a falling piece and the next one picked', () => {
    const state = startStack(picking('T', 'S'))
    expect(state.well).toEqual(emptyWell())
    expect(state.isOver).toBe(false)
    expect(state.next).toBe('S')
    expect(state.falling).toMatchObject({ piece: 0, shade: 0, shape: 'T' })
  })

  it.each(SHAPE_NAMES)(
    'appears as %s in the top rows in the middle, one square left of it when its width is odd',
    (name) => {
      const { falling } = startStack(picking(name))
      const squares = falling?.squares ?? []
      const columns = squares.map(({ column }) => column)
      const left = Math.min(...columns)
      const right = Math.max(...columns)
      expect([left, right]).toEqual(SPAWN_COLUMNS[name])
      expect(Math.min(...squares.map(({ row }) => row))).toBe(0)
      const squaresRight = WELL_SIZE - 1 - right
      expect(squaresRight - left).toBe((right - left + 1) % 2)
      expect(shapeKey(squares)).toBe(shapeKey(SHAPES[name]))
    },
  )
})

describe('moving sideways', () => {
  it.each([-1, 1] as const)('moves the piece one square by %i where there is room', (step) => {
    const state = playing('T', 4, 3)
    const moved = moveSideways(state, step)
    expect(moved.falling?.squares).toEqual(squaresOf('T', 4 + step, 3))
    expect(moved.well).toEqual(state.well)
  })

  it('changes nothing when the piece would cross the left side', () => {
    const state = playing('T', 0, 3)
    expect(moveSideways(state, -1)).toEqual(state)
  })

  it('changes nothing when the piece would cross the right side', () => {
    const state = playing('T', WELL_SIZE - 3, 3)
    expect(moveSideways(state, 1)).toEqual(state)
  })

  it.each([
    { landed: { column: 7, row: 4 }, step: 1 },
    { landed: { column: 3, row: 4 }, step: -1 },
  ] as const)('changes nothing when the piece would cross a landed square', ({ landed, step }) => {
    const state = playing('T', 4, 3, wellWith([landed]))
    expect(moveSideways(state, step)).toEqual(state)
  })
})

describe('turning', () => {
  it.each([
    // A T pointing up points right: its stem's column becomes the column it stands in.
    {
      shape: 'T',
      turned: [
        { column: 5, row: 3 },
        { column: 5, row: 4 },
        { column: 6, row: 4 },
        { column: 5, row: 5 },
      ],
    },
    // A J with its corner top left has its corner top right.
    {
      shape: 'J',
      turned: [
        { column: 5, row: 3 },
        { column: 6, row: 3 },
        { column: 5, row: 4 },
        { column: 5, row: 5 },
      ],
    },
    // An I lying flat stands in its third square, from its top row down.
    {
      shape: 'I',
      turned: [
        { column: 6, row: 3 },
        { column: 6, row: 4 },
        { column: 6, row: 5 },
        { column: 6, row: 6 },
      ],
    },
  ] as const)(
    'turns a $shape a quarter turn clockwise as drawn, keeping its top row',
    ({ shape, turned }) => {
      const state = playing(shape, 4, 3)
      const after = turnPiece(state)
      expect(sortedSquares(after.falling?.squares ?? [])).toEqual(sortedSquares(turned))
      expect(after.well).toEqual(state.well)
    },
  )

  it.each(SHAPE_NAMES)('turns %s clockwise each time, back to where it started in four', (name) => {
    const start = playing(name, 4, 3)
    const keys: string[] = []
    let state = start
    for (let turn = 0; turn < STEPS.length; turn += 1) {
      const before = state.falling?.squares ?? []
      state = turnPiece(state)
      const after = state.falling?.squares ?? []
      expect(shapeKey(after)).toBe(shapeKey(clockwise(before)))
      if (!keys.includes(shapeKey(after))) {
        keys.push(shapeKey(after))
      }
    }
    expect(keys).toHaveLength(DISTINCT_TURNS[name])
    expect(sortedSquares(state.falling?.squares ?? [])).toEqual(
      sortedSquares(start.falling?.squares ?? []),
    )
  })

  it.each([
    { column: 0, side: 'left' },
    { column: 1, side: 'left' },
    { column: WELL_SIZE - 1, side: 'right' },
  ])(
    'changes nothing when a standing I in column $column would cross the $side side',
    ({ column }) => {
      const state = playingSquares(
        'I',
        [0, 1, 2, 3].map((row) => ({ column, row: row + 3 })),
      )
      expect(turnPiece(state)).toEqual(state)
    },
  )

  it('changes nothing when the turned piece would cross the floor', () => {
    // Standing from row 9, an I would need rows 9 to 12, one row past the floor.
    const state = playing('I', 4, WELL_SIZE - 3)
    expect(turnPiece(state)).toEqual(state)
  })

  it('changes nothing when the turned piece would cross a landed square', () => {
    const state = playing('T', 4, 3, wellWith([{ column: 5, row: 5 }]))
    expect(turnPiece(state)).toEqual(state)
  })
})

describe('dropping and landing', () => {
  it('drops the piece to where it lands, and the next tick lands it and brings in the next', () => {
    const random = picking('T', 'O', 'S')
    const state = startStack(random)
    const dropped = dropPiece(state)
    expect(dropped.falling?.squares).toEqual(squaresOf('T', 4, WELL_SIZE - 2))
    expect(dropped.well).toEqual(emptyWell())
    expect(dropped.next).toBe('O')
    const landed = fallOneRow(dropped, random)
    expect(landed.well).toEqual(wellWith(squaresOf('T', 4, WELL_SIZE - 2)).map(shadedAs(0, 0)))
    expect(landed.falling).toEqual({
      piece: 1,
      shade: 1,
      shape: 'O',
      squares: squaresOf('O', 5, 0),
    })
    expect(landed.next).toBe('S')
    expect(landed.isOver).toBe(false)
  })

  it('drops the piece onto a landed square', () => {
    const state = playing('T', 4, 0, wellWith([{ column: 5, row: 8 }]))
    expect(dropPiece(state).falling?.squares).toEqual(squaresOf('T', 4, 6))
  })

  it('does not land a piece that can still fall', () => {
    const random = picking('O')
    const state = playing('T', 4, WELL_SIZE - 3)
    const fallen = fallOneRow(state, random)
    expect(fallen.falling?.squares).toEqual(squaresOf('T', 4, WELL_SIZE - 2))
    expect(fallen.well).toEqual(emptyWell())
  })
})

describe('a full row', () => {
  it('clears, and the rows above move down a row, each square keeping its piece and shade', () => {
    let well = withLanded(emptyWell(), rowExcept(WELL_SIZE - 1, [4, 5, 6, 7]), 10, 2)
    well = withLanded(
      well,
      [0, 1].map((column) => ({ column, row: WELL_SIZE - 2 })),
      12,
      1,
    )
    well = withLanded(well, [{ column: 11, row: WELL_SIZE - 3 }], 13, 0)
    const landed = fallOneRow(playing('I', 4, WELL_SIZE - 1, well), picking('O'))
    let expected = withLanded(
      emptyWell(),
      [0, 1].map((column) => ({ column, row: WELL_SIZE - 1 })),
      12,
      1,
    )
    expected = withLanded(expected, [{ column: 11, row: WELL_SIZE - 2 }], 13, 0)
    expect(landed.well).toEqual(expected)
  })

  it('clears two rows at once, and each row above moves down by the full rows below it', () => {
    let well = withLanded(emptyWell(), rowExcept(WELL_SIZE - 1, [5]), 20, 2)
    well = withLanded(well, rowExcept(WELL_SIZE - 3, [5]), 21, 3)
    well = withLanded(well, [{ column: 0, row: WELL_SIZE - 2 }], 30, 2)
    well = withLanded(well, [{ column: 11, row: WELL_SIZE - 4 }], 31, 3)
    well = withLanded(well, [{ column: 3, row: WELL_SIZE - 5 }], 32, 0)
    const standing = [8, 9, 10, 11].map((row) => ({ column: 5, row }))
    const landed = fallOneRow(playingSquares('I', standing, well), picking('O'))
    let expected = withLanded(emptyWell(), [{ column: 0, row: WELL_SIZE - 1 }], 30, 2)
    expected = withLanded(expected, [{ column: 11, row: WELL_SIZE - 2 }], 31, 3)
    expected = withLanded(expected, [{ column: 3, row: WELL_SIZE - 3 }], 32, 0)
    expected = withLanded(
      expected,
      [10, 11].map((row) => ({ column: 5, row })),
      1,
      1,
    )
    expect(landed.well).toEqual(expected)
  })
})

describe('shades', () => {
  it('gives each new piece the next of the four shades in turn, and a landed piece keeps its own', () => {
    const random = picking('I')
    let state = startStack(random)
    const dealt: { piece: number; shade: Shade }[] = []
    // An I lying flat is one row tall, so nine dropped in the middle stand nine rows high.
    const piecesToDeal = 9
    for (let deal = 0; deal < piecesToDeal; deal += 1) {
      dealt.push({ piece: state.falling?.piece ?? -1, shade: state.falling?.shade ?? 0 })
      state = fallOneRow(dropPiece(state), random)
    }
    expect(dealt.map(({ shade }) => shade)).toEqual([0, 1, 2, 3, 0, 1, 2, 3, 0])
    expect(dealt.map(({ piece }) => piece)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    for (const { piece, shade } of dealt) {
      const row = WELL_SIZE - 1 - piece
      expect(state.well[row].slice(4, 8)).toEqual(Array(4).fill({ piece, shade }))
    }
    expect(state.falling).toMatchObject({ piece: piecesToDeal, shade: 1 })
  })
})

describe('the end of a game', () => {
  // A tower in the middle columns from row 2 down, an O about to land on it, and a T next.
  const tower = withLanded(
    emptyWell(),
    Array.from({ length: WELL_SIZE - 2 }, (_, index) => [
      { column: 5, row: index + 2 },
      { column: 6, row: index + 2 },
    ]).flat(),
    0,
    0,
  )
  const lastTick: StackState = { ...playing('O', 5, 0, tower), next: 'T' }

  it('ends when a new piece has no room, the board resting as it was the tick before', () => {
    const over = fallOneRow(lastTick, picking('S'))
    expect(over.isOver).toBe(true)
    expect(over.falling).toBeNull()
    expect(boardOf(over)).toEqual(boardOf(lastTick))
    const newPiece = lastTick.piecesDealt
    expect(over.well.flat().filter((square) => square?.piece === newPiece)).toEqual([])
    expect(over.next).toBe('T')
  })

  it('changes nothing after the end, whatever is pressed', () => {
    const over = fallOneRow(lastTick, picking('S'))
    expect(fallOneRow(over, picking('S'))).toEqual(over)
    expect(moveSideways(over, -1)).toEqual(over)
    expect(moveSideways(over, 1)).toEqual(over)
    expect(turnPiece(over)).toEqual(over)
    expect(dropPiece(over)).toEqual(over)
  })
})

describe('a seeded game played to its end', () => {
  // How many seeded games to play, the pieces a greedy player steers in each before it drops the
  // rest where they appear so the game ends, and the most moves a game may take.
  const GAMES = 3
  const GREEDY_PIECES = 30
  const MOST_MOVES = 5_000

  /** The well with full rows taken out and empty rows added at the top: the check's own model. */
  function clearedOf(well: Well): Well {
    const kept = well.filter((line) => line.some((square) => square === null))
    return [...emptyWell().slice(0, WELL_SIZE - kept.length), ...kept]
  }

  it('changes the well only by a landing or full rows clearing, so no row enters from below', () => {
    let landings = 0
    let rowsCleared = 0
    for (let game = 0; game < GAMES; game += 1) {
      const dealing = seededRandom(SEED + game)
      const player = seededRandom(SEED * 2 + game)
      let state = startStack(dealing)
      let moves = 0
      let queued: Move[] = []
      let plannedFor = -1
      while (!state.isOver) {
        moves += 1
        expect(moves).toBeLessThan(MOST_MOVES)
        const piece = state.falling?.piece ?? -1
        if (piece !== plannedFor) {
          plannedFor = piece
          queued = plannedMoves(state, player, piece < GREEDY_PIECES)
        }
        const move = queued.shift() ?? 'tick'
        const before = state
        state = applyMove(before, move, dealing)
        if (JSON.stringify(state.well) === JSON.stringify(before.well)) {
          continue
        }
        // A landing: only a tick lands a piece, and only one that could not fall.
        expect(move).toBe('tick')
        const falling = before.falling
        expect(falling).not.toBeNull()
        if (!falling) {
          continue
        }
        const couldFall = falling.squares.every(
          ({ column, row }) => before.well[row + 1]?.[column] === null,
        )
        expect(couldFall).toBe(false)
        const landed = withLanded(before.well, falling.squares, falling.piece, falling.shade)
        expect(state.well).toEqual(clearedOf(landed))
        landings += 1
        rowsCleared += landed.filter((line) => line.every((square) => square !== null)).length
      }
      expect(state.falling).toBeNull()
    }
    expect(landings).toBeGreaterThan(GAMES * GREEDY_PIECES)
    expect(rowsCleared).toBeGreaterThan(GAMES)
  })
})

describe('each rule', () => {
  /** The value with it and everything in it frozen, so a write to any of it throws. */
  function deepFrozen<Value>(value: Value): Value {
    if (typeof value === 'object' && value !== null) {
      Object.values(value).forEach(deepFrozen)
      Object.freeze(value)
    }
    return value
  }

  it('returns a new state and leaves the old one as it was', () => {
    const well = withLanded(emptyWell(), rowExcept(WELL_SIZE - 1, [4, 5, 6, 7]), 0, 0)
    const states = [playing('I', 4, WELL_SIZE - 1, well), playing('T', 4, 3, well)]
    for (const state of states) {
      const copy = structuredClone(state)
      deepFrozen(state)
      fallOneRow(state, picking('O'))
      moveSideways(state, -1)
      moveSideways(state, 1)
      turnPiece(state)
      dropPiece(state)
      expect(state).toEqual(copy)
    }
  })
})

describe('falling', () => {
  it('moves the piece down one row each tick while there is room', () => {
    const random = picking('T', 'O')
    let state = startStack(random)
    const start = state.falling?.squares ?? []
    // A T lying flat is two rows tall, so it falls ten rows to the floor.
    for (let fallen = 1; fallen <= WELL_SIZE - 2; fallen += 1) {
      state = fallOneRow(state, random)
      expect(state.falling?.squares).toEqual(start.map((square) => below(square, fallen)))
      expect(state.well).toEqual(emptyWell())
      expect(state.next).toBe('O')
    }
  })
})
