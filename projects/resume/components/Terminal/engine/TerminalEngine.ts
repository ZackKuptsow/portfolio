import { terminalEasterEggs } from '@/data/terminalEasterEggs'

import {
  buildCommand,
  initialCwd,
  measureLongestPromptLine,
  shortenPromptPath,
} from '../buildCommand'
import { buildSections, buildSteps } from '../buildSections'
import {
  DRAWER_CLOSE_MILLISECONDS,
  EXIT_COMMAND,
  INITIAL_PATH,
  PROMPT_SEPARATOR,
  SCROLL_NOISE_PIXELS,
  SCROLL_UP_AT_TOP_TO_EXIT_BY_TOUCH_PIXELS,
  SCROLL_UP_AT_TOP_TO_EXIT_PIXELS,
  SCROLL_WHILE_RUNNING_TO_FAST_FORWARD_BY_TOUCH_PIXELS,
  SCROLL_WHILE_RUNNING_TO_FAST_FORWARD_PIXELS,
} from '../constants'
import { printAppendedOutput, showAppendedOutput } from './appendedOutput'
import { CommandClock } from './commandClock'
import { GameStage } from './gameStage'
import { playDownload } from './playDownload'
import { promptHintAt } from './promptHint'
import { ScrollDriver } from './ScrollDriver'
import { findStepAt } from './scrollMap'
import { streamOutput } from './streamOutput'
import { TerminalLayout } from './TerminalLayout'
import { typeCommand } from './typeCommand'
import { wireTerminalInput } from './wireTerminalInput'
import { GameFrame } from '../games/GameFrame'
import { createTerminalGames } from '../games/terminalGames'
import { buildFileSystem } from '../shell/fakeFileSystem'
import { SESSION_OUTPUT_ATTRIBUTE } from '../shell/SessionOutput'
import { Shell } from '../shell/Shell'

import type { CommandRoute, TerminalCommand } from '../buildCommand'
import type { GameHost, GameRequest } from '../games/types'
import type { ShellHost } from '../shell/Shell'
import type { SectionId, TerminalSection, TerminalStep } from '../types'
import type { AppendedOutputView } from './appendedOutput'
import type { ScrollDirection } from './ScrollDriver'
import type { TerminalElements } from './TerminalLayout'

/** What the rest of the page shows from the engine: the folder and the section on screen. */
export type TerminalLocation = {
  cwd: string
  sectionId: SectionId
}

export type TerminalEngineOptions = {
  elements: TerminalElements
  /** The repository's last commits, read at build, which a typed `git log` prints. */
  gitLog: readonly string[]
  onLocationChange: (location: TerminalLocation) => void
  openResumeWindow: () => void
  /** Find in page matched a section the terminal hides. The plain flow can show it. */
  requestPlainView: () => void
  startSectionId: SectionId
}

/** Keys that jump instead of scrolling, which would race every command they pass. */
const JUMP_KEY_SECTION: Partial<Record<string, SectionId>> = { End: 'projects', Home: 'hero' }
const KEYS_THAT_SCROLL_UP = new Set(['ArrowUp', 'PageUp'])
const KEYS_THAT_SCROLL = new Set([...KEYS_THAT_SCROLL_UP, ' ', 'ArrowDown', 'PageDown'])
/** A click on one of these is the control's; a click anywhere else puts the keyboard back on the prompt. */
const INTERACTIVE_SELECTOR = 'a, button, dialog, input, select, textarea, [tabindex]'
/** What sits on the scroll track, so a control in it can be brought clear of the prompt. */
const REVEALED_ON_FOCUS_SELECTOR = `[data-block], [${SESSION_OUTPUT_ATTRIBUTE}]`

/**
 * The terminal, on top of the plain flow in the server's HTML: one stationary screen that the
 * scroll drives. Reading is 1:1. Scrolling past the end of a section types a command on its own
 * time, then the screen clears and the output prints top down in whole rows.
 *
 * It holds no text of its own: it moves, clips and hides the sections React rendered, so every
 * word stays in the HTML for search, screen readers and find in page. There are two exceptions.
 * The typed shell's container (`shell/`) holds copies of the page's own markup and the lines of a
 * closed table, for a visitor who types at the prompt. The other is a game's words (`games/`),
 * which the script writes while a game is up and no HTML holds: the engine hosts the game frame,
 * sets the output aside for it and gives the screen back as it stood. Checks read the engine
 * through the DOM: `data-busy`, `data-current-step`, `data-game`, `data-prompt-hint`,
 * `data-step-start` and `data-step-end` on the root.
 */
