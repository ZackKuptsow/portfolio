import { describe, expect, it } from 'vitest'

import {
  carveMaze,
  MAZE_CELLS,
  SEARCH_NAMES,
  searchMaze,
  wayOut,
} from '@/components/Terminal/games/maze/mazeLogic'
import type {
  Maze,
  SearchMark,
  SearchTick,
  Square,
} from '@/components/Terminal/games/maze/mazeLogic'

import { seededRandom } from './seededRandom'

const SEED = 44
const SEEDS = Array.from({ length: 20 }, (_, seed) => seed)
// Searches checked from a sample of squares take every this many open squares, besides the start
// and the exit. The checks that run from every open square say so. The walker's check looks at
// every tick, so it samples more thinly to stay well inside the test timeout on hard.
const SAMPLE_EVERY = 9
const WALKER_SAMPLE_EVERY = 29
// The levels small enough to run every search from every open square in a few seconds.
const LEVELS_SEARCHED_FROM_EVERY_SQUARE = ['easy', 'medium'] as const

// Decision 3's table: each level's cells, and the squares across and down they make.
const LEVEL_SIZES = [
  { cells: { across: 9, down: 5 }, columns: 19, level: 'easy', rows: 11 },
  { cells: { across: 16, down: 8 }, columns: 33, level: 'medium', rows: 17 },
  { cells: { across: 22, down: 13 }, columns: 45, level: 'hard', rows: 27 },
] as const

// Right, down, left, up: the four squares beside a square.
const STEPS = [
  { column: 1, row: 0 },
  { column: 0, row: 1 },
  { column: -1, row: 0 },
  { column: 0, row: -1 },
] as const

function isOpen(maze: Maze, { column, row }: Square): boolean {
  return maze.open[row]?.[column] === true
}

function openSquares(maze: Maze): Square[] {
  return maze.open.flatMap((line, row) =>
    line.flatMap((open, column) => (open ? [{ column, row }] : [])),
  )
}

/** The start, the exit, and every so many open squares between. */
function sampledSquares(maze: Maze, every = SAMPLE_EVERY): Square[] {
  const sample = openSquares(maze).filter((_, index) => index % every === 0)
  return [maze.start, maze.exit, ...sample]
}

function openNeighbours(maze: Maze, square: Square): Square[] {
  return STEPS.map((step) => ({
    column: square.column + step.column,
    row: square.row + step.row,
  })).filter((neighbour) => isOpen(maze, neighbour))
}

function keyOf({ column, row }: Square): string {
  return `${row},${column}`
}

/** Every square reachable from a square, by its distance in steps, worked out breadth first. */
function distancesFrom(maze: Maze, from: Square): Map<string, number> {
  const distances = new Map([[keyOf(from), 0]])
  const queue = [{ distance: 0, square: from }]
  for (let next = 0; next < queue.length; next += 1) {
    const { distance, square } = queue[next]
    for (const neighbour of openNeighbours(maze, square)) {
      if (!distances.has(keyOf(neighbour))) {
        distances.set(keyOf(neighbour), distance + 1)
        queue.push({ distance: distance + 1, square: neighbour })
      }
    }
  }
  return distances
}

/** What each square shows once every tick has played, later ticks over earlier ones. */
function finalMarks(ticks: readonly SearchTick[]): Map<string, SearchMark> {
  const marks = new Map<string, SearchMark>()
  for (const tick of ticks) {
    for (const { mark, square } of tick) {
      marks.set(keyOf(square), mark)
    }
  }
  return marks
}

function squaresMarked(marks: Map<string, SearchMark>, wanted: SearchMark): string[] {
  return [...marks].filter(([, mark]) => mark === wanted).map(([key]) => key)
}

/** The squares reached from a square by stepping only onto lit squares. */
function litReachFrom(maze: Maze, marks: Map<string, SearchMark>, from: Square): Set<string> {
  const reached = new Set([keyOf(from)])
  const queue = [from]
  for (let next = 0; next < queue.length; next += 1) {
    for (const neighbour of openNeighbours(maze, queue[next])) {
      if (marks.get(keyOf(neighbour)) === 'lit' && !reached.has(keyOf(neighbour))) {
        reached.add(keyOf(neighbour))
        queue.push(neighbour)
      }
    }
  }
  return reached
}

