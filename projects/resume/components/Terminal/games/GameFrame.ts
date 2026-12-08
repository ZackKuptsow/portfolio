import { boardSizeInRoom, roomShortfall } from './fitting'
import {
  buildFrameScreen,
  drawMenu,
  showBoard,
  showMenu,
  showShortfallLine,
  showTitleLevel,
} from './frameScreen'
import {
  OPENING_MENU_KEY_BAR,
  PAUSED_FOR_ROOM_KEY_BAR,
  PAUSED_KEY_BAR,
  WINDOW_TOO_SHORT,
} from './gameWords'
import { HeldTimers } from './heldTimers'
import { keyBarRows } from './keyBarRows'
import { GAME_LEVELS } from './types'
import { WINDOW_TOO_NARROW } from '../shell/eggCommands'

import type { FrameScreen } from './frameScreen'
import type {
  BoardSize,
  GameHost,
  GameLevel,
  GameRequest,
  GameScreen,
  KeyBar,
  TerminalGame,
} from './types'

type GameFrameOptions = { games: readonly TerminalGame[]; host: GameHost }

/** The order the opening menu's first choice is looked for in: medium, then easy, then hard. */
const OPENING_LEVEL_ORDER: readonly GameLevel[] = ['medium', 'easy', 'hard']
const MENU_UP_KEY = 'ArrowUp'
const MENU_DOWN_KEY = 'ArrowDown'
const MENU_START_KEY = 'Enter'
/** The bar's `3 quit`, which no game ever sees. */
const QUIT_KEY = '3'
/** Quits without being shown, where the game has no use for it. */
const ESCAPE_KEY = 'Escape'
/** Moves focus off the game, so it stays the browser's. */
const TAB_KEY = 'Tab'

/** What the frame knows of the game that is up, from a `start` that takes the screen to `quit`. */
type Session = {
  /** The bar in force in play: the game's own, or the last one its `setKeyBar` gave. */
  barInForce: KeyBar
  /** The board the game was last told it plays on, or `null` before its level starts. */
  boardInUse: BoardSize | null
  /** The level the opening menu has chosen. */
  chosenLevel: GameLevel
  game: TerminalGame
  /** False after `pause()` until `resume()`. */
  hasKeyboard: boolean
  /** False while the board of the level in play, or in the opening menu any level, does not fit. */
  hasRoom: boolean
  /** True once the game's `start` has run, so its `stop` is due on quitting. */
  hasStarted: boolean
  /** From the keydown that landed a solve until the next fresh keydown: its repeats do nothing. */
  isKeySpent: boolean
  /** A typed `solve`, which runs once the level's board is up. */
  isSolveAsked: boolean
  /** The level being played, or `null` while the opening menu is up. */
  levelInPlay: GameLevel | null
  /** Ends the solve playing, once, whether or not its own `done` came; `null` with none playing. */
  playingSolveDone: (() => void) | null
  screen: FrameScreen
  timers: HeldTimers
}

/** Tab and any key with Ctrl, Meta or Alt stay the browser's (decision 1). */
function isBrowserKey(event: KeyboardEvent): boolean {
  return event.key === TAB_KEY || event.ctrlKey || event.metaKey || event.altKey
}

function isQuitKey(event: KeyboardEvent): boolean {
  return event.key === QUIT_KEY || event.key === ESCAPE_KEY
}

/** A game goes only while it has both the keyboard and the room (decision 12). */
function isGoing(session: Session): boolean {
  return session.hasKeyboard && session.hasRoom
}

/**
 * The frame every game runs in: the opening menu, the board under its title, the key bar, holding a
 * game while it lacks the keyboard or the room, a solve on the terminal's clock, and quitting.
 */
export class GameFrame {
  private readonly games: readonly TerminalGame[]
  private readonly host: GameHost
  private session: Session | null = null

  constructor({ games, host }: GameFrameOptions) {
    this.games = games
    this.host = host
  }

  /** True from a `start` that takes the screen until `quit` has given it back. */
  get isUp(): boolean {
    return this.session !== null
  }

  /**
   * Opens the opening menu, or the level asked for where it fits. Takes no screen where the name is
   * not a game's or no level fits, since the shell has printed the line for that, and does nothing
   * while a game is up.
   */
  start(request: GameRequest): void {
    const game = this.games.find(({ name }) => name === request.name)
    if (this.session || !game) {
      return
    }
    const fitting = this.fittingLevels(game)
    if (fitting.length === 0) {
      return
    }
    const screen = buildFrameScreen(this.host.takeScreen(), game.name)
    this.session = {
      barInForce: game.keyBar,
      boardInUse: null,
      chosenLevel: openingLevel(fitting),
      game,
      hasKeyboard: true,
      hasRoom: true,
      hasStarted: false,
      isKeySpent: false,
      isSolveAsked: request.solve,
      levelInPlay: null,
      playingSolveDone: null,
      screen,
      timers: new HeldTimers(),
    }
    if (request.level !== null && fitting.includes(request.level)) {
      this.startLevel(this.session, request.level)
      return
    }
    this.openMenu(this.session)
  }

