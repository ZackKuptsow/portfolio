import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { buildSections } from '@/components/Terminal/buildSections'
import { CommandClock } from '@/components/Terminal/engine/commandClock'
import { WINDOW_TOO_SHORT } from '@/components/Terminal/games/gameWords'
import type { BoardSize, GameEntry } from '@/components/Terminal/games/types'
import { checkEasterEggs } from '@/components/Terminal/shell/checkEasterEggs'
import { buildFileSystem } from '@/components/Terminal/shell/fakeFileSystem'
import { runCommandLine } from '@/components/Terminal/shell/runCommandLine'
import { SESSION_OUTPUT_ATTRIBUTE } from '@/components/Terminal/shell/SessionOutput'
import { Shell } from '@/components/Terminal/shell/Shell'
import type { ShellHost } from '@/components/Terminal/shell/Shell'
import type { RunResult, ShellContext, ShellState } from '@/components/Terminal/shell/types'
import type { EasterEgg, OutputLine } from '@/data/terminalEasterEggs'

const sections = buildSections()

const MAZE: GameEntry = {
  boardSize: {
    easy: { columns: 38, rows: 11 },
    hard: { columns: 90, rows: 27 },
    medium: { columns: 66, rows: 17 },
  },
  name: 'maze',
}
const WELL_WITH_NEXT: BoardSize = { columns: 34, rows: 12 }
const WELL_ALONE: BoardSize = { columns: 24, rows: 12 }
const STACK: GameEntry = {
  boardSize: { easy: WELL_WITH_NEXT, hard: WELL_WITH_NEXT, medium: WELL_WITH_NEXT },
  name: 'stack',
  narrowBoardSize: { easy: WELL_ALONE, hard: WELL_ALONE, medium: WELL_ALONE },
}
const PORTAL: GameEntry = { ...MAZE, name: 'portal' }
const GAMES: readonly GameEntry[] = [MAZE, STACK, PORTAL]
const PANIC: EasterEgg = { kind: 'command', lines: [[{ text: "Don't Panic." }]], name: 'panic' }

/** A 1280 by 800 window at normal text: every board fits. */
const WIDE_ROOM: BoardSize = { columns: 95, rows: 35 }

const state: ShellState = { cwd: '~/portfolio', history: ['whoami'], lastExitStatus: 0 }
const context: ShellContext = {
  columns: 80,
  eggs: [PANIC],
  gameRoom: WIDE_ROOM,
  games: GAMES,
  gitLog: [],
  isDark: () => true,
  now: () => new Date(2026, 10, 6),
  root: buildFileSystem(sections, [PANIC], GAMES),
}

function textOf(line: OutputLine): string {
  return line.map((segment) => segment.text).join('')
}

