import { vi } from 'vitest'

import { CommandClock } from '@/components/Terminal/engine/commandClock'
import type {
  BoardSize,
  GameHost,
  GameLevel,
  GameScreen,
  KeyBar,
  KeyBarRoom,
  TerminalGame,
} from '@/components/Terminal/games/types'

/** The engine's stand-in, whose room the case sets and whose busy mark it can read. */
export type FakeFrameHost = GameHost & {
  /** The element `takeScreen` hands over. */
  drawn: HTMLElement
  isBusy: () => boolean
  /** The rows of the last `showKeyBar`, or `null` before the first. */
  lastKeyBar: () => readonly string[] | null
  room: BoardSize
  barRoom: KeyBarRoom
}

/** A room every fake board fits, with a bar room wide enough for every bar on one row. */
export const ROOMY: BoardSize = { columns: 95, rows: 30 }
const WIDE_BAR_ROOM: KeyBarRoom = { columns: 95, rows: 2 }

/**
 * A stand-in whose `runBusy` behaves as the engine's (`TerminalEngine.ts`, `runBusy`): it resets a
 * real `CommandClock`, marks itself busy, and calls `work` with a `done` that clears the mark.
 */
export function makeFakeHost(room: BoardSize = ROOMY): FakeFrameHost {
  const clock = new CommandClock()
  const drawn = document.createElement('div')
  let isBusy = false
  const host: FakeFrameHost = {
    barRoom: { ...WIDE_BAR_ROOM },
    clock,
    drawn,
    gameRoom: vi.fn(() => host.room),
    giveScreenBack: vi.fn(),
    isBusy: () => isBusy,
    keyBarRoom: vi.fn(() => host.barRoom),
    lastKeyBar: () => {
      const calls = vi.mocked(host.showKeyBar).mock.calls
      return calls.at(-1)?.[0] ?? null
    },
    room: { ...room },
    runBusy: vi.fn((work: (done: () => void) => void) => {
      clock.reset()
      isBusy = true
      work(() => {
        isBusy = false
      })
    }),
    showKeyBar: vi.fn(),
    takeScreen: vi.fn(() => drawn),
  }
  return host
}

/** The members of the host the frame calls, so a case can ask that none was. */
export const HOST_CALLS = [
  'gameRoom',
  'giveScreenBack',
  'keyBarRoom',
  'runBusy',
  'showKeyBar',
  'takeScreen',
] as const

/** Page 6's maze bar, four pairs: two rows in 38 columns, one in 95. */
export const FOUR_PAIR_BAR: KeyBar = [
  { keys: '←↑↓→', word: 'move' },
  { keys: '1', word: 'solve' },
  { keys: '2', word: 'new maze' },
  { keys: '3', word: 'quit' },
]

/** The maze's list of searches has a bar of its own, put in force with `setKeyBar`. */
export const LIST_BAR: KeyBar = [
  { keys: '↑↓', word: 'choose' },
  { keys: 'enter', word: 'watch' },
  { keys: 'esc', word: 'back' },
]

/** Boards that grow with the level: easy 38 by 10, medium 50 by 14, hard 70 by 20. */
export const GROWING_BOARDS: Readonly<Record<GameLevel, BoardSize>> = {
  easy: { columns: 38, rows: 10 },
  hard: { columns: 70, rows: 20 },
  medium: { columns: 50, rows: 14 },
}

/** How many steps the fake solve takes, and the wait between two. */
export const SOLVE_STEPS = 5
export const SOLVE_STEP_MILLISECONDS = 100

/** A game the frame can drive, which records what reached it. */
export type FakeGame = TerminalGame & {
  /** The screen its last `start` was given. */
  screen: () => GameScreen
  /** How many steps of its solve have been drawn. */
  solveStepsDrawn: () => number
  /** The keys it takes as used. */
  usedKeys: Set<string>
}

/**
 * A fake game named `maze` on growing boards by default. Its solve puts each step on the clock,
 * each asking for the next from inside its own callback, as a game must, and calls `done` at the
 * end unless `solveCallsDone` is false.
 */
export function makeFakeGame(
  overrides: Partial<TerminalGame> & { solveCallsDone?: boolean } = {},
): FakeGame {
  const { solveCallsDone = true, ...gameOverrides } = overrides
  let screen: GameScreen | null = null
  let stepsDrawn = 0
  const usedKeys = new Set<string>(['ArrowUp'])
  const game: FakeGame = {
    boardSize: GROWING_BOARDS,
    handleKey: vi.fn((event: KeyboardEvent) => usedKeys.has(event.key)),
    keyBar: FOUR_PAIR_BAR,
    name: 'maze',
    screen: () => {
      if (!screen) {
        throw new Error('The fake game was never started')
      }
      return screen
    },
    solve: vi.fn(() => {
      const { clock, playOnClock } = game.screen()
      stepsDrawn = 0
      playOnClock((done) => {
        const step = () => {
          stepsDrawn += 1
          if (stepsDrawn < SOLVE_STEPS) {
            clock.after(SOLVE_STEP_MILLISECONDS, step)
          } else if (solveCallsDone) {
            done()
          }
        }
        clock.after(SOLVE_STEP_MILLISECONDS, step)
      })
    }),
    solveStepsDrawn: () => stepsDrawn,
    start: vi.fn((_: GameLevel, given: GameScreen) => {
      screen = given
      given.board.textContent = 'board'
    }),
    stop: vi.fn(),
    usedKeys,
    ...gameOverrides,
  }
  return game
}

/** A keydown as the engine passes it on. */
export function keydown(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  return new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key, ...init })
}
