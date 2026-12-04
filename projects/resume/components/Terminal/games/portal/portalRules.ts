/** A square of a chamber, across then down, counted from the top left. */
export type Spot = readonly [x: number, y: number]

/** A chamber seen side on, as page 4's JSON keeps it: each row a string, `#` a wall and a space open. */
export type Chamber = { exit: Spot; grid: readonly string[]; start: Spot }

/**
 * A portal: the wall square it is on, and the way it faces out of that wall, as page 4's script
 * keeps them. A portal in the floor faces up, `[x, y, 0, -1]`.
 */
export type Portal = readonly [wallX: number, wallY: number, faceX: number, faceY: number]

/** Where you look: down, ahead or up. */
type Aim = 'd' | 'f' | 'u'

/** Left or right, the ways you can face and walk. */
type Facing = -1 | 1

/**
 * Everything a chamber's play can change, page 4's `fresh()`: where you stand, the way you face and
 * look, the two portals (`a` fired by `z`, `b` by `x`), and whether you stand on the exit.
 */
export type PortalState = {
  a: Portal | null
  aim: Aim
  b: Portal | null
  face: Facing
  won: boolean
  x: number
  y: number
}

/** Every move a press can make, page 4's `ACTIONS`: walk left or right, or fire a portal ahead, up or down. */
export const PORTAL_ACTIONS = ['L', 'R', 'af', 'au', 'ad', 'bf', 'bu', 'bd'] as const

/** One move: `L` or `R` walks, and the rest fire portal `a` or `b` (`f` ahead, `u` up, `d` down). */
export type PortalAction = (typeof PORTAL_ACTIONS)[number]

/** A chain through the two portals stops after this many passes, page 4's `MOST_PASSES`. */
export const MOST_PASSES = 12

/** The most positions the solver looks at before it gives up, page 4's `MOST_POSITIONS`. */
export const MOST_POSITIONS = 400_000

const WALL = '#'
const RIGHT: Facing = 1
const LEFT: Facing = -1
// Rows count down from the top, so up is a step of -1.
const UP = -1
const DOWN = 1
// Every move ends looking ahead, so where you look is no part of a position the search walks.
const AHEAD: Aim = 'f'
// The rows a shot moves down at each step, for each aim.
const SHOT_ROW_STEP: Readonly<Record<Aim, number>> = { d: DOWN, f: 0, u: UP }

/** What a press does: walk a way, or fire one of the two portals where you aim. */
type Move = { direction: Facing; kind: 'walk' } | { aim: Aim; kind: 'fire'; portal: 'a' | 'b' }

const MOVES: Readonly<Record<PortalAction, Move>> = {
  L: { direction: LEFT, kind: 'walk' },
  R: { direction: RIGHT, kind: 'walk' },
  ad: { aim: 'd', kind: 'fire', portal: 'a' },
  af: { aim: 'f', kind: 'fire', portal: 'a' },
  au: { aim: 'u', kind: 'fire', portal: 'a' },
  bd: { aim: 'd', kind: 'fire', portal: 'b' },
  bf: { aim: 'f', kind: 'fire', portal: 'b' },
  bu: { aim: 'u', kind: 'fire', portal: 'b' },
}

/** Off the grid counts as wall, so a chamber without a border still holds you. */
function isWall(chamber: Chamber, x: number, y: number): boolean {
  const row = chamber.grid[y]
  return row === undefined || x < 0 || x >= row.length || row.charAt(x) === WALL
}

/** Where a chamber's play begins: on its start, facing right, looking ahead, with no portal fired. */
export function freshState(chamber: Chamber): PortalState {
  const [x, y] = chamber.start
  return { a: null, aim: AHEAD, b: null, face: RIGHT, won: false, x, y }
}

/** Looks up or down. Pressing the same way again looks ahead. */
export function look(state: PortalState, way: 'd' | 'u'): PortalState {
  return { ...state, aim: state.aim === way ? AHEAD : way }
}

/** Gravity, floors that are portals, and the fling: you fly out as far as you fell in. */
function settle(chamber: Chamber, state: PortalState, trail: Spot[]): void {
  let fallen = 0
  for (let passes = 0; passes < MOST_PASSES; passes += 1) {
    while (!isWall(chamber, state.x, state.y + 1)) {
      state.y += 1
      fallen += 1
      trail.push([state.x, state.y])
    }
    const out = otherSide(state, [state.x, state.y + 1, 0, UP])
    if (out === null) {
      break
    }
    fallen = leavePortal(chamber, state, out, fallen, trail)
  }
  state.won = state.x === chamber.exit[0] && state.y === chamber.exit[1]
}

function samePortal(portal: Portal | null, other: Portal): boolean {
  return portal !== null && portal.every((part, index) => part === other[index])
}

/** The portal paired with the one on this face of a wall, when both are placed. */
function otherSide(state: PortalState, face: Portal): Portal | null {
  if (samePortal(state.a, face)) {
    return state.b
  }
  if (samePortal(state.b, face)) {
    return state.a
  }
  return null
}

/**
 * Puts you out of a portal, moving the way it faces, on to the square in front of it, which is the
 * one square at least. Out of a ceiling portal you keep falling, so the fall so far carries on and
 * is returned. Otherwise you fly on until you have flown as many squares as you fell, stopping at a
 * wall, and out of a floor portal you then step aside the way you face; the fall starts again.
 */