export class TerminalEngine {
  private readonly abortController = new AbortController()
  private readonly clock = new CommandClock()
  private readonly elements: TerminalElements
  private readonly frame: GameFrame
  private readonly gameStage: GameStage
  private readonly layout: TerminalLayout
  private readonly options: TerminalEngineOptions
  private readonly scroll: ScrollDriver
  private readonly sections: readonly TerminalSection[]
  private readonly shell: Shell
  private readonly steps: readonly TerminalStep[]

  private currentStepIndex: number
  private cwd = INITIAL_PATH
  private exitPull = 0
  /** The name of the game being started, for the root's `data-game` once it takes the screen. */
  private gameStarting = ''
  private hasMovedOn = false
  private isBusy = false
  private isDestroyed = false
  /** The terminal's menu is open: the game is paused and takes no key. */
  private isMenuOpen = false
  private isPlain = false
  private needsRemeasure = false
  private pendingLine: string | null = null
  private pendingNavigation: { sectionId: SectionId; stepIndex?: number } | null = null
  private stopInput: () => void = () => undefined

  constructor(options: TerminalEngineOptions) {
    this.options = options
    this.elements = options.elements
    this.sections = buildSections()
    this.steps = buildSteps(this.sections)
    this.layout = new TerminalLayout(options.elements, this.steps, {
      withFullPath: measureLongestPromptLine(this.sections, this.steps, (path) => path),
      withShortPath: measureLongestPromptLine(this.sections, this.steps, shortenPromptPath),
    })
    this.currentStepIndex = this.firstStepOf(options.startSectionId)
    this.cwd = initialCwd(this.sectionOf(this.currentStepIndex))
    this.scroll = new ScrollDriver({
      isActive: () => !this.isPlain && !this.frame.isUp,
      isBusy: () => this.isBusy,
      onDraw: () => this.draw(),
      onFastForward: () => this.clock.fastForward(),
      onJump: (reached, scrollTop) => this.jumpTo(reached, scrollTop),
      onMoveDown: () => this.moveDownOneStep(),
      onMoveUp: () => this.moveUpOneSection(),
      onPullForgotten: () => {
        this.exitPull = 0
      },
      readCurrentStep: () => this.currentStepIndex,
      readMappedSteps: () => this.layout.mappedSteps,
      scroller: options.elements.scroller,
    })
    // One list per engine, shared by the shell and the frame, so no two engines share a game.
    const games = createTerminalGames()
    this.gameStage = new GameStage({ elements: options.elements, onKeyBarClick: this.handleClick })
    this.frame = new GameFrame({ games, host: this.gameHost() })
    this.shell = new Shell({
      context: {
        eggs: terminalEasterEggs,
        games,
        gitLog: options.gitLog,
        root: buildFileSystem(this.sections, terminalEasterEggs, games),
      },
      elements: { scroller: options.elements.scroller, typed: options.elements.typed },
      host: this.shellHost(),
    })
  }

  /** What the game frame may ask of the engine: the screen, the room and the clock. */
  private gameHost(): GameHost {
    return {
      clock: this.clock,
      gameRoom: () => this.layout.measureGameRoom(),
      giveScreenBack: () => this.giveScreenBack(),
      keyBarRoom: () => this.layout.keyBarRoom(),
      runBusy: this.runBusy,
      showKeyBar: (rows) => this.gameStage.showKeyBar(rows),
      takeScreen: () =>
        this.gameStage.take(
          this.gameStarting,
          this.layout.sceneOf(this.currentStepIndex),
          this.layout.readUsableHeight(),
        ),
    }
  }

