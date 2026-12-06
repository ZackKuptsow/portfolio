import { readFileSync } from 'node:fs'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { GameFrame } from '@/components/Terminal/games/GameFrame'
import { OPENING_MENU_KEY_BAR } from '@/components/Terminal/games/gameWords'
import { keyBarRows } from '@/components/Terminal/games/keyBarRows'
import type { BoardSize, GameLevel, TerminalGame } from '@/components/Terminal/games/types'

import {
  FOUR_PAIR_BAR,
  HOST_CALLS,
  LIST_BAR,
  ROOMY,
  SOLVE_STEPS,
  SOLVE_STEP_MILLISECONDS,
  keydown,
  makeFakeGame,
  makeFakeHost,
} from './fakeFrameHost'
import {
  EASY_AND_MEDIUM_ROOM,
  EASY_ONLY_ROOM,
  MENU_ROW_SELECTOR,
  ONLY_HARD_FITS_BOARDS,
  TITLE_LEVEL_SELECTOR,
  TITLE_SELECTOR,
  TOO_NARROW_AND_SHORT_ROOM,
  TOO_NARROW_ROOM,
  TOO_SHORT_ROOM,
  WELL_ALONE,
  WELL_WITH_NEXT,
  WIDE_MEDIUM_BOARDS,
  boardShown,
  chosenWord,
  dimmedWords,
  frameFor,
  isShown,
  makeNarrowBoardGame,
  menuWords,
  openMenu,
  playing,
  pressAll,
  resize,
  shortfallLine,
  shownMenuRows,
  solving,
  titleText,
} from './frameReaders'

import type { FakeFrameHost, FakeGame } from './fakeFrameHost'

/** The title row, the board, the opening menu and the too-narrow line. */
const FRAME_CHILD_COUNT = 4
const LATER_MILLISECONDS = 500
/** How far into a 500 ms later the game is held. */
const LATER_HELD_AT = 200
const STYLESHEET_PATH = path.resolve(
  __dirname,
  '../../../../components/Terminal/games/terminal-games.css',
)
/** The frame's own kinds, each needing a rule in the games' stylesheet. */
const FRAME_KINDS = [
  'terminal-game-screen',
  'terminal-game-title',
  'terminal-game-title-level',
  'terminal-game-menu-row',
  'terminal-game-chosen',
  'terminal-game-dimmed',
  'terminal-game-too-narrow',
] as const

// The game's own time and the clock both run on timers, which every case drives by hand.
beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('GameFrame, the opening menu', () => {
  it('shows the name, the three levels and the bar `↑↓ choose   enter start   esc quit`', () => {
    const host = makeFakeHost()
    openMenu(host)

    expect(titleText(host)).toBe('maze')
    expect(menuWords(host)).toEqual(['easy', 'medium', 'hard'])
    expect(host.lastKeyBar()).toEqual(['↑↓ choose   enter start   esc quit'])
  })

  it('opens on medium where it fits', () => {
    const host = makeFakeHost(EASY_AND_MEDIUM_ROOM)
    openMenu(host)

    expect(chosenWord(host)).toBe('medium')
  })

  it('opens on easy where medium does not fit', () => {
    const host = makeFakeHost(EASY_ONLY_ROOM)
    openMenu(host)

    expect(chosenWord(host)).toBe('easy')
  })

  it('opens on hard for a game where only hard fits', () => {
    const host = makeFakeHost({ columns: 50, rows: 30 })
    openMenu(host, makeFakeGame({ boardSize: ONLY_HARD_FITS_BOARDS }))

    expect(chosenWord(host)).toBe('hard')
  })

  it('dims a level that does not fit and passes over it', () => {
    const host = makeFakeHost({ columns: 60, rows: 30 })
    const frame = openMenu(host, makeFakeGame({ boardSize: WIDE_MEDIUM_BOARDS }))

    expect(dimmedWords(host)).toEqual(['medium'])
    expect(chosenWord(host)).toBe('easy')
    pressAll(frame, ['ArrowDown'])
    expect(chosenWord(host)).toBe('hard')
    pressAll(frame, ['ArrowUp'])
    expect(chosenWord(host)).toBe('easy')
  })

  it('stops Up and Down at the ends: with easy and medium fitting, Up, Down, Down leaves medium', () => {
    const host = makeFakeHost(EASY_AND_MEDIUM_ROOM)
    const frame = openMenu(host)

    pressAll(frame, ['ArrowUp', 'ArrowDown', 'ArrowDown'])
    expect(chosenWord(host)).toBe('medium')
    pressAll(frame, ['ArrowUp', 'ArrowUp'])
    expect(chosenWord(host)).toBe('easy')
  })

  it('starts the chosen level on Enter', () => {
    const host = makeFakeHost()
    const game = makeFakeGame()
    const frame = openMenu(host, game)

    pressAll(frame, ['ArrowDown', 'Enter'])

    expect(game.start).toHaveBeenCalledOnce()
    expect(game.start).toHaveBeenCalledWith('hard', game.screen())
    expect(shownMenuRows(host)).toEqual([])
    expect(titleText(host)).toBe('maze   hard')
    expect(host.lastKeyBar()).toEqual(keyBarRows(FOUR_PAIR_BAR, host.barRoom))
  })
})

