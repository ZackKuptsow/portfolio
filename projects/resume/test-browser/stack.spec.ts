import { expect, test } from './browserTest'
import { PHONE_VIEWPORT } from './constants'
import {
  GAME_SCREEN,
  RESIZE_SETTLE_MILLISECONDS,
  clickTheTerminal,
  doubleTheTextSize,
  expectNoGame,
  fastForwardUntilIdle,
  openTerminalAt,
  readBoardFit,
  readGame,
  startGame,
} from './game'
import { readSessionOutput, readTerminal } from './terminal'
import { STACK_KEY_BAR, STACK_NEXT, WINDOW_TOO_SHORT } from '../components/Terminal/games/gameWords'
import { keyBarText } from '../components/Terminal/games/keyBarRows'

import type { Page } from '@playwright/test'

/** The window decision 9 measures the boards at 200% text in. */
const GAME_VIEWPORT = { height: 800, width: 1280 }
/** At 200% text its room is 72 columns by 13 rows, a row short of the well's 12 and the title's 2. */
const ONE_ROW_SHORT_VIEWPORT = { height: 720, width: 1280 }
/** Tall enough at 200% text for the well and its title, whatever the width the search settles on. */
const TALL_NARROW_HEIGHT = 1100
/** Where the search for a room of 24 to 33 columns starts and stops, and how far it steps. */
const NARROW_SEARCH_WIDTHS = { first: 380, last: 760, step: 20 }
/** The room the well alone plays in: 24 to 33 columns (spec decision 4), searched in its middle. */
const WELL_ALONE_COLUMNS = { least: 24, most: 33 }
const WELL_ALONE_SEARCH_COLUMNS = { least: 27, most: 30 }
const WORK_MENU_LABEL = 'work_experience/'
const BOARD_ROWS = 12
const WELL_SQUARES_ACROSS = 12
/** The well, a square of gap, and four for `next` and its piece. */
const FULL_BOARD_SQUARES_ACROSS = 17
const FILLED_WELL_BRICKS = WELL_SQUARES_ACROSS * BOARD_ROWS
/** Long enough for a scroll check, a key's command or a too-short line to have come and gone. */
const NOTHING_HAPPENS_MILLISECONDS = 400
/** Into a solve, so some pieces have landed and many have not: it plays for about 8 seconds. */
const PART_OF_A_SOLVE_MILLISECONDS = 3000
/** Two of `stack hard`'s falls, so a piece dropped to the floor has landed. */
const HARD_FALLS_TO_LAND_MILLISECONDS = 600
const BRICK = '[class*="terminal-game-shade-"]'
const STACK_BAR_WORDS = keyBarText(STACK_KEY_BAR).split(/\s+/).join(' ')
const STACK_TOO_SHORT = `stack: ${WINDOW_TOO_SHORT}`

/** The stack's board as drawn: squares in each row, the word beside the well, and the bricks. */
type StackBoard = {
  bricksBeside: number
  bricksInWell: number
  nextWord: string
  squaresAcross: number[]
}

function readStackBoard(page: Page): Promise<StackBoard> {
  return page.locator(GAME_SCREEN).evaluate(
    (screen, [brick, wellSquares]) => {
      const rows = [...screen.querySelectorAll('.terminal-game-row')].map((row) => [
        ...row.children,
      ])
      const isBrick = (square: Element) => square.matches(brick as string)
      return {
        bricksBeside: rows.flatMap((row) => row.slice(wellSquares as number).filter(isBrick))
          .length,
        bricksInWell: rows.flatMap((row) => row.slice(0, wellSquares as number).filter(isBrick))
          .length,
        nextWord: [...screen.querySelectorAll('.terminal-game-next')]
          .map((square) => square.textContent ?? '')
          .join(''),
        squaresAcross: rows.map((row) => row.length),
      }
    },
    [BRICK, WELL_SQUARES_ACROSS] as const,
  )
}

/**
 * Every brick on the board, read from the page's pixels: on each of its four sides, whether the
 * pixel just inside its edge is nearer the screen's colour or its own. On a side along the well's
 * edge the outermost pixel is the edge's line, in the arrows' colour, so the pixel inside that is
 * read. Also how many sides two bricks of one piece share: on a well solved from empty no two
 * touching pieces share a shade, so two touching bricks of one shade are one piece.
 */
