"""Builds minigames-page-4: two things to confirm (the maze's key bar, the shaded bricks), then the portal game.

The portal chamber on this page is playable: its rules and its solver are the script at the bottom,
so the numbers the page quotes about the solver are read from the page itself in a browser.
"""

import json
import sys
from pathlib import Path

import build_page2 as maze_page
import build_page3 as stack_page
import falling_pieces as fp

SCRATCH = Path("/Users/zack/.hermes/cache/scratch/minigames-companion")
SCREEN_DIR = SCRATCH / ".superpowers/brainstorm/43195-1795895881/content"
PAGE_ID = "minigames-page-4"

MAZE_SEEDS = (326, 147, 190, 102, 188, 37)
SHADES_IN_TURN = 4
FRAMES_A_SECOND = 30
FALL_ROWS_A_SECOND_SQUARED = 40
WALK_SQUARES_A_SECOND = 8
FLING_KEEPS = 0.6

# Read from the playable chamber in a browser (see the check after the build). 0 means not read yet.
SOLVER_MOVES = 5
SOLVER_POSITIONS = 680

span = stack_page.span
key_bar = stack_page.key_bar
frame = stack_page.frame


# ---------- the maze: a numbered key bar, the list behind 1, and a new maze behind 2 ----------


def maze_record(seed: int) -> dict:
    maze = maze_page.Maze(*maze_page.MOCK_CELLS, seed)
    walls = [[maze.index((row, column)), "mz-lit-wall"] for row in range(maze.rows) for column in range(maze.columns) if not maze.tiles[row][column]]
    searches = {"fill": maze_page.dead_end_steps, "flood": maze_page.flood_steps, "walker": maze_page.walker_steps}
    return {
        "anims": {name: [[delay, stack_page.maze_changes(changes)] for delay, changes in search(maze)[0]] for name, search in searches.items()},
        "initial": walls + [[maze.index(maze.start), "mz-player", "@ "]],
    }


MAZES = [maze_record(seed) for seed in MAZE_SEEDS]
MAZE_ROWS, MAZE_COLUMNS = maze_page.MOCK.rows, maze_page.MOCK.columns
assert len({json.dumps(record["initial"]) for record in MAZES}) == len(MAZES), "the six mazes must all differ"


def maze_demo() -> str:
    title = span("t-title", "maze") + "   " + span("t-muted", "medium")
    rows = "\n".join(
        "".join(f'<span data-i="{row * MAZE_COLUMNS + column}">  </span>' for column in range(MAZE_COLUMNS))
        for row in range(MAZE_ROWS)
    )
    board = frame(
        f'<pre class="maze" data-maze-demo>{title}\n\n{rows}</pre>',
        key_bar([("←↑↓→", "move"), ("1", "solve"), ("2", "new maze"), ("3", "quit")]),
        "The buttons below stand in for the keys.",
    )
    searches = "".join(
        f'<button type="button" class="replay" data-maze-search="{name}">{label}</button>'
        for name, label in (("flood", "flood"), ("walker", "walker"), ("fill", "dead ends"))
    )
    return f"""<div class="pair">{board}
  <div class="buttons"><button type="button" class="replay" data-maze-action="solve">1 solve</button><button type="button" class="replay" data-maze-action="new">2 new maze</button></div>
  <div class="buttons" data-maze-list hidden><span class="list-label">solve with</span>{searches}</div>
</div>"""


# ---------- the falling blocks: bricks, in shades ----------


def brick_well(owner: dict, shade_of) -> str:
    rows = []
    for row in range(stack_page.WELL_HEIGHT - 1, -1, -1):
        cells = ""
        for column in range(stack_page.WELL_WIDTH):
            number = owner.get((row, column))
            cells += "<span>  </span>" if number is None else f'<span class="pc et eb el er tone{shade_of(number)}">  </span>'
        rows.append(f'<div class="row">{cells}</div>')
    return f'<div class="field"><div class="well">{"".join(rows)}</div></div>'


def touching_pairs_that_match(owner: dict, shade_of) -> int:
    pairs = set()
    for (row, column), number in owner.items():
        for beside in ((row + 1, column), (row, column + 1)):
            other = owner.get(beside)
            if other is not None and other != number and shade_of(other) == shade_of(number):
                pairs.add((min(number, other), max(number, other)))
    return len(pairs)


MID = stack_page.MID_WITH_FALLING
FULL = stack_page.FULL
in_turn = lambda number: number % SHADES_IN_TURN  # noqa: E731
MATCHES_MID = touching_pairs_that_match(MID, in_turn)
MATCHES_FULL = touching_pairs_that_match(FULL, in_turn)
never_touching_mid = stack_page.tones(MID)
never_touching_full = stack_page.tones(FULL)
assert touching_pairs_that_match(FULL, never_touching_full.get) == 0
assert MATCHES_MID > 0, "the mock should show the cost: a touching pair that shares a shade"