function run(line: string, from: ShellState = state, room: BoardSize = WIDE_ROOM): RunResult {
  return runCommandLine(line, from, { ...context, gameRoom: room })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('starting a game', () => {
  it.each([
    ['its name', 'maze', state],
    ['its path in /usr/games', '/usr/games/maze', state],
    ['./ from inside /usr/games', './maze', { ...state, cwd: '/usr/games' }],
  ])('starts by %s, and the line joins the history', (_, line, from) => {
    const { outcomes, state: next } = run(line, from)

    expect(outcomes).toHaveLength(1)
    expect(outcomes[0].effect).toEqual({
      kind: 'start-game',
      request: { level: null, name: 'maze', solve: false },
    })
    expect(outcomes[0].lines).toEqual([])
    expect(next.lastExitStatus).toBe(0)
    expect(next.history).toEqual(['whoami', line])
  })

  it('starts each game by its own name', () => {
    for (const { name } of GAMES) {
      expect(run(name).outcomes[0].effect).toEqual({
        kind: 'start-game',
        request: { level: null, name, solve: false },
      })
    }
  })

  it('leaves a name in /usr/games that is no game as a missing file', () => {
    expect(run('/usr/games/mazes').outcomes[0].lines.map(textOf)).toEqual([
      'bash: /usr/games/mazes: No such file or directory',
    ])
  })
})

describe('the words after the name', () => {
  const requestOf = (line: string, room: BoardSize = WIDE_ROOM) => {
    const effect = run(line, state, room).outcomes[0].effect
    return effect?.kind === 'start-game' ? effect.request : null
  }

  it('asks for a level and a solve', () => {
    expect(requestOf('maze hard solve')).toEqual({ level: 'hard', name: 'maze', solve: true })
    expect(requestOf('maze solve')).toEqual({ level: null, name: 'maze', solve: true })
    expect(requestOf('stack medium')).toEqual({ level: 'medium', name: 'stack', solve: false })
    expect(requestOf('portal easy')).toEqual({ level: 'easy', name: 'portal', solve: false })
  })

  it('drops a level that does not fit the room, and keeps the rest of the line', () => {
    // 768 by 1024: medium's 66 columns fit, hard's 90 do not.
    const room = { columns: 83, rows: 47 }

    expect(requestOf('maze hard solve', room)).toEqual({ level: null, name: 'maze', solve: true })
    expect(requestOf('maze medium', room)).toEqual({ level: 'medium', name: 'maze', solve: false })
  })

  it('drops a level whose board fits across and not down', () => {
    expect(requestOf('maze hard', { columns: 95, rows: 28 })).toEqual({
      level: null,
      name: 'maze',
      solve: false,
    })
  })

  it('keeps a level that fits only by its narrow board', () => {
    expect(requestOf('stack hard', { columns: 30, rows: 14 })).toEqual({
      level: 'hard',
      name: 'stack',
      solve: false,
    })
  })

  it('ignores a word that is neither a level nor solve', () => {
    expect(requestOf('maze banana')).toEqual({ level: null, name: 'maze', solve: false })
    expect(requestOf('maze HARD Solve')).toEqual({ level: null, name: 'maze', solve: false })
  })
})

describe('a room no level fits', () => {
  /** 360 wide with text at 200%: no board is narrow enough, whatever the rows. */
  const TOO_NARROW: BoardSize = { columns: 19, rows: 40 }
  /** 1280 by 720 with text at 200%: wide enough for every board, one row short for stack. */
  const TOO_SHORT: BoardSize = { columns: 72, rows: 13 }
  const TOO_NARROW_AND_SHORT: BoardSize = { columns: 19, rows: 8 }

  const printedIn = (line: string, room: BoardSize) =>
    run(line, state, room).outcomes.map((outcome) => outcome.lines.map(textOf))

  it('prints the too-narrow line where no board is narrow enough', () => {
    for (const { name } of GAMES) {
      expect(printedIn(name, TOO_NARROW)).toEqual([[`${name}: window too narrow`]])
    }
    expect(printedIn('stack', { columns: 23, rows: 40 })).toEqual([['stack: window too narrow']])
  })

  it('prints the too-short line where a board is narrow enough and too short', () => {
    expect(WINDOW_TOO_SHORT).toBe('window too short')
    expect(printedIn('stack', TOO_SHORT)).toEqual([[`stack: ${WINDOW_TOO_SHORT}`]])
    expect(printedIn('maze', { columns: 72, rows: 12 })).toEqual([['maze: window too short']])
    expect(printedIn('stack', { columns: 24, rows: 13 })).toEqual([['stack: window too short']])
  })

  it('prints the too-narrow line where the room is both too narrow and too short', () => {
    expect(printedIn('maze', TOO_NARROW_AND_SHORT)).toEqual([['maze: window too narrow']])
    expect(printedIn('stack', TOO_NARROW_AND_SHORT)).toEqual([['stack: window too narrow']])
  })

  it('weighs every level, whatever level was typed', () => {
    expect(printedIn('maze hard solve', TOO_NARROW)).toEqual([['maze: window too narrow']])
    expect(printedIn('stack easy', TOO_SHORT)).toEqual([['stack: window too short']])
  })

  it('starts a game where a level other than easy is the one that fits', () => {
    const lopsided: GameEntry = {
      boardSize: { ...MAZE.boardSize, easy: MAZE.boardSize.medium, medium: MAZE.boardSize.easy },
      name: 'lopsided',
    }
    const roomForTheSmallBoard: BoardSize = { columns: 40, rows: 20 }

    const { outcomes } = runCommandLine('lopsided', state, {
      ...context,
      gameRoom: roomForTheSmallBoard,
      games: [lopsided],
    })

    expect(outcomes[0].lines).toEqual([])
    expect(outcomes[0].effect).toEqual({
      kind: 'start-game',
      request: { level: null, name: 'lopsided', solve: false },
    })
  })

  it.each([
    ['too narrow', TOO_NARROW],
    ['too short', TOO_SHORT],
  ])('starts nothing in a room %s, and counts as a command that worked', (_, room) => {
    const { outcomes, state: next } = run('stack && pwd', state, room)

    expect(outcomes[0].effect).toBeUndefined()
    expect(outcomes[0].exitStatus).toBe(0)
    expect(outcomes[1].lines.map(textOf)).toEqual(['/home/zack/portfolio'])
    expect(next.lastExitStatus).toBe(0)
  })
})

describe('what follows a game on the line', () => {
  it('runs what comes before the game, and nothing after it', () => {
    const { outcomes, state: next } = run('ls && maze && pwd')

    expect(outcomes).toHaveLength(2)
    expect(outcomes[0].listing).toContain('developer.profile')
    expect(outcomes[1].effect?.kind).toBe('start-game')
    expect(next.lastExitStatus).toBe(0)
  })

  it('drops ls after maze easy, so nothing of it prints', () => {
    const { outcomes } = run('maze easy && ls')

    expect(outcomes).toEqual([
      {
        effect: { kind: 'start-game', request: { level: 'easy', name: 'maze', solve: false } },
        exitStatus: 0,
        lines: [],
      },
    ])
  })
})

describe('where a game is found', () => {
  it('ls /usr/games lists each game with the eggs', () => {
    expect(run('ls /usr/games').outcomes[0].listing).toEqual([
      'fortune',
      'maze',
      'panic',
      'portal',
      'stack',
    ])
  })

  it('lists the games in /usr/games with no egg beside them', () => {
    const root = buildFileSystem(sections, [], GAMES)
    const { outcomes } = runCommandLine('ls /usr/games', state, { ...context, eggs: [], root })

    expect(outcomes[0].listing).toEqual(['fortune', 'maze', 'portal', 'stack'])
  })

  it('which says a game lives in /usr/games', () => {
    expect(run('which maze').outcomes[0].lines.map(textOf)).toEqual(['/usr/games/maze'])
    expect(run('which stack ls').outcomes[0].lines.map(textOf)).toEqual([
      '/usr/games/stack',
      '/usr/bin/ls',
    ])
  })

  it('hint can name a game, and only one not tried yet', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    expect(run('hint', { ...state, history: ['panic'] }).outcomes[0].lines.map(textOf)).toEqual([
      'Try: maze',
    ])

    const named = new Set<string>()
    for (let chance = 0; chance < 1; chance += 0.05) {
      vi.spyOn(Math, 'random').mockReturnValue(chance)
      const history = ['panic', 'ls && maze easy']
      named.add(textOf(run('hint', { ...state, history }).outcomes[0].lines[0]))
    }
    expect([...named].sort()).toEqual(['Try: portal', 'Try: stack'])
  })

  it('hint has nothing left once every game and egg has been tried', () => {
    const history = ['panic', 'maze', 'stack hard', 'portal']

    expect(run('hint', { ...state, history }).outcomes[0].lines.map(textOf)).toEqual([
      'You found them all.',
    ])
  })
})

