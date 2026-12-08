import { expect, test } from './browserTest'
import { LAPTOP_VIEWPORT, PHONE_VIEWPORT } from './constants'
import {
  ACTIVE_SCENE,
  GAME_SCREEN,
  KEY_BAR,
  RESIZE_SETTLE_MILLISECONDS,
  clickTheTerminal,
  doubleTheTextSize,
  expectKeyBar,
  expectNoGame,
  expectReadableKeyBar,
  fastForwardUntilIdle,
  openTerminalAt,
  readBoard,
  readBoardFit,
  readBoardPlacement,
  readBoardRows,
  readGame,
  readHiddenFromSceneToRoot,
  readMazeBoard,
  readSquareBackground,
  readSquareEdges,
  readStoredState,
  readWallJoins,
  startGame,
} from './game'
import {
  chooseFromMenu,
  enterPlainView,
  pointAtOutput,
  readCommands,
  readSessionOutput,
  readTerminal,
  readTypedLine,
  recordCommands,
  waitForTerminal,
} from './terminal'
import {
  MENU_LABEL,
  SCROLL_WHILE_RUNNING_TO_FAST_FORWARD_PIXELS,
} from '../components/Terminal/constants'
import {
  MAZE_KEY_BAR,
  MAZE_LIST_KEY_BAR,
  OPENING_MENU_KEY_BAR,
  PAUSED_FOR_ROOM_KEY_BAR,
  PAUSED_KEY_BAR,
  WINDOW_TOO_SHORT,
} from '../components/Terminal/games/gameWords'
import { keyBarText } from '../components/Terminal/games/keyBarRows'
import { wayOut } from '../components/Terminal/games/maze/mazeLogic'

import type { Maze, Square } from '../components/Terminal/games/maze/mazeLogic'
import type { Page } from '@playwright/test'

/** The window decision 9 plays `maze hard` in. */
const GAME_VIEWPORT = { height: 800, width: 1280 }
const SHORTER_GAME_VIEWPORT = { height: 700, width: 1280 }
const WORK_MENU_LABEL = 'work_experience/'
const WHEEL_NOTCH_PIXELS = 120
const WHEEL_NOTCHES = 6
const WHEEL_NOTCH_MILLISECONDS = 100
/** Long enough for a scroll check, a key's command or a wheel's command to have started. */
const NOTHING_HAPPENS_MILLISECONDS = 400
/** Wide enough for the easy maze and too short for it (decision 9, call 25). */
const TOO_SHORT_LAPTOP = { height: 360, width: LAPTOP_VIEWPORT.width }
const PAUSED = keyBarText(PAUSED_KEY_BAR)
const PAUSED_FOR_ROOM = keyBarText(PAUSED_FOR_ROOM_KEY_BAR)
const MAZE_TOO_SHORT = `maze: ${WINDOW_TOO_SHORT}`
const SHORTFALL_LINE = `${GAME_SCREEN} .terminal-game-too-narrow`
/** Decision 3's easy board: 11 rows of squares. */
const EASY_BOARD_ROWS = 11
/** The top left cell, where every maze is entered. */
const MAZE_START: Square = { column: 1, row: 1 }

async function readSceneOutput(page: Page): Promise<string> {
  return (await readSessionOutput(page)) ?? ''
}

/** The maze the board shows, in at the top left and out by the gap in the right wall. */
async function readMaze(page: Page): Promise<Maze> {
  const { open } = await readMazeBoard(page)
  const rows = open.length
  const columns = open[0].length
  return { columns, exit: { column: columns - 1, row: rows - 2 }, open, rows, start: MAZE_START }
}

/** The arrows that walk a route, square by square. */
function arrowsAlong(route: readonly Square[]): string[] {
  return route.slice(1).map((square, index) => {
    const from = route[index]
    if (square.column !== from.column) {
      return square.column > from.column ? 'ArrowRight' : 'ArrowLeft'
    }
    return square.row > from.row ? 'ArrowDown' : 'ArrowUp'
  })
}

/** Six notches of the wheel one way, close enough together to be one gesture. */
async function turnTheWheel(page: Page, direction: number): Promise<void> {
  for (let notch = 0; notch < WHEEL_NOTCHES; notch += 1) {
    await page.mouse.wheel(0, direction * WHEEL_NOTCH_PIXELS)
    await page.waitForTimeout(WHEEL_NOTCH_MILLISECONDS)
  }
}