function leavePortal(
  chamber: Chamber,
  state: PortalState,
  out: Portal,
  fallen: number,
  trail: Spot[],
): number {
  const [wallX, wallY, faceX, faceY] = out
  state.x = wallX + faceX
  state.y = wallY + faceY
  trail.push([state.x, state.y])
  if (faceX !== 0) {
    state.face = faceX === RIGHT ? RIGHT : LEFT
  }
  if (faceY === DOWN) {
    return fallen
  }
  for (
    let flown = 1;
    flown < fallen && !isWall(chamber, state.x + faceX, state.y + faceY);
    flown += 1
  ) {
    state.x += faceX
    state.y += faceY
    trail.push([state.x, state.y])
  }
  if (faceY === UP && !isWall(chamber, state.x + state.face, state.y)) {
    state.x += state.face
    trail.push([state.x, state.y])
  }
  return 0
}

/**
 * A square left or right, stepping up on to a ledge one square high when there is room over you
 * both. Walking into a portal on a wall puts you out of the other, as leaving any portal does, so
 * out of a floor portal you step aside (spec decision 5, where its words overrule page 4's script).
 */
function walk(chamber: Chamber, from: PortalState, direction: Facing, trail: Spot[]): PortalState {
  const state = { ...from, aim: AHEAD, face: direction }
  const toX = from.x + direction
  const out = otherSide(state, [toX, from.y, -direction, 0])
  if (!isWall(chamber, toX, from.y)) {
    state.x = toX
    trail.push([state.x, state.y])
  } else if (out !== null) {
    leavePortal(chamber, state, out, 0, trail)
  } else if (!isWall(chamber, toX, from.y - 1) && !isWall(chamber, from.x, from.y - 1)) {
    state.x = toX
    state.y -= 1
    trail.push([state.x, state.y])
  } else {
    return state
  }
  settle(chamber, state, trail)
  return state
}

/**
 * Fires a portal the way you face, up at the ceiling over you, or down at the floor just ahead of
 * you, however far down, which is how you reach a pit from its edge. With a wall straight ahead,
 * down is the floor under you. The portal lands on the first wall the shot meets, facing back the
 * way the shot came, and the face the other portal holds refuses it.
 */
function fire(
  chamber: Chamber,
  from: PortalState,
  aim: Aim,
  portal: 'a' | 'b',
  trail: Spot[],
): PortalState {
  const state = { ...from, aim: AHEAD }
  const stepX = aim === AHEAD ? from.face : 0
  const stepY = SHOT_ROW_STEP[aim]
  const wallAhead = isWall(chamber, from.x + from.face, from.y)
  let x = aim === 'd' && !wallAhead ? from.x + from.face : from.x
  let y = from.y
  while (!isWall(chamber, x + stepX, y + stepY)) {
    x += stepX
    y += stepY
  }
  // `|| 0` keeps a face of 0 from being -0.
  const shot: Portal = [x + stepX, y + stepY, -stepX || 0, -stepY || 0]
  if (samePortal(portal === 'a' ? from.b : from.a, shot)) {
    return state
  }
  state[portal] = shot
  settle(chamber, state, trail)
  return state
}

/**
 * Plays one move from a state and returns the state after it, leaving the given one as it was.
 * Falls and flights play out within the move, and `trail` gains every square passed, in order, for
 * drawing.
 */
export function act(
  chamber: Chamber,
  state: PortalState,
  action: PortalAction,
  trail: Spot[],
): PortalState {
  const move = MOVES[action]
  if (move.kind === 'walk') {
    return walk(chamber, state, move.direction, trail)
  }
  return fire(chamber, state, move.aim, move.portal, trail)
}

/** A position's key for the search: where you stand, the way you face and the two portals. */
function positionKey(state: PortalState): string {
  const portalKey = (portal: Portal | null): string => (portal === null ? '-' : portal.join('.'))
  return [state.x, state.y, state.face, portalKey(state.a), portalKey(state.b)].join('|')
}

/** How the search first reached a position: the move, and the position it was made from. */
type Reached = { action: PortalAction; fromKey: string } | null

function movesTo(reached: ReadonlyMap<string, Reached>, key: string): PortalAction[] {
  const moves: PortalAction[] = []
  let step = reached.get(key)
  while (step) {
    moves.unshift(step.action)
    step = reached.get(step.fromKey)
  }
  return moves
}

/**
 * The shortest way out from a state, by a breadth-first search over every position the chamber can
 * be in, so the first way out found is a shortest one. `positions` counts the positions looked at,
 * the last being the way out. Returns `null` when no way out is reachable, or none is found within
 * `limit` positions. Where you look is no part of a position: every move ends looking ahead.
 */
export function solveChamber(
  chamber: Chamber,
  from: PortalState,
  limit: number,
): { moves: readonly PortalAction[]; positions: number } | null {
  const reached = new Map<string, Reached>([[positionKey(from), null]])
  const queue = [from]
  let head = 0
  while (head < queue.length && head < limit) {
    const state = queue[head]
    head += 1
    if (state.won) {
      return { moves: movesTo(reached, positionKey(state)), positions: head }
    }
    for (const action of PORTAL_ACTIONS) {
      const next = act(chamber, state, action, [])
      const nextKey = positionKey(next)
      if (!reached.has(nextKey)) {
        reached.set(nextKey, { action, fromKey: positionKey(state) })
        queue.push(next)
      }
    }
  }
  return null
}