  /** What the typed shell may ask of the engine, which stays the owner of the screen and the clock. */
  private shellHost(): ShellHost {
    return {
      bottomInScene: (element) =>
        element.getBoundingClientRect().bottom -
        this.layout.sceneOf(this.currentStepIndex).getBoundingClientRect().top,
      clock: this.clock,
      currentBlock: () => this.layout.blockOf(this.currentStepIndex),
      cwd: () => this.cwd,
      followOutput: () => showAppendedOutput(this.appendedOutputView()),
      gameRoom: () => this.layout.measureGameRoom(),
      isBusy: () => this.isBusy,
      landOnHero: (done) => {
        this.cwd = INITIAL_PATH
        this.land(0, 'down', done)
      },
      measureColumns: (element) => this.layout.measureColumns(element, element.clientWidth),
      openResumeWindow: () => this.options.openResumeWindow(),
      printAppended: (fromSceneHeight, done) =>
        printAppendedOutput(this.appendedOutputView(), fromSceneHeight, done),
      promptLineCapacity: () =>
        this.layout.promptLineCapacity(this.cwd.length + PROMPT_SEPARATOR.length),
      requestPlainView: () => this.options.requestPlainView(),
      runBusy: this.runBusy,
      setCwd: (cwd) => {
        this.cwd = cwd
        this.announceLocation()
      },
      startGame: this.startGame,
      usableHeight: () => this.layout.usableHeight,
    }
  }

  private runBusy = (work: (done: () => void) => void): void => {
    this.clock.reset()
    this.markBusy()
    work(this.finishCommand)
  }

  /**
   * A typed game line has finished. A section chosen from the menu during its echo has started its
   * own command by now, and wins: no game starts.
   */
  private startGame = (request: GameRequest): void => {
    if (this.isBusy || this.isPlain) {
      return
    }
    this.gameStarting = request.name
    this.frame.start(request)
  }

  /** The game has quit: the output, its scroll position and the prompt come back as they stood. */
  private giveScreenBack(): void {
    this.scroll.setScroll(this.gameStage.giveBack())
    this.draw()
    if (this.needsRemeasure) {
      this.needsRemeasure = false
      this.remeasure()
    }
  }

  private appendedOutputView(): AppendedOutputView {
    return {
      clock: this.clock,
      draw: () => this.draw(),
      layout: this.layout,
      publishStep: () => this.publishStep(),
      scroll: this.scroll,
      stepIndex: this.currentStepIndex,
    }
  }

  /** Takes over from the plain flow. Nothing here runs unless the page opted in before painting. */
  start(): void {
    this.layout.applyTerminalFlow()
    this.showCurrentStep()
    this.stopInput = wireTerminalInput({
      elements: this.elements,
      handlers: {
        onClick: this.handleClick,
        onFindInPage: this.options.requestPlainView,
        onFocusIn: this.revealFocused,
        onKeyDown: this.handleKeyDown,
        onOutputWrapped: () => this.remeasure(),
        onResize: this.handleResize,
        onScroll: this.scroll.schedule,
        onScrollerBlur: () => this.frame.pause(),
        onScrollerFocus: () => {
          if (!this.isMenuOpen) {
            this.frame.resume()
          }
        },
        onTouchPull: (pulled) => {
          if (this.frame.isUp) {
            return
          }
          this.scroll.noteSwipe(
            Math.abs(pulled),
            SCROLL_WHILE_RUNNING_TO_FAST_FORWARD_BY_TOUCH_PIXELS,
          )
          this.countUpwardAtTop(pulled, SCROLL_UP_AT_TOP_TO_EXIT_BY_TOUCH_PIXELS)
        },
        onWheelUp: (amount) => {
          if (this.frame.isUp) {
            return
          }
          this.noteWheelTurned()
          this.scroll.noteSwipe(Math.abs(amount), SCROLL_WHILE_RUNNING_TO_FAST_FORWARD_PIXELS)
          this.countUpwardAtTop(amount, SCROLL_UP_AT_TOP_TO_EXIT_PIXELS)
        },
      },
      signal: this.abortController.signal,
    })
    this.elements.scroller.focus({ preventScroll: true })
    this.announceLocation()
    // A font that arrives late moves every line.
    void document.fonts.ready.then(() => {
      if (!this.isDestroyed) {
        this.remeasure()
      }
    })
  }

