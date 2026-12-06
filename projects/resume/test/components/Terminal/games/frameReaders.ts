import { expect, vi } from 'vitest'

import { GameFrame } from '@/components/Terminal/games/GameFrame'
import type { BoardSize, GameLevel, TerminalGame } from '@/components/Terminal/games/types'

import { keydown, makeFakeGame, makeFakeHost } from './fakeFrameHost'

import type { FakeFrameHost, FakeGame } from './fakeFrameHost'

/*
 * The frame's checks read what it drew through these, and set their rooms from these. The fake
 * game's boards are easy 38 by 10, medium 50 by 14 and hard 70 by 20 (`GROWING_BOARDS`).
 */

export const TITLE_SELECTOR = '.terminal-game-title'
export const TITLE_LEVEL_SELECTOR = '.terminal-game-title-level'
export const MENU_ROW_SELECTOR = '.terminal-game-menu-row'
const SHORTFALL_SELECTOR = '.terminal-game-too-narrow'
const CHOSEN_CLASS = 'terminal-game-chosen'
const DIMMED_CLASS = 'terminal-game-dimmed'

/** Easy (38) and medium (50) fit, hard (70) does not. */
export const EASY_AND_MEDIUM_ROOM: BoardSize = { columns: 60, rows: 30 }
/** Easy (38) fits, medium (50) does not. */
export const EASY_ONLY_ROOM: BoardSize = { columns: 45, rows: 30 }
/** Only hard fits a room of 50 columns. */
export const ONLY_HARD_FITS_BOARDS: Readonly<Record<GameLevel, BoardSize>> = {
  easy: { columns: 80, rows: 10 },
  hard: { columns: 40, rows: 10 },
  medium: { columns: 80, rows: 10 },
}
/** Medium is the widest, so in 60 columns easy and hard fit around it. */
export const WIDE_MEDIUM_BOARDS: Readonly<Record<GameLevel, BoardSize>> = {
  easy: { columns: 38, rows: 10 },
  hard: { columns: 50, rows: 10 },
  medium: { columns: 80, rows: 10 },
}
/** Narrower than easy's 38 columns, with rows to spare. */
export const TOO_NARROW_ROOM: BoardSize = { columns: 30, rows: 30 }
/** Wide enough for every level, and too short for easy's 10 rows and the title's 2. */
export const TOO_SHORT_ROOM: BoardSize = { columns: 95, rows: 8 }
/** Both too narrow and too short. */
export const TOO_NARROW_AND_SHORT_ROOM: BoardSize = { columns: 30, rows: 8 }
/** `stack`'s two boards, as decision 14 gives them. */
export const WELL_WITH_NEXT: BoardSize = { columns: 34, rows: 12 }
export const WELL_ALONE: BoardSize = { columns: 24, rows: 12 }

export function makeNarrowBoardGame(): FakeGame {
  return makeFakeGame({
    boardSize: { easy: WELL_WITH_NEXT, hard: WELL_WITH_NEXT, medium: WELL_WITH_NEXT },
    name: 'stack',
    narrowBoardSize: { easy: WELL_ALONE, hard: WELL_ALONE, medium: WELL_ALONE },
    setBoardSize: vi.fn(),
  })
}

export function frameFor(host: FakeFrameHost, games: readonly TerminalGame[]): GameFrame {
  return new GameFrame({ games, host })
}

/** The title row's text, as a reader sees it: name, gap and level. */
export function titleText(host: FakeFrameHost): string | null {
  return host.drawn.querySelector(TITLE_SELECTOR)?.parentElement?.textContent ?? null
}

/** Whether an element is shown: neither it nor anything up to the drawn element is hidden. */
export function isShown(element: Element | null, host: FakeFrameHost): boolean {
  for (let node = element; node && node !== host.drawn; node = node.parentElement) {
    if ((node as HTMLElement).hidden) {
      return false
    }
  }
  return element !== null
}

export function shownMenuRows(host: FakeFrameHost): readonly HTMLElement[] {
  return [...host.drawn.querySelectorAll<HTMLElement>(MENU_ROW_SELECTOR)].filter((row) =>
    isShown(row, host),
  )
}

export function menuWords(host: FakeFrameHost): readonly string[] {
  return shownMenuRows(host).map((row) => (row.textContent ?? '').trim())
}

export function chosenWord(host: FakeFrameHost): string | null {
  const chosen = shownMenuRows(host).filter((row) => row.classList.contains(CHOSEN_CLASS))
  expect(chosen.length).toBeLessThanOrEqual(1)
  return chosen[0]?.textContent?.trim() ?? null
}

export function dimmedWords(host: FakeFrameHost): readonly string[] {
  return shownMenuRows(host)
    .filter((row) => row.classList.contains(DIMMED_CLASS))
    .map((row) => (row.textContent ?? '').trim())
}

export function openMenu(host: FakeFrameHost, game: TerminalGame = makeFakeGame()): GameFrame {
  const frame = frameFor(host, [game])
  frame.start({ level: null, name: game.name, solve: false })
  return frame
}

export function pressAll(frame: GameFrame, keys: readonly string[]): void {
  keys.forEach((key) => frame.handleKey(keydown(key)))
}

/** The too-narrow or too-short line where it shows, or `null`. */
export function shortfallLine(host: FakeFrameHost): string | null {
  const line = host.drawn.querySelector(SHORTFALL_SELECTOR)
  return line && isShown(line, host) ? line.textContent : null
}

/** Sets the room and tells the frame, as the engine does on a resize. */
export function resize(frame: GameFrame, host: FakeFrameHost, room: BoardSize): void {
  host.room = { ...room }
  frame.handleResize()
}

/** A frame in a roomy host with the game up at a level. */
export function playing(game: FakeGame = makeFakeGame(), level: GameLevel = 'easy') {
  const host = makeFakeHost()
  const frame = frameFor(host, [game])
  frame.start({ level, name: game.name, solve: false })
  return { frame, game, host }
}

/** A frame in a roomy host with a fake game's easy level up and solving. */
export function solving(overrides: Parameters<typeof makeFakeGame>[0] = {}) {
  const host = makeFakeHost()
  const game = makeFakeGame(overrides)
  const frame = frameFor(host, [game])
  frame.start({ level: 'easy', name: 'maze', solve: true })
  return { frame, game, host }
}

/** Whether the title row and the board show. */
export function boardShown(host: FakeFrameHost, game: FakeGame): boolean {
  const title = host.drawn.querySelector(TITLE_SELECTOR)
  return isShown(title, host) && isShown(game.screen().board, host)
}
