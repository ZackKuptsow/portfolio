/** The cells across and down of a maze. Its squares are the cells and the walls between them. */
type MazeCells = { across: number; down: number }

/** Each level's cells, from decision 3. A level changes only the size. */
export const MAZE_CELLS = {
  easy: { across: 9, down: 5 },
  medium: { across: 16, down: 8 },
  hard: { across: 22, down: 13 },
} as const satisfies Readonly<Record<string, MazeCells>>

/** One square of a maze, counted from the top left. */
export type Square = { column: number; row: number }

/**
 * A carved maze, read as `open[row][column]`. Cells sit on odd rows and odd columns, and the
 * squares between them are walls or gaps. You go in at `start` and leave by `exit`.
 */
export type Maze = {
  columns: number
  exit: Square
  open: readonly (readonly boolean[])[]
  rows: number
  start: Square
}

/** The searches, as decision 6's list of searches words them, in its order. */
export const SEARCH_NAMES = ['flood', 'walker', 'dead ends'] as const

/** One of the three searches. */
export type SearchName = (typeof SEARCH_NAMES)[number]

/**
 * How a search marks a square: `seen` is drawn `··`, `filled` is `××`, `lit` is a lit square in
 * the primary colour, and `head` is the walker's one walking square, lit in the foreground colour.
 */
export type SearchMark = 'filled' | 'head' | 'lit' | 'seen'

/** What changes on one tick of a search. */
export type SearchTick = readonly { mark: SearchMark; square: Square }[]

type SearchChange = SearchTick[number]

// Each cell takes two squares, itself and the wall after it, and one more wall closes the far side.
const SQUARES_PER_CELL = 2
const CLOSING_WALL = 1
// The top left cell, where you go in.
const FIRST_CELL: Square = { column: 1, row: 1 }
// Right, down, left, up.
const STEPS: readonly Square[] = [
  { column: 1, row: 0 },
  { column: 0, row: 1 },
  { column: -1, row: 0 },
  { column: 0, row: -1 },
]

function squaresFor(cellCount: number): number {
  return cellCount * SQUARES_PER_CELL + CLOSING_WALL
}

/** One of the items, chosen by a random source that returns a number in [0, 1). */
function pickAtRandom<Item>(items: readonly Item[], random: () => number): Item {
  return items[Math.floor(random() * items.length)]
}

/** The cells next to a cell, one wall away, that the carving has not reached yet. */
function unvisitedCells(open: readonly (readonly boolean[])[], cell: Square): Square[] {
  return STEPS.map((step) => ({
    column: cell.column + step.column * SQUARES_PER_CELL,
    row: cell.row + step.row * SQUARES_PER_CELL,
  })).filter(({ column, row }) => open[row]?.[column] === false)
}

/** The wall square halfway between two cells side by side. */
function wallBetween(cell: Square, other: Square): Square {
  return {
    column: (cell.column + other.column) / 2,
    row: (cell.row + other.row) / 2,
  }
}

/**
 * Carves a maze of these cells by the recursive backtracker: from the first cell it walks to a
 * random unvisited cell beside it and knocks the wall out, backs up when stuck, and stops when
 * every cell is visited, which leaves exactly one route between any two squares. The checks pass
 * a seeded `random` and the game passes `Math.random`.
 */
export function carveMaze(cells: MazeCells, random: () => number): Maze {
  const rows = squaresFor(cells.down)
  const columns = squaresFor(cells.across)
  const open = Array.from({ length: rows }, () => Array<boolean>(columns).fill(false))
  open[FIRST_CELL.row][FIRST_CELL.column] = true
  const trail = [FIRST_CELL]
  while (trail.length > 0) {
    const cell = trail[trail.length - 1]
    const choices = unvisitedCells(open, cell)
    if (choices.length === 0) {
      trail.pop()
      continue
    }
    const next = pickAtRandom(choices, random)
    const wall = wallBetween(cell, next)
    open[wall.row][wall.column] = true
    open[next.row][next.column] = true
    trail.push(next)
  }
  // The gap in the right wall, beside the bottom right cell, a row above the bottom wall.
  const exit = { column: columns - 1, row: rows - 2 }
  open[exit.row][exit.column] = true
  return { columns, exit, open, rows, start: FIRST_CELL }
}

function isOpen(maze: Maze, { column, row }: Square): boolean {
  return maze.open[row]?.[column] === true
}

/** Fails loudly when a route or a search is asked to start from a wall or off the board. */
function requireOpen(maze: Maze, square: Square): void {
  if (!isOpen(maze, square)) {
    throw new RangeError(`row ${square.row}, column ${square.column} is not an open square`)
  }
}

function openNeighbours(maze: Maze, square: Square): Square[] {
  return STEPS.map((step) => ({
    column: square.column + step.column,
    row: square.row + step.row,
  })).filter((neighbour) => isOpen(maze, neighbour))
}

function openSquares(maze: Maze): Square[] {
  return maze.open.flatMap((line, row) =>
    line.flatMap((open, column) => (open ? [{ column, row }] : [])),
  )
}

/** A number for each square, counted along each row from the top left. */
function squareIndex(maze: Maze, { column, row }: Square): number {
  return row * maze.columns + column
}

function isExit(maze: Maze, square: Square): boolean {
  return squareIndex(maze, square) === squareIndex(maze, maze.exit)
}

