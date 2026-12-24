import { createMazeGame } from './maze/mazeGame'
import { createStackGame } from './stack/stackGame'

import type { TerminalGame } from './types'

/**
 * The one list of games, made per engine, so no two engines share a game's state: `yarn dev`'s
 * hot reload makes a new engine each time. The engine calls it once and gives the same array to
 * the shell and to its frame. Each game's ticket adds its game here.
 */
export function createTerminalGames(): readonly TerminalGame[] {
  return [createMazeGame(), createStackGame()]
}