/** Opens Work, where the step on screen has room to scroll once a line is typed under it. */
async function openWork(page: Page): Promise<void> {
  await openTerminalAt(page, WORK_MENU_LABEL)
}

test.describe('maze, typed at the prompt', () => {
  test.use({ viewport: GAME_VIEWPORT })

  for (const [line, quitKey] of [
    ['maze', '3'],
    ['maze hard', 'Escape'],
    ['/usr/games/maze', '3'],
  ] as const) {
    test(`${line} takes the whole screen, and ${quitKey} gives it back as it stood`, async ({
      page,
    }) => {
      await openWork(page)
      const before = await readGame(page)
      expect(before.sceneHidden).toBeNull()

      await startGame(page, line)

      const up = await readTerminal(page)
      expect(up.stepEnd).not.toBe(up.stepStart)
      expect(up.scrollTop).toBe(up.stepEnd)
      expect((await readSceneOutput(page)).trimEnd()).toMatch(new RegExp(`\\$ ${line}$`))
      const game = await readGame(page)
      expect(game.game).toBe('maze')
      expect(game.screens).toBe(1)
      expect(game.sceneHidden).toBe('until-found')
      expect(await readHiddenFromSceneToRoot(page)).toEqual([])
      const placement = await readBoardPlacement(page)
      expect(placement.acrossOff).toBeLessThanOrEqual(1)
      expect(placement.downOff).toBeLessThanOrEqual(1)
      expect(placement.endsAboveKeyBar).toBe(true)
      const outputWhileUp = await readSceneOutput(page)

      await page.keyboard.press(quitKey)

      await expectNoGame(page)
      await expect(page.locator('.terminal-prompt')).toBeVisible()
      const back = await readTerminal(page)
      expect(back.scrollTop).toBe(up.scrollTop)
      expect(back.step).toBe(up.step)
      expect(await readSceneOutput(page)).toBe(outputWhileUp)
      expect((await readGame(page)).sceneHidden).toBeNull()
    })
  }

  test('a window resized while the game is up is measured on quitting, on the same step', async ({
    page,
  }) => {
    await openWork(page)
    await startGame(page, 'maze easy')
    const up = await readTerminal(page)

    await page.setViewportSize(SHORTER_GAME_VIEWPORT)
    await page.waitForTimeout(RESIZE_SETTLE_MILLISECONDS)
    expect((await readTerminal(page)).stepEnd).toBe(up.stepEnd)
    await page.keyboard.press('3')
    await page.waitForTimeout(RESIZE_SETTLE_MILLISECONDS)

    const back = await readTerminal(page)
    expect(back.step).toBe(up.step)
    expect(back.stepEnd).not.toBe(up.stepEnd)
    expect(back.scrollTop).toBe(back.stepEnd)
  })

  test('maze, 3, maze starts the game again with one board', async ({ page }) => {
    await openWork(page)
    await startGame(page, 'maze')
    await page.keyboard.press('3')
    await expectNoGame(page)

    await startGame(page, 'maze')

    expect((await readGame(page)).screens).toBe(1)
    expect(await page.locator(`${GAME_SCREEN} .terminal-game-menu-row`).count()).toBe(3)
  })

  test('maze easy walked out by hand, 3, then maze easy again opens on another maze', async ({
    page,
  }) => {
    await openWork(page)
    await startGame(page, 'maze easy')
    const maze = await readMaze(page)
    for (const arrow of arrowsAlong(wayOut(maze, maze.start))) {
      await page.keyboard.press(arrow)
    }
    expect((await readMazeBoard(page)).player).toEqual(maze.exit)
    await page.keyboard.press('3')
    await expectNoGame(page)

    await startGame(page, 'maze easy')

    expect((await readMaze(page)).open).not.toEqual(maze.open)
  })

  test('a game leaves the browser storage and the cookies as they were', async ({ page }) => {
    await openWork(page)
    const stored = await readStoredState(page)

    await startGame(page, 'maze easy')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('1')
    await page.keyboard.press('Enter')
    await page.keyboard.press('3')
    await expectNoGame(page)

    expect(await readStoredState(page)).toEqual(stored)
  })
})

