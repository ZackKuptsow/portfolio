import { describe, expect, it } from 'vitest'

import {
  ALL_GAME_WORDS,
  ALL_KEY_BARS,
  GAME_TITLE_GAP,
  MAZE_KEY_BAR,
  MAZE_LIST_KEY_BAR,
  MAZE_LIST_TITLE,
  OPENING_MENU_KEY_BAR,
  PAUSED_FOR_ROOM_KEY_BAR,
  PAUSED_KEY_BAR,
  STACK_KEY_BAR,
  STACK_NEXT,
  WINDOW_TOO_SHORT,
} from '@/components/Terminal/games/gameWords'
import { keyBarKeysText, keyBarRows, keyBarText } from '@/components/Terminal/games/keyBarRows'
import { SEARCH_NAMES } from '@/components/Terminal/games/maze/mazeLogic'
import { GAME_LEVELS } from '@/components/Terminal/games/types'
import type { KeyBar } from '@/components/Terminal/games/types'
import { WINDOW_TOO_NARROW } from '@/components/Terminal/shell/eggCommands'

// The narrowest window a game is offered in, in characters (the minigames design, Constraints).
const NARROWEST_ROOM_COLUMNS = 38
// The frame's three bars, its three level words, the too-narrow line's and the too-short line's;
// the maze's two bars, its list's title and its three search names; the stack's bar and `next`.
const GAME_WORD_COUNT = 16
const EM_OR_EN_DASH = /[\u2013\u2014]/

// Page 6's bar for the maze is `MAZE_KEY_BAR`; portal's, which its own ticket adds to `gameWords.ts`.
const MAZE_BAR = MAZE_KEY_BAR
const PORTAL_BAR: KeyBar = [
  { keys: '←→', word: 'walk' },
  { keys: '↑↓', word: 'look' },
  { keys: 'z x', word: 'portals' },
  { keys: '1', word: 'solve' },
  { keys: '2', word: 'restart' },
  { keys: '3', word: 'quit' },
]

describe('keyBarText', () => {
  it('reads each pair as its keys and word, three spaces apart', () => {
    expect(keyBarText(MAZE_BAR)).toBe('←↑↓→ move   1 solve   2 new maze   3 quit')
  })

  it('reads a pair with no keys as its word alone', () => {
    expect(
      keyBarText([
        { keys: '', word: 'paused' },
        { keys: '3', word: 'quit' },
      ]),
    ).toBe('paused   3 quit')
  })
})

describe('keyBarKeysText', () => {
  it("reads each pair's keys alone, three spaces apart", () => {
    expect(keyBarKeysText(MAZE_BAR)).toBe('←↑↓→   1   2   3')
  })

  it('keeps the word of a pair with no keys', () => {
    expect(
      keyBarKeysText([
        { keys: '', word: 'paused' },
        { keys: '3', word: 'quit' },
      ]),
    ).toBe('paused   3')
  })
})

describe('keyBarRows', () => {
  it('wraps between whole pairs into the rows the prompt keeps', () => {
    expect(keyBarRows(MAZE_BAR, { columns: 38, rows: 2 })).toEqual([
      '←↑↓→ move   1 solve   2 new maze',
      '3 quit',
    ])
    expect(keyBarRows(PORTAL_BAR, { columns: 38, rows: 2 })).toEqual([
      '←→ walk   ↑↓ look   z x portals',
      '1 solve   2 restart   3 quit',
    ])
  })

  it('keeps a bar that fits on one row whole', () => {
    expect(keyBarRows(MAZE_BAR, { columns: 41, rows: 1 })).toEqual([
      '←↑↓→ move   1 solve   2 new maze   3 quit',
    ])
  })

  it('gives the keys alone, wrapped the same way, when the words need more rows', () => {
    expect(keyBarRows(PORTAL_BAR, { columns: 38, rows: 1 })).toEqual(['←→   ↑↓   z x   1   2   3'])
    expect(keyBarRows(PORTAL_BAR, { columns: 12, rows: 1 })).toEqual([
      '←→   ↑↓',
      'z x   1   2',
      '3',
    ])
  })

  it('gives the keys alone when one pair is wider than the room', () => {
    expect(keyBarRows(MAZE_BAR, { columns: 8, rows: 4 })).toEqual(['←↑↓→   1', '2   3'])
  })

  it('hands over the keys alone even when they are too many rows or too wide', () => {
    expect(keyBarRows(MAZE_BAR, { columns: 3, rows: 1 })).toEqual(['←↑↓→', '1', '2', '3'])
  })

  it('keeps paused as its word in both paused bars', () => {
    expect(keyBarRows(PAUSED_KEY_BAR, { columns: 5, rows: 1 })).toEqual(['paused'])
    expect(keyBarRows(PAUSED_FOR_ROOM_KEY_BAR, { columns: 38, rows: 1 })).toEqual([
      'paused   3 quit',
    ])
    expect(keyBarRows(PAUSED_FOR_ROOM_KEY_BAR, { columns: 10, rows: 1 })).toEqual(['paused   3'])
  })

  it('gives no rows for an empty bar', () => {
    expect(keyBarRows([], { columns: 38, rows: 2 })).toEqual([])
  })
})

