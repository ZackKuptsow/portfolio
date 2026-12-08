import { afterEach, describe, expect, it, vi } from 'vitest'

import { LIT_KINDS } from '@/components/Terminal/games/drawBoard'
import { MAZE_LIST_KEY_BAR } from '@/components/Terminal/games/gameWords'
import { MOST_CARVES_PER_NEW_MAZE, createMazeGame } from '@/components/Terminal/games/maze/mazeGame'
import { SEARCH_NAMES, wayOut } from '@/components/Terminal/games/maze/mazeLogic'
import type { SearchName, Square } from '@/components/Terminal/games/maze/mazeLogic'
import {
  SEARCH_MILLISECONDS,
  SHORTEST_TICK_MILLISECONDS,
  searchTickMilliseconds,
} from '@/components/Terminal/games/maze/searchTiming'
import { GAME_LEVELS } from '@/components/Terminal/games/types'
import type { GameLevel, TerminalGame } from '@/components/Terminal/games/types'

import { keydown } from '../fakeFrameHost'
import {
  arrowsAlong,
  boardKinds,
  boardPicture,
  edgesAt,
  makeFakeScreen,
  mazeOnBoard,
  playerSquare,
  squareName,
  squaresOfKind,
  squaresShowing,
  textAt,
  wallsText,
} from './fakeMazeScreen'
import { replayingRandom, seededRandom } from './seededRandom'

import type { FakeMazeScreen } from './fakeMazeScreen'

const SEED = 48
// A search's whole time, the sum of its clock waits, at every level: about the same few seconds.
// The totals it is spread over are `SEARCH_MILLISECONDS`, which Zack sets by feel; move this band
// with them.
const SEARCH_TIME_BAND = { longest: 6000, shortest: 3000 }
const TIMED_SEEDS = [1, 2, 3]
// More ticks than any search at any level takes, so the floor is what each one waits.
const TICKS_PAST_THE_FLOOR = 100_000
// Decision 3's table: two characters a square.
const BOARD_SIZES = {
  easy: { columns: 38, rows: 11 },
  hard: { columns: 90, rows: 27 },
  medium: { columns: 66, rows: 17 },
}
const START = { column: 1, row: 1 }
// A lit square with no mark on it, as the way out is drawn.
const BLANK_TEXT = '  '
// From the top left cell, up and left are the outer wall.
const INTO_THE_WALL = 'ArrowUp'
// From the exit, the gap in the right wall, the way back in.
const BACK_FROM_THE_EXIT = 'ArrowLeft'
const ROW_CLASS = 'terminal-game-row'
const CHOSEN_SELECTOR = '.terminal-game-chosen'
const LIST_WORDS = ['solve with', 'flood', 'walker', 'dead ends']
const FILLED_TEXT = '××'
// More ticks than any easy search takes, so a check that steps a search can never loop forever.
const MOST_TICKS_STEPPED = 1000
// Squares walked from the start along the way out, so they are behind you and off your way out.
const SQUARES_WALKED_ALONG_THE_WAY_OUT = 4

afterEach(() => {
  vi.useRealTimers()
})

function startedGame(level: GameLevel = 'easy') {
  const game = createMazeGame(seededRandom(SEED))
  const screen = makeFakeScreen()
  game.start(level, screen)
  return { game, screen }
}

/** The square one step from a square in an arrow's direction. */
function stepFrom({ column, row }: Square, arrow: string): Square {
  const steps: Record<string, Square> = {
    ArrowDown: { column, row: row + 1 },
    ArrowLeft: { column: column - 1, row },
    ArrowRight: { column: column + 1, row },
    ArrowUp: { column, row: row - 1 },
  }
  return steps[arrow]
}

function press(game: TerminalGame, keys: readonly string[]): void {
  keys.forEach((key) => game.handleKey(keydown(key)))
}