test.describe('maze, while it is up', () => {
  test.use({ viewport: GAME_VIEWPORT })

  test('the keys that scroll, jump, type exit or mean nothing to the maze do none of it', async ({
    page,
  }) => {
    await page.goto('/')
    await waitForTerminal(page)
    await pointAtOutput(page)
    await startGame(page, 'maze easy')
    await recordCommands(page)
    const up = await readTerminal(page)
    expect(up.step).toBe(0)
    const output = await readSceneOutput(page)

    for (const key of ['ArrowDown', ' ', 'PageDown', 'Home', 'End', 'PageUp', 'q']) {
      await page.keyboard.press(key)
      await page.waitForTimeout(NOTHING_HAPPENS_MILLISECONDS)
      const now = await readTerminal(page)
      expect(now.scrollTop, key).toBe(up.scrollTop)
      expect(now.step, key).toBe(up.step)
      expect(now.isBusy, key).toBe(false)
      expect((await readGame(page)).game, key).toBe('maze')
      expect((await readGame(page)).sceneHidden, key).toBe('until-found')
      expect(await readSceneOutput(page), key).toBe(output)
      expect(await readTypedLine(page), key).toBe('')
    }
    expect(await readCommands(page)).toEqual([])

    await page.keyboard.press('3')

    await expectNoGame(page)
    expect(await readTypedLine(page)).toBe('')
    expect(await readCommands(page)).toEqual([])
  })

  test('a wheel does nothing, and does not skip a solve that is playing', async ({ page }) => {
    await openWork(page)
    await startGame(page, 'maze easy')
    await recordCommands(page)
    const up = await readTerminal(page)

    // Each way on its own, since down and then up as far would end where it began.
    for (const direction of [1, -1]) {
      await turnTheWheel(page, direction)
      await page.waitForTimeout(NOTHING_HAPPENS_MILLISECONDS)
      expect((await readTerminal(page)).scrollTop, `wheel ${direction}`).toBe(up.scrollTop)
    }

    const now = await readTerminal(page)
    expect(now.scrollTop).toBe(up.scrollTop)
    expect(now.step).toBe(up.step)
    expect(now.isBusy).toBe(false)
    expect((await readGame(page)).game).toBe('maze')
    expect(await readCommands(page)).toEqual([])

    await page.keyboard.press('1')
    await page.keyboard.press('Enter')
    await expect(page.locator('.terminal-root')).toHaveAttribute('data-busy', 'true')
    // Quiet first, so the wheel is a gesture of its own, as a new swipe during a command is, and
    // in one turn far enough to hurry a command, so no pause between notches can split it.
    await page.waitForTimeout(NOTHING_HAPPENS_MILLISECONDS)
    await page.mouse.wheel(0, 2 * SCROLL_WHILE_RUNNING_TO_FAST_FORWARD_PIXELS)
    await page.waitForTimeout(NOTHING_HAPPENS_MILLISECONDS)

    expect((await readTerminal(page)).isBusy).toBe(true)
    expect(await page.locator(`${GAME_SCREEN} .terminal-game-way-out`).count()).toBe(0)
  })

  test('maze easy solve opens on the searches, Enter plays flood busy, and a key lands it', async ({
    page,
  }) => {
    await openWork(page)
    await startGame(page, 'maze easy solve')
    await expectKeyBar(page, [keyBarText(MAZE_LIST_KEY_BAR)])
    await expect(page.locator(`${GAME_SCREEN} .terminal-game-chosen`)).toHaveText(/^\s*flood\s*$/)

    await page.keyboard.press('Enter')

    await expect(page.locator('.terminal-root')).toHaveAttribute('data-busy', 'true')
    await page.keyboard.press('x')
    await expect(page.locator('.terminal-root')).not.toHaveAttribute('data-busy')
    expect(await page.locator(`${GAME_SCREEN} .terminal-game-way-out`).count()).toBeGreaterThan(0)
    expect((await readGame(page)).game).toBe('maze')
    await expectKeyBar(page, [keyBarText(MAZE_KEY_BAR)])
  })

  test('holding 1 during a search does not land it, a fresh 1 does, and holding on opens nothing', async ({
    page,
  }) => {
    await openWork(page)
    await startGame(page, 'maze easy')
    await page.keyboard.press('1')
    await page.keyboard.press('Enter')
    await expect(page.locator('.terminal-root')).toHaveAttribute('data-busy', 'true')

    await page
      .locator('.terminal-scroller')
      .evaluate((scroller) =>
        scroller.dispatchEvent(
          new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: '1', repeat: true }),
        ),
      )
    expect((await readTerminal(page)).isBusy).toBe(true)

    await page.keyboard.down('1')
    await expect(page.locator('.terminal-root')).not.toHaveAttribute('data-busy')
    await page.keyboard.down('1')
    await page.keyboard.up('1')

    await expectKeyBar(page, [keyBarText(MAZE_KEY_BAR)])
    expect(await page.locator(`${GAME_SCREEN} .terminal-game-way-out`).count()).toBeGreaterThan(0)
  })
})

