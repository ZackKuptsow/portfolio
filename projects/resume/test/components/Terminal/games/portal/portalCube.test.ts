import { describe, expect, it } from 'vitest'

import {
  act,
  freshState,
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

function chamberOf(
  grid: readonly string[],
  start: Spot,
  more: Partial<Omit<Chamber, 'grid' | 'start'>> = {},
): Chamber {
  return { exit: NO_EXIT, grid, start, ...more }
}

/** The chamber's fresh state with some of it changed, such as where you, the cube or the portals are. */
function stateIn(chamber: Chamber, changes: Partial<PortalState>): PortalState {
  return { ...freshState(chamber), ...changes }
}

function play(chamber: Chamber, from: PortalState, actions: readonly PortalAction[]): PortalState {
  return actions.reduce((state, action) => act(chamber, state, action, []), from)
}

function spotOf(state: PortalState): Spot {
  return [state.x, state.y]
}

const ROOM = ['#######', '#     #', '#     #', '#     #', '#######']
const CORRIDOR = ['#########', '#       #', '#########']

describe('the cube and you', () => {
  it('starts where the chamber puts it, not yet pushed, with the door shut', () => {
    const room = chamberOf(ROOM, [1, 3], { cube: [4, 3] })

    expect(freshState(room)).toMatchObject({ cube: [4, 3], cubeFace: 1, isDoorOpen: false })
    expect(freshState(chamberOf(ROOM, [1, 3])).cube).toBeNull()
  })

  it('falls as you do', () => {
    const room = chamberOf(ROOM, [1, 3])

    const fallen = act(room, stateIn(room, { cube: [4, 1] }), 'L', [])

    expect(fallen.cube).toEqual([4, 3])
  })

  it('holds you up: you can stand on it', () => {
    const room = chamberOf(ROOM, [2, 1])

    const landed = act(room, stateIn(room, { cube: [2, 3] }), 'au', [])

    expect(spotOf(landed)).toEqual([2, 2])
    expect(landed.cube).toEqual([2, 3])
  })

  it('comes to rest on you', () => {
    const room = chamberOf(ROOM, [2, 3])

    const rested = act(room, stateIn(room, { cube: [2, 1] }), 'au', [])

    expect(rested.cube).toEqual([2, 2])
    expect(spotOf(rested)).toEqual([2, 3])
  })
})

describe('walking into the cube', () => {
  it('pushes it one square into an open square, and you step into its square', () => {
    const corridor = chamberOf(CORRIDOR, [2, 1], { cube: [3, 1] })

    const pushed = act(corridor, freshState(corridor), 'R', [])

    expect(pushed.cube).toEqual([4, 1])
    expect(spotOf(pushed)).toEqual([3, 1])
    expect(pushed.cubeFace).toBe(1)
  })

  it('pushes it into a portal on a wall, and it comes out of the other', () => {
    const corridor = chamberOf(CORRIDOR, [6, 1], { cube: [7, 1] })
    const portals = stateIn(corridor, { a: [8, 1, -1, 0], b: [0, 1, 1, 0] })

    const pushed = act(corridor, portals, 'R', [])

    expect(pushed.cube).toEqual([1, 1])
    expect(spotOf(pushed)).toEqual([7, 1])
  })

  it('steps you up on to a cube that cannot move', () => {
    const room = chamberOf(['#####', '#   #', '#   #', '#####'], [2, 2], { cube: [3, 2] })

    const climbed = act(room, freshState(room), 'R', [])

    expect(spotOf(climbed)).toEqual([3, 1])
    expect(climbed.cube).toEqual([3, 2])
  })

  it('keeps you where you are with no room above a cube that cannot move', () => {
    const room = chamberOf(['#####', '#  ##', '#   #', '#####'], [2, 2], { cube: [3, 2] })

    const stuck = act(room, freshState(room), 'R', [])

    expect(spotOf(stuck)).toEqual([2, 2])
    expect(stuck.face).toBe(1)
    expect(stuck.cube).toEqual([3, 2])
  })

  it('walks you off a cube you stand on rather than pushing it', () => {
    const room = chamberOf(['######', '#    #', '#    #', '######'], [2, 1], { cube: [2, 2] })

    const off = act(room, freshState(room), 'R', [])

    expect(spotOf(off)).toEqual([3, 2])
    expect(off.cube).toEqual([2, 2])
  })
})

describe('the cube and the portals', () => {
  const TALL = ['#######', '#     #', '#     #', '#     #', '#     #', '#     #', '#######']

  it('is swallowed by a floor portal and flung as far as it fell', () => {
    const room = chamberOf(TALL, [2, 5])
    const falling = stateIn(room, { b: [6, 5, -1, 0], cube: [1, 3], face: -1 })

    const flung = act(room, falling, 'ad', [])

    expect(flung.a).toEqual([1, 6, 0, -1])
    expect(flung.cube).toEqual([4, 5])
  })

  it('stops a flung cube at a wall', () => {
    const grid = [...TALL.slice(0, 4), '#  #  #', ...TALL.slice(5)]
    const room = chamberOf(grid, [2, 5])
    const falling = stateIn(room, { b: [6, 4, -1, 0], cube: [1, 1], face: -1 })

    const flung = act(room, falling, 'ad', [])

    expect(flung.cube).toEqual([4, 5])
  })

  it('treats a portal whose other side holds you as plain wall', () => {
    const room = chamberOf(['#######', '#     #', '#     #', '#######'], [1, 2])
    const falling = stateIn(room, { b: [0, 2, 1, 0], cube: [2, 1] })

    const rested = act(room, falling, 'ad', [])

    expect(rested.a).toEqual([2, 3, 0, -1])
    expect(rested.cube).toEqual([2, 2])
    expect(spotOf(rested)).toEqual([1, 2])
  })

  it('treats a portal whose other side holds the cube as plain wall', () => {
    const corridor = chamberOf(CORRIDOR, [6, 1], { cube: [1, 1] })
    const portals = stateIn(corridor, { a: [8, 1, -1, 0], b: [0, 1, 1, 0] })

    const blocked = act(corridor, play(corridor, portals, ['R']), 'R', [])

    expect(spotOf(blocked)).toEqual([7, 1])
    expect(blocked.cube).toEqual([1, 1])
  })

  it('stops a cube that nothing has pushed after twelve passes between two floor portals, with a wall on the right', () => {
    // Two floor portals at x 1 and x 3, each with a wall on its right: the cube drops back into
    // each in turn. An odd count of passes would leave it over the second.
    const room = chamberOf(['#######', '# #   #', '# # ###', '#######'], [4, 1])
    const onPortal = stateIn(room, { a: [1, 3, 0, -1], cube: [1, 2], face: -1 })

    const stopped = act(room, onPortal, 'bd', [])

    expect(stopped.b).toEqual([3, 3, 0, -1])
    expect(stopped.cube).toEqual([1, 2])
    expect(stopped.cubeFace).toBe(1)
  })

  it('brings a cube that nothing has pushed out of a floor portal to rest on the right', () => {
    const room = chamberOf(['#######', '#     #', '#     #', '#######'], [2, 2])
    const onPortal = stateIn(room, { a: [1, 3, 0, -1], cube: [1, 2] })

    const out = act(room, onPortal, 'bd', [])

    expect(out.b).toEqual([3, 3, 0, -1])
    expect(out.cube).toEqual([4, 2])
    expect(out.cubeFace).toBe(1)
  })

  it('steps a cube that nothing has pushed to the right even while you face left', () => {
    const room = chamberOf(['#######', '#     #', '#     #', '#######'], [3, 2])
    const portals = stateIn(room, { a: [1, 3, 0, -1], b: [4, 3, 0, -1], cube: [1, 1] })

    const out = act(room, portals, 'L', [])

    expect(out.face).toBe(-1)
    expect(out.cube).toEqual([5, 2])
  })

  it('brings a cube pushed into a wall portal out of its floor partner on the side it was pushed', () => {
    const room = chamberOf(['##########', '#        #', '#        #', '##########'], [2, 2], {
      cube: [1, 2],
    })
    const portals = stateIn(room, { a: [0, 2, 1, 0], b: [6, 3, 0, -1] })

    const pushed = act(room, portals, 'L', [])

    expect(pushed.cube).toEqual([5, 2])
    expect(pushed.cubeFace).toBe(-1)
    expect(spotOf(pushed)).toEqual([1, 2])
  })

  it('drops a pushed cube back into the floor portal with a wall on that side, until twelve passes stop it', () => {
    const room = chamberOf(['#####', '#   #', '#   #', '#####'], [2, 2], { cube: [1, 2] })
    const portals = stateIn(room, { a: [0, 2, 1, 0], b: [1, 3, 0, -1] })

    const stopped = act(room, portals, 'L', [])

    expect(stopped.cube).toEqual([1, 2])
    expect(stopped.cubeFace).toBe(-1)
    expect(spotOf(stopped)).toEqual([2, 2])
  })
})

// A door of one square at x 4 between you and the right of the room, and its button under x 2.
const DOOR_ROOM = chamberOf(['#######', '#   # #', '#     #', '#######'], [1, 2], {
  button: [2, 3],
  door: [[4, 2]],
})

describe('the button and the door', () => {
  it('stops a shot at the cube, with no portal placed', () => {
    const corridor = chamberOf(CORRIDOR, [1, 1], { cube: [4, 1] })

    const shot = act(corridor, freshState(corridor), 'af', [])

    expect(shot.a).toBeNull()
    expect(shot.cube).toEqual([4, 1])
  })

  it('stops a shot at a shut door, with no portal placed on the door or past it', () => {
    const shot = act(DOOR_ROOM, freshState(DOOR_ROOM), 'af', [])

    expect(shot.a).toBeNull()
  })

  it('places no portal on a button', () => {
    const shot = act(DOOR_ROOM, freshState(DOOR_ROOM), 'ad', [])

    expect(shot.a).toBeNull()
  })

  it('places a portal past an open door, on the wall beyond', () => {
    const open = stateIn(DOOR_ROOM, { cube: [2, 2], isDoorOpen: true, x: 3 })

    const shot = act(DOOR_ROOM, open, 'af', [])

    expect(shot.a).toEqual([6, 2, -1, 0])
  })

  it('keeps the door shut, and solid, while the button is up', () => {
    const shut = act(DOOR_ROOM, stateIn(DOOR_ROOM, { x: 3 }), 'R', [])

    expect(shut.isDoorOpen).toBe(false)
    expect(spotOf(shut)).toEqual([3, 2])
  })

  it('holds the button down under you, which opens the door', () => {
    const onButton = act(DOOR_ROOM, freshState(DOOR_ROOM), 'R', [])

    expect(spotOf(onButton)).toEqual([2, 2])
    expect(onButton.isDoorOpen).toBe(true)
  })

  it('holds the button down under the cube, and you walk through the open door', () => {
    const withCube = { ...DOOR_ROOM, cube: [2, 2] as Spot }
    const open = stateIn(withCube, { x: 3 })

    const through = play(withCube, open, ['R', 'R'])

    expect(act(withCube, open, 'au', []).isDoorOpen).toBe(true)
    expect(spotOf(through)).toEqual([5, 2])
    expect(through.isDoorOpen).toBe(true)
  })

  it('does not shut the door on you, and shuts it once you are clear', () => {
    const inDoor = stateIn(DOOR_ROOM, { isDoorOpen: true, x: 4 })

    const stillIn = act(DOOR_ROOM, inDoor, 'au', [])
    const clear = act(DOOR_ROOM, stillIn, 'R', [])

    expect(stillIn.isDoorOpen).toBe(true)
    expect(spotOf(clear)).toEqual([5, 2])
    expect(clear.isDoorOpen).toBe(false)
  })

  it('does not shut the door on the cube', () => {
    const cubeInDoor = stateIn(DOOR_ROOM, { cube: [4, 2], isDoorOpen: true, x: 1 })

    const held = act(DOOR_ROOM, cubeInDoor, 'au', [])

    expect(held.isDoorOpen).toBe(true)
    expect(held.cube).toEqual([4, 2])
  })
})

describe('coming to rest', () => {
  // A shaft at x 1 over a floor portal, whose partner flings along row 5 to the left.
  const SHAFT = [
    '##########',
    '# #      #',
    '# #      #',
    '# #      #',
    '# #      #',
    '# #      #',
    '# #      #',
    '##########',
  ]

  it('rests the lower of you and the cube first, so the cube falls the whole way after you', () => {
    const shaft = chamberOf(SHAFT, [1, 4])
    const portals = stateIn(shaft, { a: [1, 7, 0, -1], b: [9, 5, -1, 0], cube: [1, 1] })

    const rested = act(shaft, portals, 'au', [])

    // You fall two squares and fly two; the cube then falls five and flies five.
    expect(spotOf(rested)).toEqual([7, 6])
    expect(rested.cube).toEqual([4, 6])
  })
})

describe('solving with the cube', () => {
  // The door, two squares at x 5, is the only way to the exit, and no wall a shot can reach puts you
  // past it. Its button is two squares from it, so the door shuts behind you if you hold the button
  // yourself: only the cube can.
  const CUBE_CHAMBER: Chamber = {
    button: [3, 4],
    cube: [2, 3],
    door: [
      [5, 2],
      [5, 3],
    ],
    exit: [8, 3],
    grid: ['##########', '#    ##  #', '#        #', '#   #    #', '##########'],
    start: [1, 3],
  }

  it('finds moves that, played through act, end on the exit with the cube on the button', () => {
    const solved = solveChamber(CUBE_CHAMBER, freshState(CUBE_CHAMBER), MOST_POSITIONS)

    expect(solved).not.toBeNull()
    const end = play(CUBE_CHAMBER, freshState(CUBE_CHAMBER), solved?.moves ?? [])
    expect(end.won).toBe(true)
    expect(spotOf(end)).toEqual([8, 3])
    expect(end.cube).toEqual([3, 3])
  })

  it('finds no way out of the same chamber without the cube', () => {
    const noCube: Chamber = { ...CUBE_CHAMBER, cube: undefined }

    expect(solveChamber(noCube, freshState(noCube), MOST_POSITIONS)).toBeNull()
  })
})