async function readBrickSides(
  page: Page,
): Promise<{ bricks: number; ownColouredSides: string[]; sidesWithinAPiece: number }> {
  const shot = (await page.screenshot()).toString('base64')
  return page.evaluate(
    async ([image, brick]) => {
      const picture = new Image()
      picture.src = `data:image/png;base64,${image}`
      await picture.decode()
      const canvas = document.createElement('canvas')
      canvas.width = picture.width
      canvas.height = picture.height
      const context = canvas.getContext('2d')
      if (!context) {
        throw new Error('No canvas to read the screenshot with')
      }
      context.drawImage(picture, 0, 0)
      const pixel = (x: number, y: number) => [...context.getImageData(x, y, 1, 1).data.slice(0, 3)]
      const middleOf = (box: DOMRect) => [
        Math.floor(box.left + box.width / 2),
        Math.floor(box.top + box.height / 2),
      ]
      const empty = document.querySelector('.terminal-game-screen .terminal-game-empty')
      if (!empty) {
        throw new Error('The board has no empty square to read the screen colour from')
      }
      const screenColour = pixel(...(middleOf(empty.getBoundingClientRect()) as [number, number]))
      const grid = [...document.querySelectorAll('.terminal-game-screen .terminal-game-row')].map(
        (row) => [...row.children] as HTMLElement[],
      )
      const shadeOf = (row: number, column: number) => {
        const square = grid[row]?.[column]
        return square?.matches(brick) ? square.className.match(/terminal-game-shade-\d/)?.[0] : null
      }
      const distance = (one: number[], other: number[]) =>
        one.reduce((sum, value, index) => sum + (value - other[index]) ** 2, 0)
      const ownColouredSides: string[] = []
      let bricks = 0
      let sidesWithinAPiece = 0
      for (const [row, squares] of grid.entries()) {
        for (const [column, square] of squares.entries()) {
          const shade = shadeOf(row, column)
          if (!shade) {
            continue
          }
          bricks += 1
          const box = square.getBoundingClientRect()
          const [middleX, middleY] = middleOf(box)
          const ownColour = pixel(middleX, middleY)
          const sides = [
            { across: [0, -1], name: 'left' },
            { across: [0, 1], name: 'right' },
            { across: [-1, 0], name: 'top' },
            { across: [1, 0], name: 'bottom' },
          ] as const
          for (const side of sides) {
            const depth = square.classList.contains(`terminal-game-well-edge-${side.name}`) ? 1 : 0
            const at = {
              bottom: [middleX, Math.round(box.bottom) - 1 - depth],
              left: [Math.round(box.left) + depth, middleY],
              right: [Math.round(box.right) - 1 - depth, middleY],
              top: [middleX, Math.round(box.top) + depth],
            }[side.name]
            const colour = pixel(at[0], at[1])
            if (distance(colour, ownColour) <= distance(colour, screenColour)) {
              ownColouredSides.push(`${shade} at row ${row}, column ${column}: ${side.name}`)
            }
            if (shadeOf(row + side.across[0], column + side.across[1]) === shade) {
              sidesWithinAPiece += 1
            }
          }
        }
      }
      return { bricks, ownColouredSides, sidesWithinAPiece }
    },
    [shot, BRICK] as const,
  )
}

/**
 * The room a game's board has across, measured as the terminal measures it: characters of the
 * output's type across the output's width, from a hidden probe shaped like the output.
 */
function measureRoomColumns(page: Page): Promise<number> {
  return page.evaluate(() => {
    const stage = document.querySelector('.terminal-stage')
    if (!stage) {
      throw new Error('The page has no terminal stage')
    }
    const probe = document.createElement('div')
    probe.className = 'terminal-output'
    Object.assign(probe.style, {
      left: '0',
      position: 'absolute',
      right: '0',
      visibility: 'hidden',
    })
    stage.append(probe)
    const character = document.createElement('span')
    character.textContent = '0'
    character.style.position = 'absolute'
    probe.append(character)
    const styles = getComputedStyle(probe)
    const width =
      probe.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight)
    const columns = Math.floor(width / character.getBoundingClientRect().width)
    probe.remove()
    return columns
  })
}

/** Records the bricks in the well each time the count changes, until `readRecordedBricks`. */
async function recordWellBricks(page: Page): Promise<void> {
  await page.evaluate(
    ([brick, wellSquares]) => {
      const counts: number[] = []
      const store = window as unknown as { stackBrickCounts: number[]; stopStackCounts: boolean }
      store.stackBrickCounts = counts
      store.stopStackCounts = false
      const count = () =>
        [...document.querySelectorAll('.terminal-game-screen .terminal-game-row')].reduce(
          (sum, row) =>
            sum +
            [...row.children]
              .slice(0, wellSquares as number)
              .filter((square) => square.matches(brick as string)).length,
          0,
        )
      const sample = () => {
        const now = count()
        if (counts.at(-1) !== now) {
          counts.push(now)
        }
        if (!store.stopStackCounts) {
          requestAnimationFrame(sample)
        }
      }
      sample()
    },
    [BRICK, WELL_SQUARES_ACROSS] as const,
  )
}

