import type { SearchName } from './mazeLogic'

/**
 * The whole time each search plays in, at every level, spread evenly over its ticks so a hard maze
 * takes about as long as an easy one (decision 1, "The solve"). Zack sets these by feel. The flood
 * and the walker are the pages' figures (`FLOOD_MILLISECONDS` and `WALK_MILLISECONDS` in the
 * brainstorm's `perfect_maze.py`); dead-end filling, which the pages timed a tick at a time, takes
 * the flood's.
 */
export const SEARCH_MILLISECONDS: Readonly<Record<SearchName, number>> = {
  'dead ends': 3600,
  flood: 3600,
  walker: 5200,
}

/**
 * The shortest wait between two ticks. A browser waits at least 4 milliseconds between timers set
 * from inside timers, so a shorter wait would play slower than the clock was asked.
 */
export const SHORTEST_TICK_MILLISECONDS = 4

/** The wait before each tick of a search of this many ticks: its total over the ticks, or the floor. */
export function searchTickMilliseconds(name: SearchName, tickCount: number): number {
  return Math.max(SHORTEST_TICK_MILLISECONDS, SEARCH_MILLISECONDS[name] / tickCount)
}
