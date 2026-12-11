import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { LIT_KINDS, drawBoard } from '@/components/Terminal/games/drawBoard'
import type { BoardSquare } from '@/components/Terminal/games/types'

import { declarationsFor } from './gamesStylesheet'

const EDGE_CLASS_PREFIX = 'terminal-game-edge-'
const GLOBAL_STYLESHEET_PATH = path.resolve(__dirname, '../../../../app/globals.css')
const GAMES_STYLESHEET_IMPORT = "@import '../components/Terminal/games/terminal-games.css';"
const SCREEN_STYLESHEET_IMPORT = "@import '../components/Terminal/terminal-screen.css';"
const SCREEN_COLOUR = 'hsl(var(--background))'
const ARROW_COLOUR = 'hsl(var(--arrow))'
const SIDES = ['top', 'right', 'bottom', 'left'] as const
const BOARD_ROW_HEIGHT = 'round(1.35em, 1px)'
// Decision 2's table: each kind, and the property and token it is drawn in. The walker's head is the
// maze's own, in the foreground colour as page 2 drew it. The stack's four shades are its bricks'
// tokens by number (decision 4), and `next` is in the arrows' colour, Zack's pick of 2026-12-10.
const KIND_STYLES = [
  { kind: 'wall', property: 'background-color', value: 'hsl(var(--arrow))' },
  { kind: 'mark', property: 'color', value: 'hsl(var(--arrow))' },
  { kind: 'way-out', property: 'background-color', value: 'hsl(var(--primary))' },
  { kind: 'player', property: 'background-color', value: 'hsl(var(--foreground))' },
  { kind: 'empty', property: 'background-color', value: SCREEN_COLOUR },
  { kind: 'walker-head', property: 'background-color', value: 'hsl(var(--foreground))' },
  { kind: 'shade-0', property: 'background-color', value: 'hsl(var(--arrow))' },
  { kind: 'shade-1', property: 'background-color', value: 'hsl(var(--primary))' },
  { kind: 'shade-2', property: 'background-color', value: 'hsl(var(--foreground))' },
  { kind: 'shade-3', property: 'background-color', value: 'hsl(var(--muted-foreground))' },
  { kind: 'next', property: 'color', value: 'hsl(var(--arrow))' },
] as const
const SHADE_KINDS = ['shade-0', 'shade-1', 'shade-2', 'shade-3'] as const
const WELL_EDGE_SIDES = ['left', 'right', 'bottom'] as const
// A brick's line on each side, in the order a box-shadow lists top, right, bottom and left.
const BRICK_SIDE_INSETS = [
  'inset 0 1px 0 0',
  'inset -1px 0 0 0',
  'inset 0 -1px 0 0',
  'inset 1px 0 0 0',
]

function countOf(text: string, part: string): number {
  return text.split(part).length - 1
}

function drawn(squares: readonly (readonly BoardSquare[])[]): HTMLElement {
  const board = document.createElement('div')
  drawBoard(board, squares)
  return board
}

function squareAt(board: HTMLElement, row: number, column: number): HTMLElement {
  return board.children[row].children[column] as HTMLElement
}

function edgesAt(board: HTMLElement, row: number, column: number): string[] {
  return Array.from(squareAt(board, row, column).classList).filter((name) =>
    name.startsWith(EDGE_CLASS_PREFIX),
  )
}

