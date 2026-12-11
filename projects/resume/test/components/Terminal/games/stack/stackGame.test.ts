import { afterEach, describe, expect, it, vi } from 'vitest'

import { LIT_KINDS } from '@/components/Terminal/games/drawBoard'
import { boardSizeInRoom, roomShortfall } from '@/components/Terminal/games/fitting'
import { STACK_KEY_BAR } from '@/components/Terminal/games/gameWords'
import { createStackGame } from '@/components/Terminal/games/stack/stackGame'
import { WELL_SIZE, startStack } from '@/components/Terminal/games/stack/stackPlay'
import type { StackState, Well } from '@/components/Terminal/games/stack/stackPlay'
import { solveWell } from '@/components/Terminal/games/stack/stackSolver'
import type { SolverPlacement, StackSolve } from '@/components/Terminal/games/stack/stackSolver'
import { GAME_LEVELS } from '@/components/Terminal/games/types'
import type { BoardSize, GameLevel, TerminalGame } from '@/components/Terminal/games/types'

import { keydown } from '../fakeFrameHost'
import { declarationsFor } from '../gamesStylesheet'
import { fireWait, makeFakeStackScreen, pendingWait } from './fakeStackScreen'
import { applyMove, plannedMoves } from './seededPlayer'
import {
  FULL_BOARD,
  NARROW_BOARD,
  NEXT_SIDE_COLUMN,
  NEXT_WORD,
  SHADE_KIND_PREFIX,
  brickCount,
  brickNames,
  covers,
  emptyWell,
  expectBoardSize,
  expectNextBeside,
  expectNothingBeside,
  filledSquaresBeside,
  hasGap,
  lifted,
  markNames,
  modelWellKinds,
  names,
  sideKinds,
  sideTexts,
  squareElements,
  topRow,
  wellKinds,
} from './stackBoardReaders'
import { boardKinds, boardPicture } from '../maze/fakeMazeScreen'
import { seededRandom } from '../maze/seededRandom'

import type { FakeStackScreen } from './fakeStackScreen'
import type { Move } from './seededPlayer'

// Its first piece is a J, which lands flat on the floor with no gap under it, and turns.
const SEED = 52
// Its first piece is an S, which leaves a gap under itself on a flat floor.
const GAPPY_SEED = 40
// Decision 4's first values, Zack's to set by feel.
const FALL_MILLISECONDS = { easy: 800, hard: 250, medium: 500 }
// Decision 4: the solve's tick starts at 80, shrinks by 0.88 a piece and stops at 6; a landing
// shows for three of its piece's ticks.
const SOLVE_FIRST_TICKS = [80, 70, 62, 55, 48]
const FASTEST_TICK = 6
const FIRST_PIECE_AT_THE_FASTEST_TICK = 20
const LANDING_MARK_TICKS = 3
// Zack's pick of 2026-12-10: a solve that clears the well first shows it empty, unmarked, 240 ms.
const EMPTIED_WELL_BEAT = 240
const SQUARES_IN_A_PIECE = 4
const SCREEN_COLOUR = 'hsl(var(--background))'
const EDGE_CLASS_PREFIX = 'terminal-game-edge-'
const WELL_EDGE_CLASS = 'terminal-game-well-edge'
// The most moves a played check may take, so none can loop forever.
const MOST_MOVES = 3000
// Pieces the greedy player steers in the checks that compare two games move for move.
const SCRIPTED_PIECES = 8
const ARROW_OF_MOVE: Readonly<Record<Exclude<Move, 'tick'>, string>> = {
  drop: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  turn: 'ArrowUp',
}

/** A game and the rules played beside it from the same seed, so the board can be checked whole. */
type Played = {
  game: TerminalGame
  model: { dealing: () => number; state: StackState }
  screen: FakeStackScreen
}

afterEach(() => {
  vi.useRealTimers()
})

function startedGame(options: { level?: GameLevel; seed?: number; size?: BoardSize } = {}): Played {
  const { level = 'easy', seed = SEED, size = FULL_BOARD } = options
  const game = createStackGame(seededRandom(seed))
  const screen = makeFakeStackScreen()
  game.setBoardSize?.(size)
  game.start(level, screen)
  const dealing = seededRandom(seed)
  return { game, model: { dealing, state: startStack(dealing) }, screen }
}