describe('MAZE_CELLS', () => {
  it('holds the three levels of decision 3, easy to hard', () => {
    expect(MAZE_CELLS).toEqual(
      Object.fromEntries(LEVEL_SIZES.map(({ cells, level }) => [level, cells])),
    )
    expect(Object.keys(MAZE_CELLS)).toEqual(['easy', 'medium', 'hard'])
  })
})

describe('carveMaze', () => {
  it.each(LEVEL_SIZES)('carves $level as $columns by $rows squares', ({ columns, level, rows }) => {
    const maze = carveMaze(MAZE_CELLS[level], seededRandom(SEED))

    expect(maze.columns).toBe(columns)
    expect(maze.rows).toBe(rows)
    expect(maze.open).toHaveLength(rows)
    for (const row of maze.open) {
      expect(row).toHaveLength(columns)
    }
  })

  it.each(LEVEL_SIZES)(
    'starts $level at row 1, column 1 and leaves by the right wall at the bottom right',
    ({ columns, level, rows }) => {
      for (const seed of SEEDS) {
        const maze = carveMaze(MAZE_CELLS[level], seededRandom(seed))

        expect(maze.start).toEqual({ column: 1, row: 1 })
        expect(maze.exit).toEqual({ column: columns - 1, row: rows - 2 })
        expect(isOpen(maze, maze.start)).toBe(true)
        expect(isOpen(maze, maze.exit)).toBe(true)
        const openEdge = openSquares(maze).filter(
          ({ column, row }) =>
            row === 0 || column === 0 || row === rows - 1 || column === columns - 1,
        )
        expect(openEdge).toEqual([maze.exit])
      }
    },
  )

  it.each(LEVEL_SIZES)(
    'carves $level with one route between any two squares, every cell open',
    ({ cells, level }) => {
      for (const seed of SEEDS) {
        const maze = carveMaze(MAZE_CELLS[level], seededRandom(seed))
        const open = openSquares(maze)
        const joins =
          open.reduce((count, square) => count + openNeighbours(maze, square).length, 0) / 2

        expect(distancesFrom(maze, maze.start).size).toBe(open.length)
        expect(joins).toBe(open.length - 1)
        const openCells = open.filter(({ column, row }) => column % 2 === 1 && row % 2 === 1)
        expect(openCells).toHaveLength(cells.across * cells.down)
      }
    },
  )

  it.each(LEVEL_SIZES)(
    'carves the same $level maze twice from one seed, and two mazes from two seeds',
    ({ level }) => {
      const cells = MAZE_CELLS[level]

      expect(carveMaze(cells, seededRandom(SEED))).toEqual(carveMaze(cells, seededRandom(SEED)))
      expect(carveMaze(cells, seededRandom(SEED)).open).not.toEqual(
        carveMaze(cells, seededRandom(SEED + 1)).open,
      )
    },
  )
})

describe('wayOut', () => {
  it.each(LEVEL_SIZES)(
    'walks the one route from every open square of a $level maze to the exit',
    ({ level }) => {
      const maze = carveMaze(MAZE_CELLS[level], seededRandom(SEED))

      for (const from of openSquares(maze)) {
        const route = wayOut(maze, from)

        expect(route[0]).toEqual(from)
        expect(route[route.length - 1]).toEqual(maze.exit)
        expect(route).toHaveLength((distancesFrom(maze, from).get(keyOf(maze.exit)) ?? 0) + 1)
        expect(new Set(route.map(keyOf)).size).toBe(route.length)
        for (let step = 1; step < route.length; step += 1) {
          expect(openNeighbours(maze, route[step - 1])).toContainEqual(route[step])
        }
      }
    },
  )

  it('is the exit alone from the exit', () => {
    const maze = carveMaze(MAZE_CELLS.easy, seededRandom(SEED))

    expect(wayOut(maze, maze.exit)).toEqual([maze.exit])
  })

  it('refuses a square that is a wall or off the board', () => {
    const maze = carveMaze(MAZE_CELLS.easy, seededRandom(SEED))

    expect(() => wayOut(maze, { column: 0, row: 0 })).toThrow(RangeError)
    expect(() => wayOut(maze, { column: maze.columns, row: 1 })).toThrow(RangeError)
  })
})

