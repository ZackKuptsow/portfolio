import { drawBoard } from '../drawBoard'
import { MAZE_KEY_BAR, MAZE_LIST_KEY_BAR } from '../gameWords'
import { MAZE_CELLS, SEARCH_NAMES, carveMaze, searchMaze } from './mazeLogic'
import { mazeSquares, squareKey } from './mazeSquares'
import { drawSearchList } from './searchList'
import { searchTickMilliseconds } from './searchTiming'

import type { GameLevel, GameScreen, TerminalGame } from '../types'
import type { Maze, SearchMark, SearchTick, Square } from './mazeLogic'

const MAZE_NAME = 'maze'
const SOLVE_KEY = '1'
const NEW_MAZE_KEY = '2'
const LIST_UP_KEY = 'ArrowUp'
const LIST_DOWN_KEY = 'ArrowDown'
const LIST_BACK_KEY = 'Escape'
const LIST_WATCH_KEY = 'Enter'
/** The list opens with its first search, `flood`, chosen (decision 12). */
const FIRST_SEARCH = 0
/** The most carves for one new maze, so a random that repeats every maze cannot loop forever. */
export const MOST_CARVES_PER_NEW_MAZE = 10

/** Decision 3's table: each level's squares, two characters a square. */
const MAZE_BOARD_SIZES = {
  easy: { columns: 38, rows: 11 },
  hard: { columns: 90, rows: 27 },
  medium: { columns: 66, rows: 17 },
} as const

/** Each arrow and the step it takes. */
const ARROW_STEPS: Readonly<Record<string, Square>> = {
  ArrowDown: { column: 0, row: 1 },
  ArrowLeft: { column: -1, row: 0 },
  ArrowRight: { column: 1, row: 0 },
  ArrowUp: { column: 0, row: -1 },
}

/** Everything one maze's game holds, from its carving until `2` or `stop`. */
type MazePlay = {
  /** True once the player stands on the exit: a search then runs from the start. */
  hasWalkedOut: boolean
  /** True once the player has walked out, or a search has played: the arrows do nothing. */
  isResting: boolean
  /** The level being played, so `2` carves the same size again. */
  level: GameLevel
  /** The search chosen in the list, as its index in `SEARCH_NAMES`, or `null` with the board up. */
  listChoice: number | null
  maze: Maze
  player: Square
  screen: GameScreen
  searchMarks: Map<number, SearchMark>
  trail: Set<number>
}

/** A game on a maze of a level, the player at the start, nothing walked or searched. */
function newPlay(maze: Maze, level: GameLevel, screen: GameScreen): MazePlay {
  return {
    hasWalkedOut: false,
    isResting: false,
    level,
    listChoice: null,
    maze,
    player: maze.start,
    screen,
    searchMarks: new Map(),
    trail: new Set(),
  }
}

/** A maze's open squares as one string, so two mazes compare whole. */
function openSquaresText(maze: Maze): string {
  return maze.open.map((line) => line.map((open) => (open ? '.' : '#')).join('')).join('\n')
}

/**
 * A newly carved maze of a level, carved again while its open squares are the last maze's, up to
 * the most carves, after which the repeat stands.
 */
function carveNewMaze(level: GameLevel, random: () => number, lastMaze: string | null): Maze {
  let maze = carveMaze(MAZE_CELLS[level], random)
  for (
    let carves = 1;
    carves < MOST_CARVES_PER_NEW_MAZE && openSquaresText(maze) === lastMaze;
    carves += 1
  ) {
    maze = carveMaze(MAZE_CELLS[level], random)
  }
  return maze
}

function draw(play: MazePlay): void {
  drawBoard(play.screen.board, mazeSquares(play.maze, play))
}

/** One square a press, onto an open square only, leaving the trail behind; the exit rests the board. */
function move(play: MazePlay, step: Square): void {
  const { maze, player } = play
  const next = { column: player.column + step.column, row: player.row + step.row }
  if (maze.open[next.row]?.[next.column] !== true) {
    return
  }
  play.trail.add(squareKey(maze, player))
  play.player = next
  play.hasWalkedOut = squareKey(maze, next) === squareKey(maze, maze.exit)
  play.isResting = play.hasWalkedOut
  draw(play)
}

/** Opens the list of searches in place of the board, `flood` chosen, with its own bar. */
function openList(play: MazePlay): void {
  play.listChoice = FIRST_SEARCH
  drawSearchList(play.screen.board, play.listChoice)
  play.screen.setKeyBar(MAZE_LIST_KEY_BAR)
}

