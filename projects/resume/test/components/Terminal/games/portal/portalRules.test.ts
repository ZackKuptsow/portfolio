import { describe, expect, it } from 'vitest'

import {
  act,
  freshState,
  look,
  MOST_PASSES,
  MOST_POSITIONS,
  solveChamber,
} from '@/components/Terminal/games/portal/portalRules'
import type {
  Chamber,
  PortalAction,
  PortalState,
  Spot,
} from '@/components/Terminal/games/portal/portalRules'

// Off the grid, so no check that is not about the exit can win by standing on it.
const NO_EXIT: Spot = [-1, -1]

// The chamber Zack played on page 4 (`pages/minigames-page-4.html` line 466), with the answer the
// spec's Measurements give: a way out in 5 moves, found after looking at 680 positions.
const PAGE_FOUR_CHAMBER: Chamber = {
  exit: [9, 5],
  grid: [
    '###################',
    '#                 #',
    '#                 #',
    '####              #',
    '####              #',
    '####              #',
    '####     ####     #',
    '####              #',
    '####              #',
    '####              #',
    '###################',
  ],
  start: [3, 2],
}
const PAGE_FOUR_MOVES = 5
const PAGE_FOUR_POSITIONS = 680

function chamberOf(grid: readonly string[], start: Spot, exit: Spot = NO_EXIT): Chamber {
  return { exit, grid, start }
}

/** The chamber's fresh state with some of it changed, such as where you stand or the portals. */
function stateIn(chamber: Chamber, changes: Partial<PortalState>): PortalState {
  return { ...freshState(chamber), ...changes }
}

function play(
  chamber: Chamber,
  from: PortalState,
  actions: readonly PortalAction[],
  trail: Spot[] = [],
): PortalState {
  return actions.reduce((state, action) => act(chamber, state, action, trail), from)
}

function spotOf(state: PortalState): Spot {
  return [state.x, state.y]
}

describe('walking and falling', () => {
  it('starts on the start, facing right, looking ahead, with no portal and not won', () => {
    const corridor = chamberOf(['#######', '#     #', '#######'], [3, 1])

    expect(freshState(corridor)).toEqual({
      a: null,
      aim: 'f',
      b: null,
      cube: null,
      cubeFace: 1,
      face: 1,
      isDoorOpen: false,
      won: false,
      x: 3,
      y: 1,
    })
  })
  it('walks one square, turning to face the way it walks', () => {
    const corridor = chamberOf(['#######', '#     #', '#######'], [3, 1])

    const right = act(corridor, freshState(corridor), 'R', [])
    const left = act(corridor, freshState(corridor), 'L', [])

    expect(spotOf(right)).toEqual([4, 1])
    expect(right.face).toBe(1)
    expect(spotOf(left)).toEqual([2, 1])
    expect(left.face).toBe(-1)
  })

  it('steps up on to a ledge one square high', () => {
    const ledge = chamberOf(['#####', '#   #', '#  ##', '#####'], [2, 2])

    expect(spotOf(act(ledge, freshState(ledge), 'R', []))).toEqual([3, 1])
  })

  it('does not climb a ledge two squares high, and turns where it stands', () => {
    const tall = chamberOf(['#####', '#  ##', '#  ##', '#####'], [2, 2])

    const blocked = act(tall, stateIn(tall, { face: -1 }), 'R', [])

    expect(spotOf(blocked)).toEqual([2, 2])
    expect(blocked.face).toBe(1)
  })

  it('does not step up on to a ledge with a wall over its head', () => {
    const lowCeiling = chamberOf(['#####', '### #', '#  ##', '#####'], [2, 2])

    expect(spotOf(act(lowCeiling, freshState(lowCeiling), 'R', []))).toEqual([2, 2])
  })

  it('falls until something is under it, passing every square into the trail', () => {
    const drop = chamberOf(['######', '#    #', '##   #', '##   #', '##   #', '######'], [1, 1])
    const trail: Spot[] = []

    const landed = act(drop, freshState(drop), 'R', trail)

    expect(spotOf(landed)).toEqual([2, 4])
    expect(trail).toEqual([
      [2, 1],
      [2, 2],
      [2, 3],
      [2, 4],
    ])
  })

  it('treats the edges of the grid as wall', () => {
    const open = chamberOf(['  ', '  '], [0, 0])

    const landed = act(open, freshState(open), 'R', [])
    const atRightEdge = act(open, landed, 'R', [])
    const atLeftEdge = play(open, landed, ['L', 'L'])

    expect(spotOf(landed)).toEqual([1, 1])
    expect(spotOf(atRightEdge)).toEqual([1, 1])
    expect(spotOf(atLeftEdge)).toEqual([0, 1])
  })
})