describe('searchMaze', () => {
  it('names the searches as the list of searches shows them', () => {
    expect(SEARCH_NAMES).toEqual(['flood', 'walker', 'dead ends'])
  })

  it.each(SEARCH_NAMES)('refuses to start %s from a wall', (name) => {
    const maze = carveMaze(MAZE_CELLS.easy, seededRandom(SEED))
    const wall = { column: 2, row: 0 }

    expect(isOpen(maze, wall)).toBe(false)
    expect(() => searchMaze(maze, wall, name, seededRandom(SEED))).toThrow(RangeError)
  })

  it.each(LEVEL_SIZES)(
    'ends all three searches on the same squares lit as wayOut, in a $level maze',
    ({ level }) => {
      const maze = carveMaze(MAZE_CELLS[level], seededRandom(SEED))

      for (const from of sampledSquares(maze)) {
        const expected = wayOut(maze, from).map(keyOf).sort()
        for (const name of SEARCH_NAMES) {
          const marks = finalMarks(searchMaze(maze, from, name, seededRandom(SEED)))

          expect(squaresMarked(marks, 'lit').sort()).toEqual(expected)
          expect(squaresMarked(marks, 'head')).toEqual([])
        }
      }
    },
  )

  it.each(SEARCH_NAMES)('reaches the exit with %s from every open square', (name) => {
    for (const level of LEVELS_SEARCHED_FROM_EVERY_SQUARE) {
      const maze = carveMaze(MAZE_CELLS[level], seededRandom(SEED))
      for (const from of openSquares(maze)) {
        const marks = finalMarks(searchMaze(maze, from, name, seededRandom(SEED)))

        expect(marks.get(keyOf(from))).toBe('lit')
        expect(marks.get(keyOf(maze.exit))).toBe('lit')
        expect(litReachFrom(maze, marks, from)).toContain(keyOf(maze.exit))
      }
    }
  })
})

describe('flood', () => {
  it.each(LEVEL_SIZES)(
    'marks one step further a tick in a $level maze, stops on the tick that reaches the exit, then lights the way back',
    ({ level }) => {
      const maze = carveMaze(MAZE_CELLS[level], seededRandom(SEED))

      for (const from of sampledSquares(maze)) {
        const ticks = searchMaze(maze, from, 'flood', seededRandom(SEED))
        const distances = distancesFrom(maze, from)
        const reach = distances.get(keyOf(maze.exit)) ?? 0

        ticks.slice(0, reach).forEach((tick, index) => {
          const ring = [...distances].filter(([, distance]) => distance === index + 1)
          expect(tick.every(({ mark }) => mark === 'seen')).toBe(true)
          expect(tick.map(({ square }) => keyOf(square)).sort()).toEqual(
            ring.map(([key]) => key).sort(),
          )
        })
        expect(ticks.slice(reach)).toEqual(
          [...wayOut(maze, from)].reverse().map((square) => [{ mark: 'lit', square }]),
        )
      }
    },
  )
})