describe('GameFrame, the opening menu when the room changes', () => {
  it('dims the levels again and moves the choice off a level that no longer fits', () => {
    const host = makeFakeHost()
    const frame = openMenu(host)
    pressAll(frame, ['ArrowDown'])
    expect(chosenWord(host)).toBe('hard')

    resize(frame, host, EASY_AND_MEDIUM_ROOM)

    expect(dimmedWords(host)).toEqual(['hard'])
    expect(chosenWord(host)).toBe('medium')
    expect(host.lastKeyBar()).toEqual(['↑↓ choose   enter start   esc quit'])
  })

  it('keeps a choice that still fits', () => {
    const host = makeFakeHost()
    const frame = openMenu(host)
    pressAll(frame, ['ArrowUp'])

    resize(frame, host, EASY_AND_MEDIUM_ROOM)

    expect(chosenWord(host)).toBe('easy')
  })

  it.each([
    ['too narrow for every level', TOO_NARROW_ROOM, 'maze: window too narrow'],
    ['a level is narrow enough for and too short for', TOO_SHORT_ROOM, 'maze: window too short'],
    ['both too narrow and too short', TOO_NARROW_AND_SHORT_ROOM, 'maze: window too narrow'],
  ])('holds with `paused   3 quit` and the line, in a room %s', (_, room, line) => {
    const host = makeFakeHost()
    const frame = openMenu(host)

    resize(frame, host, room)

    expect(shortfallLine(host)).toBe(line)
    expect(shownMenuRows(host)).toEqual([])
    expect(isShown(host.drawn.querySelector(TITLE_SELECTOR), host)).toBe(false)
    expect(host.lastKeyBar()).toEqual(['paused   3 quit'])
  })

  it("judges the opening menu over every level: hard's columns are not easy's", () => {
    const host = makeFakeHost()
    const frame = openMenu(host, makeFakeGame({ boardSize: ONLY_HARD_FITS_BOARDS }))

    resize(frame, host, { columns: 45, rows: 8 })

    expect(shortfallLine(host)).toBe('maze: window too short')
  })

  it('takes only 3 and Escape while held, and Enter starts nothing', () => {
    const host = makeFakeHost()
    const game = makeFakeGame()
    const frame = openMenu(host, game)
    resize(frame, host, TOO_NARROW_ROOM)

    pressAll(frame, ['Enter', 'ArrowUp', ' '])
    expect(game.start).not.toHaveBeenCalled()
    expect(frame.isUp).toBe(true)

    frame.handleKey(keydown('Escape'))
    expect(frame.isUp).toBe(false)
  })

  it('brings the menu back when a level fits again, the choice on the opening level', () => {
    const host = makeFakeHost()
    const frame = openMenu(host)
    pressAll(frame, ['ArrowUp'])
    resize(frame, host, TOO_NARROW_ROOM)

    resize(frame, host, ROOMY)

    expect(shortfallLine(host)).toBeNull()
    expect(menuWords(host)).toEqual(['easy', 'medium', 'hard'])
    expect(dimmedWords(host)).toEqual([])
    expect(chosenWord(host)).toBe('medium')
    expect(titleText(host)).toBe('maze')
    expect(isShown(host.drawn.querySelector(TITLE_SELECTOR), host)).toBe(true)
    expect(host.lastKeyBar()).toEqual(['↑↓ choose   enter start   esc quit'])
  })

  it('reads `paused` while held with the keyboard away, in a menu', () => {
    const host = makeFakeHost()
    const frame = openMenu(host)

    frame.pause()
    resize(frame, host, TOO_NARROW_ROOM)
    expect(host.lastKeyBar()).toEqual(['paused'])
    resize(frame, host, ROOMY)
    expect(host.lastKeyBar()).toEqual(['paused'])
    frame.resume()
    expect(host.lastKeyBar()).toEqual(['↑↓ choose   enter start   esc quit'])
  })
})

