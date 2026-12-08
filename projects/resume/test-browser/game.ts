import { expect } from '@playwright/test'

import {
  chooseFromMenu,
  fastForward,
  pointAtOutput,
  waitForTerminal,
  waitUntilIdle,
} from './terminal'

import type { Page } from '@playwright/test'

const ROOT = '.terminal-root'
const GAME_ROOT = `${ROOT}[data-game]`
/** The element the engine hands the frame, which the frame gives this class. */
export const GAME_SCREEN = '.terminal-game-screen'
export const KEY_BAR = '.terminal-game-key-bar'
export const ACTIVE_SCENE = '.terminal-scene.is-active'
export const BOARD_ROW = '.terminal-game-row'
/** The size observer settles after 150 ms; the frame and the engine read the room after it. */
export const RESIZE_SETTLE_MILLISECONDS = 600

/** What a game shows, read from the page in one go. */
export type GameView = {
  /** The `data-game` on the terminal's root, or null with no game up. */
  game: string | null
  /** Each row of the key bar, or null with none on the page. */
  keyBar: string[] | null
  /** How many elements the frame draws in are on the page. */
  screens: number
  /** The `hidden` attribute of the section on screen, or null when it has none. */
  sceneHidden: string | null
}

export function readGame(page: Page): Promise<GameView> {
  return page.evaluate(
    ([rootSelector, screenSelector, keyBarSelector, sceneSelector]) => {
      const root = document.querySelector<HTMLElement>(rootSelector)
      const keyBar = document.querySelector<HTMLElement>(keyBarSelector)
      const scene = document.querySelector<HTMLElement>(sceneSelector)
      return {
        game: root?.dataset.game ?? null,
        keyBar: keyBar ? [...keyBar.children].map((row) => row.textContent ?? '') : null,
        screens: document.querySelectorAll(screenSelector).length,
        sceneHidden: scene?.getAttribute('hidden') ?? null,
      }
    },
    [ROOT, GAME_SCREEN, KEY_BAR, ACTIVE_SCENE],
  )
}

/** Goes to a section from the menu, with its command skipped, the wheel over the output. */
export async function openTerminalAt(page: Page, menuLabel: string): Promise<void> {
  await page.goto('/')
  await waitForTerminal(page)
  await pointAtOutput(page)
  await chooseFromMenu(page, menuLabel)
  await fastForward(page)
  await waitUntilIdle(page)
}

/** Types a game's line at the prompt, and waits for the game to take the screen. */
export async function startGame(page: Page, line: string): Promise<void> {
  await page.keyboard.type(line)
  await page.keyboard.press('Enter')
  await page.locator(GAME_ROOT).waitFor({ state: 'attached' })
}

export async function expectNoGame(page: Page): Promise<void> {
  await expect(page.locator(ROOT)).not.toHaveAttribute('data-game')
  expect(await page.locator(GAME_SCREEN).count()).toBe(0)
  expect(await page.locator(KEY_BAR).count()).toBe(0)
}

export async function expectKeyBar(page: Page, rows: string[]): Promise<void> {
  await expect
    .poll(async () => (await readGame(page)).keyBar, { message: 'the key bar' })
    .toEqual(rows)
}

/**
 * The elements from the section on screen up to the terminal's root that compute
 * `display: none`, each by its tag and class. Hidden until found, a section is still in the
 * layout tree, so find in page reaches it.
 */
export function readHiddenFromSceneToRoot(page: Page): Promise<string[]> {
  return page.evaluate(
    ([sceneSelector, rootSelector]) => {
      const scene = document.querySelector<HTMLElement>(sceneSelector)
      const root = document.querySelector<HTMLElement>(rootSelector)
      if (!scene || !root) {
        throw new Error('The page has no terminal with a section on screen')
      }
      const found: string[] = []
      for (let element: HTMLElement | null = scene; element; element = element.parentElement) {
        if (getComputedStyle(element).display === 'none') {
          found.push(`${element.tagName} ${element.className}`)
        }
        if (element === root) {
          break
        }
      }
      for (const card of scene.querySelectorAll('[data-block]')) {
        if (getComputedStyle(card).display === 'none') {
          found.push(`card ${(card as HTMLElement).dataset.block}`)
        }
      }
      return found
    },
    [ACTIVE_SCENE, ROOT],
  )
}