  /**
   * False for a key that stays the browser's, or with no game up; true for every other key. The
   * first rule that applies decides: a solve playing is landed, the key spent on that; with the
   * keyboard away nothing; held for room only `3` and Escape, which quit; the opening menu; the game.
   */
  handleKey(event: KeyboardEvent): boolean {
    const session = this.session
    if (!session || isBrowserKey(event)) {
      return false
    }
    if (!event.repeat) {
      session.isKeySpent = false
    }
    if (session.isKeySpent || !session.hasKeyboard) {
      return true
    }
    if (session.playingSolveDone) {
      this.handleKeyDuringSolve(session, event)
    } else if (!session.hasRoom) {
      this.handleKeyWithoutRoom(event)
    } else if (session.levelInPlay === null) {
      this.handleMenuKey(session, event)
    } else {
      this.handleGameKey(session, event)
    }
    return true
  }

  /** The keyboard has left the game: it is held, a solve playing landed, and the bar reads `paused`. */
  pause(): void {
    const session = this.session
    if (!session) {
      return
    }
    this.changeHolds(session, () => {
      session.hasKeyboard = false
    })
  }

  /** The keyboard is back: the game goes on if the room fits too. */
  resume(): void {
    const session = this.session
    if (!session) {
      return
    }
    this.changeHolds(session, () => {
      session.hasKeyboard = true
    })
  }

  /** Reads the room again: holds the game, lets it go on, or changes the board in use. */
  handleResize(): void {
    const session = this.session
    if (!session) {
      return
    }
    if (session.levelInPlay === null) {
      this.resizeMenu(session)
    } else {
      this.resizeGame(session, session.levelInPlay)
    }
  }

  /** Gives the screen back as it was, printing nothing. A solve playing lands first. */
  quit(): void {
    const session = this.session
    if (!session) {
      return
    }
    this.landSolve(session)
    if (session.hasStarted) {
      session.game.stop()
    }
    session.timers.dropAll()
    session.screen.drawn.replaceChildren()
    this.host.giveScreenBack()
    this.session = null
  }

  /**
   * Dims the levels again, and moves the choice to the opening level where the chosen one no
   * longer fits or the menu comes back from a hold. With no level fitting, the line judged over
   * every level shows in its place.
   */
  private resizeMenu(session: Session): void {
    const { game, screen } = session
    const room = this.host.gameRoom()
    const fitting = levelsFitting(game, room)
    if (fitting.length === 0) {
      this.changeHolds(session, () => {
        session.hasRoom = false
      })
      showShortfallLine(screen, shortfallText(game, GAME_LEVELS, room))
      return
    }
    if (!session.hasRoom || !fitting.includes(session.chosenLevel)) {
      session.chosenLevel = openingLevel(fitting)
    }
    drawMenu(screen, fitting, session.chosenLevel)
    showMenu(screen)
    this.changeHolds(session, () => {
      session.hasRoom = true
    })
  }

  private resizeGame(session: Session, level: GameLevel): void {
    const { game, screen } = session
    const room = this.host.gameRoom()
    const size = boardSizeInRoom(game, level, room)
    if (size === null) {
      this.changeHolds(session, () => {
        session.hasRoom = false
      })
      showShortfallLine(screen, shortfallText(game, [level], room))
      return
    }
    if (size !== session.boardInUse) {
      session.boardInUse = size
      game.setBoardSize?.(size)
    }
    showBoard(screen)
    this.changeHolds(session, () => {
      session.hasRoom = true
    })
  }

  /**
   * Applies a change to either hold. Becoming held lands a solve playing and stops the game's own
   * time; going on takes it up where it stopped. The bar always shows again, as the room for it may
   * have changed.
   */
  private changeHolds(session: Session, change: () => void): void {
    const wasGoing = isGoing(session)
    change()
    const going = isGoing(session)
    if (wasGoing && !going) {
      this.landSolve(session)
      session.timers.hold()
    }
    if (!wasGoing && going) {
      session.timers.resume()
    }
    this.showCurrentBar(session)
  }

  private handleKeyWithoutRoom(event: KeyboardEvent): void {
    if (isQuitKey(event)) {
      this.quit()
    }
  }

  private handleMenuKey(session: Session, event: KeyboardEvent): void {
    if (isQuitKey(event)) {
      this.quit()
      return
    }
    if (event.key === MENU_START_KEY) {
      this.startLevel(session, session.chosenLevel)
      return
    }
    const fitting = this.fittingLevels(session.game)
    const index = fitting.indexOf(session.chosenLevel)
    if (event.key === MENU_UP_KEY) {
      session.chosenLevel = fitting[Math.max(index - 1, 0)]
    }
    if (event.key === MENU_DOWN_KEY) {
      session.chosenLevel = fitting[Math.min(index + 1, fitting.length - 1)]
    }
    drawMenu(session.screen, fitting, session.chosenLevel)
  }