def stack_frames(*, changes_on_landing: bool) -> str:
    playing_shades = never_touching_mid.get if changes_on_landing else in_turn
    playing_caption = (
        "Your own play. Each piece took a new shade as it landed, so no two that touch match."
        if changes_on_landing
        else f"Your own play, shades taken in turn. {MATCHES_MID} pairs of touching pieces share a shade here."
    )
    playing = frame(
        stack_page.title_html("stack", "medium") + brick_well(MID, playing_shades), stack_page.PLAY_KEYS, playing_caption
    )
    solved = frame(
        stack_page.title_html("stack", "medium") + brick_well(FULL, never_touching_full.get),
        stack_page.DONE_KEYS,
        "After the solve: the solver knew where every piece would land, so no two that touch match.",
    )
    return f'<div class="storyboard">{playing}{solved}</div>'


# ---------- the portal game: one chamber, playable, and the same chamber run in real time ----------

CHAMBER = [
    "###################",
    "#                 #",
    "#  @              #",
    "####              #",
    "####              #",
    "####     E        #",
    "####     ####     #",
    "####              #",
    "####              #",
    "####              #",
    "###################",
]
CHAMBER_WIDTH = len(CHAMBER[0])
assert all(len(row) == CHAMBER_WIDTH for row in CHAMBER) and 2 * CHAMBER_WIDTH <= stack_page.NARROWEST_COLUMNS


def find(mark: str) -> list[int]:
    for y, row in enumerate(CHAMBER):
        if mark in row:
            return [row.index(mark), y]
    raise AssertionError(mark)


START, EXIT = find("@"), find("E")
CHAMBER_DATA = {"exit": EXIT, "grid": [row.replace("@", " ").replace("E", " ") for row in CHAMBER], "start": START}


def chamber_cells(stage: str = "") -> str:
    rows = []
    for y, row in enumerate(CHAMBER):
        cells = "".join(f'<span data-i="{y * CHAMBER_WIDTH + x}">  </span>' for x in range(CHAMBER_WIDTH))
        rows.append(f'<div class="row">{cells}</div>')
    stage_attribute = f' data-stage="{stage}"' if stage else ""
    return f'<div class="chamber"{stage_attribute}>{"".join(rows)}</div>'


def chamber_initial() -> list:
    changes = [
        [y * CHAMBER_WIDTH + x, "mz-lit-wall"] for y, row in enumerate(CHAMBER) for x, mark in enumerate(row) if mark == "#"
    ]
    return changes + [[EXIT[1] * CHAMBER_WIDTH + EXIT[0], "ex", ">>"]]


def real_time_run() -> list:
    """The same way out, moved by time and gravity and drawn in whichever square the player is over."""
    frames: list[tuple[float, float, str]] = []
    events: dict[int, list] = {}
    x, y = float(START[0]), float(START[1])

    def hold(count: int, glyph: str) -> None:
        frames.extend([(x, y, glyph)] * count)

    hold(8, "@>")
    hold(8, "@v")
    events[len(frames)] = [(START[0] + 1) + (len(CHAMBER) - 1) * CHAMBER_WIDTH, "pa", "()"]
    hold(10, "@>")
    events[len(frames)] = [(CHAMBER_WIDTH - 1) + START[1] * CHAMBER_WIDTH, "pb", "[]"]
    hold(10, "@>")
    walk_frames = round(FRAMES_A_SECOND / WALK_SQUARES_A_SECOND)
    for step in range(1, walk_frames + 1):
        frames.append((START[0] + step / walk_frames, y, "@>"))
    x = START[0] + 1.0
    floor_row = len(CHAMBER) - 2
    tick = 0
    while True:
        tick += 1
        seconds = tick / FRAMES_A_SECOND
        fallen = 0.5 * FALL_ROWS_A_SECOND_SQUARED * seconds**2
        if START[1] + fallen >= floor_row + 0.5:
            break
        frames.append((x, START[1] + fallen, "@>"))
    speed = FALL_ROWS_A_SECOND_SQUARED * seconds * FLING_KEEPS
    tick = 0
    while True:
        seconds = tick / FRAMES_A_SECOND
        x = CHAMBER_WIDTH - 1.5 - speed * seconds
        y = START[1] + 0.5 * FALL_ROWS_A_SECOND_SQUARED * seconds**2
        if y >= EXIT[1]:
            break
        frames.append((x, y, "<@"))
        tick += 1
    y = float(EXIT[1])
    assert CHAMBER[EXIT[1] + 1][int(x)] == "#", "the fling must land on the platform"
    while x > EXIT[0]:
        frames.append((x, y, "<@"))
        x -= WALK_SQUARES_A_SECOND / FRAMES_A_SECOND
    hold(4, "<@")
    frames[-4:] = [(float(EXIT[0]), y, "<@")] * 4

    steps = []
    previous = None
    for number, (at_x, at_y, glyph) in enumerate(frames):
        index = int(at_y) * CHAMBER_WIDTH + int(at_x)
        changes = [events[number]] if number in events else []
        if previous is not None and previous != index:
            changes.append([previous, ""])
        changes.append([index, "mz-player", glyph])
        steps.append([round(1000 / FRAMES_A_SECOND), changes])
        previous = index
    return steps