describe('where a game is never named', () => {
  it('help names no game', () => {
    const help = run('help').outcomes[0].lines.map(textOf).join('\n')

    for (const { name } of GAMES) {
      expect(help).not.toMatch(new RegExp(`\\b${name}\\b`))
    }
  })

  it('man has no page for a game', () => {
    const { outcomes, state: next } = run('man maze')

    expect(outcomes[0].lines.map(textOf)).toEqual(['No manual entry for maze'])
    expect(next.lastExitStatus).toBe(1)
  })
})

describe('the egg check, for the games', () => {
  const SUDO: EasterEgg = { isNotAGame: true, kind: 'command', lines: [], name: 'sudo' }

  it('passes a list of games named like nothing else', () => {
    expect(checkEasterEggs([PANIC, SUDO], GAMES)).toEqual([])
  })

  it('reports a game named like a command of the table', () => {
    expect(checkEasterEggs([PANIC], [{ ...MAZE, name: 'ls' }])).toEqual([
      'The game "ls" shadows a command of the table',
    ])
    expect(checkEasterEggs([], [{ ...MAZE, name: 'fortune' }])).toEqual([
      'The game "fortune" shadows a command of the table',
    ])
  })

  it('reports a game named like an egg, a surprise among them', () => {
    expect(checkEasterEggs([PANIC, SUDO], [{ ...MAZE, name: 'panic' }])).toEqual([
      'The game "panic" shadows an egg',
    ])
    expect(checkEasterEggs([PANIC, SUDO], [{ ...STACK, name: 'sudo' }])).toEqual([
      'The game "sudo" shadows an egg',
    ])
  })

  it('reports a game name used twice', () => {
    expect(checkEasterEggs([], [MAZE, { ...STACK, name: 'maze' }])).toEqual([
      'The game "maze" is used twice',
    ])
  })
})