/** A square a breadth-first search reached: how far from where it began, and from which square. */
type Reached = { cameFrom: Square | null; distance: number; square: Square }

/** Every square reachable from a square, nearest first, each keyed by its `squareIndex`. */
function breadthFirst(maze: Maze, from: Square): Map<number, Reached> {
  const first = { cameFrom: null, distance: 0, square: from }
  const reached = new Map<number, Reached>([[squareIndex(maze, from), first]])
  const queue: Reached[] = [first]
  for (let next = 0; next < queue.length; next += 1) {
    const { distance, square } = queue[next]
    for (const neighbour of openNeighbours(maze, square)) {
      if (!reached.has(squareIndex(maze, neighbour))) {
        const entry = { cameFrom: square, distance: distance + 1, square: neighbour }
        reached.set(squareIndex(maze, neighbour), entry)
        queue.push(entry)
      }
    }
  }
  return reached
}

/** The one route from an open square to the exit, both ends included. */
export function wayOut(maze: Maze, from: Square): readonly Square[] {
  requireOpen(maze, from)
  const reached = breadthFirst(maze, from)
  const route: Square[] = []
  let step = reached.get(squareIndex(maze, maze.exit))
  while (step) {
    route.push(step.square)
    step = step.cameFrom ? reached.get(squareIndex(maze, step.cameFrom)) : undefined
  }
  return route.reverse()
}

/** One tick for each square, lighting it, in the order given. */
function lightEach(squares: readonly Square[]): SearchTick[] {
  return squares.map((square) => [{ mark: 'lit', square }])
}

/**
 * Breadth first: each tick marks every square one step further from you `seen`, stopping on the
 * tick that reaches the exit, then the way out lights a square a tick from the exit back to you.
 */
function flood(maze: Maze, from: Square): SearchTick[] {
  const route = wayOut(maze, from)
  const reach = route.length - 1
  const rings: SearchChange[][] = Array.from({ length: reach }, () => [])
  for (const { distance, square } of breadthFirst(maze, from).values()) {
    if (distance > 0 && distance <= reach) {
      rings[distance - 1].push({ mark: 'seen', square })
    }
  }
  return [...rings, ...lightEach([...route].reverse())]
}

/** The squares still open with one still-open neighbour, other than the two kept open. */
function deadEndsLeft(
  maze: Maze,
  stillOpen: ReadonlyMap<number, Square>,
  keptOpen: ReadonlySet<number>,
): [number, Square][] {
  return [...stillOpen].filter(
    ([index, square]) =>
      !keptOpen.has(index) &&
      openNeighbours(maze, square).filter((beside) => stillOpen.has(squareIndex(maze, beside)))
        .length === 1,
  )
}

/**
 * Dead-end filling: each tick marks `filled` every open square with one open neighbour, other than
 * yours and the exit, until none is left, then the way out lights a square a tick from you to the
 * exit.
 */
function deadEnds(maze: Maze, from: Square): SearchTick[] {
  const stillOpen = new Map(openSquares(maze).map((square) => [squareIndex(maze, square), square]))
  const keptOpen = new Set([squareIndex(maze, from), squareIndex(maze, maze.exit)])
  const fills: SearchTick[] = []
  let dead = deadEndsLeft(maze, stillOpen, keptOpen)
  while (dead.length > 0) {
    for (const [index] of dead) {
      stillOpen.delete(index)
    }
    fills.push(dead.map(([, square]) => ({ mark: 'filled', square })))
    dead = deadEndsLeft(maze, stillOpen, keptOpen)
  }
  return [...fills, ...lightEach(wayOut(maze, from))]
}

/**
 * Depth first: one head walks, taking a turn at random. Each tick moves it a square, leaving the
 * square it left `lit`, or `seen` when it backs out of a dead end. At the exit what is still lit is
 * the way out, and the last tick lights the exit, so no head is left.
 */
function walker(maze: Maze, from: Square, random: () => number): SearchTick[] {
  const trail = [from]
  const visited = new Set([squareIndex(maze, from)])
  const ticks: SearchTick[] = []
  let head = from
  while (!isExit(maze, head)) {
    const turns = openNeighbours(maze, head).filter(
      (beside) => !visited.has(squareIndex(maze, beside)),
    )
    if (turns.length > 0) {
      const turn = pickAtRandom(turns, random)
      visited.add(squareIndex(maze, turn))
      trail.push(turn)
      ticks.push([
        { mark: 'lit', square: head },
        { mark: 'head', square: turn },
      ])
    } else {
      trail.pop()
      ticks.push([
        { mark: 'seen', square: head },
        { mark: 'head', square: trail[trail.length - 1] },
      ])
    }
    head = trail[trail.length - 1]
  }
  ticks.push([{ mark: 'lit', square: maze.exit }])
  return ticks
}

const SEARCHES: Readonly<
  Record<SearchName, (maze: Maze, from: Square, random: () => number) => SearchTick[]>
> = {
  'dead ends': deadEnds,
  flood,
  walker,
}

/**
 * Every tick of a search run from an open square, in order, ending with the ticks that light the
 * way out. Only the walker draws on `random`, for its turns.
 */
export function searchMaze(
  maze: Maze,
  from: Square,
  name: SearchName,
  random: () => number,
): readonly SearchTick[] {
  requireOpen(maze, from)
  return SEARCHES[name](maze, from, random)
}