LIVE_STEPS = real_time_run()
STAGES = {
    "chamber-live": {
        "anims": {"run": LIVE_STEPS},
        "auto": "run",
        "blank": "  ",
        "initial": chamber_initial() + [[START[1] * CHAMBER_WIDTH + START[0], "mz-player", "@>"]],
    }
}
PORTAL_KEYS = key_bar([("←→", "walk"), ("↑↓", "look"), ("z x", "portals"), ("1", "solve"), ("2", "restart"), ("3", "quit")])


def chamber_title() -> str:
    return stack_page.title_html("chamber", "easy")


PLAYABLE = f"""<div class="pair">{frame(chamber_title() + '<div class="chamber" data-chamber="play" tabindex="0"></div>', PORTAL_KEYS, '<span data-chamber-status>Click the chamber, then use the keys. Left and right walk. Up and down look. z and x fire the two portals the way you are looking.</span>')}
  <div class="buttons"><button type="button" class="replay" data-chamber-action="solve">1 solve</button><button type="button" class="replay" data-chamber-action="restart">2 restart</button></div>
</div>"""

LIVE = f"""<div class="pair">{frame(chamber_title() + chamber_cells("chamber-live"), PORTAL_KEYS, "Not playable: one run through the same chamber, timed by gravity, drawn square by square. It loops.")}
  <button type="button" class="replay" data-play-stage="chamber-live" data-play-anim="run" data-loop>Replay</button>
</div>"""

CUBE_ROOM = [
    "###################",
    "#                 #",
    "#                 #",
    "#            #    #",
    "#            #    #",
    "#            D    #",
    "#  @  C      D  E #",
    "########BB#########",
]


def cube_room(*, cube_on_button: bool) -> str:
    rows = []
    for y, row in enumerate(CUBE_ROOM):
        cells = ""
        for x, mark in enumerate(row):
            if cube_on_button and mark == "C":
                mark = " "
            if cube_on_button and y == 6 and x in (8, 9):
                mark = "C" if x == 8 else " "
            if cube_on_button and mark == "D":
                mark = " "
            if cube_on_button and mark == "@":
                mark = " "
            if cube_on_button and y == 6 and x == 12:
                mark = "@"
            cells += {
                "#": '<span class="mz-lit-wall">  </span>',
                "@": '<span class="mz-player">@&gt;</span>',
                "B": '<span class="btn">__</span>',
                "C": '<span class="cube">##</span>',
                "D": '<span class="door">||</span>',
                "E": '<span class="ex">&gt;&gt;</span>',
            }.get(mark, "<span>  </span>")
        rows.append(f'<div class="row">{cells}</div>')
    return f'<div class="chamber">{"".join(rows)}</div>'


CUBE_FRAMES = (
    '<div class="storyboard">'
    + frame(chamber_title() + cube_room(cube_on_button=False), PORTAL_KEYS, "A cube, a floor button and a shut door between you and the exit.")
    + frame(chamber_title() + cube_room(cube_on_button=True), PORTAL_KEYS, "Push the cube on to the button and the door opens.")
    + "</div>"
)

EXTRA_STYLE = """
<style>
.term .chamber { display: inline-block; outline: none; }
.term .chamber:focus { outline: 1px dashed #b3ffb3; outline-offset: 4px; }
.term .chamber .row { height: 13px; white-space: pre; text-align: left; }
.term .chamber .row span { display: inline-block; height: 13px; vertical-align: top; }
.pc.tone0 { background: #07a007; } .pc.tone1 { background: #00ff00; } .pc.tone2 { background: #b3ffb3; } .pc.tone3 { background: #a3c2a3; }
.pa { background: #00ff00; color: #000000; font-weight: 700; }
.pb { background: #b3ffb3; color: #000000; font-weight: 700; }
.ex { color: #00ff00; font-weight: 700; }
.btn { background: #07a007; color: #b3ffb3; }
.cube { background: #a3c2a3; color: #121212; }
.door { color: #00ff00; }
.list-label { font-size: 0.8rem; color: var(--text-secondary); align-self: center; }
[hidden] { display: none !important; }
</style>
"""

