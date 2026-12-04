/** The levels every game offers, in the order the opening menu lists them. */
export const GAME_LEVELS = ['easy', 'medium', 'hard'] as const

export type GameLevel = (typeof GAME_LEVELS)[number]

/** Characters across and board rows down. A square is two characters wide. */
export type BoardSize = { columns: number; rows: number }

/** What the shell reads of a game: its name and the board it needs at each level. */
export type GameEntry = {
  boardSize: Readonly<Record<GameLevel, BoardSize>>
  name: string
  /**
   * The board a game offers at a level when that level's `boardSize` does not fit. Only `stack`
   * has one: its well without `next` beside it.
   */
  narrowBoardSize?: Readonly<Record<GameLevel, BoardSize>>
}

/** What a typed game line asks for. A level that does not fit the room is `null` here. */
export type GameRequest = { level: GameLevel | null; name: string; solve: boolean }