function applyTick(play: MazePlay, tick: SearchTick): void {
  tick.forEach(({ mark, square }) => play.searchMarks.set(squareKey(play.maze, square), mark))
}

/**
 * Plays a search on the terminal's clock from where the player stands, or from the start once the
 * player has walked out, with the walked path and the last search's marks cleared. Each tick asks
 * for the next from inside its own callback, so a fast-forward lands the whole chain.
 */
function playSearch(play: MazePlay, listChoice: number, random: () => number): void {
  const { clock, playOnClock, setKeyBar } = play.screen
  const from = play.hasWalkedOut ? play.maze.start : play.player
  const name = SEARCH_NAMES[listChoice]
  const ticks = searchMaze(play.maze, from, name, random)
  const tickMilliseconds = searchTickMilliseconds(name, ticks.length)
  play.trail.clear()
  play.searchMarks.clear()
  play.listChoice = null
  // No key reaches the game while a search plays, since the frame lands it first, so the board
  // rests from here.
  play.isResting = true
  setKeyBar(null)
  draw(play)
  playOnClock((done) => {
    let next = 0
    const step = () => {
      applyTick(play, ticks[next])
      next += 1
      const isLastTick = next === ticks.length
      // A fast-forward runs every tick left at once: drawing each would hold the page for seconds
      // on a hard board, so only the landed board is drawn.
      if (isLastTick || !clock.isFastForwarding) {
        draw(play)
      }
      if (isLastTick) {
        done()
        return
      }
      clock.after(tickMilliseconds, step)
    }
    clock.after(tickMilliseconds, step)
  })
}

/** Up, Down, Enter and Escape in the list; any other key is given back unused. */
function handleListKey(
  play: MazePlay,
  listChoice: number,
  key: string,
  random: () => number,
): boolean {
  if (key === LIST_WATCH_KEY) {
    playSearch(play, listChoice, random)
    return true
  }
  if (key === LIST_BACK_KEY) {
    play.listChoice = null
    play.screen.setKeyBar(null)
    draw(play)
    return true
  }
  if (key === LIST_UP_KEY || key === LIST_DOWN_KEY) {
    const step = key === LIST_UP_KEY ? -1 : 1
    play.listChoice = Math.min(Math.max(listChoice + step, 0), SEARCH_NAMES.length - 1)
    drawSearchList(play.screen.board, play.listChoice)
    return true
  }
  return false
}

/** The arrows and `1` on the board; any other key is given back unused. */
function handleBoardKey(play: MazePlay, key: string): boolean {
  if (key === SOLVE_KEY) {
    openList(play)
    return true
  }
  const step = ARROW_STEPS[key]
  if (!step) {
    return false
  }
  if (!play.isResting) {
    move(play, step)
  }
  return true
}

/**
 * The `maze` game (decision 3): one carved maze fills the board, the arrows walk it, and `1` opens
 * the list of searches, which plays the one chosen on the terminal's clock. Every new maze, on
 * `start` and on `2`, differs from the last one carved, which the game keeps across `stop`. The
 * checks pass a seeded `random`; the game carves and walks with `Math.random`.
 */
export function createMazeGame(random: () => number = Math.random): TerminalGame {
  let play: MazePlay | null = null
  let lastMaze: string | null = null
  const startedPlay = (): MazePlay => {
    if (!play) {
      throw new Error(`${MAZE_NAME}: start has not run`)
    }
    return play
  }
  const startPlay = (level: GameLevel, screen: GameScreen) => {
    const maze = carveNewMaze(level, random, lastMaze)
    lastMaze = openSquaresText(maze)
    play = newPlay(maze, level, screen)
    draw(play)
  }
  return {
    boardSize: MAZE_BOARD_SIZES,
    handleKey: (event: KeyboardEvent) => {
      const current = startedPlay()
      if (current.listChoice !== null) {
        return handleListKey(current, current.listChoice, event.key, random)
      }
      if (event.key === NEW_MAZE_KEY) {
        startPlay(current.level, current.screen)
        return true
      }
      return handleBoardKey(current, event.key)
    },
    keyBar: MAZE_KEY_BAR,
    name: MAZE_NAME,
    solve: () => openList(startedPlay()),
    start: startPlay,
    stop: () => {
      play = null
    },
  }
}
