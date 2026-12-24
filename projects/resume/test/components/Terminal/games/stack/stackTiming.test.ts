import { describe, expect, it } from 'vitest'

import { fillTickMilliseconds } from '@/components/Terminal/games/stack/stackTiming'

// Decision 4: the fill's tick is 80 ms for its first piece, times 0.88 a piece, rounded, and never
// under 6. Worked by hand: 80 times 0.88 to the 19th is 7.05, to the 20th 6.21, to the 21st 5.46
// (the first the floor holds up), to the 33rd 1.18 and to the 40th 0.48.
const PIECE_NUMBERS = [0, 1, 2, 19, 20, 21, 33, 40]
const TICKS = [80, 70, 62, 7, 6, 6, 6, 6]

describe('fillTickMilliseconds', () => {
  it('holds the tick at 6 once 80 times 0.88 a piece rounds below it', () => {
    expect(PIECE_NUMBERS.map((pieceNumber) => fillTickMilliseconds(pieceNumber))).toEqual(TICKS)
  })
})
