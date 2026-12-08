import type { TerminalElements } from './TerminalLayout'

/** Hidden this way, a section can still be found by find in page, which ends the game. */
const SET_ASIDE_HIDDEN = 'until-found'
/** The engine's class on the element the game draws in; the frame adds its own. */
const PLACE_CLASS = 'terminal-game-place'
const KEY_BAR_CLASS = 'terminal-game-key-bar'

/** What a game took, so all of it comes back as it stood. */
type TakenScreen = {
  keyBar: HTMLElement
  place: HTMLElement
  scene: HTMLElement
  scrollTop: number
}

type GameStageOptions = {
  elements: TerminalElements
  /** The key bar sits outside the scroller, so a click on it is wired as the prompt's is. */
  onKeyBarClick: (event: MouseEvent) => void
}

/**
 * The output set aside for a game and brought back: the section on screen is hidden until found,
 * as a section off screen is, never `display: none`; the game draws in an element of its own on
 * the stage, as tall as the output; and its key bar takes the prompt row's place in the dock as
 * ordinary text, outside the prompt's `aria-hidden`. While a game is up the root carries
 * `data-game`, which stops the scroller scrolling and hides the prompt, keeping its box.
 */
export class GameStage {
  private readonly elements: TerminalElements
  private readonly onKeyBarClick: (event: MouseEvent) => void
  private taken: TakenScreen | null = null

  constructor({ elements, onKeyBarClick }: GameStageOptions) {
    this.elements = elements
    this.onKeyBarClick = onKeyBarClick
  }

  /** True from `take` until `giveBack`. */
  get isTaken(): boolean {
    return this.taken !== null
  }

  /** Sets the scene aside and returns the element the game draws in, `outputHeight` tall. */
  take(name: string, scene: HTMLElement, outputHeight: number): HTMLElement {
    const { prompt, root, scroller, stage } = this.elements
    const scrollTop = scroller.scrollTop
    scene.setAttribute('hidden', SET_ASIDE_HIDDEN)
    const place = document.createElement('div')
    place.className = PLACE_CLASS
    place.style.height = `${outputHeight}px`
    stage.append(place)
    const keyBar = document.createElement('div')
    keyBar.className = KEY_BAR_CLASS
    keyBar.addEventListener('click', this.onKeyBarClick)
    prompt.before(keyBar)
    root.dataset.game = name
    this.taken = { keyBar, place, scene, scrollTop }
    return place
  }

  /** Keeps the game's element as tall as the output, which a resize changes. */
  fitToOutput(outputHeight: number): void {
    if (this.taken) {
      this.taken.place.style.height = `${outputHeight}px`
    }
  }

  /** One line for each row, written as text, with nothing announced. */
  showKeyBar(rows: readonly string[]): void {
    this.taken?.keyBar.replaceChildren(
      ...rows.map((row) => {
        const line = document.createElement('div')
        line.textContent = row
        return line
      }),
    )
  }

  /**
   * Takes the game's element and the key bar away and the scene's `hidden` off, and answers the
   * scroll position the screen had when the game took it.
   */
  giveBack(): number {
    const taken = this.taken
    if (!taken) {
      throw new Error('No game has the screen to give back')
    }
    this.taken = null
    taken.place.remove()
    taken.keyBar.remove()
    taken.scene.removeAttribute('hidden')
    delete this.elements.root.dataset.game
    return taken.scrollTop
  }
}