/** Walks the player from where it stands out through the exit. */
function walkOut(game: TerminalGame, screen: FakeMazeScreen): void {
  press(game, arrowsAlong(wayOut(mazeOnBoard(screen.board), playerSquare(screen.board))))
}

/** Every element on the board is a row of squares the size of the level's board: nothing printed. */
function expectOnlyTheBoard(screen: FakeMazeScreen, level: GameLevel = 'easy'): void {
  const children = [...screen.board.children]
  expect(children).toHaveLength(BOARD_SIZES[level].rows)
  children.forEach((row) => {
    expect(row.className).toBe(ROW_CLASS)
    expect(row.textContent).toHaveLength(BOARD_SIZES[level].columns)
  })
}

/** The words the board shows, a row each, trimmed. */
function boardWords(screen: FakeMazeScreen): readonly string[] {
  return [...screen.board.children].map((row) => (row.textContent ?? '').trim())
}

/** The word of the one chosen row of the list. */
function chosenSearch(screen: FakeMazeScreen): string {
  const chosen = screen.board.querySelectorAll(CHOSEN_SELECTOR)
  expect(chosen).toHaveLength(1)
  return (chosen[0].textContent ?? '').trim()
}

/** Opens the list, chooses a search and plays it with Enter. */
function playSearch(game: TerminalGame, name: SearchName): void {
  press(game, ['1', ...Array<string>(SEARCH_NAMES.indexOf(name)).fill('ArrowDown'), 'Enter'])
}

/** The way out from a square is lit: every `way-out` square, with the player standing on it. */
function expectWayOutLitFrom(screen: FakeMazeScreen, from: Square): void {
  const route = wayOut(mazeOnBoard(screen.board), from)
  const lit = [...squaresOfKind(screen.board, 'way-out'), playerSquare(screen.board)]

  expect(lit.map(squareName).sort()).toEqual(route.map(squareName).sort())
}

/** Walks two squares in from the start, so a search has somewhere other than the start to run from. */
function walkIn(game: TerminalGame, screen: FakeMazeScreen): Square {
  const arrow = openArrowFromStart(screen.board)
  press(game, [arrow, arrow])
  return playerSquare(screen.board)
}

/** An arrow that leads from the start into the maze: right or down, whichever is open. */
function openArrowFromStart(board: HTMLElement): string {
  const maze = mazeOnBoard(board)
  return maze.open[START.row][START.column + 1] ? 'ArrowRight' : 'ArrowDown'
}

describe('createMazeGame', () => {
  it('is named maze, with the board of decision 3 at each level', () => {
    const game = createMazeGame(seededRandom(SEED))

    expect(game.name).toBe('maze')
    expect(game.boardSize).toEqual(BOARD_SIZES)
    expect(game.setBoardSize).toBeUndefined()
  })

  it.each(GAME_LEVELS)('draws a %s board the size of its boardSize', (level) => {
    const { screen } = startedGame(level)
    const rows = [...screen.board.children]

    expect(rows).toHaveLength(BOARD_SIZES[level].rows)
    rows.forEach((row) => expect(row.textContent).toHaveLength(BOARD_SIZES[level].columns))
    expect(boardKinds(screen.board)[0].every((kind) => kind === 'wall')).toBe(true)
  })

  it('fails loudly on a key or a solve before its start, or after its stop', () => {
    const game = createMazeGame(seededRandom(SEED))

    expect(() => game.handleKey(keydown('ArrowRight'))).toThrow('maze: start has not run')
    expect(() => game.solve()).toThrow('maze: start has not run')
    game.start('easy', makeFakeScreen())
    game.stop()
    expect(() => game.handleKey(keydown('ArrowRight'))).toThrow('maze: start has not run')
  })

  it('puts the player, drawn @, in the top left cell', () => {
    const { screen } = startedGame()

    expect(playerSquare(screen.board)).toEqual(START)
    expect(screen.board.children[START.row].children[START.column].textContent).toBe('@ ')
  })
})