describe('looking', () => {
  const room = chamberOf(['#####', '#   #', '#####'], [1, 1])

  it('looks up or down, and pressing the same way again looks ahead', () => {
    const lookingUp = look(freshState(room), 'u')

    expect(lookingUp.aim).toBe('u')
    expect(look(lookingUp, 'u').aim).toBe('f')
    expect(look(lookingUp, 'd').aim).toBe('d')
    expect(spotOf(look(lookingUp, 'd'))).toEqual([1, 1])
  })

  it('ends every move looking ahead, a refused or blocked one too', () => {
    const lookingUp = look(freshState(room), 'u')
    const portalAhead = stateIn(room, { aim: 'u', b: [4, 1, -1, 0] })

    expect(act(room, lookingUp, 'R', []).aim).toBe('f')
    expect(act(room, lookingUp, 'L', []).aim).toBe('f')
    expect(act(room, lookingUp, 'au', []).aim).toBe('f')
    expect(act(room, portalAhead, 'af', []).aim).toBe('f')
  })
})

describe('firing', () => {
  const corridor = chamberOf(['######', '#    #', '#    #', '######'], [1, 2])

  it('fires ahead, the way it faces, without moving', () => {
    const fired = act(corridor, freshState(corridor), 'af', [])

    expect(fired.a).toEqual([5, 2, -1, 0])
    expect(spotOf(fired)).toEqual([1, 2])
  })

  it('fires up at the ceiling over it', () => {
    expect(act(corridor, freshState(corridor), 'bu', []).b).toEqual([1, 0, 0, 1])
  })

  it('fires down at the floor just ahead, however far down', () => {
    const pitEdge = chamberOf(
      ['#######', '#     #', '#     #', '##  ###', '##  ###', '#######'],
      [1, 2],
    )

    expect(act(pitEdge, freshState(pitEdge), 'ad', []).a).toEqual([2, 5, 0, -1])
  })

  it('fires down at the floor under it with a wall straight ahead', () => {
    const alcove = chamberOf(['#####', '#  ##', '#####'], [2, 1])

    expect(act(alcove, freshState(alcove), 'ad', []).a).toEqual([2, 2, 0, -1])
  })

  it('puts the portal on the first wall the shot meets', () => {
    const pillar = chamberOf(['########', '#      #', '#   #  #', '########'], [1, 2])

    expect(act(pillar, freshState(pillar), 'af', []).a).toEqual([4, 2, -1, 0])
  })

  it('refuses a portal on the face the other portal holds', () => {
    const firstOnFace = act(corridor, freshState(corridor), 'af', [])
    const secondOnFace = act(corridor, freshState(corridor), 'bf', [])

    expect(firstOnFace.a).toEqual([5, 2, -1, 0])
    expect(secondOnFace.b).toEqual([5, 2, -1, 0])
    expect(act(corridor, firstOnFace, 'bf', []).b).toBeNull()
    expect(act(corridor, secondOnFace, 'af', []).a).toBeNull()
  })

  it('puts a portal on the other face of the wall square the first portal is on', () => {
    const thinWall = chamberOf(['#######', '#  #  #', '#######'], [4, 1])
    const facingIt = stateIn(thinWall, { a: [3, 1, -1, 0], face: -1 })

    expect(act(thinWall, facingIt, 'bf', []).b).toEqual([3, 1, 1, 0])
  })

  it('takes the edge of the grid over it as the ceiling', () => {
    const open = chamberOf(['  '], [0, 0])

    expect(act(open, freshState(open), 'au', []).a).toEqual([0, -1, 0, 1])
  })
})