/**
 * How far off the middle of the element the frame draws in its content sits, across and down,
 * in pixels, and whether that element ends above the key bar.
 */
export function readBoardPlacement(
  page: Page,
): Promise<{ acrossOff: number; downOff: number; endsAboveKeyBar: boolean }> {
  return page.evaluate(
    ([screenSelector, keyBarSelector]) => {
      const screen = document.querySelector<HTMLElement>(screenSelector)
      const keyBar = document.querySelector<HTMLElement>(keyBarSelector)
      if (!screen || !keyBar) {
        throw new Error('No game is up')
      }
      const shown = [...screen.children].filter(
        (child) => !(child as HTMLElement).hidden,
      ) as HTMLElement[]
      const boxes = shown.map((child) => child.getBoundingClientRect())
      const top = Math.min(...boxes.map((box) => box.top))
      const bottom = Math.max(...boxes.map((box) => box.bottom))
      const left = Math.min(...boxes.map((box) => box.left))
      const right = Math.max(...boxes.map((box) => box.right))
      const screenBox = screen.getBoundingClientRect()
      return {
        acrossOff: Math.abs(left - screenBox.left - (screenBox.right - right)) / 2,
        downOff: Math.abs(top - screenBox.top - (screenBox.bottom - bottom)) / 2,
        endsAboveKeyBar: screenBox.bottom <= keyBar.getBoundingClientRect().top + 0.5,
      }
    },
    [GAME_SCREEN, KEY_BAR],
  )
}

/** Everything the page keeps between visits: both storages and every cookie. */
export async function readStoredState(
  page: Page,
): Promise<{ cookies: unknown[]; local: string; session: string }> {
  const storages = await page.evaluate(() => ({
    local: JSON.stringify(Object.entries(localStorage)),
    session: JSON.stringify(Object.entries(sessionStorage)),
  }))
  return { ...storages, cookies: await page.context().cookies() }
}

const DOUBLE_TEXT_SIZE = '200%'
const TEXT_SIZE_SETTLE_MILLISECONDS = 400
/** Inside the output, clear of the title bar's edge, where a click lands on the terminal. */
const CLICK_INSET_PIXELS = 20
const LIT_KINDS = ['wall', 'way-out', 'player', 'walker-head']

/** The board as drawn, without the title or the too-small line, to tell whether it changed. */
export function readBoard(page: Page): Promise<string> {
  return page.locator(GAME_SCREEN).evaluate((screen) => screen.children[1]?.innerHTML ?? '')
}

/**
 * The maze's board as drawn: each square open or not, read as `open[row][column]`, and the square
 * the player is on.
 */
export function readMazeBoard(
  page: Page,
): Promise<{ open: boolean[][]; player: { column: number; row: number } | null }> {
  return page.locator(GAME_SCREEN).evaluate((screen) => {
    const rows = [...screen.querySelectorAll('.terminal-game-row')].map((row) => [...row.children])
    const row = rows.findIndex((squares) =>
      squares.some((square) => square.classList.contains('terminal-game-player')),
    )
    const column =
      row < 0
        ? -1
        : rows[row].findIndex((square) => square.classList.contains('terminal-game-player'))
    return {
      open: rows.map((squares) =>
        squares.map((square) => !square.classList.contains('terminal-game-wall')),
      ),
      player: row < 0 ? null : { column, row },
    }
  })
}

/** The background colour the square at a row and column of the board computes. */
export function readSquareBackground(
  page: Page,
  square: { column: number; row: number },
): Promise<string> {
  return page.locator(GAME_SCREEN).evaluate((screen, { column, row }) => {
    const element = screen.querySelectorAll('.terminal-game-row')[row]?.children[column]
    if (!element) {
      throw new Error(`The board has no square at row ${row}, column ${column}`)
    }
    return getComputedStyle(element).backgroundColor
  }, square)
}

