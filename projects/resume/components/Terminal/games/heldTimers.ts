/** One wait of a game's own time, and how much of it is left while it is held. */
type HeldTimer = {
  callback: () => void
  remainingMilliseconds: number
  startedAt: number
  timeout: ReturnType<typeof setTimeout> | undefined
}

/**
 * A game's own time (`GameScreen.later`): waits that can all be held, keeping the time each had left,
 * and taken up again where they stopped. The terminal's clock has no pause, so a game's own timers
 * run here instead.
 */
export class HeldTimers {
  private readonly timers = new Set<HeldTimer>()
  private isHeld = false

  /** Calls `callback` after `milliseconds` of time not held. Returns a cancel. */
  later(milliseconds: number, callback: () => void): () => void {
    const timer: HeldTimer = {
      callback,
      remainingMilliseconds: milliseconds,
      startedAt: Date.now(),
      timeout: undefined,
    }
    this.timers.add(timer)
    if (!this.isHeld) {
      this.run(timer)
    }
    return () => this.cancel(timer)
  }

  /** Drops every wait, pending or held, so none ever fires. */
  dropAll(): void {
    this.timers.forEach((timer) => clearTimeout(timer.timeout))
  }

  /** Stops every wait, keeping the time each had left. A wait asked for now waits its full time. */
  hold(): void {
    this.isHeld = true
    const now = Date.now()
    this.timers.forEach((timer) => {
      clearTimeout(timer.timeout)
      timer.remainingMilliseconds -= now - timer.startedAt
    })
  }

  /** Each wait fires after the time it had left. */
  resume(): void {
    this.isHeld = false
    this.timers.forEach((timer) => this.run(timer))
  }

  private run(timer: HeldTimer): void {
    timer.startedAt = Date.now()
    timer.timeout = setTimeout(() => {
      this.timers.delete(timer)
      timer.callback()
    }, timer.remainingMilliseconds)
  }

  private cancel(timer: HeldTimer): void {
    clearTimeout(timer.timeout)
    this.timers.delete(timer)
  }
}