  destroy(): void {
    // A game that is up quits first, so none of its own time outlives the engine.
    this.frame.quit()
    this.isDestroyed = true
    this.abortController.abort()
    this.clock.reset()
    this.scroll.stop()
    this.stopInput()
  }

  /**
   * The terminal's menu opened or closed. Open, it has the keyboard, so a game is paused and takes
   * no key, and the menu's own Escape only closes it. Closed, the game goes on only where the
   * scroller has the keyboard back.
   */
  setMenuOpen(isOpen: boolean): void {
    this.isMenuOpen = isOpen
    if (isOpen) {
      this.frame.pause()
    } else if (document.activeElement === this.elements.scroller) {
      this.frame.resume()
    }
  }

  /** Types a section's command and goes there, as the menu, a footer link or End and Home do. */
  navigate(
    sectionId: SectionId,
    options: { afterDrawerCloses?: boolean; stepIndex?: number } = {},
  ): void {
    if (this.isPlain) {
      return
    }
    this.frame.quit()
    if (this.isBusy) {
      // Finish what is running at once, then go.
      this.pendingNavigation = { sectionId, stepIndex: options.stepIndex }
      this.clock.fastForward()
      return
    }
    const target = options.stepIndex ?? this.firstStepOf(sectionId)
    const typeIt = () => {
      const { command, cwd } = this.commandFor(target, 'menu')
      this.runCommand(command, cwd, (done) => this.land(target, 'down', done))
    }
    if (options.afterDrawerCloses) {
      // Busy from now on, so a flick while the drawer closes cannot start a command of its own.
      this.clock.reset()
      this.markBusy()
      this.clock.after(DRAWER_CLOSE_MILLISECONDS, typeIt)
    } else {
      typeIt()
    }
  }

  /** Types a line at the prompt and runs it as if the visitor had, after the drawer closes. */
  typeAtPrompt(line: string): void {
    if (this.isPlain) {
      return
    }
    this.frame.quit()
    if (this.isBusy) {
      // Finish what is running at once, then type it.
      this.pendingLine = line
      this.clock.fastForward()
      return
    }
    const { typed } = this.elements
    this.clock.reset()
    this.markBusy()
    this.clock.after(DRAWER_CLOSE_MILLISECONDS, () =>
      typeCommand({
        clock: this.clock,
        command: line,
        element: typed,
        onEntered: () => this.shell.runLine(line),
      }),
    )
  }

  /** Switches between the terminal and the plain flow, keeping the reader on the same section. */
  setPlain(isPlain: boolean): void {
    if (isPlain === this.isPlain) {
      return
    }
    // The output comes back as it was before the plain flow, or find in page, takes over.
    this.frame.quit()
    this.isPlain = isPlain
    this.clock.reset()
    this.isBusy = false
    this.pendingNavigation = null
    delete this.elements.root.dataset.busy
    this.shell.remove()
    this.elements.typed.textContent = ''
    if (isPlain) {
      this.layout.applyPlainFlow()
      this.layout.sceneOf(this.currentStepIndex).scrollIntoView()
      return
    }
    this.layout.applyTerminalFlow()
    this.showCurrentStep()
    this.elements.scroller.focus({ preventScroll: true })
  }

  /** The window closed, by any route. Whichever route opened it, Projects loads under it. */
  handleResumeWindowClosed(): void {
    if (this.isPlain || this.steps[this.currentStepIndex].sectionId !== 'resume') {
      return
    }
    this.elements.scroller.focus({ preventScroll: true })
    const target = this.firstStepOf('projects')
    const { command, cwd } = this.commandFor(target, 'down')
    this.runCommand(command, cwd, (done) => this.land(target, 'down', done))
  }

  private firstStepOf(sectionId: SectionId): number {
    return this.steps.findIndex((step) => step.sectionId === sectionId)
  }

  private sectionOf(stepIndex: number): TerminalSection {
    const { sectionId } = this.steps[stepIndex]
    return this.sections.find((section) => section.id === sectionId) as TerminalSection
  }

  private commandFor(stepIndex: number, route: CommandRoute): TerminalCommand {
    return buildCommand({
      cwd: this.cwd,
      route,
      section: this.sectionOf(stepIndex),
      step: this.steps[stepIndex],
    })
  }