/** A click on the output, as a visitor gives the terminal the keyboard back. */
export async function clickTheTerminal(page: Page): Promise<void> {
  const box = await page.locator('.terminal-scroller').boundingBox()
  if (!box) {
    throw new Error('The page has no terminal')
  }
  await page.mouse.click(box.x + CLICK_INSET_PIXELS, box.y + CLICK_INSET_PIXELS)
}

/** Skips what is running the way a click on the prompt does, and waits for it to end. */
export async function fastForwardUntilIdle(page: Page): Promise<void> {
  await fastForward(page)
  await waitUntilIdle(page)
}

export async function doubleTheTextSize(page: Page): Promise<void> {
  await page.addStyleTag({ content: `html { font-size: ${DOUBLE_TEXT_SIZE}; }` })
  await page.waitForTimeout(TEXT_SIZE_SETTLE_MILLISECONDS)
  await waitUntilIdle(page)
}

/**
 * The key bar reads `text`, is under no `aria-hidden` and is in the accessibility tree, and the
 * element the frame draws in, with the board, the opening menu and the title, is not.
 */
export async function expectReadableKeyBar(page: Page, text: string): Promise<void> {
  await expectKeyBar(page, [text])
  const keyBar = page.locator(KEY_BAR)
  expect(await keyBar.evaluate((bar) => bar.closest('[aria-hidden="true"]') === null)).toBe(true)
  const spoken = (await keyBar.ariaSnapshot()).replace(/\s+/g, ' ')
  for (const word of text.split(/\s+/)) {
    expect(spoken).toContain(word)
  }
  expect(await page.locator(GAME_SCREEN).ariaSnapshot()).toBe('')
}

/** How the board sits: its rows, any row outside the screen, any key bar row wider than the dock. */
export function readBoardFit(
  page: Page,
): Promise<{ keyBarRowsTooWide: string[]; outside: number[]; rows: number }> {
  return page.evaluate(
    ([screenSelector, keyBarSelector]) => {
      const screen = document.querySelector<HTMLElement>(screenSelector)
      const keyBar = document.querySelector<HTMLElement>(keyBarSelector)
      if (!screen || !keyBar) {
        throw new Error('No game is up')
      }
      const tolerance = 0.5
      const screenBox = screen.getBoundingClientRect()
      const keyBarTop = keyBar.getBoundingClientRect().top
      const rows = [...screen.querySelectorAll<HTMLElement>('.terminal-game-row')]
      const outside = rows.flatMap((row, index) => {
        const squares = [...row.children].map((square) => square.getBoundingClientRect())
        const left = Math.min(...squares.map((box) => box.left))
        const right = Math.max(...squares.map((box) => box.right))
        const { bottom, top } = row.getBoundingClientRect()
        const isInside =
          left >= Math.max(0, screenBox.left) - tolerance &&
          right <= Math.min(window.innerWidth, screenBox.right) + tolerance &&
          top >= screenBox.top - tolerance &&
          bottom <= Math.min(screenBox.bottom, keyBarTop) + tolerance
        return isInside ? [] : [index]
      })
      const styles = getComputedStyle(keyBar)
      const room =
        keyBar.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight)
      const keyBarRowsTooWide = [...keyBar.children].flatMap((row) => {
        const range = document.createRange()
        range.selectNodeContents(row)
        return range.getBoundingClientRect().width > room + tolerance ? [row.textContent ?? ''] : []
      })
      return { keyBarRowsTooWide, outside, rows: rows.length }
    },
    [GAME_SCREEN, KEY_BAR],
  )
}

