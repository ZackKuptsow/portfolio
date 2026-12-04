import { describe, expect, it } from 'vitest'

import {
  GAME_TITLE_ROWS,
  boardRowPixels,
  boardSizeInRoom,
  fitsRoom,
  roomShortfall,
} from '@/components/Terminal/games/fitting'
import { GAME_LEVELS } from '@/components/Terminal/games/types'
import type { BoardSize, GameEntry } from '@/components/Terminal/games/types'

const MAZE: GameEntry = {
  boardSize: {
    easy: { columns: 38, rows: 11 },
    hard: { columns: 90, rows: 27 },
    medium: { columns: 66, rows: 17 },
  },
  name: 'maze',
}
const WELL_WITH_NEXT: BoardSize = { columns: 34, rows: 12 }
const WELL_ALONE: BoardSize = { columns: 24, rows: 12 }
const STACK: GameEntry = {
  boardSize: { easy: WELL_WITH_NEXT, hard: WELL_WITH_NEXT, medium: WELL_WITH_NEXT },
  name: 'stack',
  narrowBoardSize: { easy: WELL_ALONE, hard: WELL_ALONE, medium: WELL_ALONE },
}

describe('fitsRoom', () => {
  it('fits a board whose columns and rows, with the title, are at most the room', () => {
    expect(GAME_TITLE_ROWS).toBe(2)
    expect(fitsRoom({ columns: 38, rows: 11 }, { columns: 38, rows: 13 })).toBe(true)
  })

  it('refuses a board one column wider than the room', () => {
    expect(fitsRoom({ columns: 38, rows: 11 }, { columns: 37, rows: 40 })).toBe(false)
  })

  it('refuses a board whose rows and title are one more than the room', () => {
    expect(fitsRoom({ columns: 38, rows: 11 }, { columns: 95, rows: 12 })).toBe(false)
  })
})

describe('boardSizeInRoom', () => {
  it("gives the level's board where it fits", () => {
    expect(boardSizeInRoom(MAZE, 'medium', { columns: 66, rows: 19 })).toEqual({
      columns: 66,
      rows: 17,
    })
    expect(boardSizeInRoom(STACK, 'easy', { columns: 34, rows: 14 })).toEqual(WELL_WITH_NEXT)
  })

  it('gives the narrow board where only it fits', () => {
    expect(boardSizeInRoom(STACK, 'hard', { columns: 33, rows: 14 })).toEqual(WELL_ALONE)
    expect(boardSizeInRoom(STACK, 'hard', { columns: 24, rows: 14 })).toEqual(WELL_ALONE)
  })

  it('gives nothing where neither board fits', () => {
    expect(boardSizeInRoom(STACK, 'hard', { columns: 23, rows: 14 })).toBeNull()
    expect(boardSizeInRoom(STACK, 'hard', { columns: 95, rows: 13 })).toBeNull()
    expect(boardSizeInRoom(MAZE, 'hard', { columns: 89, rows: 40 })).toBeNull()
  })
})

describe('roomShortfall', () => {
  it('is nothing where any listed level fits, by either of its boards', () => {
    expect(roomShortfall(MAZE, GAME_LEVELS, { columns: 38, rows: 13 })).toBeNull()
    expect(roomShortfall(STACK, GAME_LEVELS, { columns: 30, rows: 14 })).toBeNull()
  })

  it('is narrow where no board is narrow enough, whatever the rows', () => {
    expect(roomShortfall(MAZE, GAME_LEVELS, { columns: 37, rows: 40 })).toBe('narrow')
    expect(roomShortfall(STACK, GAME_LEVELS, { columns: 23, rows: 40 })).toBe('narrow')
  })

  it('is short where a board is narrow enough and none fits for its rows', () => {
    expect(roomShortfall(MAZE, GAME_LEVELS, { columns: 72, rows: 12 })).toBe('short')
    expect(roomShortfall(STACK, GAME_LEVELS, { columns: 72, rows: 13 })).toBe('short')
    expect(roomShortfall(STACK, GAME_LEVELS, { columns: 24, rows: 13 })).toBe('short')
  })

  it('is narrow where the room is both too narrow and too short', () => {
    expect(roomShortfall(MAZE, GAME_LEVELS, { columns: 37, rows: 5 })).toBe('narrow')
    expect(roomShortfall(STACK, GAME_LEVELS, { columns: 23, rows: 5 })).toBe('narrow')
  })

  it('weighs only the levels it is given', () => {
    expect(roomShortfall(MAZE, ['hard'], { columns: 80, rows: 40 })).toBe('narrow')
    expect(roomShortfall(MAZE, ['hard'], { columns: 95, rows: 28 })).toBe('short')
  })
})

describe('boardRowPixels', () => {
  it('is the text size times 1.35, to a whole pixel', () => {
    expect(boardRowPixels(14)).toBe(19)
    expect(boardRowPixels(28)).toBe(38)
    expect(boardRowPixels(16)).toBe(22)
  })
})