test.describe('maze, the keyboard and the room', () => {
  test.use({ viewport: GAME_VIEWPORT })

  test('Tab pauses the game until a click on the terminal or on the key bar gives it back', async ({
    page,
  }) => {
    await openWork(page)
    await startGame(page, 'maze easy')
    const board = await readBoard(page)

    await page.keyboard.press('Tab')
    await expectKeyBar(page, [PAUSED])
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowDown')
    expect(await readBoard(page)).toBe(board)
    await clickTheTerminal(page)
    await expectKeyBar(page, [keyBarText(MAZE_KEY_BAR)])

    await page.keyboard.press('Tab')
    await expectKeyBar(page, [PAUSED])
    await page.locator(KEY_BAR).click()
    await expectKeyBar(page, [keyBarText(MAZE_KEY_BAR)])
    await expect(page.locator('.terminal-scroller')).toBeFocused()
  })

  test('Tab away, then Shift+Tab back, lets the paused game go on with no click', async ({
    page,
  }) => {
    await openWork(page)
    await startGame(page, 'maze easy')

    await page.keyboard.press('Tab')
    await expectKeyBar(page, [PAUSED])
    await page.keyboard.press('Shift+Tab')

    await expect(page.locator('.terminal-scroller')).toBeFocused()
    await expectKeyBar(page, [keyBarText(MAZE_KEY_BAR)])
  })

  test('Tab during a solve leaves the solved board at once, the bar reading paused', async ({
    page,
  }) => {
    await openWork(page)
    await startGame(page, 'maze easy')
    await page.keyboard.press('1')
    await page.keyboard.press('Enter')
    await expect(page.locator('.terminal-root')).toHaveAttribute('data-busy', 'true')

    await page.keyboard.press('Tab')

    expect((await readTerminal(page)).isBusy).toBe(false)
    expect(await page.locator(`${GAME_SCREEN} .terminal-game-way-out`).count()).toBeGreaterThan(0)
    await expectKeyBar(page, [PAUSED])
  })

  test('a window too short for the game shows the too-short line, and the board comes back', async ({
    page,
  }) => {
    await page.setViewportSize(LAPTOP_VIEWPORT)
    await openWork(page)
    await startGame(page, 'maze easy')
    const board = await readBoard(page)

    await page.setViewportSize(TOO_SHORT_LAPTOP)
    await expect(page.locator(SHORTFALL_LINE)).toHaveText(MAZE_TOO_SHORT)
    await expectKeyBar(page, [PAUSED_FOR_ROOM])
    await page.keyboard.press('ArrowRight')
    await page.setViewportSize(LAPTOP_VIEWPORT)

    await expect(page.locator(SHORTFALL_LINE)).toBeHidden()
    await expectKeyBar(page, [keyBarText(MAZE_KEY_BAR)])
    expect(await readBoard(page)).toBe(board)
    await page.keyboard.press('2')
    await expect.poll(() => readBoard(page)).not.toBe(board)
  })

  test('too short and the keyboard away reads paused, and an arrow moves nothing until a click', async ({
    page,
  }) => {
    await page.setViewportSize(LAPTOP_VIEWPORT)
    await openWork(page)
    await startGame(page, 'maze easy')
    const board = await readBoard(page)

    await page.setViewportSize(TOO_SHORT_LAPTOP)
    await expect(page.locator(SHORTFALL_LINE)).toHaveText(MAZE_TOO_SHORT)
    await page.keyboard.press('Tab')
    await expectKeyBar(page, [PAUSED])
    await clickTheTerminal(page)
    await expectKeyBar(page, [PAUSED_FOR_ROOM])
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Tab')
    await page.setViewportSize(LAPTOP_VIEWPORT)

    await expect(page.locator(SHORTFALL_LINE)).toBeHidden()
    await expectKeyBar(page, [PAUSED])
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowDown')
    expect(await readBoard(page)).toBe(board)
    await clickTheTerminal(page)
    await expectKeyBar(page, [keyBarText(MAZE_KEY_BAR)])
    expect(await readBoard(page)).toBe(board)
  })

  test('the key bar is read by a screen reader in every state, and the board is not', async ({
    page,
  }) => {
    await page.setViewportSize(LAPTOP_VIEWPORT)
    await openWork(page)
    await startGame(page, 'maze')
    await expectReadableKeyBar(page, keyBarText(OPENING_MENU_KEY_BAR))

    await page.keyboard.press('Enter')
    await expectReadableKeyBar(page, keyBarText(MAZE_KEY_BAR))

    await page.keyboard.press('1')
    await expectReadableKeyBar(page, keyBarText(MAZE_LIST_KEY_BAR))

    await page.keyboard.press('Tab')
    await expectReadableKeyBar(page, PAUSED)

    await clickTheTerminal(page)
    await page.setViewportSize(TOO_SHORT_LAPTOP)
    await expectReadableKeyBar(page, PAUSED_FOR_ROOM)
  })
})