/** Each board row's height, lit squares not as high as their row, and rows that do not touch. */
export function readBoardRows(
  page: Page,
): Promise<{ gapsBetweenRows: number[]; heights: number[]; squaresNotRowHigh: number }> {
  return page.evaluate(
    ([screenSelector, litKinds]) => {
      const rows = [
        ...document.querySelectorAll<HTMLElement>(`${screenSelector} .terminal-game-row`),
      ]
      const boxes = rows.map((row) => row.getBoundingClientRect())
      const litSelector = (litKinds as string[]).map((kind) => `.terminal-game-${kind}`).join(', ')
      const squaresNotRowHigh = rows.reduce((count, row, index) => {
        const lit = [...row.querySelectorAll<HTMLElement>(litSelector)]
        return (
          count +
          lit.filter((square) => {
            const box = square.getBoundingClientRect()
            return box.top !== boxes[index].top || box.height !== boxes[index].height
          }).length
        )
      }, 0)
      const gapsBetweenRows = boxes
        .slice(1)
        .map((box, index) => box.top - boxes[index].bottom)
        .filter((gap) => gap !== 0)
      return { gapsBetweenRows, heights: boxes.map((box) => box.height), squaresNotRowHigh }
    },
    [GAME_SCREEN, LIT_KINDS] as const,
  )
}

type PixelKind = 'own' | 'screen' | 'wall'

/**
 * Which colour, of the square's own, the screen's and the wall's, each pixel read from a
 * screenshot is nearest: on the side a square of `kind` shares with a wall (inside it, and inside
 * the wall), and inside the side opposite, where its neighbour is no lit square of another kind.
 */
export async function readSquareEdges(
  page: Page,
  kind: string,
): Promise<{ kind: string; oppositeSide: PixelKind; sharedSide: PixelKind; wallSide: PixelKind }> {
  const shot = (await page.screenshot()).toString('base64')
  return page.evaluate(
    async ([image, squareKind, litKinds]) => {
      const pixels = await readPixels(image)
      const grid = [...document.querySelectorAll('.terminal-game-row')].map((row) => [
        ...row.children,
      ]) as HTMLElement[][]
      const kindOf = (row: number, column: number) =>
        grid[row]?.[column]?.className.match(/terminal-game-([a-z-]+)/)?.[1] ?? null
      const sides = [
        { across: [-1, 0], name: 'top', opposite: 'bottom' },
        { across: [1, 0], name: 'bottom', opposite: 'top' },
        { across: [0, -1], name: 'left', opposite: 'right' },
        { across: [0, 1], name: 'right', opposite: 'left' },
      ] as const
      for (const [row, squares] of grid.entries()) {
        for (const [column, square] of squares.entries()) {
          if (kindOf(row, column) !== squareKind) {
            continue
          }
          for (const side of sides) {
            const opposite = sides.find(({ name }) => name === side.opposite)
            const acrossOpposite = opposite
              ? kindOf(row + opposite.across[0], column + opposite.across[1])
              : null
            const isOppositeUnlined =
              acrossOpposite === null ||
              acrossOpposite === squareKind ||
              !(litKinds as string[]).includes(acrossOpposite)
            if (
              kindOf(row + side.across[0], column + side.across[1]) !== 'wall' ||
              !isOppositeUnlined
            ) {
              continue
            }
            const box = square.getBoundingClientRect()
            const middleY = Math.floor(box.top + box.height / 2)
            // The right half of a square holds no character, so it shows the square's own colour.
            const clearX = Math.floor(box.left + box.width * 0.75)
            const at = {
              bottom: {
                inside: [clearX, Math.round(box.bottom) - 1],
                outside: [clearX, Math.round(box.bottom)],
              },
              left: {
                inside: [Math.round(box.left), middleY],
                outside: [Math.round(box.left) - 1, middleY],
              },
              right: {
                inside: [Math.round(box.right) - 1, middleY],
                outside: [Math.round(box.right), middleY],
              },
              top: {
                inside: [clearX, Math.round(box.top)],
                outside: [clearX, Math.round(box.top) - 1],
              },
            }
            const wall = document.querySelector('.terminal-game-wall')?.getBoundingClientRect()
            const empty = document.querySelector('.terminal-game-empty')?.getBoundingClientRect()
            if (!wall || !empty) {
              throw new Error('The board has no wall or no open square')
            }
            const references = {
              own: pixels(clearX, middleY),
              screen: pixels(
                Math.floor(empty.left + empty.width / 2),
                Math.floor(empty.top + empty.height / 2),
              ),
              wall: pixels(
                Math.floor(wall.left + wall.width / 2),
                Math.floor(wall.top + wall.height / 2),
              ),
            }
            const nearest = ([x, y]: readonly number[]) => {
              const colour = pixels(x, y)
              const distance = (other: number[]) =>
                other.reduce((sum, value, index) => sum + (value - colour[index]) ** 2, 0)
              return (Object.keys(references) as (keyof typeof references)[]).reduce(
                (best, name) =>
                  distance(references[name]) < distance(references[best]) ? name : best,
              )
            }
            return {
              kind: squareKind,
              oppositeSide: nearest(at[side.opposite].inside),
              sharedSide: nearest(at[side.name].inside),
              wallSide: nearest(at[side.name].outside),
            }
          }
        }
      }
      throw new Error(`No ${squareKind} square has a wall on one side and no line on the other`)

      async function readPixels(png: string) {
        const picture = new Image()
        picture.src = `data:image/png;base64,${png}`
        await picture.decode()
        const canvas = document.createElement('canvas')
        canvas.width = picture.width
        canvas.height = picture.height
        const context = canvas.getContext('2d')
        if (!context) {
          throw new Error('No canvas to read the screenshot with')
        }
        context.drawImage(picture, 0, 0)
        return (x: number, y: number) => [...context.getImageData(x, y, 1, 1).data.slice(0, 3)]
      }
    },
    [shot, kind, LIT_KINDS] as const,
  )
}

