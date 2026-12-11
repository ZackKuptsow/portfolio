import { STACK_KEY_BAR } from '@/components/Terminal/games/gameWords'
import {
  FULL_BOARD_SIZE,
  NARROW_BOARD_SIZE,
  drawStack,
} from '@/components/Terminal/games/stack/stackBoard'
import type { StackPicture } from '@/components/Terminal/games/stack/stackBoard'
import {
  dropPiece,
  fallOneRow,
  moveSideways,
  shadeInTurn,
  startStack,
  turnPiece,
} from '@/components/Terminal/games/stack/stackPlay'
import type { StackState, Well } from '@/components/Terminal/games/stack/stackPlay'
import { solveFrames } from '@/components/Terminal/games/stack/stackSolveFrames'
import { solveWell } from '@/components/Terminal/games/stack/stackSolver'
import { FALL_MILLISECONDS } from '@/components/Terminal/games/stack/stackTiming'
import type {
  BoardSize,
  GameLevel,
  GameScreen,
  TerminalGame,
} from '@/components/Terminal/games/types'

const STACK_NAME = 'stack'
const SOLVE_KEY = '1'
const NEW_GAME_KEY = '2'
const NOTHING_TO_CANCEL = (): void => undefined

/** Each arrow and what it does to the falling piece (decision 4, "Playing"). */
const ARROW_MOVES: ReadonlyMap<string, (state: StackState) => StackState> = new Map([
  ['ArrowDown', dropPiece],
  ['ArrowLeft', (state: StackState) => moveSideways(state, -1)],
  ['ArrowRight', (state: StackState) => moveSideways(state, 1)],
  ['ArrowUp', turnPiece],
])

/** Both boards are the same at every level (decision 4). */
const STACK_BOARD_SIZES = {
  easy: FULL_BOARD_SIZE,
  hard: FULL_BOARD_SIZE,
  medium: FULL_BOARD_SIZE,
} as const
const STACK_NARROW_BOARD_SIZES = {
  easy: NARROW_BOARD_SIZE,
  hard: NARROW_BOARD_SIZE,
  medium: NARROW_BOARD_SIZE,
} as const

/** Everything one game holds, from its `start` until its `stop`. */
type StackSession = {
  /** Cancels the fall waiting on `later`, or does nothing where none is waiting. */
  cancelFall: () => void
  /** True from the press of `1` until `2` starts a new game: the board is the solve's. */
  isSolving: boolean
  level: GameLevel
  /** What the board shows now, so a new board size draws it again as it is. */
  picture: StackPicture
  screen: GameScreen
  /** Your own play, which a solve leaves as it was. */
  state: StackState
}

/** Your own play as the board shows it: `next` beside the well, in the shade it will fall with. */
function playPicture(state: StackState): StackPicture {
  return {
    falling: state.falling,
    marks: [],
    next: { shade: shadeInTurn(state.piecesDealt), shape: state.next },
    well: state.well,
  }
}

function emptied(well: Well): Well {
  return well.map((line) => line.map(() => null))
}

/** One of the two boards, or a loud failure for any other size, which no room can give. */
function knownBoardSize(size: BoardSize): BoardSize {
  const known = [FULL_BOARD_SIZE, NARROW_BOARD_SIZE].find(
    (board) => board.columns === size.columns && board.rows === size.rows,
  )
  if (!known) {
    throw new Error(`${STACK_NAME}: no board of ${size.columns} by ${size.rows}`)
  }
  return known
}

/**
 * The `stack` game (decision 4): pieces fall in a 12 by 12 well on the game's own time, a row every
 * `FALL_MILLISECONDS` of the level, each a brick in one of four shades, with `next` beside the well
 * where the board has the columns. `1` solves on the terminal's clock, from your board or from an
 * empty well, and `2` starts a new game. The checks pass a seeded `random`; the game deals and
 * solves with `Math.random`.
 */
