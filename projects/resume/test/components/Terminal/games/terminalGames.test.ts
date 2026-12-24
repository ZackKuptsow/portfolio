import { describe, expect, it } from 'vitest'

import { createTerminalGames } from '@/components/Terminal/games/terminalGames'

describe('createTerminalGames', () => {
  it('lists the maze, then the stack, the games live so far', () => {
    expect(createTerminalGames().map(({ name }) => name)).toEqual(['maze', 'stack'])
  })

  it('makes a new game each time, so no two engines share one', () => {
    const [firstMaze, firstStack] = createTerminalGames()
    const [secondMaze, secondStack] = createTerminalGames()

    expect(secondMaze).not.toBe(firstMaze)
    expect(secondStack).not.toBe(firstStack)
  })
})