/**
 * Two wall squares side by side and two one above the other: the gap between their boxes, and
 * which of the wall's and the screen's colours the pixels either side of where they meet are.
 */
export async function readWallJoins(page: Page): Promise<{
  across: { between: string[]; boxGap: number }
  down: { between: string[]; boxGap: number }
}> {
  const shot = (await page.screenshot()).toString('base64')
  return page.evaluate(async (image) => {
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
    const grid = [...document.querySelectorAll('.terminal-game-row')].map((row) => [
      ...row.children,
    ]) as HTMLElement[][]
    const isWall = (row: number, column: number) =>
      grid[row]?.[column]?.classList.contains('terminal-game-wall') ?? false
    const empty = document.querySelector('.terminal-game-empty')?.getBoundingClientRect()
    const wall = document.querySelector('.terminal-game-wall')?.getBoundingClientRect()
    if (!empty || !wall) {
      throw new Error('The board has no wall or no open square')
    }
    const screenColour = pixel(
      Math.floor(empty.left + empty.width / 2),
      Math.floor(empty.top + empty.height / 2),
    )
    const wallColour = pixel(
      Math.floor(wall.left + wall.width / 2),
      Math.floor(wall.top + wall.height / 2),
    )
    const name = ([x, y]: number[]) => {
      const colour = pixel(x, y)
      const distance = (other: number[]) =>
        other.reduce((sum, value, index) => sum + (value - colour[index]) ** 2, 0)
      return distance(wallColour) <= distance(screenColour) ? 'wall' : 'screen'
    }
    const find = (rowStep: number, columnStep: number) => {
      for (const [row, squares] of grid.entries()) {
        for (const column of squares.keys()) {
          if (isWall(row, column) && isWall(row + rowStep, column + columnStep)) {
            return [grid[row][column], grid[row + rowStep][column + columnStep]]
          }
        }
      }
      throw new Error('The board has no two walls side by side')
    }
    const [left, right] = find(0, 1).map((square) => square.getBoundingClientRect())
    const [upper, lower] = find(1, 0).map((square) => square.getBoundingClientRect())
    const acrossY = Math.floor(left.top + left.height / 2)
    const downX = Math.floor(upper.left + upper.width / 2)
    return {
      across: {
        between: [
          name([Math.round(left.right) - 1, acrossY]),
          name([Math.round(right.left), acrossY]),
        ],
        boxGap: Math.round((right.left - left.right) * 100) / 100,
      },
      down: {
        between: [
          name([downX, Math.round(upper.bottom) - 1]),
          name([downX, Math.round(lower.top)]),
        ],
        boxGap: Math.round((lower.top - upper.bottom) * 100) / 100,
      },
    }
  }, shot)
}