export function createStackGame(random: () => number = Math.random): TerminalGame {
  let session: StackSession | null = null
  // The full board until the frame says otherwise, kept across games.
  let boardSize = FULL_BOARD_SIZE

  const startedSession = (): StackSession => {
    if (!session) {
      throw new Error(`${STACK_NAME}: start has not run`)
    }
    return session
  }

  const show = (current: StackSession, picture: StackPicture): void => {
    current.picture = picture
    drawStack(current.screen.board, picture, boardSize)
  }

  // Each fall asks for the next, so a game held by the frame waits where it stopped.
  const fallLater = (current: StackSession): void => {
    current.cancelFall = current.screen.later(FALL_MILLISECONDS[current.level], () => {
      current.cancelFall = NOTHING_TO_CANCEL
      current.state = fallOneRow(current.state, random)
      show(current, playPicture(current.state))
      // A new piece with no room ends the game: the board rests as it is.
      if (!current.state.isOver) {
        fallLater(current)
      }
    })
  }

  const playNewGame = (current: StackSession): void => {
    current.cancelFall()
    current.isSolving = false
    current.state = startStack(random)
    show(current, playPicture(current.state))
    fallLater(current)
  }

  /**
   * Takes the falling piece away and plays the solve on the clock, a frame a `clock.after`, each
   * asking for the next from inside its own callback, so a fast-forward lands the whole chain.
   * After a solve it starts from an empty well. The well is cleared to start when your board has
   * to go or a solved well is there, and then shows empty for a beat first.
   */
  const playSolve = (current: StackSession): void => {
    current.cancelFall()
    current.cancelFall = NOTHING_TO_CANCEL
    const wasSolved = current.isSolving
    const board = wasSolved ? emptied(current.state.well) : current.state.well
    current.isSolving = true
    const { emptiesFirst, placements } = solveWell(board, random)
    const frames = solveFrames(
      emptiesFirst ? emptied(board) : board,
      placements,
      current.state.piecesDealt,
      emptiesFirst || wasSolved,
    )
    const { clock, playOnClock } = current.screen
    playOnClock((done) => {
      let index = 0
      const showFrame = () => {
        const frame = frames[index]
        const isLastFrame = index === frames.length - 1
        current.picture = frame.picture
        // A fast-forward runs every frame left at once, so only the filled well is drawn.
        if (isLastFrame || !clock.isFastForwarding) {
          show(current, frame.picture)
        }
        if (isLastFrame) {
          done()
          return
        }
        index += 1
        clock.after(frame.milliseconds, showFrame)
      }
      showFrame()
    })
  }

  const moveFalling = (current: StackSession, move: (state: StackState) => StackState): void => {
    if (current.isSolving) {
      return
    }
    const moved = move(current.state)
    if (moved !== current.state) {
      current.state = moved
      show(current, playPicture(moved))
    }
  }

  return {
    boardSize: STACK_BOARD_SIZES,
    handleKey: (event: KeyboardEvent) => {
      const current = startedSession()
      if (event.key === SOLVE_KEY) {
        playSolve(current)
        return true
      }
      if (event.key === NEW_GAME_KEY) {
        playNewGame(current)
        return true
      }
      const move = ARROW_MOVES.get(event.key)
      if (!move) {
        return false
      }
      moveFalling(current, move)
      return true
    },
    keyBar: STACK_KEY_BAR,
    name: STACK_NAME,
    narrowBoardSize: STACK_NARROW_BOARD_SIZES,
    setBoardSize: (size: BoardSize) => {
      boardSize = knownBoardSize(size)
      if (session) {
        show(session, session.picture)
      }
    },
    solve: () => playSolve(startedSession()),
    start: (level: GameLevel, screen: GameScreen) => {
      const state = startStack(random)
      const current: StackSession = {
        cancelFall: NOTHING_TO_CANCEL,
        isSolving: false,
        level,
        picture: playPicture(state),
        screen,
        state,
      }
      session = current
      show(current, current.picture)
      fallLater(current)
    },
    stop: () => {
      session?.cancelFall()
      session = null
    },
  }
}
