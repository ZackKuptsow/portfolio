import { WINDOW_TOO_NARROW } from './eggCommands'
import { succeed } from './outcomes'
import { boardSizeInRoom, roomShortfall } from '../games/fitting'
import { WINDOW_TOO_SHORT } from '../games/gameWords'
import { GAME_LEVELS } from '../games/types'

import type { CommandHandler } from './types'
import type { GameEntry, GameLevel } from '../games/types'

/** The word after a game's name that opens it already solving. */
const SOLVE_WORD = 'solve'

const SHORTFALL_WORDS = { narrow: WINDOW_TOO_NARROW, short: WINDOW_TOO_SHORT } as const

function isLevel(word: string): word is GameLevel {
  return (GAME_LEVELS as readonly string[]).includes(word)
}

/**
 * What running a game's name does: it asks the terminal to start that game. With no level fitting
 * the room it prints the too-narrow or the too-short line instead, starts nothing, and counts as a
 * command that worked, as a drawing's line does. The first level word is kept only where its board
 * fits the room, since one that does not fit opens the opening menu; any other word but `solve` is
 * ignored.
 */
export function gameHandler(game: GameEntry): CommandHandler {
  return ([, ...words], _, context) => {
    const shortfall = roomShortfall(game, GAME_LEVELS, context.gameRoom)
    if (shortfall !== null) {
      return succeed([`${game.name}: ${SHORTFALL_WORDS[shortfall]}`])
    }
    const level = words.find(isLevel) ?? null
    const fits = level !== null && boardSizeInRoom(game, level, context.gameRoom) !== null
    return succeed([], {
      effect: {
        kind: 'start-game',
        request: { level: fits ? level : null, name: game.name, solve: words.includes(SOLVE_WORD) },
      },
    })
  }
}
