import { describe, expect, it } from 'vitest'

import { createTerminalGames } from '@/components/Terminal/games/terminalGames'

describe('createTerminalGames', () => {
  it('lists the maze, the one game live so far', () => {
    expect(createTerminalGames().map(({ name }) => name)).toEqual(['maze'])
  })

  it('makes a new game each time, so no two engines share one', () => {
    const [firstMaze] = createTerminalGames()
    const [secondMaze] = createTerminalGames()

    expect(secondMaze).not.toBe(firstMaze)
  })
})