describe('GameFrame, what holds it together', () => {
  it('hides the element it draws in from screen readers, with the title, the board and the menu in it', () => {
    const host = makeFakeHost()
    const game = makeFakeGame()
    const frame = openMenu(host, game)

    expect(host.drawn.getAttribute('aria-hidden')).toBe('true')
    expect(host.drawn.classList.contains('terminal-game-screen')).toBe(true)
    expect(host.drawn.querySelectorAll(MENU_ROW_SELECTOR)).toHaveLength(3)

    pressAll(frame, ['Enter'])
    const [titleRow, board] = host.drawn.children
    expect(board).toBe(game.screen().board)
    expect([...titleRow.children].map((span) => span.className)).toEqual([
      'terminal-game-title',
      'terminal-game-title-level',
    ])
    expect(board.contains(titleRow)).toBe(false)
    expect(titleRow.contains(board)).toBe(false)
  })

  it('hands every bar to showKeyBar as keyBarRows lays it out in the bar room', () => {
    const host = makeFakeHost()
    host.barRoom = { columns: 38, rows: 2 }
    const frame = frameFor(host, [makeFakeGame()])

    frame.start({ level: 'easy', name: 'maze', solve: false })
    expect(host.lastKeyBar()).toEqual(['←↑↓→ move   1 solve   2 new maze', '3 quit'])

    host.barRoom = { columns: 95, rows: 2 }
    frame.handleResize()
    expect(host.lastKeyBar()).toEqual(['←↑↓→ move   1 solve   2 new maze   3 quit'])
  })

  it('reads the bar room afresh for the menu, a setKeyBar, a hold and going on', () => {
    const host = makeFakeHost()
    const game = makeFakeGame()
    const frame = openMenu(host, game)
    host.barRoom = { columns: 16, rows: 1 }
    frame.handleResize()
    expect(host.lastKeyBar()).toEqual(keyBarRows(OPENING_MENU_KEY_BAR, host.barRoom))

    pressAll(frame, ['Enter'])
    game.screen().setKeyBar(LIST_BAR)
    expect(host.lastKeyBar()).toEqual(['↑↓   enter   esc'])
    host.barRoom = { columns: 95, rows: 2 }
    frame.pause()
    frame.resume()
    expect(host.lastKeyBar()).toEqual(['↑↓ choose   enter watch   esc back'])
    game.screen().setKeyBar(null)
    expect(host.lastKeyBar()).toEqual(keyBarRows(FOUR_PAIR_BAR, host.barRoom))
  })

  it.each([false, true])(
    'calls nothing on the host with no game up (after a quit: %s)',
    (hasQuit) => {
      const host = makeFakeHost()
      const frame = frameFor(host, [makeFakeGame()])
      if (hasQuit) {
        frame.start({ level: null, name: 'maze', solve: false })
        frame.quit()
        vi.clearAllMocks()
      }

      expect(frame.handleKey(keydown('3'))).toBe(false)
      frame.pause()
      frame.resume()
      frame.handleResize()
      frame.quit()

      HOST_CALLS.forEach((call) => expect(host[call]).not.toHaveBeenCalled())
      expect(frame.isUp).toBe(false)
    },
  )

  it('does nothing for a start while a game is up', () => {
    const { frame, game, host } = playing()

    frame.start({ level: 'hard', name: 'maze', solve: true })

    expect(host.takeScreen).toHaveBeenCalledOnce()
    expect(game.start).toHaveBeenCalledOnce()
    expect(titleText(host)).toBe('maze   easy')
  })

  it.each(FRAME_KINDS)('has a rule in terminal-games.css for %s', (kind) => {
    const stylesheet = readFileSync(STYLESHEET_PATH, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const selectors = Array.from(stylesheet.matchAll(/([^{}]+)\{[^{}]*\}/g), ([, selector]) =>
      selector.split(',').map((part) => part.trim()),
    ).flat()

    expect(selectors).toContain(`.${kind}`)
  })
})

describe('GameFrame, keys', () => {
  it.each([
    ['Tab', {}],
    ['a', { ctrlKey: true }],
    ['ArrowUp', { metaKey: true }],
    ['3', { altKey: true }],
  ])('leaves %s with %o to the browser, in the menu and in a game', (key, modifiers) => {
    const host = makeFakeHost()
    const game = makeFakeGame()
    const frame = openMenu(host, game)

    expect(frame.handleKey(keydown(key, modifiers))).toBe(false)
    expect(chosenWord(host)).toBe('medium')
    pressAll(frame, ['Enter'])
    expect(frame.handleKey(keydown(key, modifiers))).toBe(false)
    expect(game.handleKey).not.toHaveBeenCalled()
    expect(frame.isUp).toBe(true)
  })

  it.each([' ', 'PageDown', 'q'])('takes %j and changes nothing in the menu', (key) => {
    const host = makeFakeHost()
    const frame = openMenu(host)

    expect(frame.handleKey(keydown(key))).toBe(true)
    expect(chosenWord(host)).toBe('medium')
    expect(frame.isUp).toBe(true)
    expect(host.showKeyBar).toHaveBeenCalledOnce()
  })

  it.each([' ', 'PageDown', 'q'])(
    'takes %j in a game, passes it on, and changes nothing',
    (key) => {
      const host = makeFakeHost()
      const game = makeFakeGame()
      const frame = frameFor(host, [game])
      frame.start({ level: 'easy', name: 'maze', solve: false })

      expect(frame.handleKey(keydown(key))).toBe(true)
      expect(game.handleKey).toHaveBeenCalledOnce()
      expect(frame.isUp).toBe(true)
      expect(host.showKeyBar).toHaveBeenCalledOnce()
    },
  )

  it('quits on 3 from the menu', () => {
    const host = makeFakeHost()
    const frame = openMenu(host)

    expect(frame.handleKey(keydown('3'))).toBe(true)
    expect(frame.isUp).toBe(false)
    expect(host.giveScreenBack).toHaveBeenCalledOnce()
  })

  it('quits on 3 from a game, never passing it on', () => {
    const { frame, game, host } = playing()
    game.usedKeys.add('3')

    expect(frame.handleKey(keydown('3'))).toBe(true)
    expect(frame.isUp).toBe(false)
    expect(game.handleKey).not.toHaveBeenCalled()
  })

  it("quits on 3 from a game whose own setKeyBar bar is in force, as the maze's list", () => {
    const { frame, game, host } = playing()

    game.screen().setKeyBar(LIST_BAR)
    expect(host.lastKeyBar()).toEqual(keyBarRows(LIST_BAR, host.barRoom))
    frame.handleKey(keydown('3'))

    expect(frame.isUp).toBe(false)
  })

  it('does not quit on an Escape the game uses', () => {
    const { frame, game, host } = playing()
    game.usedKeys.add('Escape')

    expect(frame.handleKey(keydown('Escape'))).toBe(true)
    expect(game.handleKey).toHaveBeenCalledOnce()
    expect(frame.isUp).toBe(true)
  })

  it('quits on an Escape the game does not use, and on Escape in the menu', () => {
    const { frame, game, host } = playing()

    frame.handleKey(keydown('Escape'))
    expect(game.handleKey).toHaveBeenCalledOnce()
    expect(frame.isUp).toBe(false)

    frame.start({ level: null, name: 'maze', solve: false })
    frame.handleKey(keydown('Escape'))
    expect(frame.isUp).toBe(false)
  })
})

describe('GameFrame, quitting', () => {
  it('from the menu gives the screen back, empties it, prints nothing and stops no game', () => {
    const host = makeFakeHost()
    const game = makeFakeGame()
    const frame = openMenu(host, game)
    const barsShown = vi.mocked(host.showKeyBar).mock.calls.length

    frame.quit()

    expect(game.stop).not.toHaveBeenCalled()
    expect(host.giveScreenBack).toHaveBeenCalledOnce()
    expect(host.drawn.childNodes).toHaveLength(0)
    expect(host.showKeyBar).toHaveBeenCalledTimes(barsShown)
    expect(frame.isUp).toBe(false)
  })

  it.each([false, true])(
    'from a game stops it once, and no later fires afterwards (held: %s)',
    (isHeld) => {
      const { frame, game, host } = playing()
      const fired = vi.fn()
      game.screen().later(LATER_MILLISECONDS, fired)
      if (isHeld) {
        frame.pause()
        game.screen().later(LATER_MILLISECONDS, fired)
      }
      const barsShown = vi.mocked(host.showKeyBar).mock.calls.length

      frame.quit()
      vi.advanceTimersByTime(LATER_MILLISECONDS * 2)

      expect(game.stop).toHaveBeenCalledOnce()
      expect(host.giveScreenBack).toHaveBeenCalledOnce()
      expect(fired).not.toHaveBeenCalled()
      expect(host.drawn.childNodes).toHaveLength(0)
      expect(host.showKeyBar).toHaveBeenCalledTimes(barsShown)
    },
  )

  it('opens a second start from the menu as the first: the opening level, not held, one board', () => {
    const host = makeFakeHost()
    const game = makeFakeGame()
    const frame = openMenu(host, game)
    pressAll(frame, ['ArrowDown'])
    host.room = TOO_NARROW_ROOM
    frame.handleResize()
    frame.pause()
    frame.quit()
    host.room = { ...ROOMY }

    frame.start({ level: null, name: 'maze', solve: false })

    expect(chosenWord(host)).toBe('medium')
    expect(host.lastKeyBar()).toEqual(['↑↓ choose   enter start   esc quit'])
    expect(shortfallLine(host)).toBeNull()
    expect(host.drawn.querySelectorAll(TITLE_SELECTOR)).toHaveLength(1)
  })

  it('opens a second start from a game as the first: its bar, no solve, not held, one board', () => {
    const host = makeFakeHost()
    const game = makeFakeGame({ solve: vi.fn() })
    const frame = frameFor(host, [game])
    frame.start({ level: null, name: 'maze', solve: true })
    frame.quit()
    frame.start({ level: 'easy', name: 'maze', solve: false })
    game.screen().setKeyBar(LIST_BAR)
    frame.pause()
    frame.quit()

    frame.start({ level: 'easy', name: 'maze', solve: false })

    expect(game.solve).not.toHaveBeenCalled()
    expect(host.lastKeyBar()).toEqual(keyBarRows(FOUR_PAIR_BAR, host.barRoom))
    expect(titleText(host)).toBe('maze   easy')
    expect(shortfallLine(host)).toBeNull()
    expect(host.drawn.querySelectorAll(TITLE_SELECTOR)).toHaveLength(1)
    expect(host.drawn.contains(game.screen().board)).toBe(true)
    expect(host.drawn.children).toHaveLength(FRAME_CHILD_COUNT)
  })
})

describe('GameFrame, a solve on the clock', () => {
  it('plays with the host busy, step by step on the clock, until its done', () => {
    const { game, host } = solving()

    expect(host.runBusy).toHaveBeenCalledOnce()
    expect(host.isBusy()).toBe(true)
    vi.advanceTimersByTime(SOLVE_STEP_MILLISECONDS)
    expect(game.solveStepsDrawn()).toBe(1)
    vi.advanceTimersByTime(SOLVE_STEP_MILLISECONDS * SOLVE_STEPS)
    expect(game.solveStepsDrawn()).toBe(SOLVE_STEPS)
    expect(host.isBusy()).toBe(false)
  })

  it('lands on a key with clock.fastForward, and the key reaches nothing else', () => {
    const { frame, game, host } = solving()
    const fastForward = vi.spyOn(host.clock, 'fastForward')

    expect(frame.handleKey(keydown('ArrowUp'))).toBe(true)

    expect(fastForward).toHaveBeenCalledOnce()
    expect(game.solveStepsDrawn()).toBe(SOLVE_STEPS)
    expect(game.handleKey).not.toHaveBeenCalled()
    expect(host.isBusy()).toBe(false)
    expect(frame.isUp).toBe(true)
  })

  it('does not land on a repeated keydown, which does nothing else either', () => {
    const { frame, game, host } = solving()

    expect(frame.handleKey(keydown('ArrowUp', { repeat: true }))).toBe(true)

    expect(game.solveStepsDrawn()).toBe(0)
    expect(game.handleKey).not.toHaveBeenCalled()
    expect(host.isBusy()).toBe(true)
  })

  it.each(['Escape', '3'])('lands and quits on %s, leaving the host not busy', (key) => {
    const { frame, game, host } = solving()

    frame.handleKey(keydown(key))

    expect(game.solveStepsDrawn()).toBe(SOLVE_STEPS)
    expect(frame.isUp).toBe(false)
    expect(host.isBusy()).toBe(false)
    expect(game.handleKey).not.toHaveBeenCalled()
  })

  it('spends the key that landed it with its repeats, until a fresh keydown', () => {
    const { frame, game } = solving()

    frame.handleKey(keydown('1'))
    frame.handleKey(keydown('1', { repeat: true }))
    frame.handleKey(keydown('ArrowUp', { repeat: true }))
    expect(game.handleKey).not.toHaveBeenCalled()

    frame.handleKey(keydown('ArrowUp'))
    frame.handleKey(keydown('ArrowUp', { repeat: true }))
    expect(game.handleKey).toHaveBeenCalledTimes(2)
  })

  it('is over after a key though its done never comes, the host not busy', () => {
    const { frame, game, host } = solving({ solveCallsDone: false })

    frame.handleKey(keydown('ArrowUp'))

    expect(game.solveStepsDrawn()).toBe(SOLVE_STEPS)
    expect(host.isBusy()).toBe(false)
    frame.handleKey(keydown('ArrowUp'))
    expect(game.handleKey).toHaveBeenCalledOnce()
  })

  it('is over after a quit though its done never comes, the host not busy', () => {
    const { frame, host } = solving({ solveCallsDone: false })

    frame.quit()

    expect(host.isBusy()).toBe(false)
  })

  it.each([
    ['pause()', (frame: GameFrame) => frame.pause()],
    [
      'a room too narrow',
      (frame: GameFrame, host: FakeFrameHost) => {
        host.room = TOO_NARROW_ROOM
        frame.handleResize()
      },
    ],
  ])('is at its end after %s, though its done never comes', (_, hold) => {
    const { frame, game, host } = solving({ solveCallsDone: false })

    hold(frame, host)

    expect(game.solveStepsDrawn()).toBe(SOLVE_STEPS)
    expect(host.isBusy()).toBe(false)
  })

  it('lands one still playing before a second playOnClock plays', () => {
    const { game, host } = solving()
    const second = vi.fn()

    game.screen().playOnClock(second)

    expect(game.solveStepsDrawn()).toBe(SOLVE_STEPS)
    expect(second).toHaveBeenCalledOnce()
    expect(host.isBusy()).toBe(true)
  })

  it('ends a landed solve once: its own late done leaves the next solve playing', () => {
    const { frame, game, host } = playing()
    const lateDone: Array<() => void> = []
    game.screen().playOnClock((done) => lateDone.push(done))
    frame.handleKey(keydown('ArrowUp'))
    game.screen().playOnClock(() => undefined)

    lateDone[0]()

    expect(host.isBusy()).toBe(true)
    frame.handleKey(keydown('ArrowUp'))
    expect(host.isBusy()).toBe(false)
    expect(game.handleKey).not.toHaveBeenCalled()
  })
})

describe('GameFrame, holding a game', () => {
  it('keyboard first, then room: the line and `paused`, the board back still paused until resume()', () => {
    const { frame, game, host } = playing()
    const fired = vi.fn()
    game.screen().later(LATER_MILLISECONDS, fired)

    frame.pause()
    resize(frame, host, TOO_NARROW_ROOM)

    expect(shortfallLine(host)).toBe('maze: window too narrow')
    expect(boardShown(host, game)).toBe(false)
    expect(host.lastKeyBar()).toEqual(['paused'])

    resize(frame, host, ROOMY)
    expect(shortfallLine(host)).toBeNull()
    expect(boardShown(host, game)).toBe(true)
    expect(game.screen().board.textContent).toBe('board')
    expect(host.lastKeyBar()).toEqual(['paused'])
    vi.advanceTimersByTime(LATER_MILLISECONDS * 2)
    expect(fired).not.toHaveBeenCalled()

    frame.resume()
    expect(host.lastKeyBar()).toEqual(keyBarRows(FOUR_PAIR_BAR, host.barRoom))
    vi.advanceTimersByTime(LATER_MILLISECONDS)
    expect(fired).toHaveBeenCalledOnce()
    frame.pause()
    frame.resume()
    vi.advanceTimersByTime(LATER_MILLISECONDS)
    expect(fired).toHaveBeenCalledOnce()
  })

  it.each([
    ['too narrow', TOO_NARROW_ROOM, 'maze: window too narrow'],
    ['too short', TOO_SHORT_ROOM, 'maze: window too short'],
    ['both too narrow and too short', TOO_NARROW_AND_SHORT_ROOM, 'maze: window too narrow'],
  ])('shows the line that fits a room %s under a game', (_, room, line) => {
    const { frame, game, host } = playing()

    resize(frame, host, room)

    expect(shortfallLine(host)).toBe(line)
    expect(isShown(host.drawn.querySelector(TITLE_SELECTOR), host)).toBe(false)
    expect(isShown(game.screen().board, host)).toBe(false)
  })

  it("judges a game that is up against the level in play: medium's columns, not easy's rows", () => {
    const { frame, host } = playing(makeFakeGame(), 'medium')

    resize(frame, host, { columns: 45, rows: 11 })

    expect(shortfallLine(host)).toBe('maze: window too narrow')
  })

  it('changes the line when a held game stays held in another case', () => {
    const { frame, host } = playing()

    resize(frame, host, TOO_SHORT_ROOM)
    resize(frame, host, TOO_NARROW_ROOM)

    expect(shortfallLine(host)).toBe('maze: window too narrow')
  })

  it('room first, then keyboard: `paused   3 quit`, `paused`, and `paused   3 quit` again until it fits', () => {
    const { frame, host } = playing()

    resize(frame, host, TOO_NARROW_ROOM)
    expect(host.lastKeyBar()).toEqual(['paused   3 quit'])
    frame.pause()
    expect(host.lastKeyBar()).toEqual(['paused'])
    frame.resume()
    expect(host.lastKeyBar()).toEqual(['paused   3 quit'])
    resize(frame, host, ROOMY)
    expect(host.lastKeyBar()).toEqual(keyBarRows(FOUR_PAIR_BAR, host.barRoom))
  })

  it('goes on by itself when the room shrinks and grows back with the keyboard there', () => {
    const { frame, game, host } = playing()
    const fired = vi.fn()
    game.screen().later(LATER_MILLISECONDS, fired)

    resize(frame, host, TOO_NARROW_ROOM)
    vi.advanceTimersByTime(LATER_MILLISECONDS * 2)
    expect(fired).not.toHaveBeenCalled()
    resize(frame, host, ROOMY)

    expect(boardShown(host, game)).toBe(true)
    expect(host.lastKeyBar()).toEqual(keyBarRows(FOUR_PAIR_BAR, host.barRoom))
    vi.advanceTimersByTime(LATER_MILLISECONDS)
    expect(fired).toHaveBeenCalledOnce()
    frame.handleKey(keydown('ArrowUp'))
    expect(game.handleKey).toHaveBeenCalledOnce()
  })

  it.each(['ArrowUp', 'Enter', ' ', '1'])(
    'does nothing with %j while held for room, the bar reading `paused   3 quit`',
    (key) => {
      const { frame, game, host } = playing()
      resize(frame, host, TOO_NARROW_ROOM)

      expect(frame.handleKey(keydown(key))).toBe(true)

      expect(game.handleKey).not.toHaveBeenCalled()
      expect(frame.isUp).toBe(true)
      expect(host.lastKeyBar()).toEqual(['paused   3 quit'])
    },
  )

  it.each(['3', 'Escape'])('quits on %s while held for room', (key) => {
    const { frame, game, host } = playing()
    resize(frame, host, TOO_NARROW_ROOM)

    frame.handleKey(keydown(key))

    expect(frame.isUp).toBe(false)
    expect(game.handleKey).not.toHaveBeenCalled()
  })

  it('does nothing with any key after pause() and before resume(), Escape included', () => {
    const { frame, game } = playing()
    frame.pause()

    pressAll(frame, ['Escape', '3', 'ArrowUp'])

    expect(frame.isUp).toBe(true)
    expect(game.handleKey).not.toHaveBeenCalled()
  })

  it('changes the board in use between a narrow board and a full one with no hold', () => {
    const game = makeNarrowBoardGame()
    const { frame, host } = playing(game)
    const fired = vi.fn()
    game.screen().later(LATER_MILLISECONDS, fired)
    game.solve()
    vi.mocked(game.setBoardSize!).mockClear()

    resize(frame, host, { columns: 30, rows: 30 })
    resize(frame, host, { columns: 28, rows: 30 })

    expect(game.setBoardSize).toHaveBeenCalledExactlyOnceWith(WELL_ALONE)
    expect(shortfallLine(host)).toBeNull()
    expect(boardShown(host, game)).toBe(true)
    expect(host.isBusy()).toBe(true)
    expect(game.solveStepsDrawn()).toBe(0)
    vi.advanceTimersByTime(LATER_MILLISECONDS)
    expect(fired).toHaveBeenCalledOnce()

    resize(frame, host, { columns: 40, rows: 30 })
    expect(game.setBoardSize).toHaveBeenLastCalledWith(WELL_WITH_NEXT)
    expect(game.setBoardSize).toHaveBeenCalledTimes(2)
  })

  it('changes the board in use while the keyboard is away, and leaves it paused', () => {
    const game = makeNarrowBoardGame()
    const { frame, host } = playing(game)
    frame.pause()

    resize(frame, host, { columns: 30, rows: 30 })

    expect(game.setBoardSize).toHaveBeenLastCalledWith(WELL_ALONE)
    expect(host.lastKeyBar()).toEqual(['paused'])
  })

  it('gives the other board before showing it, where the room fits again after a hold', () => {
    const game = makeNarrowBoardGame()
    const { frame, host } = playing(game)
    resize(frame, host, { columns: 20, rows: 30 })
    expect(shortfallLine(host)).toBe('stack: window too narrow')
    vi.mocked(game.setBoardSize!).mockImplementation(() => {
      expect(isShown(game.screen().board, host)).toBe(false)
    })

    resize(frame, host, { columns: 30, rows: 30 })

    expect(game.setBoardSize).toHaveBeenLastCalledWith(WELL_ALONE)
    expect(boardShown(host, game)).toBe(true)
  })

  it('holds a 500 ms later 200 ms in, firing it 300 ms after the game goes on', () => {
    const { frame, game } = playing()
    const fired = vi.fn()
    game.screen().later(LATER_MILLISECONDS, fired)

    vi.advanceTimersByTime(LATER_HELD_AT)
    frame.pause()
    vi.advanceTimersByTime(LATER_MILLISECONDS * 2)
    frame.resume()
    vi.advanceTimersByTime(LATER_MILLISECONDS - LATER_HELD_AT - 1)
    expect(fired).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(fired).toHaveBeenCalledOnce()
  })

  it('fires a later asked for while held its full time after the game goes on', () => {
    const { frame, game } = playing()
    frame.pause()
    const fired = vi.fn()
    game.screen().later(LATER_MILLISECONDS, fired)

    vi.advanceTimersByTime(LATER_MILLISECONDS * 2)
    frame.resume()
    vi.advanceTimersByTime(LATER_MILLISECONDS - 1)
    expect(fired).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(fired).toHaveBeenCalledOnce()
  })

  it('never fires a later whose cancel was called, pending or held', () => {
    const { frame, game } = playing()
    const pending = vi.fn()
    const held = vi.fn()
    game.screen().later(LATER_MILLISECONDS, pending)()
    frame.pause()
    game.screen().later(LATER_MILLISECONDS, held)()
    frame.resume()

    vi.advanceTimersByTime(LATER_MILLISECONDS * 2)

    expect(pending).not.toHaveBeenCalled()
    expect(held).not.toHaveBeenCalled()
  })

  it('plays a playOnClock asked for while held to its end at once', () => {
    const { frame, game, host } = playing()
    frame.pause()

    game.solve()

    expect(game.solveStepsDrawn()).toBe(SOLVE_STEPS)
    expect(host.isBusy()).toBe(false)
  })

  it('remembers a setKeyBar made while held, and shows it on going on', () => {
    const { frame, game, host } = playing()
    frame.pause()

    game.screen().setKeyBar(LIST_BAR)
    expect(host.lastKeyBar()).toEqual(['paused'])
    frame.resume()

    expect(host.lastKeyBar()).toEqual(keyBarRows(LIST_BAR, host.barRoom))
  })
})

describe('GameFrame, requests', () => {
  it("starts a level that fits with no menu, its title over the board and the game's own bar", () => {
    const host = makeFakeHost()
    const game = makeFakeGame()
    const frame = frameFor(host, [game])

    frame.start({ level: 'medium', name: 'maze', solve: false })

    expect(frame.isUp).toBe(true)
    expect(shownMenuRows(host)).toEqual([])
    expect(titleText(host)).toBe('maze   medium')
    expect(host.drawn.querySelector(TITLE_LEVEL_SELECTOR)?.textContent).toBe('medium')
    expect(host.lastKeyBar()).toEqual(keyBarRows(FOUR_PAIR_BAR, host.barRoom))
    expect(game.start).toHaveBeenCalledWith('medium', game.screen())
    expect(game.screen().board.textContent).toBe('board')
  })

  it('starts a level that fits only on the narrow board, with setBoardSize given it before start', () => {
    const host = makeFakeHost({ columns: 30, rows: 30 })
    const game = makeNarrowBoardGame()
    const frame = frameFor(host, [game])

    frame.start({ level: 'easy', name: 'stack', solve: false })

    expect(game.setBoardSize).toHaveBeenCalledExactlyOnceWith(WELL_ALONE)
    expect(game.start).toHaveBeenCalledOnce()
    expect(vi.mocked(game.setBoardSize!).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(game.start).mock.invocationCallOrder[0],
    )
  })

  it('gives a game with a narrow board its full board where that fits', () => {
    const host = makeFakeHost({ columns: 40, rows: 30 })
    const game = makeNarrowBoardGame()
    frameFor(host, [game]).start({ level: 'easy', name: 'stack', solve: false })

    expect(game.setBoardSize).toHaveBeenCalledExactlyOnceWith(WELL_WITH_NEXT)
  })

  it('calls solve once the board is up, for a fitting level with solve', () => {
    const host = makeFakeHost()
    const game = makeFakeGame({ solve: vi.fn() })
    frameFor(host, [game]).start({ level: 'easy', name: 'maze', solve: true })

    expect(game.solve).toHaveBeenCalledOnce()
    expect(vi.mocked(game.start).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(game.solve).mock.invocationCallOrder[0],
    )
  })

  it('opens the menu for solve with no level, and solves once a level is chosen', () => {
    const host = makeFakeHost()
    const game = makeFakeGame({ solve: vi.fn() })
    const frame = frameFor(host, [game])

    frame.start({ level: null, name: 'maze', solve: true })

    expect(menuWords(host)).toEqual(['easy', 'medium', 'hard'])
    expect(game.solve).not.toHaveBeenCalled()
    pressAll(frame, ['Enter'])
    expect(game.start).toHaveBeenCalledWith('medium', game.screen())
    expect(game.solve).toHaveBeenCalledOnce()
  })

  it('opens the menu for solve with a level that does not fit, and solves once one is chosen', () => {
    const host = makeFakeHost(EASY_ONLY_ROOM)
    const game = makeFakeGame({ solve: vi.fn() })
    const frame = frameFor(host, [game])

    frame.start({ level: 'hard', name: 'maze', solve: true })

    expect(game.start).not.toHaveBeenCalled()
    expect(chosenWord(host)).toBe('easy')
    pressAll(frame, ['Enter'])
    expect(game.start).toHaveBeenCalledWith('easy', game.screen())
    expect(game.solve).toHaveBeenCalledOnce()
  })

  it.each([
    ['too narrow', TOO_NARROW_ROOM],
    ['too short', TOO_SHORT_ROOM],
  ])('never takes the screen with no level fitting, in a room %s', (_, room) => {
    const host = makeFakeHost(room)
    const frame = frameFor(host, [makeFakeGame()])

    frame.start({ level: null, name: 'maze', solve: false })

    expect(host.takeScreen).not.toHaveBeenCalled()
    expect(frame.isUp).toBe(false)
  })

  it('does nothing for a name not in the list', () => {
    const host = makeFakeHost()
    const frame = frameFor(host, [makeFakeGame()])

    frame.start({ level: 'easy', name: 'stack', solve: false })

    HOST_CALLS.forEach((call) => expect(host[call]).not.toHaveBeenCalled())
    expect(frame.isUp).toBe(false)
  })
})