/** A key, or the pending fall firing, played on the game and on the rules beside it. */
function play(played: Played, move: Move): void {
  if (move === 'tick') {
    fireWait(played.screen)
  } else {
    played.game.handleKey(keydown(ARROW_OF_MOVE[move]))
  }
  played.model.state = applyMove(played.model.state, move, played.model.dealing)
}

/** The greedy player's moves for a number of pieces, played on the game and the rules. */
function playGreedily(played: Played, pieces: number, afterEachMove: () => void = () => {}) {
  const player = seededRandom(SEED * 2)
  for (let piece = 0; piece < pieces && !played.model.state.isOver; piece += 1) {
    plannedMoves(played.model.state, player, true).forEach((move) => {
      play(played, move)
      afterEachMove()
    })
  }
}

/** Drops the falling piece where it is and lands it. */
function dropAndLand(played: Played): void {
  play(played, 'drop')
  play(played, 'tick')
}

/** The solve the game will play, from the rules' state and the draws the game has made so far. */
function modelSolve(played: Played, board: Well): StackSolve {
  return solveWell(board, played.model.dealing)
}

/** The tick of the solve's piece of this number, by decision 4's numbers. */
function expectedTick(pieceNumber: number): number {
  return Math.max(FASTEST_TICK, Math.round(SOLVE_FIRST_TICKS[0] * 0.88 ** pieceNumber))
}

/** Each wait of a solve on the clock: three ticks of marks, then a tick a row from the top. */
function expectedClockWaits(placements: readonly SolverPlacement[]): number[] {
  return placements.flatMap((placement, index) => {
    const tick = expectedTick(index)
    const isLast = index === placements.length - 1
    return [
      LANDING_MARK_TICKS * tick,
      ...Array<number>(topRow(placement.squares)).fill(tick),
      ...(isLast ? [] : [tick]),
    ]
  })
}

describe('createStackGame', () => {
  it('is named stack, with its bar, the full board and the narrow one, the same at every level', () => {
    const game = createStackGame(seededRandom(SEED))

    expect(game.name).toBe('stack')
    expect(game.keyBar).toBe(STACK_KEY_BAR)
    GAME_LEVELS.forEach((level) => {
      expect(game.boardSize[level]).toEqual(FULL_BOARD)
      expect(game.narrowBoardSize?.[level]).toEqual(NARROW_BOARD)
    })
  })

  it.each(GAME_LEVELS)(
    'plays %s on 34 by 12 from 34 columns, on 24 by 12 from 24, and on neither under 24',
    (level) => {
      const game = createStackGame(seededRandom(SEED))

      expect(boardSizeInRoom(game, level, { columns: 34, rows: 14 })).toEqual(FULL_BOARD)
      expect(boardSizeInRoom(game, level, { columns: 72, rows: 30 })).toEqual(FULL_BOARD)
      expect(boardSizeInRoom(game, level, { columns: 33, rows: 14 })).toEqual(NARROW_BOARD)
      expect(boardSizeInRoom(game, level, { columns: 24, rows: 14 })).toEqual(NARROW_BOARD)
      expect(boardSizeInRoom(game, level, { columns: 23, rows: 14 })).toBeNull()
      expect(roomShortfall(game, [level], { columns: 23, rows: 14 })).toBe('narrow')
      expect(roomShortfall(game, [level], { columns: 72, rows: 13 })).toBe('short')
    },
  )

  it('draws the well with next beside it, 34 columns by 12 rows, on the full board', () => {
    const { model, screen } = startedGame()

    expectBoardSize(screen.board, FULL_BOARD)
    expect(wellKinds(screen.board)).toEqual(modelWellKinds(model.state))
    expectNextBeside(screen.board, model.state)
  })

  it('draws the well alone, 24 by 12, with neither the word next nor the next piece', () => {
    const { model, screen } = startedGame({ size: NARROW_BOARD })

    expectBoardSize(screen.board, NARROW_BOARD)
    expect(wellKinds(screen.board)).toEqual(modelWellKinds(model.state))
    expect(screen.board.textContent).not.toContain('ne')
    expect(brickNames(screen.board)).toHaveLength(SQUARES_IN_A_PIECE)
  })

  it('draws on the full board until it is given another', () => {
    const game = createStackGame(seededRandom(SEED))
    const screen = makeFakeStackScreen()
    game.start('easy', screen)

    expectBoardSize(screen.board, FULL_BOARD)
  })

  it('fails loudly on a key or a solve before its start or after its stop, and on another size', () => {
    const game = createStackGame(seededRandom(SEED))

    expect(() => game.handleKey(keydown('ArrowLeft'))).toThrow('stack: start has not run')
    expect(() => game.solve()).toThrow('stack: start has not run')
    expect(() => game.setBoardSize?.({ columns: 30, rows: 12 })).toThrow(
      'stack: no board of 30 by 12',
    )
    game.start('easy', makeFakeStackScreen())
    game.stop()
    expect(() => game.handleKey(keydown('ArrowLeft'))).toThrow('stack: start has not run')
  })

  it.each([FULL_BOARD, NARROW_BOARD])(
    "lays the well's edge along its left, right and bottom squares only, on $columns by $rows",
    (size) => {
      const { screen } = startedGame({ size })

      squareElements(screen.board).forEach((line, row) =>
        line.forEach((element, column) => {
          const isInWell = column < WELL_SIZE
          const sides = [
            isInWell && column === 0 && 'left',
            isInWell && column === WELL_SIZE - 1 && 'right',
            isInWell && row === WELL_SIZE - 1 && 'bottom',
          ].filter((side) => side !== false)
          const edgeClasses = Array.from(element.classList).filter((name) =>
            name.startsWith(WELL_EDGE_CLASS),
          )
          expect(edgeClasses).toEqual(
            sides.length > 0
              ? [WELL_EDGE_CLASS, ...sides.map((side) => `${WELL_EDGE_CLASS}-${side}`)]
              : [],
          )
        }),
      )
    },
  )
})