describe('walking', () => {
  it('moves the player one square for an arrow, and the arrow is used', () => {
    const { game, screen } = startedGame()
    const arrow = openArrowFromStart(screen.board)

    expect(game.handleKey(keydown(arrow))).toBe(true)
    expect(playerSquare(screen.board)).toEqual(stepFrom(START, arrow))
  })

  it('stops the player at a wall', () => {
    const { game, screen } = startedGame()
    const before = boardPicture(screen.board)

    game.handleKey(keydown(INTO_THE_WALL))

    expect(playerSquare(screen.board)).toEqual(START)
    expect(boardPicture(screen.board)).toBe(before)
  })

  it('lights each square stepped off as the way out is lit, with no text', () => {
    const { game, screen } = startedGame()
    const arrow = openArrowFromStart(screen.board)
    game.handleKey(keydown(arrow))

    expect(squaresOfKind(screen.board, 'way-out')).toEqual([START])
    expect(textAt(screen.board, START)).toBe(BLANK_TEXT)
    expect(squaresOfKind(screen.board, 'mark')).toEqual([])
  })

  it('draws the line between the player and the walked square beside it', () => {
    const { game, screen } = startedGame()
    const arrow = openArrowFromStart(screen.board)
    const [startSide, playerSide] = arrow === 'ArrowRight' ? ['right', 'left'] : ['bottom', 'top']

    game.handleKey(keydown(arrow))

    expect(edgesAt(screen.board, START)).toContain(startSide)
    expect(edgesAt(screen.board, playerSquare(screen.board))).toContain(playerSide)
  })

  it('keeps moving on the repeated keydowns of a held arrow', () => {
    const { game, screen } = startedGame()
    const arrow = openArrowFromStart(screen.board)
    const gap = stepFrom(START, arrow)
    const nextCell = stepFrom(gap, arrow)

    game.handleKey(keydown(arrow))
    game.handleKey(keydown(arrow, { repeat: true }))

    expect(playerSquare(screen.board)).toEqual(nextCell)
    expect(squaresOfKind(screen.board, 'way-out').map(squareName).sort()).toEqual(
      [START, gap].map(squareName).sort(),
    )
  })

  it.each([' ', 'PageDown', 'a'])('gives back %j unused and changes nothing', (key) => {
    const { game, screen } = startedGame()
    const before = boardPicture(screen.board)

    expect(game.handleKey(keydown(key))).toBe(false)
    expect(boardPicture(screen.board)).toBe(before)
  })
})

describe('walking out', () => {
  it('stands the player on the exit, the gap in the right wall at the bottom right', () => {
    const { game, screen } = startedGame()
    walkOut(game, screen)

    expect(playerSquare(screen.board)).toEqual(mazeOnBoard(screen.board).exit)
  })

  it('rests the board: an arrow then changes nothing, and nothing is printed', () => {
    const { game, screen } = startedGame()
    walkOut(game, screen)
    const before = boardPicture(screen.board)

    game.handleKey(keydown(BACK_FROM_THE_EXIT))

    expect(boardPicture(screen.board)).toBe(before)
    expectOnlyTheBoard(screen)
    expect(screen.setKeyBar).not.toHaveBeenCalled()
  })
})