describe('dead ends', () => {
  it('never marks your square or the exit', () => {
    for (const level of LEVELS_SEARCHED_FROM_EVERY_SQUARE) {
      const maze = carveMaze(MAZE_CELLS[level], seededRandom(SEED))
      for (const from of openSquares(maze)) {
        const filled = searchMaze(maze, from, 'dead ends', seededRandom(SEED))
          .flat()
          .filter(({ mark }) => mark === 'filled')
          .map(({ square }) => keyOf(square))

        expect(filled.length).toBeGreaterThan(0)
        expect(filled).not.toContain(keyOf(from))
        expect(filled).not.toContain(keyOf(maze.exit))
      }
    }
  })

  it.each(LEVEL_SIZES)(
    'fills every dead end of a $level maze a tick, then lights the way out from you to the exit',
    ({ level }) => {
      const maze = carveMaze(MAZE_CELLS[level], seededRandom(SEED))
      const open = openSquares(maze)

      for (const from of sampledSquares(maze)) {
        const ticks = searchMaze(maze, from, 'dead ends', seededRandom(SEED))
        const fills = ticks.filter((tick) => tick.every(({ mark }) => mark === 'filled'))
        const stillOpen = new Map(open.map((square) => [keyOf(square), square]))
        const deadEnds = () =>
          [...stillOpen]
            .filter(
              ([key, square]) =>
                key !== keyOf(from) &&
                key !== keyOf(maze.exit) &&
                openNeighbours(maze, square).filter((beside) => stillOpen.has(keyOf(beside)))
                  .length === 1,
            )
            .map(([key]) => key)
            .sort()

        expect(fills.length).toBeGreaterThan(0)
        for (const tick of fills) {
          expect(tick.map(({ square }) => keyOf(square)).sort()).toEqual(deadEnds())
          for (const { square } of tick) {
            stillOpen.delete(keyOf(square))
          }
        }
        expect(deadEnds()).toEqual([])
        expect([...stillOpen.keys()].sort()).toEqual(wayOut(maze, from).map(keyOf).sort())
        expect(ticks.slice(fills.length)).toEqual(
          wayOut(maze, from).map((square) => [{ mark: 'lit', square }]),
        )
      }
    },
  )
})

describe('walker', () => {
  it.each(LEVEL_SIZES)(
    'moves its one head a square a tick in a $level maze, leaving its trail lit and what it backs out of seen',
    ({ level }) => {
      const maze = carveMaze(MAZE_CELLS[level], seededRandom(SEED))
      let backUps = 0

      for (const from of sampledSquares(maze, WALKER_SAMPLE_EVERY)) {
        const ticks = searchMaze(maze, from, 'walker', seededRandom(SEED))
        const marks = new Map<string, SearchMark>()
        const heads = new Set<string>()
        const visited = new Set([keyOf(from)])
        let head = from

        for (const tick of ticks.slice(0, -1)) {
          const arrived = tick.find(({ mark }) => mark === 'head')
          const left = tick.find(({ mark }) => mark !== 'head')
          expect(tick).toHaveLength(2)
          expect(left?.square).toEqual(head)
          expect(openNeighbours(maze, head)).toContainEqual(arrived?.square)
          const arrivedKey = keyOf(arrived?.square ?? head)
          const backingUp = visited.has(arrivedKey)
          expect(left?.mark).toBe(backingUp ? 'seen' : 'lit')
          if (backingUp) {
            backUps += 1
            expect(marks.get(arrivedKey)).toBe('lit')
          }
          for (const { mark, square } of tick) {
            marks.set(keyOf(square), mark)
            if (mark === 'head') {
              heads.add(keyOf(square))
            } else {
              heads.delete(keyOf(square))
            }
          }
          visited.add(arrivedKey)
          head = arrived?.square ?? head
          expect([...heads]).toEqual([keyOf(head)])
        }
        expect(head).toEqual(maze.exit)
        expect(ticks[ticks.length - 1]).toEqual([{ mark: 'lit', square: maze.exit }])
      }
      expect(backUps).toBeGreaterThan(0)
    },
  )

  it('takes its turns from the random source it is given', () => {
    const maze = carveMaze(MAZE_CELLS.hard, seededRandom(SEED))

    expect(searchMaze(maze, maze.start, 'walker', seededRandom(SEED))).toEqual(
      searchMaze(maze, maze.start, 'walker', seededRandom(SEED)),
    )
    expect(searchMaze(maze, maze.start, 'walker', seededRandom(SEED))).not.toEqual(
      searchMaze(maze, maze.start, 'walker', seededRandom(SEED + 1)),
    )
  })
})