  /** `3` quits; any other key is the game's, and an Escape it did not use quits. */
  private handleGameKey(session: Session, event: KeyboardEvent): void {
    if (event.key === QUIT_KEY) {
      this.quit()
      return
    }
    const isUsed = session.game.handleKey(event)
    if (!isUsed && event.key === ESCAPE_KEY) {
      this.quit()
    }
  }

  /**
   * A fresh press lands the solve and is spent on it, with its repeats; then `3` and Escape quit.
   * A repeat lands nothing, as a held key does not hurry a command.
   */
  private handleKeyDuringSolve(session: Session, event: KeyboardEvent): void {
    if (event.repeat) {
      return
    }
    this.landSolve(session)
    session.isKeySpent = true
    if (isQuitKey(event)) {
      this.quit()
    }
  }

  /**
   * Runs a solve with the terminal busy. The `done` it is given ends it once, whether the game's
   * own call or the frame's landing comes first, so the host is never left busy. One asked for
   * while held plays to its end at once, as the clock has no pause.
   */
  private playOnClock(session: Session, work: (done: () => void) => void): void {
    this.landSolve(session)
    this.host.runBusy((hostDone) => {
      let isOver = false
      const done = () => {
        if (isOver) {
          return
        }
        isOver = true
        session.playingSolveDone = null
        hostDone()
      }
      session.playingSolveDone = done
      work(done)
    })
    if (!isGoing(session)) {
      this.landSolve(session)
    }
  }

  /** Jumps a solve playing to its end, and ends it where its own `done` has still not come. */
  private landSolve(session: Session): void {
    const done = session.playingSolveDone
    if (!done) {
      return
    }
    this.host.clock.fastForward()
    done()
  }

  private openMenu(session: Session): void {
    showMenu(session.screen)
    drawMenu(session.screen, this.fittingLevels(session.game), session.chosenLevel)
    this.showCurrentBar(session)
  }

  private startLevel(session: Session, level: GameLevel): void {
    const { game, screen } = session
    session.levelInPlay = level
    showTitleLevel(screen, level)
    showBoard(screen)
    this.showCurrentBar(session)
    const size = boardSizeInRoom(game, level, this.host.gameRoom())
    session.boardInUse = size
    if (size) {
      game.setBoardSize?.(size)
    }
    game.start(level, this.gameScreen(session))
    session.hasStarted = true
    if (session.isSolveAsked) {
      game.solve()
    }
  }

  /** What the game is handed, each member bound to this session. */
  private gameScreen(session: Session): GameScreen {
    return {
      board: session.screen.board,
      clock: this.host.clock,
      later: (milliseconds, callback) => session.timers.later(milliseconds, callback),
      playOnClock: (work) => this.playOnClock(session, work),
      setKeyBar: (bar) => {
        session.barInForce = bar ?? session.game.keyBar
        this.showCurrentBar(session)
      },
    }
  }

  /** The levels whose board fits the room now, on the full board or the narrow one. */
  private fittingLevels(game: TerminalGame): readonly GameLevel[] {
    return levelsFitting(game, this.host.gameRoom())
  }

  /**
   * `paused` while the keyboard is away, even in a room too small; `paused   3 quit` while only
   * the room is; otherwise the opening menu's bar or the bar in force.
   */
  private showCurrentBar(session: Session): void {
    if (!session.hasKeyboard) {
      this.showKeyBar(PAUSED_KEY_BAR)
    } else if (!session.hasRoom) {
      this.showKeyBar(PAUSED_FOR_ROOM_KEY_BAR)
    } else if (session.levelInPlay === null) {
      this.showKeyBar(OPENING_MENU_KEY_BAR)
    } else {
      this.showKeyBar(session.barInForce)
    }
  }

  private showKeyBar(bar: KeyBar): void {
    this.host.showKeyBar(keyBarRows(bar, this.host.keyBarRoom()))
  }
}

/** Medium where it fits, else easy, else hard (decision 12). */
function openingLevel(fitting: readonly GameLevel[]): GameLevel {
  return OPENING_LEVEL_ORDER.find((level) => fitting.includes(level)) ?? OPENING_LEVEL_ORDER[0]
}

/** The levels whose board fits the room, on the full board or the narrow one. */
function levelsFitting(game: TerminalGame, room: BoardSize): readonly GameLevel[] {
  return GAME_LEVELS.filter((level) => boardSizeInRoom(game, level, room) !== null)
}

/**
 * `<name>: window too short` where a board of the levels is narrow enough and none fits for its
 * rows, otherwise `<name>: window too narrow`, so a room short both ways is narrow (call 26).
 */
function shortfallText(game: TerminalGame, levels: readonly GameLevel[], room: BoardSize): string {
  const words = roomShortfall(game, levels, room) === 'short' ? WINDOW_TOO_SHORT : WINDOW_TOO_NARROW
  return `${game.name}: ${words}`
}