function readRecordedBricks(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const store = window as unknown as { stackBrickCounts: number[]; stopStackCounts: boolean }
    store.stopStackCounts = true
    return store.stackBrickCounts
  })
}

async function openWork(page: Page): Promise<void> {
  await openTerminalAt(page, WORK_MENU_LABEL)
}

/** Types a line, lets it run, and gives the output time to print whatever it prints. */
async function typeAndSettle(page: Page, line: string): Promise<void> {
  await page.keyboard.type(line)
  await page.keyboard.press('Enter')
  await fastForwardUntilIdle(page)
  await page.waitForTimeout(NOTHING_HAPPENS_MILLISECONDS)
}

/** Starts `stack` by the line given, through the opening menu's own pick when it names no level. */
async function startStack(page: Page, line: string): Promise<void> {
  await startGame(page, line)
  if (line === 'stack') {
    await page.keyboard.press('Enter')
  }
  // A narrow dock wraps the bar between its pairs, so its rows are read as one line of words.
  await expect
    .poll(async () => (await readGame(page)).keyBar?.join(' ').split(/\s+/).join(' '), {
      message: "the stack's key bar",
    })
    .toBe(STACK_BAR_WORDS)
}

test.describe('stack, typed at the prompt', () => {
  test.use({ viewport: GAME_VIEWPORT })

  for (const [line, quitKey] of [
    ['stack', '3'],
    ['stack hard', '3'],
    ['/usr/games/stack', 'Escape'],
  ] as const) {
    test(`${line} takes the whole screen, and ${quitKey} gives it back as it stood`, async ({
      page,
    }) => {
      await openWork(page)

      await startGame(page, line)

      const up = await readTerminal(page)
      expect(up.scrollTop).toBe(up.stepEnd)
      const outputWhileUp = (await readSessionOutput(page)) ?? ''
      expect(outputWhileUp.trimEnd()).toMatch(new RegExp(`\\$ ${line}$`))
      const game = await readGame(page)
      expect(game.game).toBe('stack')
      expect(game.screens).toBe(1)
      expect(game.sceneHidden).toBe('until-found')

      await page.keyboard.press(quitKey)

      await expectNoGame(page)
      await expect(page.locator('.terminal-prompt')).toBeVisible()
      const back = await readTerminal(page)
      expect(back.scrollTop).toBe(up.scrollTop)
      expect(back.step).toBe(up.step)
      expect(await readSessionOutput(page)).toBe(outputWhileUp)
    })
  }
})