MAZE_SCRIPT = """
<script type="application/json" id="maze-demo-data">MAZEDATA</script>
<script>
(function () {
  var data = JSON.parse(document.getElementById('maze-demo-data').textContent);
  var root = document.querySelector('[data-maze-demo]');
  if (!root) { return; }
  var cells = {};
  root.querySelectorAll('[data-i]').forEach(function (cell) { cells[cell.getAttribute('data-i')] = cell; });
  var list = document.querySelector('[data-maze-list]');
  var current = 0;
  var run = 0;
  function paint(change) {
    var cell = cells[change[0]];
    cell.className = change[1];
    cell.textContent = change.length > 2 ? change[2] : '  ';
  }
  function show() {
    run += 1;
    Object.keys(cells).forEach(function (key) { cells[key].className = ''; cells[key].textContent = '  '; });
    data[current].initial.forEach(paint);
  }
  function play(name) {
    show();
    var mine = run;
    var steps = data[current].anims[name];
    var index = 0;
    var due = 0;
    var began = null;
    function tick(now) {
      if (mine !== run) { return; }
      if (began === null) { began = now + 300; }
      while (index < steps.length && due <= now - began) {
        steps[index][1].forEach(paint);
        due += steps[index][0];
        index += 1;
      }
      if (index < steps.length) { requestAnimationFrame(tick); }
    }
    requestAnimationFrame(tick);
  }
  function on(selector, handler) {
    document.querySelectorAll(selector).forEach(function (button) {
      button.addEventListener('click', function (event) {
        event.stopPropagation();
        event.preventDefault();
        handler(button);
      });
    });
  }
  on('[data-maze-action="solve"]', function () { list.hidden = false; });
  on('[data-maze-action="new"]', function () { current = (current + 1) % data.length; list.hidden = true; show(); });
  on('[data-maze-search]', function (button) { list.hidden = true; play(button.getAttribute('data-maze-search')); });
  show();
})();
</script>
""".replace("MAZEDATA", json.dumps(MAZES, separators=(",", ":")))