test.describe('maze, and the terminal menu', () => {
  test.use({ viewport: GAME_VIEWPORT })

  test('the theme switch leaves the game up and paused, under the other theme', async ({
    page,
  }) => {
    await openWork(page)
    await startGame(page, 'maze easy')
    const board = await readBoard(page)

    await page.getByRole('button', { exact: true, name: 'Menu' }).click()
    await expectKeyBar(page, [PAUSED])
    await page.getByRole('button', { name: MENU_LABEL.lightMode }).click()

    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/)
    expect((await readGame(page)).game).toBe('maze')
    expect(await readBoard(page)).toBe(board)
    await expectKeyBar(page, [PAUSED])
  })

  test('with the menu open an arrow moves nothing, and its Escape leaves the game paused', async ({
    page,
  }) => {
    await openWork(page)
    await startGame(page, 'maze easy')
    const board = await readBoard(page)

    await page.getByRole('button', { exact: true, name: 'Menu' }).click()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')

    await expect(page.locator('.terminal-drawer')).not.toHaveClass(/is-open/)
    expect((await readGame(page)).game).toBe('maze')
    expect(await readBoard(page)).toBe(board)
    await expectKeyBar(page, [PAUSED])
  })

  test('the menu opened by a click that leaves the keyboard on the terminal, as Safari does, still pauses the game and takes its keys', async ({
    page,
  }) => {
    await openWork(page)
    await startGame(page, 'maze easy')
    const board = await readBoard(page)

    // A script's click moves no focus, as a click on a button does not in Safari.
    await page
      .getByRole('button', { exact: true, name: 'Menu' })
      .evaluate((button: HTMLElement) => button.click())
    await expect(page.locator('.terminal-drawer')).toHaveClass(/is-open/)
    await expect(page.locator('.terminal-scroller')).toBeFocused()
    await expectKeyBar(page, [PAUSED])
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')

    await expect(page.locator('.terminal-drawer')).not.toHaveClass(/is-open/)
    expect((await readGame(page)).game).toBe('maze')
    expect(await readBoard(page)).toBe(board)
    await expectKeyBar(page, [PAUSED])
  })

  test('a game that starts while the menu is open, as Safari leaves the keyboard on the terminal, takes no key', async ({
    page,
  }) => {
    await openWork(page)
    await page.keyboard.type('maze easy')
    await page.evaluate(() => {
      document
        .querySelector('.terminal-scroller')
        ?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))
      document.querySelector<HTMLButtonElement>('.terminal-menu-button')?.click()
    })
    await page.locator('.terminal-root[data-game]').waitFor({ state: 'attached' })
    await expect(page.locator('.terminal-drawer')).toHaveClass(/is-open/)
    const board = await readBoard(page)

    for (const arrow of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      await page.keyboard.press(arrow)
    }

    expect(await readBoard(page)).toBe(board)
    expect((await readGame(page)).game).toBe('maze')
  })

  test('a section chosen while maze is still being echoed wins, and no game starts', async ({
    page,
  }) => {
    await openWork(page)
    await page.keyboard.type('maze')
    await page.evaluate(() => {
      const root = document.querySelector('.terminal-root')
      const seen = { game: false }
      new MutationObserver(() => {
        seen.game ||= root?.hasAttribute('data-game') ?? false
      }).observe(root as Element, { attributes: true })
      ;(window as unknown as { gameSeen: typeof seen }).gameSeen = seen
      document
        .querySelector('.terminal-scroller')
        ?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }))
      const section = [...document.querySelectorAll<HTMLButtonElement>('.terminal-drawer button')]
      section.find((button) => button.textContent === 'developer.profile')?.click()
    })
    await fastForwardUntilIdle(page)

    await expectNoGame(page)
    expect(
      await page.evaluate(
        () => (window as unknown as { gameSeen: { game: boolean } }).gameSeen.game,
      ),
    ).toBe(false)
    expect(await page.locator(ACTIVE_SCENE).getAttribute('data-scene')).toBe('about')
  })

  test('a section from the menu quits the game, then goes there', async ({ page }) => {
    await openWork(page)
    await startGame(page, 'maze easy')

    await chooseFromMenu(page, 'developer.profile')
    await expectNoGame(page)
    await fastForwardUntilIdle(page)

    expect(await page.locator(ACTIVE_SCENE).getAttribute('data-scene')).toBe('about')
    expect((await readGame(page)).sceneHidden).toBeNull()
  })

  test("the menu's help quits the game, then types help", async ({ page }) => {
    await openWork(page)
    await startGame(page, 'maze easy')

    await chooseFromMenu(page, MENU_LABEL.help)
    await expectNoGame(page)
    await fastForwardUntilIdle(page)

    expect(await readSceneOutput(page)).toContain(`$ ${MENU_LABEL.help}`)
    expect((await readGame(page)).sceneHidden).toBeNull()
  })

  for (const route of ['the menu', 'the title bar'] as const) {
    test(`plain view from ${route} quits the game, then shows the plain flow`, async ({ page }) => {
      await openWork(page)
      await startGame(page, 'maze easy')

      if (route === 'the menu') {
        await page.getByRole('button', { exact: true, name: 'Menu' }).click()
        await page.locator('.terminal-plain-toggle-item').click()
      } else {
        await page.locator('.terminal-plain-toggle').click()
      }

      await expect(page.locator('.terminal-root')).not.toHaveAttribute('data-engine-ready')
      await expectNoGame(page)
      await expect(page.locator('[data-scene="work"]')).toBeVisible()
    })
  }

  test('find in page reaching the section set aside quits the game, then shows the plain flow', async ({
    page,
  }) => {
    await openWork(page)
    await startGame(page, 'maze easy')

    await page
      .locator(ACTIVE_SCENE)
      .evaluate((scene) => scene.dispatchEvent(new Event('beforematch', { bubbles: true })))

    await expect(page.locator('.terminal-root')).not.toHaveAttribute('data-engine-ready')
    await expectNoGame(page)
    await expect(page.locator('[data-scene="work"]')).toBeVisible()
  })

  test('plain view has no game to start', async ({ page }) => {
    await page.goto('/')
    await enterPlainView(page)

    await page.keyboard.type('maze')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(NOTHING_HAPPENS_MILLISECONDS)

    await expectNoGame(page)
  })
})