test.describe('stack, the board as drawn', () => {
  for (const line of ['stack', 'stack hard']) {
    test(`${line}: the well and next are whole on a phone`, async ({ page }) => {
      await page.setViewportSize(PHONE_VIEWPORT)
      await openWork(page)

      await startStack(page, line)

      const fit = await readBoardFit(page)
      expect(fit.rows).toBe(BOARD_ROWS)
      expect(fit.outside).toEqual([])
      expect(fit.keyBarRowsTooWide).toEqual([])
      const board = await readStackBoard(page)
      expect(new Set(board.squaresAcross)).toEqual(new Set([FULL_BOARD_SQUARES_ACROSS]))
      expect(board.nextWord).toBe(STACK_NEXT)
      expect(board.bricksBeside).toBeGreaterThan(0)
    })

    test(`${line}: the well and next are whole at 1280 by 800 with text at twice the size`, async ({
      page,
    }) => {
      await page.setViewportSize(GAME_VIEWPORT)
      await openWork(page)
      await doubleTheTextSize(page)

      await startStack(page, line)

      const fit = await readBoardFit(page)
      expect(fit.rows).toBe(BOARD_ROWS)
      expect(fit.outside).toEqual([])
      expect(fit.keyBarRowsTooWide).toEqual([])
      const board = await readStackBoard(page)
      expect(new Set(board.squaresAcross)).toEqual(new Set([FULL_BOARD_SQUARES_ACROSS]))
      expect(board.nextWord).toBe(STACK_NEXT)
    })
  }

  test('at 1280 by 720 with text at twice the size, stack prints the too-short line and starts nothing', async ({
    page,
  }) => {
    await page.setViewportSize(ONE_ROW_SHORT_VIEWPORT)
    await openWork(page)
    await doubleTheTextSize(page)

    await typeAndSettle(page, 'stack')

    expect(((await readSessionOutput(page)) ?? '').trimEnd()).toMatch(
      new RegExp(`${STACK_TOO_SHORT}$`),
    )
    await expectNoGame(page)
  })

  test('in a room measured at 24 to 33 columns, stack plays the well alone, with no next', async ({
    page,
  }) => {
    await page.setViewportSize({ height: TALL_NARROW_HEIGHT, width: NARROW_SEARCH_WIDTHS.first })
    await openWork(page)
    await doubleTheTextSize(page)
    let columns = await measureRoomColumns(page)
    for (
      let width = NARROW_SEARCH_WIDTHS.first;
      width <= NARROW_SEARCH_WIDTHS.last &&
      !(columns >= WELL_ALONE_SEARCH_COLUMNS.least && columns <= WELL_ALONE_SEARCH_COLUMNS.most);
      width += NARROW_SEARCH_WIDTHS.step
    ) {
      await page.setViewportSize({ height: TALL_NARROW_HEIGHT, width })
      await page.waitForTimeout(RESIZE_SETTLE_MILLISECONDS)
      columns = await measureRoomColumns(page)
    }
    expect(columns).toBeGreaterThanOrEqual(WELL_ALONE_COLUMNS.least)
    expect(columns).toBeLessThanOrEqual(WELL_ALONE_COLUMNS.most)

    await startStack(page, 'stack easy')

    const fit = await readBoardFit(page)
    expect(fit.rows).toBe(BOARD_ROWS)
    expect(fit.outside).toEqual([])
    const board = await readStackBoard(page)
    expect(new Set(board.squaresAcross)).toEqual(new Set([WELL_SQUARES_ACROSS]))
    expect(board.nextWord).toBe('')
    expect(board.bricksBeside).toBe(0)
  })

  test('stack hard: every square of a piece you landed has the screen colour on all four sides', async ({
    page,
  }) => {
    await page.setViewportSize(GAME_VIEWPORT)
    await openWork(page)
    await startStack(page, 'stack hard')
    // Two pieces down in the middle, the second on the first, then Tab holds the game still.
    for (let piece = 0; piece < 2; piece += 1) {
      await page.keyboard.press('ArrowDown')
      await page.waitForTimeout(HARD_FALLS_TO_LAND_MILLISECONDS)
    }
    await page.keyboard.press('Tab')

    const sides = await readBrickSides(page)

    expect(sides.bricks).toBeGreaterThanOrEqual(2 * 4)
    expect(sides.sidesWithinAPiece).toBeGreaterThan(0)
    expect(sides.ownColouredSides).toEqual([])
  })

  test('stack: every square of a solved well has the screen colour on all four sides, between two squares of one piece too', async ({
    page,
  }) => {
    await page.setViewportSize(GAME_VIEWPORT)
    await openWork(page)
    await startStack(page, 'stack')
    await page.keyboard.press('1')
    await page.keyboard.press('x')
    await expect(page.locator('.terminal-root')).not.toHaveAttribute('data-busy')

    const sides = await readBrickSides(page)

    expect(sides.bricks).toBe(FILLED_WELL_BRICKS)
    expect(sides.sidesWithinAPiece).toBeGreaterThan(0)
    expect(sides.ownColouredSides).toEqual([])
  })
})

test.describe('stack, the solve', () => {
  test.use({ viewport: GAME_VIEWPORT })

  test('1 plays the solve busy, a key jumps it to a full well, and no row clears on the way', async ({
    page,
  }) => {
    await openWork(page)
    await startStack(page, 'stack easy')

    await page.keyboard.press('1')
    await expect(page.locator('.terminal-root')).toHaveAttribute('data-busy', 'true')
    await recordWellBricks(page)
    await page.waitForTimeout(PART_OF_A_SOLVE_MILLISECONDS)
    await page.keyboard.press('x')

    await expect(page.locator('.terminal-root')).not.toHaveAttribute('data-busy')
    const counts = await readRecordedBricks(page)
    expect(counts.filter((count, index) => index > 0 && count < counts[index - 1])).toEqual([])
    expect(counts.some((count) => count > 0 && count < FILLED_WELL_BRICKS)).toBe(true)
    expect((await readStackBoard(page)).bricksInWell).toBe(FILLED_WELL_BRICKS)
    expect((await readGame(page)).game).toBe('stack')
  })

  test('stack hard solve opens already solving, busy until a click lands it on the full well', async ({
    page,
  }) => {
    await openWork(page)

    await startGame(page, 'stack hard solve')

    await expect(page.locator('.terminal-root')).toHaveAttribute('data-busy', 'true')
    expect((await readStackBoard(page)).bricksInWell).toBeLessThan(FILLED_WELL_BRICKS)
    await clickTheTerminal(page)
    await expect(page.locator('.terminal-root')).not.toHaveAttribute('data-busy')
    expect((await readStackBoard(page)).bricksInWell).toBe(FILLED_WELL_BRICKS)
    expect((await readGame(page)).game).toBe('stack')
  })
})