CHAMBER_SCRIPT = """
<script type="application/json" id="chamber-data">CHAMBERDATA</script>
<script>
(function () {
  var data = JSON.parse(document.getElementById('chamber-data').textContent);
  var root = document.querySelector('[data-chamber="play"]');
  if (!root) { return; }
  var status = document.querySelector('[data-chamber-status]');
  var grid = data.grid;
  var HEIGHT = grid.length;
  var WIDTH = grid[0].length;
  var STEP_MILLISECONDS = 45;
  var BETWEEN_MOVES_MILLISECONDS = 260;
  var MOST_PASSES = 12;
  var MOST_POSITIONS = 400000;
  var ACTIONS = ['L', 'R', 'af', 'au', 'ad', 'bf', 'bu', 'bd'];
  var cells = [];
  var x;
  var y;
  var row;
  var cell;
  for (y = 0; y < HEIGHT; y += 1) {
    row = document.createElement('div');
    row.className = 'row';
    cells.push([]);
    for (x = 0; x < WIDTH; x += 1) {
      cell = document.createElement('span');
      cell.textContent = '  ';
      row.appendChild(cell);
      cells[y].push(cell);
    }
    root.appendChild(row);
  }
  function isWall(atX, atY) {
    return atX < 0 || atY < 0 || atX >= WIDTH || atY >= HEIGHT || grid[atY].charAt(atX) === '#';
  }
  function fresh() {
    return { x: data.start[0], y: data.start[1], face: 1, aim: 'f', a: null, b: null, won: false };
  }
  function copy(s) {
    return { x: s.x, y: s.y, face: s.face, aim: s.aim, a: s.a, b: s.b, won: s.won };
  }
  // A portal is [wall x, wall y, x of the way it faces, y of the way it faces].
  function same(p, q) {
    return !!p && !!q && p[0] === q[0] && p[1] === q[1] && p[2] === q[2] && p[3] === q[3];
  }
  function otherSide(s, wallX, wallY, faceX, faceY) {
    var face = [wallX, wallY, faceX, faceY];
    if (same(s.a, face)) { return s.b; }
    if (same(s.b, face)) { return s.a; }
    return null;
  }
  // Gravity, floors that are portals, and the fling: you fly as far as you fell.
  function settle(s, trail) {
    var passes = 0;
    var fallen = 0;
    var out;
    var speed;
    var flown;
    while (passes < MOST_PASSES) {
      while (!isWall(s.x, s.y + 1)) { s.y += 1; fallen += 1; trail.push([s.x, s.y]); }
      out = otherSide(s, s.x, s.y + 1, 0, -1);
      if (!out) { break; }
      speed = Math.max(fallen, 1);
      s.x = out[0] + out[2];
      s.y = out[1] + out[3];
      trail.push([s.x, s.y]);
      if (out[2] !== 0) { s.face = out[2]; }
      fallen = 0;
      if (out[3] === 1) {
        fallen = speed;
      } else {
        for (flown = 1; flown < speed; flown += 1) {
          if (isWall(s.x + out[2], s.y + out[3])) { break; }
          s.x += out[2];
          s.y += out[3];
          trail.push([s.x, s.y]);
        }
        if (out[3] === -1 && !isWall(s.x + s.face, s.y)) { s.x += s.face; trail.push([s.x, s.y]); }
      }
      passes += 1;
    }
    s.won = s.x === data.exit[0] && s.y === data.exit[1];
  }
  function walk(from, direction, trail) {
    var s = copy(from);
    var toX = s.x + direction;
    var out;
    s.face = direction;
    s.aim = 'f';
    if (!isWall(toX, s.y)) {
      s.x = toX;
    } else {
      out = otherSide(s, toX, s.y, -direction, 0);
      if (out) {
        s.x = out[0] + out[2];
        s.y = out[1] + out[3];
        if (out[2] !== 0) { s.face = out[2]; }
      } else if (!isWall(toX, s.y - 1) && !isWall(s.x, s.y - 1)) {
        s.x = toX;
        s.y -= 1;
      } else {
        return s;
      }
    }
    trail.push([s.x, s.y]);
    settle(s, trail);
    return s;
  }
  // Up is the ceiling over you. Down is the floor just ahead, however far down, or under you at a wall.
  function fire(from, which, aim, trail) {
    var s = copy(from);
    var stepX = s.face;
    var stepY = 0;
    var atX = s.x;
    var atY = s.y;
    var shot;
    if (aim === 'u') { stepX = 0; stepY = -1; }
    if (aim === 'd') { stepX = 0; stepY = 1; if (!isWall(s.x + s.face, s.y)) { atX = s.x + s.face; } }
    while (!isWall(atX + stepX, atY + stepY)) { atX += stepX; atY += stepY; }
    shot = [atX + stepX, atY + stepY, -stepX, -stepY];
    s.aim = 'f';
    if (same(which === 'a' ? s.b : s.a, shot)) { return s; }
    s[which] = shot;
    settle(s, trail);
    return s;
  }
  function act(s, action, trail) {
    if (action === 'L') { return walk(s, -1, trail); }
    if (action === 'R') { return walk(s, 1, trail); }
    return fire(s, action.charAt(0), action.charAt(1), trail);
  }
  function keyOf(s) {
    return [s.x, s.y, s.face, s.a ? s.a.join('.') : '-', s.b ? s.b.join('.') : '-'].join('|');
  }
  // Breadth first over every position the chamber can be in, so the first way out found is a shortest one.
  function solve(from) {
    var queue = [from];
    var cameFrom = {};
    var head = 0;
    var s;
    var next;
    var nextKey;
    var moves;
    var at;
    var i;
    cameFrom[keyOf(from)] = null;
    while (head < queue.length && head < MOST_POSITIONS) {
      s = queue[head];
      head += 1;
      if (s.won) {
        moves = [];
        at = keyOf(s);
        while (cameFrom[at]) { moves.unshift(cameFrom[at][1]); at = cameFrom[at][0]; }
        return { moves: moves, positions: head };
      }
      for (i = 0; i < ACTIONS.length; i += 1) {
        next = act(s, ACTIONS[i], []);
        nextKey = keyOf(next);
        if (!(nextKey in cameFrom)) { cameFrom[nextKey] = [keyOf(s), ACTIONS[i]]; queue.push(next); }
      }
    }
    return null;
  }
  var state = fresh();
  var busy = false;
  var run = 0;
  function glyph(s) {
    if (s.aim === 'u') { return '@^'; }
    if (s.aim === 'd') { return '@v'; }
    return s.face > 0 ? '@>' : '<@';
  }
  function draw(s, at) {
    var px = at ? at[0] : s.x;
    var py = at ? at[1] : s.y;
    for (y = 0; y < HEIGHT; y += 1) {
      for (x = 0; x < WIDTH; x += 1) {
        cells[y][x].textContent = '  ';
        cells[y][x].className = isWall(x, y) ? 'mz-lit-wall' : '';
      }
    }
    cells[data.exit[1]][data.exit[0]].className = 'ex';
    cells[data.exit[1]][data.exit[0]].textContent = '>>';
    if (s.a) { cells[s.a[1]][s.a[0]].className = 'pa'; cells[s.a[1]][s.a[0]].textContent = '()'; }
    if (s.b) { cells[s.b[1]][s.b[0]].className = 'pb'; cells[s.b[1]][s.b[0]].textContent = '[]'; }
    cells[py][px].className = 'mz-player';
    cells[py][px].textContent = glyph(s);
  }
  function say(text) { if (status) { status.textContent = text; } }
  function perform(action, done) {
    var trail = [];
    var next = act(state, action, trail);
    var mine = run;
    var index = 0;
    busy = true;
    function stepOn() {
      if (mine !== run) { return; }
      if (index < trail.length) {
        draw(next, trail[index]);
        index += 1;
        setTimeout(stepOn, STEP_MILLISECONDS);
        return;
      }
      state = next;
      draw(state, null);
      busy = false;
      if (state.won) { say('Out. Press 2 to start the chamber again.'); }
      if (done) { done(); }
    }
    stepOn();
  }
  function restart() {
    run += 1;
    busy = false;
    state = fresh();
    draw(state, null);
    say('Left and right walk. Up and down look. z and x fire the two portals the way you are looking.');
  }
  function runSolve() {
    var found;
    var index = 0;
    if (busy) { return; }
    if (state.won) { restart(); }
    found = solve(state);
    if (!found) { say('The search found no way out from here.'); return; }
    say('Shortest way out: ' + found.moves.length + ' moves, found after looking at ' + found.positions + ' positions.');
    function nextMove() {
      if (index >= found.moves.length) { return; }
      var move = found.moves[index];
      index += 1;
      perform(move, function () { setTimeout(nextMove, BETWEEN_MOVES_MILLISECONDS); });
    }
    nextMove();
  }
  root.addEventListener('keydown', function (event) {
    var name = event.key;
    var handled = true;
    if (name === 'ArrowLeft') { if (!busy && !state.won) { perform('L'); } }
    else if (name === 'ArrowRight') { if (!busy && !state.won) { perform('R'); } }
    else if (name === 'ArrowUp') { if (!busy) { state.aim = state.aim === 'u' ? 'f' : 'u'; draw(state, null); } }
    else if (name === 'ArrowDown') { if (!busy) { state.aim = state.aim === 'd' ? 'f' : 'd'; draw(state, null); } }
    else if (name === 'z' || name === 'Z') { if (!busy && !state.won) { perform('a' + state.aim); } }
    else if (name === 'x' || name === 'X') { if (!busy && !state.won) { perform('b' + state.aim); } }
    else if (name === '1') { runSolve(); }
    else if (name === '2') { restart(); }
    else { handled = false; }
    if (handled) { event.preventDefault(); event.stopPropagation(); }
  });
  root.addEventListener('click', function (event) { event.stopPropagation(); root.focus(); });
  function on(selector, handler) {
    document.querySelectorAll(selector).forEach(function (button) {
      button.addEventListener('click', function (event) { event.stopPropagation(); event.preventDefault(); handler(); });
    });
  }
  on('[data-chamber-action="solve"]', runSolve);
  on('[data-chamber-action="restart"]', restart);
  window.minigamesChamber = { solveFromStart: function () { return solve(fresh()); } };
  restart();
})();
</script>
""".replace("CHAMBERDATA", json.dumps(CHAMBER_DATA, separators=(",", ":")))