describe('going through portals', () => {
  it('walks into a portal on a wall and comes out of the other, facing the way it faces', () => {
    const pillar = chamberOf(['########', '#      #', '#   #  #', '########'], [6, 2])
    const besidePortal = stateIn(pillar, { a: [7, 2, -1, 0], b: [4, 2, -1, 0] })

    const through = act(pillar, besidePortal, 'R', [])

    expect(spotOf(through)).toEqual([3, 2])
    expect(through.face).toBe(-1)
  })

  it('is swallowed by a portal in the floor under it, and comes out one square at least', () => {
    const alcove = chamberOf(['########', '#  #   #', '########'], [2, 1])
    const withExit = stateIn(alcove, { b: [7, 1, -1, 0] })

    const swallowed = act(alcove, withExit, 'ad', [])

    expect(spotOf(swallowed)).toEqual([6, 1])
    expect(swallowed.face).toBe(-1)
  })

  it('flies out as many squares as it fell in, then falls', () => {
    const drop = chamberOf(
      ['########', '#      #', '##     #', '#      #', '#      #', '########'],
      [1, 1],
    )
    const portals = stateIn(drop, { a: [2, 5, 0, -1], b: [0, 3, 1, 0] })
    const trail: Spot[] = []

    const landed = act(drop, portals, 'R', trail)

    expect(spotOf(landed)).toEqual([3, 4])
    expect(trail).toEqual([
      [2, 1],
      [2, 2],
      [2, 3],
      [2, 4],
      [1, 3],
      [2, 3],
      [3, 3],
      [3, 4],
    ])
  })

  it('stops a flight at a wall', () => {
    const drop = chamberOf(
      ['########', '#      #', '##     #', '#    # #', '#      #', '########'],
      [1, 1],
    )
    const portals = stateIn(drop, { a: [2, 5, 0, -1], b: [7, 3, -1, 0] })

    expect(spotOf(act(drop, portals, 'R', []))).toEqual([6, 4])
  })

  it('falls on out of a portal in the ceiling', () => {
    const room = chamberOf(['#######', '#     #', '#     #', '#     #', '#######'], [1, 3])
    const facingWall = stateIn(room, { b: [4, 0, 0, 1], face: -1 })
    const trail: Spot[] = []

    const landed = act(room, facingWall, 'ad', trail)

    expect(spotOf(landed)).toEqual([4, 3])
    expect(trail).toEqual([
      [4, 1],
      [4, 2],
      [4, 3],
    ])
  })

  describe('out of a portal in the floor', () => {
    const room = chamberOf(
      ['#########', '#       #', '##      #', '#       #', '#       #', '#       #', '#########'],
      [1, 1],
    )

    it('rises as far as it fell, then steps aside to the right, facing right', () => {
      const portals = stateIn(room, { a: [2, 6, 0, -1], b: [6, 6, 0, -1] })
      const trail: Spot[] = []

      const landed = act(room, portals, 'R', trail)

      expect(spotOf(landed)).toEqual([7, 5])
      expect(trail.slice(-8)).toEqual([
        [6, 5],
        [6, 4],
        [6, 3],
        [6, 2],
        [7, 2],
        [7, 3],
        [7, 4],
        [7, 5],
      ])
    })

    it('steps aside to the left, facing left', () => {
      const facingWall = stateIn(room, { b: [6, 6, 0, -1], face: -1, x: 1, y: 5 })

      expect(spotOf(act(room, facingWall, 'ad', []))).toEqual([5, 5])
    })
  })

  describe('walking into a portal on a wall whose partner is in the floor', () => {
    const room = chamberOf(['#########', '#       #', '#       #', '#########'], [1, 2])

    it('comes out of the floor portal on to the square beside it on the side it faces', () => {
      const portals = stateIn(room, { a: [0, 2, 1, 0], b: [5, 3, 0, -1] })
      const trail: Spot[] = []

      const through = act(room, portals, 'L', trail)

      expect(spotOf(through)).toEqual([4, 2])
      expect(through.face).toBe(-1)
      expect(trail).toEqual([
        [5, 2],
        [4, 2],
      ])
    })

    it('with a wall on that side, drops back into the floor portal until twelve passes stop it', () => {
      const portals = stateIn(room, { a: [0, 2, 1, 0], b: [1, 3, 0, -1] })
      const trail: Spot[] = []

      const stopped = act(room, portals, 'L', trail)

      expect(spotOf(stopped)).toEqual([1, 2])
      expect(stopped.face).toBe(1)
      // Once out of the floor portal by walking, then twelve passes through the pair.
      expect(trail).toEqual(Array.from({ length: 1 + 12 }, () => [1, 2]))
    })
  })
})