describe('a game at the prompt', () => {
  let scroller: HTMLElement
  let typed: HTMLElement
  let room: BoardSize
  let host: ShellHost

  const press = (key: string) => {
    scroller.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
  }
  const type = (text: string) => {
    for (const character of text) {
      press(character)
    }
  }
  const submit = (line: string) => {
    type(line)
    press('Enter')
  }
  const childTexts = () =>
    [...(document.querySelector(`[${SESSION_OUTPUT_ATTRIBUTE}]`)?.children ?? [])].map(
      (child) => child.textContent,
    )
  const startShell = (games: readonly GameEntry[] = GAMES) =>
    new Shell({
      context: {
        eggs: [PANIC],
        games,
        gitLog: [],
        root: buildFileSystem(sections, [PANIC], games),
      },
      elements: { scroller, typed },
      host,
    })

  beforeEach(() => {
    document.body.replaceChildren()
    scroller = document.createElement('main')
    scroller.tabIndex = 0
    const block = document.createElement('div')
    block.dataset.block = 'about-0'
    scroller.append(block)
    typed = document.createElement('span')
    document.body.append(scroller, typed)
    room = WIDE_ROOM
    host = {
      bottomInScene: () => 100,
      clock: new CommandClock(),
      currentBlock: () => block,
      cwd: () => '~/portfolio',
      followOutput: vi.fn(),
      gameRoom: vi.fn(() => room),
      isBusy: () => false,
      landOnHero: vi.fn(),
      measureColumns: () => 80,
      openResumeWindow: vi.fn(),
      printAppended: vi.fn((_: number, done: () => void) => done()),
      promptLineCapacity: () => 80,
      requestPlainView: vi.fn(),
      runBusy: vi.fn((work: (done: () => void) => void) => work(() => undefined)),
      setCwd: vi.fn(),
      startGame: vi.fn(),
      usableHeight: () => 640,
    }
    const shell = startShell()
    scroller.addEventListener('keydown', (event) => {
      shell.handleKey(event)
    })
  })

  it('reads the room each time a line runs', () => {
    room = { columns: 19, rows: 40 }
    submit('maze')
    room = { columns: 72, rows: 13 }
    submit('stack')

    expect(childTexts()).toEqual([
      '~/portfolio $ maze',
      'maze: window too narrow',
      '~/portfolio $ stack',
      'stack: window too short',
    ])
    expect(host.gameRoom).toHaveBeenCalledTimes(2)
  })

  it('prints nothing of ls after maze easy', () => {
    submit('maze easy && ls')

    expect(childTexts()).toEqual(['~/portfolio $ maze easy && ls'])
    expect(document.querySelector('.terminal-listing')).toBeNull()
    expect(host.startGame).toHaveBeenCalledExactlyOnceWith({
      level: 'easy',
      name: 'maze',
      solve: false,
    })
  })

  it('keeps the line in the history', () => {
    submit('maze hard')
    submit('history')
    expect(childTexts().slice(-2)).toEqual(['    1  maze hard', '    2  history'])

    press('x')
    press('ArrowUp')
    press('ArrowUp')
    expect(typed.textContent).toBe('maze hard')
  })

  it.each(['ma', 'maz', 'st', 'po'])('completes %s to no game', (prefix) => {
    type(prefix)
    press('Tab')

    expect(typed.textContent).toBe(prefix)
  })

  it('refuses to start with a game named like a command or an egg', () => {
    expect(() => startShell([{ ...MAZE, name: 'ls' }])).toThrow(
      'The game "ls" shadows a command of the table',
    )
    expect(() => startShell([{ ...MAZE, name: 'panic' }])).toThrow(
      'The game "panic" shadows an egg',
    )
  })
})
