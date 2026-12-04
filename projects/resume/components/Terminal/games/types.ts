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

/** One pair of a key bar, read `keys word`. A pair whose `keys` is `''` reads as its word alone. */
export type KeyBarPair = { keys: string; word: string }

/** A key bar is data: its pairs in order, as the prompt row shows them (decision 1). */
export type KeyBar = readonly KeyBarPair[]

/** The characters across the prompt row and the text rows it keeps free. Not board rows. */
export type KeyBarRoom = { columns: number; rows: number }

/** One square of a board, two characters wide: what it is, and the text it shows if any. */
export type BoardSquare = { kind: string; text?: string }