describe('the bricks', () => {
  it('gives each landed square the kind of its shade, edged on all four sides, no colour of its own', () => {
    const played = startedGame()
    Array.from({ length: SQUARES_IN_A_PIECE }).forEach(() => dropAndLand(played))
    const { state } = played.model
    const shades = new Set(state.well.flat().flatMap((square) => (square ? [square.shade] : [])))

    expect(shades).toEqual(new Set([0, 1, 2, 3]))
    expect(wellKinds(played.screen.board)).toEqual(modelWellKinds(state))
    expect(played.screen.board.querySelectorAll('[style]')).toHaveLength(0)
    shades.forEach((shade) => {
      const kind = `${SHADE_KIND_PREFIX}${shade}`
      const shadow = declarationsFor(`.terminal-game-${kind}`).get('box-shadow') ?? ''
      expect(LIT_KINDS).not.toContain(kind)
      expect(shadow.split(SCREEN_COLOUR)).toHaveLength(SQUARES_IN_A_PIECE + 1)
      expect(shadow).not.toContain('--terminal-game-edge-')
    })
    squareElements(played.screen.board)
      .flat()
      .forEach((element) => {
        expect(
          Array.from(element.classList).some((name) => name.startsWith(EDGE_CLASS_PREFIX)),
        ).toBe(false)
      })
  })

  it('draws the next piece in the shade it then falls with', () => {
    const played = startedGame()
    const nextShade = sideKinds(played.screen.board)
      .flat()
      .find((kind) => kind.startsWith(SHADE_KIND_PREFIX))

    dropAndLand(played)

    const fallingKinds = played.model.state.falling?.squares.map(
      ({ column, row }) => wellKinds(played.screen.board)[row][column],
    )
    expect(fallingKinds).toEqual(Array(SQUARES_IN_A_PIECE).fill(nextShade))
  })
})

