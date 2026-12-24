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
 * The fill's tick for its first piece, a turn, a column or a row a tick, and what each later
 * piece's tick is that times, down to the fastest (decision 4): 80, 70, 62 and so on down to 6.
 * Zack's to set by feel.
 */
export const FILL_FIRST_TICK_MILLISECONDS = 80
export const FILL_TICK_SHRINKS_BY = 0.88
export const FILL_FASTEST_TICK_MILLISECONDS = 6

/**
 * How long the well shows empty when a fill clears it first, which `1` does after a fill, until `2`
 * starts a new game. Three of the first tick, Zack's pick of 2026-12-10, and his to set by feel. A
 * fill from your board has no beat, since nothing disappears there.
 */
export const EMPTIED_WELL_BEAT_MILLISECONDS = 240

/** The tick of the fill's piece of this number, counted from 0, rounded to a millisecond. */
export function fillTickMilliseconds(pieceNumber: number): number {
  return Math.max(
    FILL_FASTEST_TICK_MILLISECONDS,
    Math.round(FILL_FIRST_TICK_MILLISECONDS * FILL_TICK_SHRINKS_BY ** pieceNumber),
  )
}
