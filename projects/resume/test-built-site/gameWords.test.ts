import { describe, expect, it } from 'vitest'

import { ALL_KEY_BARS, MAZE_LIST_TITLE } from '@/components/Terminal/games/gameWords'
import { keyBarText } from '@/components/Terminal/games/keyBarRows'
import { SEARCH_NAMES } from '@/components/Terminal/games/maze/mazeLogic'

import { listBuiltPaths, readBuiltFile } from './builtSite'

const PAGE_EXTENSION = '.html'

/** Each pair of every bar as `keys word`, the maze's list title and its search names. */
function listGameWords(): string[] {
  return [
    ...ALL_KEY_BARS.flatMap((bar) => bar.map((pair) => keyBarText([pair]))),
    MAZE_LIST_TITLE,
    ...SEARCH_NAMES,
  ]
}

// A game's words are written by the script while it runs, and are in no HTML (decision 12 of the
// minigames design), so search engines, print and a visitor without a script never see them.
describe('the games in the built site', () => {
  const pages = listBuiltPaths().filter((builtPath) => builtPath.endsWith(PAGE_EXTENSION))

  it('leave their words out of every page', () => {
    const gameWords = listGameWords()

    // Without these, a list that came back short, or no pages at all, would pass.
    expect(gameWords).toEqual(expect.arrayContaining(['solve with', '2 new maze', 'dead ends']))
    expect(pages).toEqual(expect.arrayContaining(['/index.html', '/projects.html', '/404.html']))
    const found = pages.flatMap((page) => {
      const html = readBuiltFile(page.slice(1))
      return gameWords.filter((words) => html.includes(words)).map((words) => `${page}: ${words}`)
    })
    expect(found).toEqual([])
  })
})
