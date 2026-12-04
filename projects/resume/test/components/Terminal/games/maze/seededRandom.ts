// mulberry32, the generator the ticket names: a 32-bit state stepped by a fixed odd increment,
// then mixed, so neighbouring seeds give unrelated runs.
const STATE_INCREMENT = 0x6d2b79f5
const FIRST_SHIFT = 15
const SECOND_SHIFT = 7
const THIRD_SHIFT = 14
const FIRST_MULTIPLIER_MASK = 1
const SECOND_MULTIPLIER_MASK = 61
const TWO_TO_THE_32 = 2 ** 32

/** A random source for the checks: the same seed gives the same numbers, each in [0, 1). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + STATE_INCREMENT) >>> 0
    let mixed = Math.imul(state ^ (state >>> FIRST_SHIFT), state | FIRST_MULTIPLIER_MASK)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> SECOND_SHIFT), mixed | SECOND_MULTIPLIER_MASK)
    return ((mixed ^ (mixed >>> THIRD_SHIFT)) >>> 0) / TWO_TO_THE_32
  }
}