describe('drawBoard', () => {
  it('draws one row element per row and one square element per square, each with its kind', () => {
    const board = drawn([
      [{ kind: 'wall' }, { kind: 'empty' }],
      [{ kind: 'mark' }, { kind: 'player' }],
    ])

    expect(board.children).toHaveLength(2)
    Array.from(board.children).forEach((row) => {
      expect(row.tagName).toBe('DIV')
      expect(row.className).toBe('terminal-game-row')
      expect(row.children).toHaveLength(2)
    })
    expect(squareAt(board, 0, 0).tagName).toBe('SPAN')
    expect(squareAt(board, 0, 0).classList).toContain('terminal-game-wall')
    expect(squareAt(board, 0, 1).classList).toContain('terminal-game-empty')
    expect(squareAt(board, 1, 0).classList).toContain('terminal-game-mark')
    expect(squareAt(board, 1, 1).classList).toContain('terminal-game-player')
  })

  it('replaces whatever the board held', () => {
    const board = drawn([[{ kind: 'wall' }, { kind: 'wall' }]])
    drawBoard(board, [[{ kind: 'empty' }]])

    expect(board.children).toHaveLength(1)
    expect(board.children[0].children).toHaveLength(1)
    expect(squareAt(board, 0, 0).classList).toContain('terminal-game-empty')
  })

  it('gives a square with no text or an empty text two spaces, and pads a one-character text', () => {
    const board = drawn([
      [{ kind: 'empty' }, { kind: 'empty', text: '' }, { kind: 'player', text: '@' }],
    ])

    expect(squareAt(board, 0, 0).textContent).toBe('  ')
    expect(squareAt(board, 0, 1).textContent).toBe('  ')
    expect(squareAt(board, 0, 2).textContent).toBe('@ ')
  })

  it('shows a longer text as it is given', () => {
    expect(squareAt(drawn([[{ kind: 'mark', text: '··' }]]), 0, 0).textContent).toBe('··')
  })

  it('shows a text that is markup as literal text', () => {
    const board = drawn([[{ kind: 'mark', text: '<b>x</b>' }]])

    expect(squareAt(board, 0, 0).textContent).toBe('<b>x</b>')
    expect(squareAt(board, 0, 0).children).toHaveLength(0)
  })

  it('hides nothing from screen readers itself', () => {
    const board = drawn([[{ kind: 'wall' }, { kind: 'player', text: '@' }]])

    expect(board.querySelectorAll('[aria-hidden]')).toHaveLength(0)
    expect(board.hasAttribute('aria-hidden')).toBe(false)
  })

  it('lists the lit kinds as wall, way-out, player and walker-head', () => {
    expect(LIT_KINDS).toEqual(['wall', 'way-out', 'player', 'walker-head'])
  })

  it('draws the line between a walker-head and a wall, and between it and its way-out trail', () => {
    const board = drawn([[{ kind: 'way-out' }, { kind: 'walker-head' }, { kind: 'wall' }]])

    expect(edgesAt(board, 0, 0)).toEqual(['terminal-game-edge-right'])
    expect(edgesAt(board, 0, 1)).toEqual(['terminal-game-edge-right', 'terminal-game-edge-left'])
    expect(edgesAt(board, 0, 2)).toEqual(['terminal-game-edge-left'])
  })

  it('draws the line on the shared side of a player beside a wall, on both', () => {
    const board = drawn([[{ kind: 'player' }, { kind: 'wall' }]])

    expect(edgesAt(board, 0, 0)).toEqual(['terminal-game-edge-right'])
    expect(edgesAt(board, 0, 1)).toEqual(['terminal-game-edge-left'])
  })

  it('draws the line on the shared side of a way-out under a player, on both', () => {
    const board = drawn([[{ kind: 'player' }], [{ kind: 'way-out' }]])

    expect(edgesAt(board, 0, 0)).toEqual(['terminal-game-edge-bottom'])
    expect(edgesAt(board, 1, 0)).toEqual(['terminal-game-edge-top'])
  })

  it('draws the line on every side a lit square shares with lit squares of other kinds', () => {
    const board = drawn([
      [{ kind: 'empty' }, { kind: 'wall' }, { kind: 'empty' }],
      [{ kind: 'way-out' }, { kind: 'player' }, { kind: 'wall' }],
      [{ kind: 'empty' }, { kind: 'way-out' }, { kind: 'empty' }],
    ])

    expect(edgesAt(board, 1, 1)).toEqual([
      'terminal-game-edge-top',
      'terminal-game-edge-right',
      'terminal-game-edge-bottom',
      'terminal-game-edge-left',
    ])
  })

  it('draws no line between two walls side by side or row over row', () => {
    const board = drawn([
      [{ kind: 'wall' }, { kind: 'wall' }],
      [{ kind: 'wall' }, { kind: 'empty' }],
    ])

    expect(edgesAt(board, 0, 0)).toEqual([])
    expect(edgesAt(board, 0, 1)).toEqual([])
    expect(edgesAt(board, 1, 0)).toEqual([])
  })

  it('draws no line where a lit square meets an empty or a mark square, or the edge', () => {
    const board = drawn([
      [{ kind: 'player' }, { kind: 'empty' }],
      [{ kind: 'mark', text: '··' }, { kind: 'wall' }],
    ])

    expect(edgesAt(board, 0, 0)).toEqual([])
    expect(edgesAt(board, 1, 1)).toEqual([])
    expect(edgesAt(board, 0, 1)).toEqual([])
    expect(edgesAt(board, 1, 0)).toEqual([])
  })
})

