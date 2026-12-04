/** A square of a chamber, across then down, counted from the top left. */
export type Spot = readonly [x: number, y: number]

/**
 * A chamber seen side on, as page 4's JSON keeps it: each row a string, `#` a wall and a space open.
 * It may have one cube (where it starts), one button (a square of the floor, so a wall in `grid`)
 * and one door (open squares in `grid`, solid while the door is shut), spec decision 5.
 */
export type Chamber = {
  button?: Spot
  cube?: Spot
  door?: readonly Spot[]
  exit: Spot
  grid: readonly string[]
  start: Spot
}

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
 * look, the two portals (`a` fired by `z`, `b` by `x`), and whether you stand on the exit. Then the
 * cube, if the chamber has one, the way it was last pushed (right until it is first pushed), and
 * whether the door is open, which a door held open by you or the cube standing in it needs.
 */
export type PortalState = {
  a: Portal | null
  aim: Aim
  b: Portal | null
  cube: Spot | null
  cubeFace: Facing
  face: Facing
  isDoorOpen: boolean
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

// Rounds of coming to rest in one move: the lower of you and the cube, then the other, again while
// either moves or the door changes. Two bodies need few; this bounds a door opening under one.
const MOST_REST_ROUNDS = 8

/** You or the cube. */
type Who = 'cube' | 'you'

/** A body's place and the way it steps aside out of a floor portal. */
type Body = { face: Facing; x: number; y: number }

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

function isAt(spot: Spot | null | undefined, x: number, y: number): boolean {
  return spot !== null && spot !== undefined && spot[0] === x && spot[1] === y
}

/**
 * The door as it stands mid-move: it shuts the moment its button comes up unless you or the cube
 * are in it, so leaving the button through a portal does not carry you through an open door.
 */
function isShutDoor(chamber: Chamber, state: PortalState, x: number, y: number): boolean {
  return (chamber.door ?? []).some((spot) => isAt(spot, x, y)) && !isDoorOpenNow(chamber, state)
}

/** A square nothing can pass: a wall or a shut door, and to each of you the other. */
function isSolid(chamber: Chamber, state: PortalState, who: Who, x: number, y: number): boolean {
  const other = who === 'you' ? isAt(state.cube, x, y) : state.x === x && state.y === y
  return isWall(chamber, x, y) || isShutDoor(chamber, state, x, y) || other
}

function bodyOf(state: PortalState, who: Who): Body {
  if (who === 'you') {
    return { face: state.face, x: state.x, y: state.y }
  }
  const [x, y] = state.cube ?? [0, 0]
  return { face: state.cubeFace, x, y }
}

/** Puts a body back in the state. The cube keeps the way it was last pushed. */
function place(state: PortalState, who: Who, body: Body): void {
  if (who === 'you') {
    state.face = body.face
    state.x = body.x
    state.y = body.y
  } else {
    state.cube = [body.x, body.y]
  }
}

function isButtonDown(chamber: Chamber, state: PortalState): boolean {
  const { button } = chamber
  if (button === undefined) {
    return false
  }
  const [x, y] = button
  return (state.x === x && state.y === y - 1) || isAt(state.cube, x, y - 1)
}

/** Open while the button is down, and never shut on you or the cube: it shuts once its squares are clear. */
function isDoorOpenNow(chamber: Chamber, state: PortalState): boolean {
  const door = chamber.door ?? []
  const isHeld = door.some(([x, y]) => (state.x === x && state.y === y) || isAt(state.cube, x, y))
  return isButtonDown(chamber, state) || (state.isDoorOpen && isHeld)
}

/** Where a chamber's play begins: on its start, facing right, looking ahead, with no portal fired. */
export function freshState(chamber: Chamber): PortalState {
  const [x, y] = chamber.start
  const state: PortalState = {
    a: null,
    aim: AHEAD,
    b: null,
    cube: chamber.cube ?? null,
    cubeFace: RIGHT,
    face: RIGHT,
    isDoorOpen: false,
    won: false,
    x,
    y,
  }
  state.isDoorOpen = isButtonDown(chamber, state)
  return state
}

/** Looks up or down. Pressing the same way again looks ahead. */
export function look(state: PortalState, way: 'd' | 'u'): PortalState {
  return { ...state, aim: state.aim === way ? AHEAD : way }
}

/** The passes through the two portals each of you has left in this move. */
type Passes = Record<Who, number>

/**
 * Gravity, floors that are portals, and the fling, for you or the cube: it flies out as far as it
 * fell in. Returns whether it moved. Only your squares go on `trail`.
 */
function settle(
  chamber: Chamber,
  state: PortalState,
  who: Who,
  passes: Passes,
  trail: Spot[],
): boolean {
  const body = bodyOf(state, who)
  const startX = body.x
  const startY = body.y
  let fallen = 0
  while (passes[who] > 0) {
    while (!isSolid(chamber, state, who, body.x, body.y + 1)) {
      body.y += 1
      fallen += 1
      mark(state, who, body, trail)
    }
    const out = otherSide(chamber, state, who, [body.x, body.y + 1, 0, UP])
    if (out === null) {
      break
    }
    passes[who] -= 1
    fallen = leavePortal(chamber, state, who, body, out, fallen, trail)
  }
  place(state, who, body)
  return body.x !== startX || body.y !== startY
}

/**
 * Records a body's step: in the state, so the button and the door see it mid-move, and on `trail`
 * when it is you.
 */
function mark(state: PortalState, who: Who, body: Body, trail: Spot[]): void {
  place(state, who, body)
  if (who === 'you') {
    trail.push([body.x, body.y])
  }
}

function samePortal(portal: Portal | null, other: Portal): boolean {
  return portal !== null && portal.every((part, index) => part === other[index])
}

/**
 * The portal paired with the one on this face of a wall, when both are placed and the square in
 * front of the pair is clear: a portal whose other side is blocked acts as plain wall.
 */
function otherSide(chamber: Chamber, state: PortalState, who: Who, face: Portal): Portal | null {
  let out: Portal | null = null
  if (samePortal(state.a, face)) {
    out = state.b
  } else if (samePortal(state.b, face)) {
    out = state.a
  }
  if (out === null) {
    return null
  }
  const [wallX, wallY, faceX, faceY] = out
  return isSolid(chamber, state, who, wallX + faceX, wallY + faceY) ? null : out
}

/**
 * Puts a body out of a portal, moving the way it faces, on to the square in front of it, which is
 * the one square at least. Out of a ceiling portal it keeps falling, so the fall so far carries on
 * and is returned. Otherwise it flies on until it has flown as many squares as it fell, stopping at
 * anything solid, and out of a floor portal it then steps aside the way it faces (you) or was last
 * pushed (the cube); the fall starts again.
 */
function leavePortal(
  chamber: Chamber,
  state: PortalState,
  who: Who,
  body: Body,
  out: Portal,
  fallen: number,
  trail: Spot[],
): number {
  const [wallX, wallY, faceX, faceY] = out
  body.x = wallX + faceX
  body.y = wallY + faceY
  mark(state, who, body, trail)
  if (faceX !== 0 && who === 'you') {
    body.face = faceX === RIGHT ? RIGHT : LEFT
  }
  if (faceY === DOWN) {
    return fallen
  }
  for (
    let flown = 1;
    flown < fallen && !isSolid(chamber, state, who, body.x + faceX, body.y + faceY);
    flown += 1
  ) {
    body.x += faceX
    body.y += faceY
    mark(state, who, body, trail)
  }
  if (faceY === UP && !isSolid(chamber, state, who, body.x + body.face, body.y)) {
    body.x += body.face
    mark(state, who, body, trail)
  }
  return 0
}

/**
 * After a move, the lower of you and the cube comes to rest first, then the other, round again
 * while either moves or the door opens or shuts. Then whether you stand on the exit.
 */
function rest(chamber: Chamber, state: PortalState, trail: Spot[]): PortalState {
  const passes: Passes = { cube: MOST_PASSES, you: MOST_PASSES }
  for (let round = 0; round < MOST_REST_ROUNDS; round += 1) {
    const isCubeLower = state.cube !== null && state.cube[1] > state.y
    const order: readonly Who[] =
      state.cube === null ? ['you'] : isCubeLower ? ['cube', 'you'] : ['you', 'cube']
    const moved = order.map((who) => settle(chamber, state, who, passes, trail)).some(Boolean)
    const isDoorOpen = isDoorOpenNow(chamber, state)
    const isDoorChanged = isDoorOpen !== state.isDoorOpen
    state.isDoorOpen = isDoorOpen
    if (!moved && !isDoorChanged) {
      break
    }
  }
  state.won = state.x === chamber.exit[0] && state.y === chamber.exit[1]
  return state
}

/**
 * Pushes the cube in front of you one square, into the open or through a wall portal, and returns
 * whether it moved.
 */
function push(chamber: Chamber, state: PortalState, direction: Facing, trail: Spot[]): boolean {
  const cube = { ...bodyOf(state, 'cube'), face: direction }
  const toX = cube.x + direction
  const out = otherSide(chamber, state, 'cube', [toX, cube.y, -direction, 0])
  if (!isSolid(chamber, state, 'cube', toX, cube.y)) {
    cube.x = toX
  } else if (out !== null) {
    leavePortal(chamber, state, 'cube', cube, out, 0, trail)
  } else {
    return false
  }
  state.cubeFace = direction
  place(state, 'cube', cube)
  return true
}

/**
 * A square left or right, pushing a cube in the way, and stepping up on to a ledge or a cube that
 * cannot move, one square high, when there is room over you both. Walking into a portal on a wall
 * puts you out of the other, as leaving any portal does, so out of a floor portal you step aside
 * (spec decision 5, where its words overrule page 4's script).
 */
function walk(chamber: Chamber, from: PortalState, direction: Facing, trail: Spot[]): PortalState {
  const state = { ...from, aim: AHEAD, face: direction }
  const toX = from.x + direction
  if (isAt(state.cube, toX, from.y) && push(chamber, state, direction, trail)) {
    if (!isSolid(chamber, state, 'you', toX, from.y)) {
      state.x = toX
      trail.push([state.x, state.y])
    }
    return rest(chamber, state, trail)
  }
  const out = otherSide(chamber, state, 'you', [toX, from.y, -direction, 0])
  const you = bodyOf(state, 'you')
  if (!isSolid(chamber, state, 'you', toX, from.y)) {
    you.x = toX
    mark(state, 'you', you, trail)
  } else if (out !== null) {
    leavePortal(chamber, state, 'you', you, out, 0, trail)
  } else if (
    !isSolid(chamber, state, 'you', toX, from.y - 1) &&
    !isSolid(chamber, state, 'you', from.x, from.y - 1)
  ) {
    you.x = toX
    you.y -= 1
    mark(state, 'you', you, trail)
  }
  place(state, 'you', you)
  return rest(chamber, state, trail)
}

/**
 * Fires a portal the way you face, up at the ceiling over you, or down at the floor just ahead of
 * you, however far down, which is how you reach a pit from its edge. With anything solid straight
 * ahead, down is the floor under you. The shot stops at the first solid thing, the cube and a shut
 * door among them, and the portal opens there only on a wall that is not the button, facing back
 * the way the shot came; the face the other portal holds refuses it.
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
  const solidAhead = isSolid(chamber, from, 'you', from.x + from.face, from.y)
  let x = aim === 'd' && !solidAhead ? from.x + from.face : from.x
  let y = from.y
  while (!isSolid(chamber, from, 'you', x + stepX, y + stepY)) {
    x += stepX
    y += stepY
  }
  const hitX = x + stepX
  const hitY = y + stepY
  // `|| 0` keeps a face of 0 from being -0.
  const shot: Portal = [hitX, hitY, -stepX || 0, -stepY || 0]
  const isPortalWall = isWall(chamber, hitX, hitY) && !isAt(chamber.button, hitX, hitY)
  if (isPortalWall && !samePortal(portal === 'a' ? from.b : from.a, shot)) {
    state[portal] = shot
  }
  return rest(chamber, state, trail)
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

/**
 * A position's key for the search: where you stand, the way you face, the two portals, the cube and
 * the way it was last pushed, and whether the door is open.
 */
function positionKey(state: PortalState): string {
  const portalKey = (portal: Portal | null): string => (portal === null ? '-' : portal.join('.'))
  const cubeKey = state.cube === null ? '-' : state.cube.join('.')
  return [
    state.x,
    state.y,
    state.face,
    portalKey(state.a),
    portalKey(state.b),
    cubeKey,
    state.cubeFace,
    state.isDoorOpen,
  ].join('|')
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
