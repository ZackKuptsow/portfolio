import type { EasterEgg } from '@/data/terminalEasterEggs'

import { buildCommandTable } from './commandTable'

import type { GameEntry } from '../games/types'

/** No em or en dash in anything a visitor reads. See "Content" in the README. */
const EM_OR_EN_DASH = /[–—]/
const ABSOLUTE_PREFIXES = ['/', '~'] as const
const PATH_SEPARATOR = '/'

function nameOf(egg: EasterEgg): string {
  return egg.kind === 'file' ? egg.path : egg.name
}

function stringsOf(egg: EasterEgg): readonly string[] {
  const printed = egg.lines.flatMap((line) => line.map((segment) => segment.text))
  if (egg.kind === 'file') {
    const { password } = egg
    return password ? [...printed, password.label, ...password.doubts, password.ending] : printed
  }
  return [
    ...printed,
    ...(egg.drawing ?? []),
    ...(egg.oneOf ?? []),
    ...(egg.animation?.frames.flatMap(({ rows }) => rows) ?? []),
    egg.animation?.finalLine ?? '',
    egg.confirm ?? '',
    egg.pausedEnding?.text ?? '',
    egg.question?.label ?? '',
    egg.question?.reply ?? '',
  ]
}

/**
 * The rules the shell relies on, as problems to list, so a bad egg is caught by the data test
 * and by the shell at start, never by a visitor. An empty list is a clean one. A game named like a
 * command of the table or an egg is the same fault as an egg named like a command.
 */
export function checkEasterEggs(
  eggs: readonly EasterEgg[],
  games: readonly GameEntry[],
): readonly string[] {
  const tableNames = new Set(buildCommandTable([], []).keys())
  const seenNames = new Set<string>()
  const seenPaths = new Set<string>()
  const problems: string[] = []

  for (const egg of eggs) {
    if (egg.kind !== 'file') {
      if (tableNames.has(egg.name)) {
        problems.push(`The egg command "${egg.name}" shadows a command of the table`)
      }
      if (seenNames.has(egg.name)) {
        problems.push(`The egg name "${egg.name}" is used twice`)
      }
      seenNames.add(egg.name)
    } else {
      if (!ABSOLUTE_PREFIXES.some((prefix) => egg.path.startsWith(prefix))) {
        problems.push(`The egg path "${egg.path}" must start with / or ~`)
      }
      const fileName = egg.path
        .split(PATH_SEPARATOR)
        .filter((segment) => segment.length > 0)
        .pop()
      if (fileName === undefined || fileName === '~') {
        problems.push(`The egg path "${egg.path}" has no file name`)
      }
      if (seenPaths.has(egg.path)) {
        problems.push(`The egg path "${egg.path}" is used twice`)
      }
      seenPaths.add(egg.path)
    }
    if (stringsOf(egg).some((text) => EM_OR_EN_DASH.test(text))) {
      problems.push(`The egg "${nameOf(egg)}" holds an em or en dash`)
    }
  }

  const seenGames = new Set<string>()
  for (const { name } of games) {
    if (tableNames.has(name)) {
      problems.push(`The game "${name}" shadows a command of the table`)
    }
    if (seenNames.has(name)) {
      problems.push(`The game "${name}" shadows an egg`)
    }
    if (seenGames.has(name)) {
      problems.push(`The game "${name}" is used twice`)
    }
    seenGames.add(name)
  }
  return problems
}

/** The shell refuses to start on a bad list, so the fault is loud where a developer sees it. */
export function assertEasterEggsValid(
  eggs: readonly EasterEgg[],
  games: readonly GameEntry[],
): void {
  const problems = checkEasterEggs(eggs, games)
  if (problems.length > 0) {
    throw new Error(`The easter eggs break the shell's rules:\n${problems.join('\n')}`)
  }
}
