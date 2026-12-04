import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PROMPT_CLEARANCE_PIXELS } from '@/components/Terminal/constants'
import { TerminalEngine } from '@/components/Terminal/engine/TerminalEngine'
import { TerminalLayout } from '@/components/Terminal/engine/TerminalLayout'
import type { TerminalElements } from '@/components/Terminal/engine/TerminalLayout'

/** A 1280 by 800 window at normal text, with the output's type set to 18 pixels. */
const ROOT_WIDTH = 1280
const SCROLLER_HEIGHT = 760
const FOOTER_HEIGHT = 28
const OUTPUT_WIDTH = 832
const OUTPUT_SIDE_PADDING = 32
const OUTPUT_TEXT_SIZE = 18
const CHARACTER_WIDTH = 8.4
const PROMPT_LINE_HEIGHT = 21
const PROMPT_PADDING_BLOCK = 8
const PROMPT_BORDER_TOP = 1
/** The prompt keeps one row: the longest command fits in 1216 / 8.4 = 144 characters. */
const PROMPT_RESERVE = PROMPT_LINE_HEIGHT + 2 * PROMPT_PADDING_BLOCK + PROMPT_BORDER_TOP
const USABLE_HEIGHT = SCROLLER_HEIGHT - FOOTER_HEIGHT - PROMPT_RESERVE - PROMPT_CLEARANCE_PIXELS
/** 18 pixel type times 1.35, to a whole pixel. */
const BOARD_ROW_PIXELS = 24

function makeElements(): TerminalElements {
  const make = (tag: string, className: string) => {
    const element = document.createElement(tag)
    element.className = className
    return element
  }
  const root = make('div', 'terminal')
  const stage = make('div', 'terminal-stage')
  const scene = make('section', 'terminal-scene')
  scene.dataset.scene = 'hero'
  scene.append(make('div', 'terminal-output'))
  stage.append(scene)
  const scroller = make('main', 'terminal-scroller')
  const track = make('div', 'terminal-track')
  scroller.append(stage, track)
  const prompt = make('div', 'terminal-prompt')
  prompt.style.lineHeight = `${PROMPT_LINE_HEIGHT}px`
  prompt.style.paddingTop = `${PROMPT_PADDING_BLOCK}px`
  prompt.style.paddingBottom = `${PROMPT_PADDING_BLOCK}px`
  prompt.style.paddingLeft = `${OUTPUT_SIDE_PADDING}px`
  prompt.style.paddingRight = `${OUTPUT_SIDE_PADDING}px`
  prompt.style.borderTopWidth = `${PROMPT_BORDER_TOP}px`
  prompt.style.borderTopStyle = 'solid'
  const typed = document.createElement('span')
  prompt.append(typed)
  const footer = make('footer', 'terminal-footer')
  root.append(scroller, prompt, footer)
  document.body.append(root)
  return { footer, prompt, root, scroller, stage, track, typed }
}

describe('the room a game has', () => {
  let elements: TerminalElements
  /** Every element whose size or style was read, to show none of them is inside a scene. */
  let read: HTMLElement[]
  /** What the output-shaped probe looked like each time its width was read. */
  let probes: { parent: HTMLElement | null; position: string; visibility: string }[]

  beforeEach(() => {
    document.body.replaceChildren()
    const style = document.createElement('style')
    style.textContent = `.terminal-output { padding-left: ${OUTPUT_SIDE_PADDING}px; padding-right: ${OUTPUT_SIDE_PADDING}px; font-size: ${OUTPUT_TEXT_SIZE}px; }`
    document.head.replaceChildren(style)
    elements = makeElements()
    read = []
    probes = []

    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      read.push(this)
      if (this === elements.root) {
        return ROOT_WIDTH
      }
      if (this.classList.contains('terminal-output')) {
        probes.push({
          parent: this.parentElement,
          position: this.style.position,
          visibility: this.style.visibility,
        })
        return OUTPUT_WIDTH
      }
      return 0
    })
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      read.push(this)
      return this === elements.scroller ? SCROLLER_HEIGHT : 0
    })
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      read.push(this)
      return this === elements.footer ? FOOTER_HEIGHT : 0
    })
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this instanceof HTMLElement) {
        read.push(this)
      }
      const width = this.textContent === '0' ? CHARACTER_WIDTH : 0
      return { bottom: 0, height: 0, left: 0, right: width, top: 0, width, x: 0, y: 0 } as DOMRect
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const makeLayout = () => new TerminalLayout(elements, [], { withFullPath: 60, withShortPath: 40 })

  it('reads the height the output may use live, by the sum measure() makes', () => {
    const layout = makeLayout()
    layout.usableHeight = 5

    expect(layout.readUsableHeight()).toBe(USABLE_HEIGHT)
  })

  it("counts the output's characters across, and whole board rows of its type down", () => {
    const layout = makeLayout()
    layout.usableHeight = 5

    expect(layout.measureGameRoom()).toEqual({
      columns: Math.floor((OUTPUT_WIDTH - 2 * OUTPUT_SIDE_PADDING) / CHARACTER_WIDTH),
      rows: Math.floor(USABLE_HEIGHT / BOARD_ROW_PIXELS),
    })
  })

  it('measures with a hidden probe on the stage, never with an element inside a scene', () => {
    const layout = makeLayout()

    layout.measureGameRoom()

    expect(probes).toEqual([{ parent: elements.stage, position: 'absolute', visibility: 'hidden' }])
    expect(read.filter((element) => element.closest('[data-scene]'))).toEqual([])
    expect(elements.stage.querySelectorAll('.terminal-output')).toHaveLength(1)
    expect(elements.stage.children).toHaveLength(1)
  })

  it("is what the engine's shell host answers, asked each time", () => {
    const measured = vi
      .spyOn(TerminalLayout.prototype, 'measureGameRoom')
      .mockReturnValueOnce({ columns: 41, rows: 17 })
      .mockReturnValueOnce({ columns: 30, rows: 12 })
    const engine = new TerminalEngine({
      elements,
      gitLog: [],
      onLocationChange: () => undefined,
      openResumeWindow: () => undefined,
      requestPlainView: () => undefined,
      startSectionId: 'hero',
    })
    const host = engine['shellHost']()

    expect(host.gameRoom()).toEqual({ columns: 41, rows: 17 })
    expect(host.gameRoom()).toEqual({ columns: 30, rows: 12 })
    expect(measured).toHaveBeenCalledTimes(2)
  })
})