  private announceLocation(): void {
    this.options.onLocationChange({
      cwd: this.cwd,
      sectionId: this.steps[this.currentStepIndex].sectionId,
    })
    this.publishStep()
  }

  /** The checks walk every scroll position of a step, so they need to know where it runs. */
  private publishStep(): void {
    const { dataset } = this.elements.root
    const mapped = this.layout.mappedSteps[this.currentStepIndex]
    dataset.currentStep = String(this.currentStepIndex)
    dataset.sectionStart = String(mapped.sectionStart)
    dataset.stepStart = String(mapped.start)
    dataset.stepEnd = String(mapped.end)
  }

  private showCurrentStep(): void {
    this.layout.measure()
    this.layout.showStep(this.currentStepIndex)
    this.scroll.setScroll(this.layout.mappedSteps[this.currentStepIndex].start)
    this.draw()
  }

  private draw(): void {
    this.layout.draw(this.currentStepIndex, this.elements.scroller.scrollTop)
    this.publishPromptHint()
  }

  /** The stylesheet picks the hint up from here, and restarts its wait whenever it comes back. */
  private publishPromptHint(): void {
    const { scrollTop } = this.elements.scroller
    const { end, start } = this.layout.mappedSteps[this.currentStepIndex]
    // A wheel, a touch, a key or a dragged scrollbar can each do this. The code's own moves on
    // arrival land exactly on the start, so they do not read as someone scrolling.
    if (Math.abs(scrollTop - start) > SCROLL_NOISE_PIXELS) {
      this.hasMovedOn = true
    }
    const hint = promptHintAt({
      hasMovedOn: this.hasMovedOn,
      isLastStep: this.currentStepIndex === this.steps.length - 1,
      scrollTop,
      stepEnd: end,
    })
    const { dataset } = this.elements.root
    if (hint) {
      dataset.promptHint = hint
    } else {
      delete dataset.promptHint
    }
  }

  /** A wheel up at the very top moves nothing, but whoever turned it knows the page scrolls. */
  private noteWheelTurned(): void {
    this.hasMovedOn = true
    this.publishPromptHint()
  }

  private handleResize = (): void => {
    if (this.gameStage.isTaken) {
      this.gameStage.fitToOutput(this.layout.readUsableHeight())
      this.frame.handleResize()
    }
    if (this.layout.hasSizeChanged()) {
      this.remeasure()
    }
  }

  /**
   * The reader stays on the same step, at the same point in it. A running command or a game holds
   * it until it ends, since measuring takes `hidden` off every scene.
   */
  private remeasure(): void {
    if (this.isPlain) {
      return
    }
    if (this.isBusy || this.gameStage.isTaken) {
      this.needsRemeasure = true
      return
    }
    const scrollTop = this.layout.remeasureKeepingPlace(
      this.currentStepIndex,
      this.elements.scroller.scrollTop,
    )
    this.layout.showStep(this.currentStepIndex)
    this.scroll.setScroll(scrollTop)
    this.draw()
    this.publishStep()
  }

  private moveDownOneStep(): void {
    const next = this.currentStepIndex + 1
    const { command, cwd } = this.commandFor(next, 'down')
    this.runCommand(command, cwd, (done) => this.landFromScroll(next, 'down', done))
  }

  /**
   * A section's own cards are still printed, so the only command going up is past the top of it,
   * to the last card of the section above. Going up never opens the resume window, so the trip
   * passes over it.
   */
  private moveUpOneSection(): void {
    const oneBack = this.firstStepOf(this.steps[this.currentStepIndex].sectionId) - 1
    const previous = this.steps[oneBack].sectionId === 'resume' ? oneBack - 1 : oneBack
    const { command, cwd } = this.commandFor(previous, 'up')
    this.runCommand(command, cwd, (done) => this.landFromScroll(previous, 'up', done))
  }

  private jumpTo(reached: number, scrollTop: number): void {
    const isGoingUp = reached < this.currentStepIndex
    // Going up never opens the window, however far the jump.
    const target = isGoingUp && this.steps[reached].sectionId === 'resume' ? reached - 1 : reached
    const { command, cwd } = this.commandFor(target, 'down')
    this.runCommand(command, cwd, (done) => this.land(target, 'down', done, scrollTop))
  }