describe("the frame's words", () => {
  it('reads each bar word for word', () => {
    expect(keyBarText(OPENING_MENU_KEY_BAR)).toBe('↑↓ choose   enter start   esc quit')
    expect(keyBarText(PAUSED_KEY_BAR)).toBe('paused')
    expect(keyBarText(PAUSED_FOR_ROOM_KEY_BAR)).toBe('paused   3 quit')
  })

  it('holds the paused bars as a word with no keys, and quit beside it while held for room', () => {
    expect(PAUSED_KEY_BAR).toEqual([{ keys: '', word: 'paused' }])
    expect(PAUSED_FOR_ROOM_KEY_BAR).toEqual([
      { keys: '', word: 'paused' },
      { keys: '3', word: 'quit' },
    ])
  })

  it("holds the too-short line's word and the title's gap", () => {
    expect(WINDOW_TOO_SHORT).toBe('window too short')
    expect(GAME_TITLE_GAP).toBe('   ')
  })
})

describe("the maze's words", () => {
  it('reads each bar word for word', () => {
    expect(keyBarText(MAZE_KEY_BAR)).toBe('←↑↓→ move   1 solve   2 new maze   3 quit')
    expect(keyBarText(MAZE_LIST_KEY_BAR)).toBe('↑↓ choose   enter watch   esc back')
  })

  it('gives each bar its keys as decision 6 does', () => {
    expect(MAZE_KEY_BAR.map(({ keys }) => keys)).toEqual(['←↑↓→', '1', '2', '3'])
    expect(MAZE_LIST_KEY_BAR.map(({ keys }) => keys)).toEqual(['↑↓', 'enter', 'esc'])
  })

  it("titles the list of searches 'solve with'", () => {
    expect(MAZE_LIST_TITLE).toBe('solve with')
  })
})

describe("the stack's words", () => {
  it('reads its bar word for word, with the keys of decision 6', () => {
    expect(keyBarText(STACK_KEY_BAR)).toBe(
      '←→ move   ↑ turn   ↓ drop   1 solve   2 new game   3 quit',
    )
    expect(STACK_KEY_BAR.map(({ keys }) => keys)).toEqual(['←→', '↑', '↓', '1', '2', '3'])
  })

  it("holds 'next', the word over the next piece", () => {
    expect(STACK_NEXT).toBe('next')
  })
})

describe('ALL_KEY_BARS', () => {
  it("holds the frame's three bars, the maze's two and the stack's", () => {
    expect(ALL_KEY_BARS).toEqual([
      OPENING_MENU_KEY_BAR,
      PAUSED_KEY_BAR,
      PAUSED_FOR_ROOM_KEY_BAR,
      MAZE_KEY_BAR,
      MAZE_LIST_KEY_BAR,
      STACK_KEY_BAR,
    ])
  })

  it('has no bar whose keys alone pass the narrowest window', () => {
    ALL_KEY_BARS.forEach((bar) => {
      expect(keyBarKeysText(bar).length).toBeLessThanOrEqual(NARROWEST_ROOM_COLUMNS)
    })
  })
})

describe('ALL_GAME_WORDS', () => {
  it('gathers every string a game prints, and no em dash or en dash in any', () => {
    expect(ALL_GAME_WORDS).toHaveLength(GAME_WORD_COUNT)
    ALL_KEY_BARS.forEach((bar) => expect(ALL_GAME_WORDS).toContain(keyBarText(bar)))
    GAME_LEVELS.forEach((level) => expect(ALL_GAME_WORDS).toContain(level))
    expect(ALL_GAME_WORDS).toContain(WINDOW_TOO_NARROW)
    expect(ALL_GAME_WORDS).toContain(WINDOW_TOO_SHORT)
    expect(ALL_GAME_WORDS).toContain(MAZE_LIST_TITLE)
    SEARCH_NAMES.forEach((name) => expect(ALL_GAME_WORDS).toContain(name))
    expect(ALL_GAME_WORDS).toContain(STACK_NEXT)
    ALL_GAME_WORDS.forEach((words) => expect(words).not.toMatch(EM_OR_EN_DASH))
  })
})