describe('the list of searches', () => {
  it('replaces the board on 1 with solve with, flood, walker and dead ends, flood chosen', () => {
    const { game, screen } = startedGame()

    expect(game.handleKey(keydown('1'))).toBe(true)

    expect(boardWords(screen)).toEqual(LIST_WORDS)
    expect(screen.board.querySelectorAll(`.${ROW_CLASS}`)).toHaveLength(0)
    expect(chosenSearch(screen)).toBe('flood')
    expect(screen.setKeyBar).toHaveBeenCalledExactlyOnceWith(MAZE_LIST_KEY_BAR)
  })

  it('chooses with Up and Down, stopping at the ends', () => {
    const { game, screen } = startedGame()
    press(game, ['1', 'ArrowUp'])
    expect(chosenSearch(screen)).toBe('flood')

    press(game, ['ArrowDown'])
    expect(chosenSearch(screen)).toBe('walker')

    press(game, ['ArrowDown', 'ArrowDown'])
    expect(chosenSearch(screen)).toBe('dead ends')

    press(game, ['ArrowUp'])
    expect(chosenSearch(screen)).toBe('walker')
  })

  it('brings back the board as it was on Escape, with the game bar', () => {
    const { game, screen } = startedGame()
    press(game, [openArrowFromStart(screen.board)])
    const before = boardPicture(screen.board)
    press(game, ['1', 'ArrowDown'])

    expect(game.handleKey(keydown('Escape'))).toBe(true)

    expect(boardPicture(screen.board)).toBe(before)
    expect(screen.setKeyBar).toHaveBeenLastCalledWith(null)
  })

  it.each(['ArrowLeft', '2', 'a'])('gives back %j unused, changing nothing', (key) => {
    const { game, screen } = startedGame()
    press(game, ['1'])
    const before = boardPicture(screen.board)

    expect(game.handleKey(keydown(key))).toBe(false)
    expect(boardPicture(screen.board)).toBe(before)
  })

  it.each(SEARCH_NAMES)(
    'plays %s on Enter through playOnClock, from where the player stands, with the game bar',
    (name) => {
      const { game, screen } = startedGame()
      const from = walkIn(game, screen)

      playSearch(game, name)

      expect(screen.setKeyBar).toHaveBeenLastCalledWith(null)
      expect(screen.playOnClock).toHaveBeenCalledOnce()
      expectOnlyTheBoard(screen)
      expect(screen.isSearchDone()).toBe(false)
      expect(squaresOfKind(screen.board, 'way-out')).toEqual([])
      expect(squaresOfKind(screen.board, 'walker-head')).toEqual([])
      expect(squaresShowing(screen.board, FILLED_TEXT)).toEqual([])

      screen.clock.fastForward()

      expect(screen.isSearchDone()).toBe(true)
      expect(playerSquare(screen.board)).toEqual(from)
      expectWayOutLitFrom(screen, from)
      expect(screen.later).not.toHaveBeenCalled()
    },
  )

  it.each(SEARCH_NAMES)('lands %s on its end at once, drawing the landed board once', (name) => {
    const { game, screen } = startedGame('hard')
    const from = walkIn(game, screen)
    playSearch(game, name)
    const redraws = new MutationObserver(() => undefined)
    redraws.observe(screen.board, { childList: true })

    screen.clock.fastForward()

    expect(redraws.takeRecords()).toHaveLength(1)
    expectWayOutLitFrom(screen, from)
  })

  it('rests the board once a search has ended: an arrow then changes nothing, nothing printed', () => {
    const { game, screen } = startedGame()
    playSearch(game, 'flood')
    screen.clock.fastForward()
    const before = boardPicture(screen.board)

    press(game, [openArrowFromStart(screen.board)])

    expect(boardPicture(screen.board)).toBe(before)
    expectOnlyTheBoard(screen)
    expect(vi.mocked(screen.setKeyBar).mock.calls).toEqual([[MAZE_LIST_KEY_BAR], [null]])
  })

  it('draws the walking walker-head, lit, with its trail way-out behind it to where it began', () => {
    vi.useFakeTimers()
    const { game, screen } = startedGame()
    const from = walkIn(game, screen)
    playSearch(game, 'walker')
    let ticksWithAHead = 0

    for (let tick = 0; tick < MOST_TICKS_STEPPED && !screen.isSearchDone(); tick += 1) {
      vi.advanceTimersToNextTimer()
      const heads = squaresOfKind(screen.board, 'walker-head')
      expect(heads.length).toBeLessThanOrEqual(1)
      if (heads.length === 1) {
        ticksWithAHead += 1
        const toTheHead = wayOut({ ...mazeOnBoard(screen.board), exit: heads[0] }, from)
        expect(squaresOfKind(screen.board, 'way-out').map(squareName).sort()).toEqual(
          toTheHead.slice(1, -1).map(squareName).sort(),
        )
      }
    }

    expect(screen.isSearchDone()).toBe(true)
    expect(ticksWithAHead).toBeGreaterThan(0)
    expect(squaresOfKind(screen.board, 'walker-head')).toEqual([])
    expect(LIT_KINDS).toContain('walker-head')
  })

  it("clears the first search's marks before a second plays on the same maze", () => {
    const { game, screen } = startedGame()
    const walls = wallsText(screen.board)
    playSearch(game, 'dead ends')
    screen.clock.fastForward()
    expect(squaresShowing(screen.board, FILLED_TEXT).length).toBeGreaterThan(0)

    playSearch(game, 'flood')

    expect(squaresShowing(screen.board, FILLED_TEXT)).toEqual([])
    expect(squaresOfKind(screen.board, 'way-out')).toEqual([])
    screen.clock.fastForward()
    expect(squaresShowing(screen.board, FILLED_TEXT)).toEqual([])
    expect(wallsText(screen.board)).toBe(walls)
    expectWayOutLitFrom(screen, START)
  })

  it('clears the walked path when a search starts, so what it lights is its way out alone', () => {
    const { game, screen } = startedGame()
    const route = wayOut(mazeOnBoard(screen.board), START)
    press(game, arrowsAlong(route.slice(0, SQUARES_WALKED_ALONG_THE_WAY_OUT + 1)))
    const from = playerSquare(screen.board)

    playSearch(game, 'flood')

    expect(squaresOfKind(screen.board, 'mark')).toEqual([])
    expect(squaresOfKind(screen.board, 'way-out')).toEqual([])
    screen.clock.fastForward()
    expectWayOutLitFrom(screen, from)
  })

  it('runs a search from the start after walking out', () => {
    const { game, screen } = startedGame()
    walkOut(game, screen)

    playSearch(game, 'flood')
    screen.clock.fastForward()

    expect(playerSquare(screen.board)).toEqual(mazeOnBoard(screen.board).exit)
    expectWayOutLitFrom(screen, START)
  })

  it('opens on solve() as on 1', () => {
    const { game, screen } = startedGame()

    game.solve()

    expect(boardWords(screen)).toEqual(LIST_WORDS)
    expect(chosenSearch(screen)).toBe('flood')
    expect(screen.setKeyBar).toHaveBeenCalledExactlyOnceWith(MAZE_LIST_KEY_BAR)
  })
})

