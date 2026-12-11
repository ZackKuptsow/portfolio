import type { GameLevel } from '@/components/Terminal/games/types'

/**
 * How long a piece waits to fall a row in your own play, by level, the one thing the levels change
 * (decision 4). First values, Zack's to set by feel when he plays the build.
 */
export const FALL_MILLISECONDS: Readonly<Record<GameLevel, number>> = {
  easy: 800,
  hard: 250,
  medium: 500,
}

/**
 * The solve's tick for its first piece, a row a tick, and what each later piece's tick is that
 * times, down to the fastest (decision 4): 80, 70, 62 and so on down to 6. Zack's to set by feel.
 */
export const SOLVE_FIRST_TICK_MILLISECONDS = 80
export const SOLVE_TICK_SHRINKS_BY = 0.88
export const SOLVE_FASTEST_TICK_MILLISECONDS = 6

/**
 * How many of its piece's ticks a landing spot shows `··` before the piece falls. No floor of its
 * own: 18 milliseconds once the tick is down to 6, as page 3 played it, and Zack's to set by feel,
 * a floor included if he wants one (his pick of 2026-11-30, decision 14).
 */
export const LANDING_MARK_TICKS = 3

/**
 * How long the well shows empty, with no mark, when a solve clears it first: your board given up,
 * or a solved well solved again. Three of the first tick, Zack's pick of 2026-12-10, and his to
 * set by feel. A board the solve keeps and finishes has no beat, since nothing disappears there.
 */
export const EMPTIED_WELL_BEAT_MILLISECONDS = 240

/** The tick of the solve's piece of this number, counted from 0, rounded to a millisecond. */
export function solveTickMilliseconds(pieceNumber: number): number {
  return Math.max(
    SOLVE_FASTEST_TICK_MILLISECONDS,
    Math.round(SOLVE_FIRST_TICK_MILLISECONDS * SOLVE_TICK_SHRINKS_BY ** pieceNumber),
  )
}