describe("falling on the game's own time", () => {
  it.each(GAME_LEVELS)(
    'asks later for each fall at the %s speed, and the piece falls a row only when it fires',
    (level) => {
      const played = startedGame({ level })
      const before = boardPicture(played.screen.board)

      expect(played.screen.waits).toHaveLength(1)
      expect(pendingWait(played.screen)?.milliseconds).toBe(FALL_MILLISECONDS[level])
      expect(boardPicture(played.screen.board)).toBe(before)

      play(played, 'tick')

      expect(boardPicture(played.screen.board)).not.toBe(before)
      expect(wellKinds(played.screen.board)).toEqual(modelWellKinds(played.model.state))
      expect(pendingWait(played.screen)?.milliseconds).toBe(FALL_MILLISECONDS[level])
    },
  )

  it('asks nothing of the clock or a timer of its own for a fall', () => {
    vi.useFakeTimers()
    const played = startedGame()
    const after = vi.spyOn(played.screen.clock, 'after')

    playGreedily(played, SCRIPTED_PIECES)

    expect(after).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
    expect(played.screen.playOnClock).not.toHaveBeenCalled()
  })

  it('differs between the levels only in that time: one seed and the same keys, the same board', () => {
    const pictures = GAME_LEVELS.map((level) => {
      const played = startedGame({ level })
      const seen: string[] = []
      playGreedily(played, SCRIPTED_PIECES, () => seen.push(boardPicture(played.screen.board)))
      played.screen.waits.forEach((wait) =>
        expect(wait.milliseconds).toBe(FALL_MILLISECONDS[level]),
      )
      return seen
    })

    expect(pictures[0].length).toBeGreaterThan(SCRIPTED_PIECES)
    expect(pictures[1]).toEqual(pictures[0])
    expect(pictures[2]).toEqual(pictures[0])
  })

  it('drops next when the board narrows, the piece falling on its pending later, and brings it back', () => {
    const played = startedGame()
    play(played, 'tick')
    const well = wellKinds(played.screen.board)
    const pending = pendingWait(played.screen)

    played.game.setBoardSize?.(NARROW_BOARD)

    expectBoardSize(played.screen.board, NARROW_BOARD)
    expect(wellKinds(played.screen.board)).toEqual(well)
    expect(pendingWait(played.screen)).toBe(pending)
    expect(played.screen.waits).toHaveLength(2)

    play(played, 'tick')
    expect(wellKinds(played.screen.board)).toEqual(modelWellKinds(played.model.state))
    expect(wellKinds(played.screen.board)).not.toEqual(well)

    played.game.setBoardSize?.(FULL_BOARD)
    expectBoardSize(played.screen.board, FULL_BOARD)
    expectNextBeside(played.screen.board, played.model.state)
  })

  it('deals the same pieces with next shown and without', () => {
    const shown = startedGame()
    const hidden = startedGame({ size: NARROW_BOARD })
    const shownWells: string[][][] = []
    const hiddenWells: string[][][] = []

    playGreedily(shown, SCRIPTED_PIECES, () => shownWells.push(wellKinds(shown.screen.board)))
    playGreedily(hidden, SCRIPTED_PIECES, () => hiddenWells.push(wellKinds(hidden.screen.board)))

    expect(shownWells.length).toBeGreaterThan(SCRIPTED_PIECES)
    expect(hiddenWells).toEqual(shownWells)
  })
})