describe('a new maze', () => {
  it.each(GAME_LEVELS)(
    'carves another %s maze of the same size on 2, the player at the start',
    (level) => {
      const { game, screen } = startedGame(level)
      const walls = wallsText(screen.board)
      walkIn(game, screen)
      playSearch(game, 'flood')
      screen.clock.fastForward()

      expect(game.handleKey(keydown('2'))).toBe(true)

      expect(wallsText(screen.board)).not.toBe(walls)
      expectOnlyTheBoard(screen, level)
      expect(playerSquare(screen.board)).toEqual(START)
      expect(squaresOfKind(screen.board, 'mark')).toEqual([])
      expect(squaresOfKind(screen.board, 'way-out')).toEqual([])
    },
  )

  it('walks again on a new maze after walking out, and searches from where the player stands', () => {
    const { game, screen } = startedGame()
    walkOut(game, screen)

    press(game, ['2'])
    const from = walkIn(game, screen)
    playSearch(game, 'dead ends')
    screen.clock.fastForward()

    expect(from).not.toEqual(START)
    expectWayOutLitFrom(screen, from)
  })
})

describe('never the same maze twice in a row', () => {
  it('carves again on start, after a stop, when the random repeats the last carve', () => {
    const { random, replay } = replayingRandom(SEED)
    const game = createMazeGame(random)
    const firstScreen = makeFakeScreen()
    const secondScreen = makeFakeScreen()
    game.start('easy', firstScreen)
    replay()

    game.stop()
    game.start('easy', secondScreen)

    expect(wallsText(secondScreen.board)).not.toBe(wallsText(firstScreen.board))
  })

  it('carves again on 2 when the random repeats the last carve', () => {
    const { random, replay } = replayingRandom(SEED)
    const game = createMazeGame(random)
    const screen = makeFakeScreen()
    game.start('easy', screen)
    const first = wallsText(screen.board)
    replay()

    press(game, ['2'])

    expect(wallsText(screen.board)).not.toBe(first)
  })

  it('carves a new maze at most MOST_CARVES_PER_NEW_MAZE times when every carve repeats', () => {
    let draws = 0
    const game = createMazeGame(() => {
      draws += 1
      return 0
    })
    game.start('easy', makeFakeScreen())
    const oneCarve = draws
    const screen = makeFakeScreen()

    game.stop()
    game.start('easy', screen)

    expect(draws - oneCarve).toBe(MOST_CARVES_PER_NEW_MAZE * oneCarve)
    expectOnlyTheBoard(screen)
  })
})

