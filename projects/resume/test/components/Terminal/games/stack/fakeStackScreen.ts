import { vi } from 'vitest'

import { CommandClock } from '@/components/Terminal/engine/commandClock'
import type { GameScreen } from '@/components/Terminal/games/types'

/** One wait the game asked of `later`: its time, its callback, and whether it was cancelled or fired. */
export type LaterWait = {
  callback: () => void
  hasFired: boolean
  isCancelled: boolean
  milliseconds: number
}

/**
 * A `GameScreen` whose `later` only records each wait, for the check to fire by hand, and whose
 * `playOnClock` resets the clock and runs the work, as the frame's does.
 */
export type FakeStackScreen = GameScreen & {
  /** Whether the last solve's `done` has been called. */
  isSolveDone: () => boolean
  /** Every wait asked of `later`, in the order asked. */
  waits: readonly LaterWait[]
}

export function makeFakeStackScreen(): FakeStackScreen {
  const clock = new CommandClock()
  const waits: LaterWait[] = []
  let isSolveDone = true
  return {
    board: document.createElement('div'),
    clock,
    isSolveDone: () => isSolveDone,
    later: vi.fn((milliseconds: number, callback: () => void) => {
      const wait: LaterWait = { callback, hasFired: false, isCancelled: false, milliseconds }
      waits.push(wait)
      return () => {
        wait.isCancelled = true
      }
    }),
    playOnClock: vi.fn((work: (done: () => void) => void) => {
      clock.reset()
      isSolveDone = false
      work(() => {
        isSolveDone = true
      })
    }),
    setKeyBar: vi.fn(),
    waits,
  }
}

/** The one wait neither cancelled nor fired, or `null` when none is. More than one fails. */
export function pendingWait(screen: FakeStackScreen): LaterWait | null {
  const pending = screen.waits.filter((wait) => !wait.isCancelled && !wait.hasFired)
  if (pending.length > 1) {
    throw new Error(`expected at most one pending wait, found ${pending.length}`)
  }
  return pending[0] ?? null
}

/** Fires the one pending wait, as the game's own time running out would. */
export function fireWait(screen: FakeStackScreen): void {
  const wait = pendingWait(screen)
  if (!wait) {
    throw new Error('no wait is pending')
  }
  wait.hasFired = true
  wait.callback()
}