describe('terminal-games.css', () => {
  it.each(KIND_STYLES)('draws a $kind square in its token', ({ kind, property, value }) => {
    expect(declarationsFor(`.terminal-game-${kind}`).get(property)).toBe(value)
  })

  it('makes a board row a whole number of pixels high that keeps its spaces', () => {
    const row = declarationsFor('.terminal-game-row')

    expect(row.get('white-space')).toBe('pre')
    expect(row.get('height')).toBe(BOARD_ROW_HEIGHT)
    expect(row.get('line-height')).toBe(BOARD_ROW_HEIGHT)
  })

  it("makes every square an inline block the row's height, from its top", () => {
    const square = declarationsFor('.terminal-game-row > span')

    expect(square.get('display')).toBe('inline-block')
    expect(square.get('height')).toBe('100%')
    expect(square.get('vertical-align')).toBe('top')
  })

  it.each(LIT_KINDS)('sets the text of a %s square in the screen colour', (kind) => {
    expect(declarationsFor(`.terminal-game-${kind}`).get('color')).toBe(SCREEN_COLOUR)
  })

  it.each(LIT_KINDS)(
    'draws each side of a %s square whose edge class is set in the screen colour',
    (kind) => {
      const shadow = declarationsFor(`.terminal-game-${kind}`).get('box-shadow') ?? ''

      expect(countOf(shadow, 'inset')).toBe(SIDES.length)
      expect(countOf(shadow, SCREEN_COLOUR)).toBe(SIDES.length)
      SIDES.forEach((side) => {
        expect(shadow).toContain(`var(--terminal-game-edge-${side}, 0px)`)
      })
    },
  )

  it.each(SIDES)('sets the %s side to 1px with its edge class', (side) => {
    expect(declarationsFor(`.terminal-game-edge-${side}`).get(`--terminal-game-edge-${side}`)).toBe(
      '1px',
    )
  })

  it.each(SHADE_KINDS)(
    'draws a %s brick with a 1px line in the screen colour on all four sides, from its own rule',
    (kind) => {
      const shadow = declarationsFor(`.terminal-game-${kind}`).get('box-shadow') ?? ''

      expect(shadow).toBe(BRICK_SIDE_INSETS.map((inset) => `${inset} ${SCREEN_COLOUR}`).join(', '))
      expect(LIT_KINDS).not.toContain(kind)
    },
  )

  it("draws the well's edge in the arrows' colour on each side its classes name, over the square", () => {
    const edge = declarationsFor('.terminal-game-well-edge::after')
    const shadow = edge.get('box-shadow') ?? ''

    expect(declarationsFor('.terminal-game-well-edge').get('position')).toBe('relative')
    expect(edge.get('position')).toBe('absolute')
    expect(edge.get('inset')).toBe('0')
    expect(edge.get('content')).toBe("''")
    expect(countOf(shadow, ARROW_COLOUR)).toBe(WELL_EDGE_SIDES.length)
    WELL_EDGE_SIDES.forEach((side) => {
      expect(shadow).toContain(`var(--terminal-game-well-edge-${side}, 0px)`)
      expect(
        declarationsFor(`.terminal-game-well-edge-${side}`).get(
          `--terminal-game-well-edge-${side}`,
        ),
      ).toBe('1px')
    })
  })

  it('is imported by the global stylesheet, after the terminal screen', () => {
    const globalStylesheet = readFileSync(GLOBAL_STYLESHEET_PATH, 'utf8')

    expect(globalStylesheet).toContain(GAMES_STYLESHEET_IMPORT)
    expect(globalStylesheet.indexOf(GAMES_STYLESHEET_IMPORT)).toBeGreaterThan(
      globalStylesheet.indexOf(SCREEN_STYLESHEET_IMPORT),
    )
  })
})