describe('the keys in play', () => {
  it.each(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] as const)(
    'plays %s on the falling piece, and the key is used',
    (key) => {
      const played = startedGame()
      const before = wellKinds(played.screen.board)
      const move = (Object.keys(ARROW_OF_MOVE) as Exclude<Move, 'tick'>[]).find(
        (name) => ARROW_OF_MOVE[name] === key,
      )
      if (!move) {
        throw new Error(`no move for ${key}`)
      }

      expect(played.game.handleKey(keydown(key))).toBe(true)
      played.model.state = applyMove(played.model.state, move, played.model.dealing)

      expect(wellKinds(played.screen.board)).toEqual(modelWellKinds(played.model.state))
      expect(wellKinds(played.screen.board)).not.toEqual(before)
    },
  )

  it('drops the piece to where it lands with Down, and the next tick lands it', () => {
    const played = startedGame()

    play(played, 'drop')
    const landing = played.model.state.falling?.squares ?? []
    expect(Math.max(...landing.map(({ row }) => row))).toBe(WELL_SIZE - 1)
    play(played, 'tick')

    expect(wellKinds(played.screen.board)).toEqual(modelWellKinds(played.model.state))
    landing.forEach(({ column, row }) =>
      expect(played.model.state.well[row][column]).not.toBeNull(),
    )
  })

  it('clears a full row in play, and draws no landing mark at any tick', () => {
    const played = startedGame()
    let clearingLandings = 0
    let moves = 0
    const landedCount = () => played.model.state.well.flat().filter((square) => square).length
    const player = seededRandom(SEED * 2)

    while (clearingLandings === 0) {
      expect(played.model.state.isOver).toBe(false)
      plannedMoves(played.model.state, player, true).forEach((move) => {
        moves += 1
        const landedBefore = landedCount()
        play(played, move)
        if (move === 'tick' && landedCount() < landedBefore) {
          clearingLandings += 1
        }
        expect(wellKinds(played.screen.board)).toEqual(modelWellKinds(played.model.state))
        expect(markNames(played.screen.board)).toEqual([])
        expect(boardKinds(played.screen.board).flat()).not.toContain('mark')
      })
      expect(moves).toBeLessThan(MOST_MOVES)
    }

    expect(clearingLandings).toBeGreaterThanOrEqual(1)
  })

  it.each([' ', 'PageDown', 'a', 'Escape'])('gives back %j unused and changes nothing', (key) => {
    const played = startedGame()
    const before = boardPicture(played.screen.board)

    expect(played.game.handleKey(keydown(key))).toBe(false)
    expect(boardPicture(played.screen.board)).toBe(before)
    expect(played.screen.waits).toHaveLength(1)
  })

  it('cancels the pending fall on stop', () => {
    const played = startedGame()
    const pending = pendingWait(played.screen)

    played.game.stop()

    expect(pending?.isCancelled).toBe(true)
  })
})

