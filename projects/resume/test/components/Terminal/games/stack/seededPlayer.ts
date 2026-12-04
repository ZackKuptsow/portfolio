import {
  dropPiece,
  fallOneRow,
  moveSideways,
  turnPiece,
  WELL_SIZE,
} from '@/components/Terminal/games/stack/stackPlay'
import type { StackState, Well } from '@/components/Terminal/games/stack/stackPlay'

/** A key the player presses, or a tick of the game's timer. */
export type Move = 'drop' | 'left' | 'right' | 'tick' | 'turn'

// Turns tried for each piece: none to three quarter turns.
const MOST_TURNS = 3
// Sideways steps tried, each way, from where a piece appears.
const MOST_STEPS_SIDEWAYS = 6
// A hole costs this many rows of height, so the player keeps the stack low and solid.
const HOLE_COST = 10
// A tick comes after a move about one time in this many, so pieces fall while they are steered.
const MOVES_PER_TICK = 4
// Any random source will do for the next pick when trying a landing out.
const TRYING_RANDOM = (): number => 0

/** The state after one move. Only a tick draws on `dealing`, when a new piece comes in. */
export function applyMove(state: StackState, move: Move, dealing: () => number): StackState {
  switch (move) {
    case 'drop':
      return dropPiece(state)
    case 'left':
      return moveSideways(state, -1)
    case 'right':
      return moveSideways(state, 1)
    case 'tick':
      return fallOneRow(state, dealing)
    case 'turn':
      return turnPiece(state)
  }
}

function sidewaysMoves(steps: number): Move[] {
  return Array<Move>(Math.abs(steps)).fill(steps < 0 ? 'left' : 'right')
}

/** Holes count heavily, then the height of every column, so lower and solid scores less. */
function score(well: Well): number {
  let cost = 0
  for (let column = 0; column < WELL_SIZE; column += 1) {
    const top = well.findIndex((line) => line[column] !== null)
    if (top >= 0) {
      cost += WELL_SIZE - top
      cost += HOLE_COST * well.slice(top).filter((line) => line[column] === null).length
    }
  }
  return cost
}

/** The turns and steps whose landing scores least, tried through the rules themselves. */
function bestPlacement(state: StackState): Move[] {
  let best: { cost: number; moves: Move[] } | null = null
  for (let turns = 0; turns <= MOST_TURNS; turns += 1) {
    for (let steps = -MOST_STEPS_SIDEWAYS; steps <= MOST_STEPS_SIDEWAYS; steps += 1) {
      const moves = [...Array<Move>(turns).fill('turn'), ...sidewaysMoves(steps), 'drop' as const]
      const placed = moves.reduce((tried, move) => applyMove(tried, move, TRYING_RANDOM), state)
      const landed = fallOneRow(placed, TRYING_RANDOM)
      const cost = score(landed.well)
      if (!best || cost < best.cost) {
        best = { cost, moves }
      }
    }
  }
  return best?.moves ?? ['drop']
}

/**
 * The moves for the piece now falling, with ticks among them, ending in a drop and a tick that
 * lands it. A greedy player steers it to its best landing; one that is not drops it where it is.
 */
export function plannedMoves(state: StackState, player: () => number, isGreedy: boolean): Move[] {
  const steering = isGreedy ? bestPlacement(state) : ['drop' as const]
  return [
    ...steering.flatMap((move) =>
      Math.floor(player() * MOVES_PER_TICK) === 0 ? [move, 'tick' as const] : [move],
    ),
    'tick',
  ]
}
