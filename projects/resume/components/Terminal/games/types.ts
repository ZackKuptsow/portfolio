import type { CommandClock } from '../engine/commandClock'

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

/** What the frame hands a game to draw and time itself with, from its `start` until its `stop`. */
export type GameScreen = {
  /** Where the game draws, under the title, so a `drawBoard` never wipes the title. */
  board: HTMLElement
  /** The terminal's clock, on which every step of a solve goes, each asking for the next. */
  clock: CommandClock
  /**
   * The game's own time: held while the game is held, taken up where it stopped, and dropped on
   * quit. Returns a cancel.
   */
  later: (milliseconds: number, callback: () => void) => () => void
  /**
   * Runs a solve with the terminal busy until its `done`. A key or a hold lands it. One asked for
   * while another is still playing lands that one first.
   */
  playOnClock: (work: (done: () => void) => void) => void
  /** Puts another bar in force (the maze's list), or the game's own back with `null`. */
  setKeyBar: (bar: KeyBar | null) => void
}

/** A game the frame runs: its entry, its bar, and what the frame calls on it. */
export type TerminalGame = GameEntry & {
  /** Each key the frame passes on; true when the game used it. */
  handleKey: (event: KeyboardEvent) => boolean
  /** Its bar of decision 6, in force from its start. */
  keyBar: KeyBar
  /**
   * Which of its two boards is in use, for a game with a `narrowBoardSize`: called just before
   * `start` and whenever the board in use changes under it. The game keeps its state and every
   * pending `later`, and draws at that size at once if its `start` has run.
   */
  setBoardSize?: (size: BoardSize) => void
  /** What its own `1` does. The frame calls it for a typed `solve`, once the board is up. */
  solve: () => void
  start: (level: GameLevel, screen: GameScreen) => void
  /** Drops its state. Called only for a game whose `start` ran. */
  stop: () => void
}

/** What the engine gives the frame. */
export type GameHost = {
  clock: CommandClock
  /** The room a board has now, measured each time it is asked for. */
  gameRoom: () => BoardSize
  /** Puts back the output, its scroll position and the prompt, and takes the key bar away. */
  giveScreenBack: () => void
  /** The room the prompt row keeps for a key bar now. */
  keyBarRoom: () => KeyBarRoom
  /** Marks the terminal busy, resets the clock, and calls `work` with a `done` that ends it. */
  runBusy: (work: (done: () => void) => void) => void
  /** Shows the rows the frame laid out, one line each, in the prompt row's place. */
  showKeyBar: (rows: readonly string[]) => void
  /** Sets the output aside and returns the element the frame draws in, as tall as the output. */
  takeScreen: () => HTMLElement
}