describe('the solve', () => {
  it('takes the falling piece away on 1, cancels its fall, and plays through playOnClock', () => {
    const played = startedGame()
    const pending = pendingWait(played.screen)
    const falling = names(played.model.state.falling?.squares ?? [])
    const [first] = modelSolve(played, emptyWell()).placements

    expect(played.game.handleKey(keydown('1'))).toBe(true)

    expect(pending?.isCancelled).toBe(true)
    expect(brickNames(played.screen.board)).toEqual([])
    expect(markNames(played.screen.board)).toEqual(names(first.squares))
    expect(markNames(played.screen.board)).not.toEqual(falling)
    expect(played.screen.playOnClock).toHaveBeenCalledOnce()
    played.screen.clock.fastForward()
    expect(played.screen.waits).toHaveLength(1)
  })

  it('marks a landing for three of its ticks, then drops the piece in from the top, a row a tick', () => {
    vi.useFakeTimers()
    const played = startedGame()
    const [first, second] = modelSolve(played, emptyWell()).placements
    const tick = SOLVE_FIRST_TICKS[0]
    played.game.handleKey(keydown('1'))

    expect(markNames(played.screen.board)).toEqual(names(first.squares))
    vi.advanceTimersByTime(LANDING_MARK_TICKS * tick - 1)
    expect(brickNames(played.screen.board)).toEqual([])
    expect(markNames(played.screen.board)).toEqual(names(first.squares))

    vi.advanceTimersByTime(1)
    for (let rowsAbove = topRow(first.squares); rowsAbove > 0; rowsAbove -= 1) {
      const falling = lifted(first.squares, rowsAbove)
      expect(brickNames(played.screen.board)).toEqual(names(falling))
      expect(markNames(played.screen.board)).toEqual(
        names(first.squares.filter(({ column, row }) => !covers(falling, column, row))),
      )
      falling.forEach(({ column, row }) =>
        expect(wellKinds(played.screen.board)[row][column]).toBe(
          `${SHADE_KIND_PREFIX}${first.shade}`,
        ),
      )
      vi.advanceTimersByTime(tick)
    }
    expect(brickNames(played.screen.board)).toEqual(names(first.squares))
    expect(markNames(played.screen.board)).toEqual([])

    vi.advanceTimersByTime(tick)
    expect(markNames(played.screen.board)).toEqual(names(second.squares))
    expect(brickNames(played.screen.board)).toEqual(names(first.squares))
  })

  it('runs its tick 80, 70, 62 and so on down to 6, each wait on the clock and none on later', () => {
    const played = startedGame()
    const { placements } = modelSolve(played, emptyWell())
    const after = vi.spyOn(played.screen.clock, 'after')
    played.game.handleKey(keydown('1'))

    played.screen.clock.fastForward()

    expect(SOLVE_FIRST_TICKS.map((_, index) => expectedTick(index))).toEqual(SOLVE_FIRST_TICKS)
    expect(expectedTick(FIRST_PIECE_AT_THE_FASTEST_TICK - 1)).toBeGreaterThan(FASTEST_TICK)
    expect(expectedTick(FIRST_PIECE_AT_THE_FASTEST_TICK)).toBe(FASTEST_TICK)
    expect(placements.length).toBeGreaterThan(FIRST_PIECE_AT_THE_FASTEST_TICK)
    expect(after.mock.calls.map(([milliseconds]) => milliseconds)).toEqual(
      expectedClockWaits(placements),
    )
    expect(played.screen.waits).toHaveLength(1)
  })

  it('never clears a row, and ends on the filled well with its done called', () => {
    vi.useFakeTimers()
    const played = startedGame()
    played.game.handleKey(keydown('1'))
    let bricks = 0

    for (let step = 0; step < MOST_MOVES && !played.screen.isSolveDone(); step += 1) {
      vi.advanceTimersToNextTimer()
      const now = brickCount(played.screen.board)
      expect(now).toBeGreaterThanOrEqual(bricks)
      bricks = now
    }

    expect(played.screen.isSolveDone()).toBe(true)
    expect(bricks).toBe(WELL_SIZE * WELL_SIZE)
  })

  it('lands on the filled well at once when the clock is fast-forwarded', () => {
    const played = startedGame()
    played.game.handleKey(keydown('1'))
    expect(played.screen.isSolveDone()).toBe(false)

    played.screen.clock.fastForward()

    expect(played.screen.isSolveDone()).toBe(true)
    expect(brickNames(played.screen.board)).toHaveLength(WELL_SIZE * WELL_SIZE)
    expect(markNames(played.screen.board)).toEqual([])
  })

  it('empties a gappy board, shows the empty well unmarked for a beat, then builds', () => {
    vi.useFakeTimers()
    const played = startedGame({ seed: GAPPY_SEED })
    dropAndLand(played)
    expect(hasGap(played.model.state.well)).toBe(true)
    const solve = modelSolve(played, played.model.state.well)
    expect(solve.emptiesFirst).toBe(true)

    played.game.handleKey(keydown('1'))

    expect(brickNames(played.screen.board)).toEqual([])
    expect(markNames(played.screen.board)).toEqual([])
    expectNothingBeside(played.screen.board)
    vi.advanceTimersByTime(EMPTIED_WELL_BEAT - 1)
    expect(markNames(played.screen.board)).toEqual([])
    vi.advanceTimersByTime(1)
    expect(brickNames(played.screen.board)).toEqual([])
    expect(markNames(played.screen.board)).toEqual(names(solve.placements[0].squares))
  })

  it('waits the beat on the clock when it empties the board, then as from empty', () => {
    const played = startedGame({ seed: GAPPY_SEED })
    dropAndLand(played)
    const { placements } = modelSolve(played, played.model.state.well)
    const after = vi.spyOn(played.screen.clock, 'after')
    played.game.handleKey(keydown('1'))

    played.screen.clock.fastForward()

    expect(after.mock.calls.map(([milliseconds]) => milliseconds)).toEqual([
      EMPTIED_WELL_BEAT,
      ...expectedClockWaits(placements),
    ])
    expect(brickNames(played.screen.board)).toHaveLength(WELL_SIZE * WELL_SIZE)
  })

  it('finishes a board with no gap where it stands, every square where it was, nothing beside it', () => {
    const played = startedGame()
    dropAndLand(played)
    const { well } = played.model.state
    expect(hasGap(well)).toBe(false)
    const { emptiesFirst, placements } = modelSolve(played, well)
    expect(emptiesFirst).toBe(false)
    const yours = modelWellKinds({ ...played.model.state, falling: null })

    played.game.handleKey(keydown('1'))

    // Nothing disappears, so no beat: the first landing is marked at once.
    expect(markNames(played.screen.board)).toEqual(names(placements[0].squares))
    expectNothingBeside(played.screen.board)
    wellKinds(played.screen.board).forEach((line, row) =>
      line.forEach((kind, column) => {
        if (well[row][column]) {
          expect(kind).toBe(yours[row][column])
        }
      }),
    )
    played.screen.clock.fastForward()
    expectNothingBeside(played.screen.board)
    expect(brickNames(played.screen.board)).toHaveLength(WELL_SIZE * WELL_SIZE)
  })

  it('draws nothing beside the well from 1 until 2 starts a new game, and 2 brings next back', () => {
    vi.useFakeTimers()
    const played = startedGame({ level: 'medium' })
    expect(filledSquaresBeside(played.screen.board)).toBeGreaterThan(0)
    played.game.handleKey(keydown('1'))
    expectNothingBeside(played.screen.board)

    for (let step = 0; step < MOST_MOVES && !played.screen.isSolveDone(); step += 1) {
      vi.advanceTimersToNextTimer()
      expect(filledSquaresBeside(played.screen.board)).toBe(0)
    }
    expect(played.screen.isSolveDone()).toBe(true)
    expectNothingBeside(played.screen.board)
    expect(played.game.handleKey(keydown('ArrowLeft'))).toBe(true)
    expectNothingBeside(played.screen.board)

    expect(played.game.handleKey(keydown('2'))).toBe(true)

    expect(brickNames(played.screen.board)).toHaveLength(SQUARES_IN_A_PIECE)
    expect(sideTexts(played.screen.board)[0].slice(NEXT_SIDE_COLUMN, NEXT_SIDE_COLUMN + 2)).toEqual(
      NEXT_WORD,
    )
    expect(pendingWait(played.screen)?.milliseconds).toBe(FALL_MILLISECONDS.medium)
  })

  it('solves again from an empty well on 1 after a solve, the beat first, nothing beside', () => {
    vi.useFakeTimers()
    const played = startedGame()
    dropAndLand(played)
    played.game.handleKey(keydown('1'))
    expect(brickNames(played.screen.board)).not.toEqual([])
    played.screen.clock.fastForward()
    const solved = boardPicture(played.screen.board)

    played.game.handleKey(keydown('ArrowRight'))
    expect(boardPicture(played.screen.board)).toBe(solved)
    expect(played.game.handleKey(keydown('1'))).toBe(true)

    expect(played.screen.playOnClock).toHaveBeenCalledTimes(2)
    expect(brickNames(played.screen.board)).toEqual([])
    expect(markNames(played.screen.board)).toEqual([])
    expectNothingBeside(played.screen.board)
    vi.advanceTimersByTime(EMPTIED_WELL_BEAT)
    expect(brickNames(played.screen.board)).toEqual([])
    expect(markNames(played.screen.board)).toHaveLength(SQUARES_IN_A_PIECE)
    expectNothingBeside(played.screen.board)
    played.screen.clock.fastForward()
    expect(brickNames(played.screen.board)).toHaveLength(WELL_SIZE * WELL_SIZE)
  })

  it('plays on solve() as on 1', () => {
    const played = startedGame()
    const pending = pendingWait(played.screen)

    played.game.solve()

    expect(pending?.isCancelled).toBe(true)
    expect(played.screen.playOnClock).toHaveBeenCalledOnce()
    expect(brickNames(played.screen.board)).toEqual([])
  })
})

describe('the end of your own game', () => {
  it('leaves the well as it is when a new piece has no room, and prints nothing', () => {
    const played = startedGame()
    for (let piece = 0; piece < MOST_MOVES && !played.model.state.isOver; piece += 1) {
      dropAndLand(played)
    }
    const atRest = boardPicture(played.screen.board)

    expect(played.model.state.isOver).toBe(true)
    expect(wellKinds(played.screen.board)).toEqual(modelWellKinds(played.model.state))
    expectBoardSize(played.screen.board, FULL_BOARD)
    expect(pendingWait(played.screen)).toBeNull()
    expect(played.screen.setKeyBar).not.toHaveBeenCalled()
    ;['ArrowLeft', 'ArrowUp', 'ArrowDown'].forEach((key) => played.game.handleKey(keydown(key)))
    expect(boardPicture(played.screen.board)).toBe(atRest)
  })
})