describe('the chain and the exit', () => {
  it('stops a chain through the two portals after twelve passes, under the portal it last left', () => {
    const shaft = chamberOf(['###', '# #', '# #', '# #', '###'], [1, 3])
    const ceilingPortal = act(shaft, freshState(shaft), 'au', [])
    const trail: Spot[] = []

    const stopped = act(shaft, ceilingPortal, 'bd', trail)

    expect(ceilingPortal.a).toEqual([1, 0, 0, 1])
    expect(stopped.b).toEqual([1, 4, 0, -1])
    expect(spotOf(stopped)).toEqual([1, 1])
    const passes = trail.filter(([x, y]) => x === 1 && y === 1)
    expect(passes).toHaveLength(12)
  })

  it('wins standing on the exit, and only there', () => {
    const corridor = chamberOf(['#####', '#   #', '#####'], [1, 1], [2, 1])
    const underLedge = chamberOf(['#####', '#   #', '# # #', '#   #', '#####'], [1, 3], [2, 1])

    const onExit = act(corridor, freshState(corridor), 'R', [])
    const pastExit = act(corridor, onExit, 'R', [])
    const underExit = act(underLedge, freshState(underLedge), 'R', [])

    expect(onExit.won).toBe(true)
    expect(pastExit.won).toBe(false)
    expect(spotOf(underExit)).toEqual([2, 3])
    expect(underExit.won).toBe(false)
  })
})

describe('the solver', () => {
  const fromStart = freshState(PAGE_FOUR_CHAMBER)

  it("keeps page 4's limits: twelve passes and 400,000 positions", () => {
    expect(MOST_PASSES).toBe(12)
    expect(MOST_POSITIONS).toBe(400_000)
  })

  it("finds page 4's way out in 5 moves after looking at 680 positions", () => {
    const answer = solveChamber(PAGE_FOUR_CHAMBER, fromStart, MOST_POSITIONS)

    expect(answer?.moves).toHaveLength(PAGE_FOUR_MOVES)
    expect(answer?.positions).toBe(PAGE_FOUR_POSITIONS)
  })

  it('gives moves that, played from the start, end on the exit', () => {
    const answer = solveChamber(PAGE_FOUR_CHAMBER, fromStart, MOST_POSITIONS)

    const ended = play(PAGE_FOUR_CHAMBER, fromStart, answer?.moves ?? [])

    expect(spotOf(ended)).toEqual(PAGE_FOUR_CHAMBER.exit)
    expect(ended.won).toBe(true)
  })

  it('gives one move from a position one move from the exit', () => {
    const answer = solveChamber(PAGE_FOUR_CHAMBER, fromStart, MOST_POSITIONS)
    const oneMoveAway = play(PAGE_FOUR_CHAMBER, fromStart, answer?.moves.slice(0, -1) ?? [])

    const lastMove = solveChamber(PAGE_FOUR_CHAMBER, oneMoveAway, MOST_POSITIONS)

    expect(oneMoveAway.won).toBe(false)
    expect(lastMove?.moves).toHaveLength(1)
    expect(play(PAGE_FOUR_CHAMBER, oneMoveAway, lastMove?.moves ?? []).won).toBe(true)
  })

  it('returns null for a chamber with no way out', () => {
    const sealed = chamberOf(['#######', '#  #  #', '#######'], [1, 1], [4, 1])

    expect(solveChamber(sealed, freshState(sealed), MOST_POSITIONS)).toBeNull()
  })

  it('returns null when the limit stops it before a way out', () => {
    expect(solveChamber(PAGE_FOUR_CHAMBER, fromStart, PAGE_FOUR_POSITIONS - 1)).toBeNull()
    expect(solveChamber(PAGE_FOUR_CHAMBER, fromStart, PAGE_FOUR_POSITIONS)).not.toBeNull()
  })
})