test.describe('maze, the board as drawn', () => {
  test('the easy board is whole on a phone, and no row of the key bar is wider than the dock', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await openWork(page)
    await startGame(page, 'maze easy')

    const fit = await readBoardFit(page)
    expect(fit.rows).toBe(EASY_BOARD_ROWS)
    expect(fit.outside).toEqual([])
    expect(fit.keyBarRowsTooWide).toEqual([])
  })

  test('the easy board is whole at 1280 by 800 with text at twice the size', async ({ page }) => {
    await page.setViewportSize(GAME_VIEWPORT)
    await openWork(page)
    await doubleTheTextSize(page)
    await startGame(page, 'maze easy')

    const fit = await readBoardFit(page)
    expect(fit.rows).toBe(EASY_BOARD_ROWS)
    expect(fit.outside).toEqual([])
    expect(fit.keyBarRowsTooWide).toEqual([])
  })

  test('a phone at twice the text size, too narrow and too short, gets the too-narrow line', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await openWork(page)
    await doubleTheTextSize(page)

    await page.keyboard.type('maze')
    await page.keyboard.press('Enter')
    await fastForwardUntilIdle(page)
    await page.waitForTimeout(NOTHING_HAPPENS_MILLISECONDS)

    expect((await readSceneOutput(page)).trimEnd()).toMatch(/maze: window too narrow$/)
    await expectNoGame(page)
  })

  for (const [textSize, rowPixels] of [
    [null, 19],
    ['200%', 38],
  ] as const) {
    test(`each board row is ${rowPixels} pixels high${textSize ? ' at twice the text size' : ''}, and each lit square as high as its row`, async ({
      page,
    }) => {
      await page.setViewportSize(GAME_VIEWPORT)
      await openWork(page)
      if (textSize) {
        await doubleTheTextSize(page)
      }
      await startGame(page, 'maze easy')

      const rows = await readBoardRows(page)
      expect(rows.heights.length).toBe(EASY_BOARD_ROWS)
      expect([...new Set(rows.heights)]).toEqual([rowPixels])
      expect(rows.squaresNotRowHigh).toBe(0)
      expect(rows.gapsBetweenRows).toEqual([])
    })
  }

  test('the way out and the player each have the screen colour on the side they share with a wall only', async ({
    page,
  }) => {
    await page.setViewportSize(GAME_VIEWPORT)
    await openWork(page)
    await startGame(page, 'maze easy')
    const player = await readSquareEdges(page, 'player')
    await page.keyboard.press('1')
    await page.keyboard.press('Enter')
    await page.keyboard.press('x')
    await expect(page.locator('.terminal-root')).not.toHaveAttribute('data-busy')
    const wayOut = await readSquareEdges(page, 'way-out')

    for (const edges of [player, wayOut]) {
      expect(edges.sharedSide, edges.kind).toBe('screen')
      expect(edges.wallSide, edges.kind).toBe('screen')
      expect(edges.oppositeSide, edges.kind).toBe('own')
    }
  })

  test('a walked square computes the background of a way-out square on a solved board', async ({
    page,
  }) => {
    await page.setViewportSize(GAME_VIEWPORT)
    await openWork(page)
    await startGame(page, 'maze easy')
    const { open } = await readMazeBoard(page)
    await page.keyboard.press(
      open[MAZE_START.row][MAZE_START.column + 1] ? 'ArrowRight' : 'ArrowDown',
    )
    const walked = await readSquareBackground(page, MAZE_START)
    const screen = await page
      .locator(`${GAME_SCREEN} .terminal-game-empty`)
      .first()
      .evaluate((square) => getComputedStyle(square).backgroundColor)

    await page.keyboard.press('1')
    await page.keyboard.press('Enter')
    await page.keyboard.press('x')
    await expect(page.locator('.terminal-root')).not.toHaveAttribute('data-busy')
    const wayOutSquare = await page
      .locator(`${GAME_SCREEN} .terminal-game-way-out`)
      .first()
      .evaluate((square) => getComputedStyle(square).backgroundColor)

    expect(walked).toBe(wayOutSquare)
    expect(walked).not.toBe(screen)
  })

  test('two wall squares, side by side or one above the other, have nothing between them', async ({
    page,
  }) => {
    await page.setViewportSize(GAME_VIEWPORT)
    await openWork(page)
    await startGame(page, 'maze easy')

    const walls = await readWallJoins(page)
    expect(walls.across.boxGap).toBe(0)
    expect(walls.down.boxGap).toBe(0)
    expect(walls.across.between).toEqual(['wall', 'wall'])
    expect(walls.down.between).toEqual(['wall', 'wall'])
  })

  for (const theme of ['dark', 'light'] as const) {
    test(`the player's character is the screen's colour in the ${theme} theme`, async ({
      page,
    }) => {
      await page.setViewportSize(GAME_VIEWPORT)
      await openWork(page)
      if (theme === 'light') {
        await page.keyboard.type('theme light')
        await page.keyboard.press('Enter')
        await fastForwardUntilIdle(page)
      }
      await startGame(page, 'maze easy')

      const colours = await page.evaluate(() => {
        const player = document.querySelector('.terminal-game-player')
        const empty = document.querySelector('.terminal-game-empty')
        return {
          isDark: document.documentElement.classList.contains('dark'),
          mark: player ? getComputedStyle(player).color : null,
          screen: empty ? getComputedStyle(empty).backgroundColor : null,
        }
      })
      expect(colours.isDark).toBe(theme === 'dark')
      expect(colours.mark).not.toBeNull()
      expect(colours.mark).toBe(colours.screen)
    })
  }
})