  private markBusy(): void {
    this.isBusy = true
    this.hasMovedOn = true
    this.scroll.noteBusyStart()
    this.elements.root.dataset.busy = 'true'
  }

  private runCommand(
    command: string,
    nextCwd: string,
    afterEnter: (done: () => void) => void,
  ): void {
    const { typed } = this.elements
    this.clock.reset()
    this.markBusy()
    this.shell.recordTourCommand(command)
    typeCommand({
      clock: this.clock,
      command,
      element: typed,
      onEntered: () => {
        typed.textContent = ''
        this.cwd = nextCwd
        afterEnter(this.finishCommand)
      },
    })
  }

  private finishCommand = (): void => {
    this.isBusy = false
    delete this.elements.root.dataset.busy
    this.shell.onCommandFinished()
    // A game's solve has ended: the game keeps the screen, so nothing is drawn or measured.
    if (this.gameStage.isTaken) {
      return
    }
    if (this.needsRemeasure) {
      this.needsRemeasure = false
      this.remeasure()
    } else {
      this.draw()
    }
    if (this.pendingNavigation) {
      const { sectionId, stepIndex } = this.pendingNavigation
      this.pendingNavigation = null
      this.navigate(sectionId, { stepIndex })
      return
    }
    if (this.pendingLine) {
      const line = this.pendingLine
      this.pendingLine = null
      this.typeAtPrompt(line)
      return
    }
    this.scroll.schedule()
  }

  /**
   * A dragged scrollbar can carry the scroll past this section while the command types. Land where
   * the scroll is, and leave it alone: setting it would cancel a smooth scroll that is still
   * running. Cards of one section share the track, so the scroll cannot be past one of them. A
   * swipe always stays on the next step, so no section is skipped, even if a browser ignored being
   * held in place. The resume is never skipped, only shortened.
   */
  private landFromScroll(target: number, way: ScrollDirection, done: () => void): void {
    const liveScrollTop = this.elements.scroller.scrollTop
    const liveTarget = findStepAt(this.layout.mappedSteps, liveScrollTop)
    const isInAnotherSection = this.steps[liveTarget].sectionId !== this.steps[target].sectionId
    const isPastTarget =
      isInAnotherSection && (way === 'down' ? liveTarget > target : liveTarget < target)
    const isResume = this.steps[target].sectionId === 'resume'
    if (isPastTarget && !isResume && !this.scroll.isGestureGoing()) {
      this.land(liveTarget, way, done, liveScrollTop)
    } else {
      this.land(target, way, done)
    }
  }

  private land(
    target: number,
    way: ScrollDirection,
    done: () => void,
    keepScrollTop?: number,
  ): void {
    // Another section, or a `clear`: whatever was typed into the old screen goes with it, and the
    // track and rows were measured with it in place, so a scroll kept from them no longer holds.
    const isNewScreen =
      this.steps[target].sectionId !== this.steps[this.currentStepIndex].sectionId ||
      this.steps[target].clearsBefore
    const didRemoveOutput = isNewScreen && this.shell.onScreenChanged()
    if (didRemoveOutput) {
      this.layout.measure()
    }
    const scrollTopToKeep = didRemoveOutput ? undefined : keepScrollTop
    this.currentStepIndex = target
    this.scroll.direction = way
    this.exitPull = 0
    this.layout.showStep(target)
    const settleScroll = () => {
      if (scrollTopToKeep === undefined) {
        const mapped = this.layout.mappedSteps[target]
        this.scroll.setScroll(way === 'down' ? mapped.start : mapped.end)
      } else {
        this.scroll.adoptScroll()
      }
    }
    settleScroll()
    this.draw()
    this.announceLocation()
    if (this.steps[target].sectionId === 'resume') {
      this.printDownload(done)
      return
    }
    this.printOutput(target, way, () => {
      settleScroll()
      done()
    })
  }

  private printDownload(done: () => void): void {
    const output = this.layout.downloadOutput()
    playDownload({
      clock: this.clock,
      columns: this.layout.measureColumns(output, output.clientWidth),
      onDone: () => {
        this.options.openResumeWindow()
        done()
      },
      output,
    })
  }