STAGE_PLAYER = stack_page.PLAYER_SCRIPT.split("</script>", 1)[1]
STAGE_SCRIPT = f'\n<script type="application/json" id="stage-data">{json.dumps(STAGES, separators=(",", ":"))}</script>' + STAGE_PLAYER

other = stack_page.other
SOLVER_LINE = (
    f"In the chamber below, the search looks at {SOLVER_POSITIONS:,} positions and finds a way out in {SOLVER_MOVES} moves; I read both numbers off this page in a browser."
    if SOLVER_MOVES
    else "The chamber below runs that search when you press solve."
)

page = f"""
<h2>Two things to confirm, then the portal game</h2>
<p class="subtitle">The maze's key bar and the shaded bricks, as I read your notes on page 3. Then four questions on the third game, with a chamber you can play.</p>

<div class="context-box">
  <h3>Settled on page 3, so not asked again</h3>
  <ul>
    <li>The falling-blocks game is called <code>stack</code>, with the seven four-square shapes. Its solve marks each spot before the piece falls, and it finishes your board when it can and empties the well when it cannot.</li>
    <li>Mazes are generated fresh every time, never picked from a stored set. Your words: they "should be generated so they are different each time".</li>
  </ul>
</div>

<h3 class="group">The maze</h3>

<section class="decision-question" data-question="q1">
  <h3>1. Is this the key bar you meant?</h3>
  <p>Your note: "it should be 1) solve 2) new maze 3) quit where 1 selected open the menu for B".</p>
  <div class="options">
    <div class="option" data-choice="q1-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>Yes: 1 solve, 2 new maze, 3 quit, and 1 opens the list of searches</h3>
        <p>The arrow keys still move. My additions: the other two games get the same numbered bar, and Escape still quits without being shown. Here 2 steps through six mazes the same program carved ahead of time; the game itself carves a new one every time.</p>
        {maze_demo()}
      </div>
    </div>
    {other("q1")}
  </div>
</section>

<h3 class="group">stack</h3>

<section class="decision-question" data-question="q2">
  <h3>2. Bricks in shades: when does a piece get its shade?</h3>
  <p>Your note: "Shades of one color is correct but they should still be bricks like C". Every square has its line now. With a line round every square, the shade is the only thing that shows where one piece ends and the next begins.</p>
  <div class="options">
    <div class="option" data-choice="q2-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>A piece keeps the shade it falls with</h3>
        <p>In your own play each new piece takes the next of four shades in turn. Nothing changes when it lands, which is one of the things the court named. In the solve the solver knows where every piece will land, so it hands each one a shade its neighbours will not have; where it is finishing your board it does the same around your pieces as far as four shades allow. Cost: in your own play two touching pieces sometimes share a shade.</p>
        {stack_frames(changes_on_landing=False)}
      </div>
    </div>
    <div class="option" data-choice="q2-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>A piece takes its shade as it lands</h3>
        <p>Workable. Touching pieces never match, in play or in the solve. Cost: a piece changes as it lands, and the summary lists "the way they change when they enter 'lock-down' mode" and "color changes" among what Tetris protected.</p>
        {stack_frames(changes_on_landing=True)}
      </div>
    </div>
    {other("q2")}
  </div>
</section>

<h3 class="group">The portal game</h3>

<div class="context-box">
  <h3>What you pointed at</h3>
  <p>"It's more like the 2D flash version", with <a href="https://portal.wecreatestuff.com/" target="_blank" rel="noopener">portal.wecreatestuff.com</a>. I read that page and looked at two of its screenshots. It shows a whole test chamber side on, on one screen, with a number by the way in and a door for the way out. You walk and jump, aim with the mouse, and place a blue and a yellow portal on walls and floors. One screenshot shows the two portals side by side on a pit floor with arrows down into one and up out of the other. The other shows a cube on a floor button, two more buttons, and a beam across a gap. The page lists over 40 levels, with energy balls, cubes, turrets and a crusher.</p>
  <h3>What a terminal changes</h3>
  <ul>
    <li>There the player moves freely and aims at any angle. Here everything sits on a grid of squares in one colour, and the games so far take the keyboard and nothing else. Questions 3 and 4 are about that.</li>
    <li>Your note for this game does not mention solving itself, but the issue gives all three games a solve. Whether a program can solve a chamber depends on question 3.</li>
  </ul>
  <h3>My calls for this game (add a Context note to change any)</h3>
  <ul>
    <li>One chamber fills the screen, side on, drawn in lit cells like the maze. The two portals are told apart by shade and by mark, since there is no blue and yellow here.</li>
    <li>Three chambers, one each for easy, medium and hard. Easy is the size of the one below, 19 squares by 11, which fits the terminal's narrowest window.</li>
    <li>The chambers are drawn new for this site by whoever builds it, and are yours to approve by playing them. If the game moves a square at a time, the checks run the game's own solver over every chamber, so none can ship unsolvable.</li>
    <li>The key bar reads 1 solve, 2 restart, 3 quit, as on the maze.</li>
    <li>Nothing is taken from Valve's game or from the Flash version: no chamber layout, drawing, name or line. No Aperture, no GLaDOS, no Companion Cube, no turrets.</li>
  </ul>
</div>

<section class="decision-question" data-question="q3">
  <h3>3. How does it play?</h3>
  <p>The same chamber in both. The way out: a portal on the pit floor, a portal high on the far wall, and a step off the ledge.</p>
  <div class="options">
    <div class="option" data-choice="q3-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>A square at a time</h3>
        <p>Each press is one move, and falls and flights play out by themselves: you fly out of a portal as far as you fell into the other. It is a puzzle you think through, with no timing to get right, and it suits a grid. A program can solve it by trying every position the chamber can be in, nearest first, which is the maze's flood again. {SOLVER_LINE} Cost: it is not how the Flash version feels, which is run, jump and aim in real time. These rules are mine, made for this page.</p>
        {PLAYABLE}
      </div>
    </div>
    <div class="option" data-choice="q3-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>In real time, as the Flash version does</h3>
        <p>Workable, and the closest to what you linked: hold a key to run, press to jump, gravity and speed carried through portals. Cost: on squares this size the player moves in jumps of a whole square; the speeds and jump heights have to be set by feel, as you set the scroll; and a search cannot solve it, so the solve would replay a way out recorded for each chamber by hand.</p>
        {LIVE}
      </div>
    </div>
    {other("q3")}
  </div>
</section>

<section class="decision-question" data-question="q4">
  <h3>4. How do you aim a portal?</h3>
  <div class="options">
    <div class="option" data-choice="q4-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>Look, then fire, on the keyboard</h3>
        <p>As in the playable chamber: you fire the way you face, or up at the ceiling over you, or down at the floor just ahead of you, which is how you reach a pit from its edge. One key for each portal. Cost: three directions, where a mouse can pick any wall in sight, so chambers have to be drawn around straight shots.</p>
      </div>
    </div>
    <div class="option" data-choice="q4-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Click the wall, as the Flash version does</h3>
        <p>Workable: click any wall you have a clear line to, with the keys kept as a second way. Cost: it would be the one place the terminal's games need a mouse; a click in the terminal today hurries a running command and puts the keyboard back on the prompt, so the game would have to take clicks over while it is up; and the solver has many more shots to try at every position.</p>
      </div>
    </div>
    {other("q4")}
  </div>
</section>

<section class="decision-question" data-question="q5">
  <h3>5. What is in a chamber, in the first build?</h3>
  <p>The Flash version's turrets, energy balls and crusher are left out of both.</p>
  <div class="options">
    <div class="option" data-choice="q5-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>Portals, the fling, and a cube with a button and a door</h3>
        <p>The cube is what makes the later chambers more than one trick: it has to be got on to a button, through portals if need be, to open the way. You push it by walking into it, which is my call. Cost: a second moving thing for the rules, the solver and the checks.</p>
        {CUBE_FRAMES}
      </div>
    </div>
    <div class="option" data-choice="q5-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Portals and the fling only</h3>
        <p>Workable, and what the playable chamber above has. The cube becomes a later ticket. Cost: three chambers made of portals alone have less room to differ from each other.</p>
      </div>
    </div>
    {other("q5")}
  </div>
</section>

<section class="decision-question" data-question="q6">
  <h3>6. What is the command called?</h3>
  <p>No recommendation: the name is yours. None of these is taken by a command or an egg today.</p>
  <div class="options">
    <div class="option" data-choice="q6-a">
      <div class="letter">A</div>
      <div class="content"><h3><code>chamber</code></h3><p>Names the room you are trying to leave.</p></div>
    </div>
    <div class="option" data-choice="q6-b">
      <div class="letter">B</div>
      <div class="content"><h3><code>warp</code></h3><p>Names what the two doorways do.</p></div>
    </div>
    <div class="option" data-choice="q6-c">
      <div class="letter">C</div>
      <div class="content"><h3><code>portal</code></h3><p>An ordinary word, and the one anybody would try. It is also the title of Valve's game, and this would be a game made to play like it, which is nearer to their name than an egg that quotes a line.</p></div>
    </div>
    {other("q6")}
  </div>
</section>
{STAGE_SCRIPT}
{MAZE_SCRIPT}
{CHAMBER_SCRIPT}
<link rel="stylesheet" href="/files/decision-page-kit.css">
<script src="/files/decision-page-kit.js" data-page-id="{PAGE_ID}"></script>
"""

fragment = stack_page.STYLE + EXTRA_STYLE + page
assert "$" not in fragment, "a dollar sign in the fragment is rewritten by the server"
(SCRATCH / f"{PAGE_ID}.html").write_text(fragment, encoding="utf-8")
(SCRATCH / f"{PAGE_ID}-preview.html").write_text(stack_page.PREVIEW_HEAD + fragment, encoding="utf-8")
if "--go" in sys.argv:
    assert SOLVER_MOVES and SOLVER_POSITIONS, "read the solver's numbers off the preview first"
    (SCREEN_DIR / f"{PAGE_ID}.html").write_text(fragment, encoding="utf-8")
    print("pushed to", SCREEN_DIR / f"{PAGE_ID}.html")
print("page 4 bytes", len(fragment))
print("touching pairs that share a shade, shades in turn: mid-game", MATCHES_MID, "full board", MATCHES_FULL)
print("real-time run:", len(LIVE_STEPS), "frames,", round(len(LIVE_STEPS) / FRAMES_A_SECOND, 1), "seconds")