describe("the game's own random source", () => {
  it('gives three different mazes for maze easy, then 2, then 2', () => {
    const game = createMazeGame()
    const screen = makeFakeScreen()
    game.start('easy', screen)
    const mazes = [wallsText(screen.board)]
    press(game, ['2'])
    mazes.push(wallsText(screen.board))
    press(game, ['2'])
    mazes.push(wallsText(screen.board))

    expect(new Set(mazes).size).toBe(3)
  })

  it('gives two different mazes for maze easy, 3, maze easy: start, stop and start', () => {
    const game = createMazeGame()
    const firstScreen = makeFakeScreen()
    const secondScreen = makeFakeScreen()

    game.start('easy', firstScreen)
    game.stop()
    game.start('easy', secondScreen)

    expect(wallsText(secondScreen.board)).not.toBe(wallsText(firstScreen.board))
  })
})

describe('the time a search takes', () => {
  /** The sum of the clock waits of one whole search, run from the start of a seeded maze. */
  function searchTime(level: GameLevel, name: SearchName, seed: number): number {
    const game = createMazeGame(seededRandom(seed))
    const screen = makeFakeScreen()
    game.start(level, screen)
    const after = vi.spyOn(screen.clock, 'after')
    playSearch(game, name)
    screen.clock.fastForward()
    expect(screen.isSearchDone()).toBe(true)
    return after.mock.calls.reduce((total, [milliseconds]) => total + milliseconds, 0)
  }

  it.each(SEARCH_NAMES)('spreads %s over a total inside the band', (name) => {
    expect(SEARCH_MILLISECONDS[name]).toBeGreaterThanOrEqual(SEARCH_TIME_BAND.shortest)
    expect(SEARCH_MILLISECONDS[name]).toBeLessThanOrEqual(SEARCH_TIME_BAND.longest)
  })

  it.each(GAME_LEVELS.flatMap((level) => SEARCH_NAMES.map((name) => [level, name] as const)))(
    'plays a %s %s within the band',
    (level, name) => {
      TIMED_SEEDS.forEach((seed) => {
        const time = searchTime(level, name, seed)
        expect(time).toBeGreaterThanOrEqual(SEARCH_TIME_BAND.shortest)
        expect(time).toBeLessThanOrEqual(SEARCH_TIME_BAND.longest)
      })
    },
  )

  it('spreads a total evenly over the ticks, and never waits less than the floor', () => {
    expect(searchTickMilliseconds('walker', 4)).toBe(SEARCH_MILLISECONDS.walker / 4)
    expect(searchTickMilliseconds('flood', TICKS_PAST_THE_FLOOR)).toBe(SHORTEST_TICK_MILLISECONDS)
  })
})
