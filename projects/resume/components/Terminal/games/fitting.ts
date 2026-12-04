import type { BoardSize, GameEntry, GameLevel } from './types'

/** A board needs its rows and two more for the title (decision 3 of the minigames design). */
export const GAME_TITLE_ROWS = 2
/** A board's row is the text size times this, rounded to a whole pixel (decision 2). */
const BOARD_ROW_TO_TEXT_SIZE = 1.35

/**
 * At most the room, never less than it: the easy maze is 38 columns, and so is the narrowest room.
 */
export function fitsRoom(size: BoardSize, room: BoardSize): boolean {
  return size.columns <= room.columns && size.rows + GAME_TITLE_ROWS <= room.rows
}

/** Every board a game offers at a level: its own, then the narrow one where the game has it. */
function boardsAt(entry: GameEntry, level: GameLevel): readonly BoardSize[] {
  const { boardSize, narrowBoardSize } = entry
  return narrowBoardSize ? [boardSize[level], narrowBoardSize[level]] : [boardSize[level]]
}

/**
 * The board a level plays on in this room: its own where it fits, otherwise the narrow one where
 * the game has one and it fits, otherwise `null`. A level fits when this is not `null`, and the
 * shell and the frame judge a level's fit only through it.
 */
export function boardSizeInRoom(
  entry: GameEntry,
  level: GameLevel,
  room: BoardSize,
): BoardSize | null {
  return boardsAt(entry, level).find((size) => fitsRoom(size, room)) ?? null
}

/**
 * Why no listed level fits, or `null` when one does. `'narrow'` where no board is narrow enough for
 * the room whatever the rows, so a room both too narrow and too short is narrow (call 26), and
 * `'short'` where a board is narrow enough and none fits for its rows.
 */
export function roomShortfall(
  entry: GameEntry,
  levels: readonly GameLevel[],
  room: BoardSize,
): 'narrow' | 'short' | null {
  const boards = levels.flatMap((level) => boardsAt(entry, level))
  if (boards.some((size) => fitsRoom(size, room))) {
    return null
  }
  return boards.some((size) => size.columns <= room.columns) ? 'short' : 'narrow'
}

/** How many pixels high a board's row is, so every lit square ends where the one below starts. */
export function boardRowPixels(textSizePixels: number): number {
  return Math.round(textSizePixels * BOARD_ROW_TO_TEXT_SIZE)
}