  /**
   * Output comes in bursts of whole lines, always from the top of what is on screen. Going down
   * inside a section, what is already printed stays, and printing starts at the new block.
   */
  private printOutput(target: number, way: ScrollDirection, onDone: () => void): void {
    const startsAtBlock = way === 'down' && !this.steps[target].clearsBefore
    const { finish, lineHeight, runs } = this.layout.planPrinting(target, startsAtBlock)
    streamOutput({
      clock: this.clock,
      lineHeight,
      onDone: () => {
        finish()
        onDone()
      },
      runs,
    })
  }

  /** Up from the first screen types `exit` and reprints the hero. There is no logout screen. */
  private countUpwardAtTop(amount: number, needed: number): void {
    if (this.isBusy || this.isPlain || this.scroll.isGestureSpent()) {
      return
    }
    const isAtTop = this.currentStepIndex === 0 && this.elements.scroller.scrollTop <= 0
    if (!isAtTop || amount <= 0) {
      this.exitPull = 0
      return
    }
    this.exitPull += amount
    if (this.exitPull >= needed) {
      this.exitPull = 0
      this.runCommand(EXIT_COMMAND, INITIAL_PATH, (done) => this.land(0, 'down', done))
    }
  }

  /** A click hurries a running command, and puts the keyboard back on the prompt unless it was a control's. */
  private handleClick = (event: MouseEvent): void => {
    if (this.isBusy) {
      this.clock.fastForward()
    }
    const target = event.target instanceof Element ? event.target : null
    if (!this.isPlain && !target?.closest(INTERACTIVE_SELECTOR)) {
      this.elements.scroller.focus({ preventScroll: true })
    }
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (this.isPlain) {
      return
    }
    if (this.frame.isUp) {
      this.passKeyToGame(event)
      return
    }
    // A held key repeats by itself, which is no more the reader asking to hurry than momentum is.
    if (this.isBusy && !event.repeat) {
      this.scroll.spendGesture()
      this.clock.fastForward()
    }
    // A key that lands the echo of a game's name starts the game, and is the game's like any other.
    if (this.frame.isUp) {
      this.passKeyToGame(event)
      return
    }
    // The shell takes a key once a line has text, and a printable key that starts one.
    if (this.shell.handleKey(event)) {
      return
    }
    if (KEYS_THAT_SCROLL.has(event.key)) {
      this.scroll.noteScrollKey()
    }
    if (KEYS_THAT_SCROLL_UP.has(event.key)) {
      this.countUpwardAtTop(SCROLL_UP_AT_TOP_TO_EXIT_PIXELS, SCROLL_UP_AT_TOP_TO_EXIT_PIXELS)
    }
    const jumpSection = JUMP_KEY_SECTION[event.key]
    if (!jumpSection) {
      return
    }
    // A smooth scroll to the end would race every command it passes, so these keys jump instead.
    event.preventDefault()
    this.navigate(jumpSection, {
      stepIndex: event.key === 'End' ? this.steps.length - 1 : undefined,
    })
  }

  /**
   * While a game is up a key is the game's and nothing else's: no command, scroll or jump. The arrows
   * and Space would scroll the track natively, so a key the frame took has its default prevented.
   * Tab and a key with Ctrl, Meta or Alt, which the frame leaves, stay the browser's.
   */
  private passKeyToGame(event: KeyboardEvent): void {
    if (this.isMenuOpen) {
      return
    }
    if (this.frame.handleKey(event)) {
      event.preventDefault()
    }
  }

  /** A control reached by keyboard must be on screen, not behind the prompt or above the clip. */
  private revealFocused = (target: HTMLElement): void => {
    // A block not printed yet is hidden, and cannot take focus, so this one is on the current track.
    if (this.isPlain || this.isBusy || !target.closest(REVEALED_ON_FOCUS_SELECTOR)) {
      return
    }
    const revealedAt = this.layout.scrollToReveal(
      target,
      this.currentStepIndex,
      this.elements.scroller.scrollTop,
    )
    if (revealedAt !== null) {
      this.scroll.setScroll(revealedAt)
    }
    this.draw()
  }
}
