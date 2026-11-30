"""Builds minigames-page-4: two things to confirm (the maze's key bar, the shaded bricks), then the portal game.

The portal chamber on this page is playable: its rules and its solver are the script in
`chamber_script.html`, so the numbers the page quotes about the solver are read from the page itself
in a browser.

Page 6 draws this page's chamber and boards from this module, so importing it carves and searches
six mazes and plays the real-time run, and writes nothing. Run it as `python3 build_page4.py
[--publish]` with MINIGAMES_OUT set; the page's own styles and its maze demo are `portal_style.css`
and `maze_demo_script.html` beside it.
"""

import json
import sys
from collections.abc import Callable
from typing import NamedTuple

import build_page2 as maze_page
import build_page3 as stack_page
import folders
from evidence_checks import require
from perfect_maze import (
    MILLISECONDS_A_SECOND,
    MOCK_CELLS,
    PLAYER_CODE,
    Maze,
    dead_end_steps,
    flood_steps,
)

PAGE_ID = "minigames-page-4"
STYLE_FILE = folders.HERE / "portal_style.css"
MAZE_SCRIPT_FILE = folders.HERE / "maze_demo_script.html"
CHAMBER_SCRIPT_FILE = folders.HERE / "chamber_script.html"

MAZE_SEEDS = (326, 147, 190, 102, 188, 37)
SHADES_IN_TURN = 4
FRAMES_A_SECOND = 30
FALL_ROWS_A_SECOND_SQUARED = 40
WALK_SQUARES_A_SECOND = 8
FLING_KEEPS = 0.6
# How long the run holds still, in frames: at the start (facing right, then looking down), after each portal, at the exit.
OPENING_HOLD_FRAMES = 8
PORTAL_HOLD_FRAMES = 10
EXIT_HOLD_FRAMES = 4
# The player is drawn in the square that holds their middle, half a square in from its edge.
HALF_SQUARE = 0.5

# Read off the playable chamber in the preview, in a browser. 0 means not read yet: `main` writes the
# preview to read them from first, and only then refuses to publish while either is still 0.
SOLVER_MOVES = 5
SOLVER_POSITIONS = 680

span = maze_page.span
key_bar = maze_page.key_bar
frame = stack_page.frame
other = maze_page.other
touching_pairs = stack_page.touching_pairs


class ChamberError(Exception):
    """A chamber drawing that lacks something the page needs from it."""


# ---------- the maze: a numbered key bar, the list behind 1, and a new maze behind 2 ----------


def maze_record(seed: int) -> dict[str, object]:
    """One of the demo's mazes: its walls and the player to start, and each search's steps as page 3's player reads them."""
    maze = Maze(*MOCK_CELLS, seed)
    walls: list[stack_page.StageChange] = [
        [maze.index((row, column)), maze_page.LIT_WALL.css_class]
        for row in range(maze.rows)
        for column in range(maze.columns)
        if not maze.is_open((row, column))
    ]
    searches = {"fill": dead_end_steps, "flood": flood_steps, "walker": maze_page.seeded_walker_steps}
    return {
        "anims": {
            name: [[delay, stack_page.maze_changes(changes)] for delay, changes in search(maze).steps]
            for name, search in searches.items()
        },
        "initial": walls + stack_page.maze_changes([[maze.index(maze.start), PLAYER_CODE]]),
    }


MAZES = [maze_record(seed) for seed in MAZE_SEEDS]
MAZE_ROWS, MAZE_COLUMNS = maze_page.MOCK.rows, maze_page.MOCK.columns
require(len({json.dumps(record["initial"]) for record in MAZES}) == len(MAZES), "the six mazes must all differ")


def maze_demo() -> str:
    """A blank maze for the demo script to draw the six mazes on, with buttons standing in for the keys."""
    rows = "\n".join(
        "".join(f'<span data-i="{row * MAZE_COLUMNS + column}">  </span>' for column in range(MAZE_COLUMNS))
        for row in range(MAZE_ROWS)
    )
    board = frame(
        f'<pre class="maze" data-maze-demo>{maze_page.title_row("medium")}\n\n{rows}</pre>',
        key_bar([("←↑↓→", "move"), ("1", "solve"), ("2", "new maze"), ("3", "quit")]),
        "The buttons below stand in for the keys.",
    )
    searches = "".join(
        f'<button type="button" class="replay" data-maze-search="{name}">{label}</button>'
        for name, label in (("flood", "flood"), ("walker", "walker"), ("fill", "dead ends"))
    )
    return f"""<div class="pair">{board}
  <div class="buttons"><button type="button" class="replay" data-maze-action="solve">1 solve</button><button type="button" class="replay" \
data-maze-action="new">2 new maze</button></div>
  <div class="buttons" data-maze-list hidden><span class="list-label">solve with</span>{searches}</div>
</div>"""


# ---------- the falling blocks: bricks, in shades ----------


def brick_well(owner: stack_page.Owner, shade_of: Callable[[int], int | None]) -> str:
    """A well of bricks, each piece in the shade given for its number."""
    rows = []
    for row in range(stack_page.WELL_HEIGHT - 1, -1, -1):
        cells = ""
        for column in range(stack_page.WELL_WIDTH):
            number = owner.get((row, column))
            cells += "<span>  </span>" if number is None else f'<span class="pc et eb el er tone{shade_of(number)}">  </span>'
        rows.append(f'<div class="row">{cells}</div>')
    return f'<div class="field"><div class="well">{"".join(rows)}</div></div>'


def touching_pairs_that_match(owner: stack_page.Owner, shade_of: Callable[[int], int | None]) -> int:
    """How many pairs of touching pieces share a shade."""
    return sum(1 for one, beside_number in touching_pairs(owner) if shade_of(one) == shade_of(beside_number))


def in_turn(number: int) -> int:
    """The shade a piece takes when shades are handed out in turn, as your own play does."""
    return number % SHADES_IN_TURN


MID = stack_page.MID_WITH_FALLING
FULL = stack_page.FULL
MATCHES_MID = touching_pairs_that_match(MID, in_turn)
MATCHES_FULL = touching_pairs_that_match(FULL, in_turn)
NEVER_TOUCHING_MID = stack_page.tones(MID)
NEVER_TOUCHING_FULL = stack_page.tones(FULL)
require(touching_pairs_that_match(FULL, NEVER_TOUCHING_FULL.get) == 0, "the solver's shades leave two touching pieces alike")
require(MATCHES_MID > 0, "the mock should show the cost: a touching pair that shares a shade")


def stack_frames(*, changes_on_landing: bool) -> str:
    """Question 2's pair of stills for one answer: your own play, and the board after the solve.

    Args:
        changes_on_landing: Each piece took its shade as it landed, rather than keeping the one it fell with.
    """
    playing_shades = NEVER_TOUCHING_MID.get if changes_on_landing else in_turn
    playing_caption = (
        "Your own play. Each piece took a new shade as it landed, so no two that touch match."
        if changes_on_landing
        else f"Your own play, shades taken in turn. {MATCHES_MID} pairs of touching pieces share a shade here."
    )
    playing = frame(
        stack_page.title_html("stack", "medium") + brick_well(MID, playing_shades), stack_page.PLAY_KEYS, playing_caption
    )
    solved = frame(
        stack_page.title_html("stack", "medium") + brick_well(FULL, NEVER_TOUCHING_FULL.get),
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
require(
    all(len(row) == CHAMBER_WIDTH for row in CHAMBER) and maze_page.CELL_WIDTH * CHAMBER_WIDTH <= stack_page.NARROWEST_COLUMNS,
    "the chamber's rows must be one width, and it must fit the terminal's narrowest window",
)


def find(mark: str) -> list[int]:
    """Where a mark is in the chamber, as [column, row].

    Raises:
        ChamberError: The chamber has no such mark.
    """
    for row_number, row in enumerate(CHAMBER):
        if mark in row:
            return [row.index(mark), row_number]
    raise ChamberError(f"the chamber has no {mark}")


START, EXIT = find("@"), find("E")
CHAMBER_DATA = {"exit": EXIT, "grid": [row.replace("@", " ").replace("E", " ") for row in CHAMBER], "start": START}


def chamber_cells(stage: str = "") -> str:
    """The chamber as blank squares, each holding its index, for a player to paint."""
    rows = []
    for row_number in range(len(CHAMBER)):
        cells = "".join(f'<span data-i="{row_number * CHAMBER_WIDTH + column}">  </span>' for column in range(CHAMBER_WIDTH))
        rows.append(f'<div class="row">{cells}</div>')
    stage_attribute = f' data-stage="{stage}"' if stage else ""
    return f'<div class="chamber"{stage_attribute}>{"".join(rows)}</div>'


def chamber_initial() -> list[stack_page.StageChange]:
    """What the chamber starts as, in a player's changes: its walls lit, and the exit."""
    changes: list[stack_page.StageChange] = [
        [row_number * CHAMBER_WIDTH + column, maze_page.LIT_WALL.css_class]
        for row_number, row in enumerate(CHAMBER)
        for column, mark in enumerate(row)
        if mark == "#"
    ]
    return changes + [[EXIT[1] * CHAMBER_WIDTH + EXIT[0], "ex", ">>"]]


class Frame(NamedTuple):
    """Where the player is in one frame of the run, in squares across and down, and how they are drawn."""

    across: float
    down: float
    glyph: str


def real_time_run() -> list[stack_page.StageStep]:
    """The same way out, moved by time and gravity and drawn in whichever square the player is over.

    Raises:
        CheckFailed: The fling out of the wall portal does not land on the exit's platform.
    """
    frames: list[Frame] = []
    events: dict[int, stack_page.StageChange] = {}
    across, down = float(START[0]), float(START[1])

    def hold(count: int, glyph: str) -> None:
        """Keep the player where they are for this many frames."""
        frames.extend([Frame(across, down, glyph)] * count)

    hold(OPENING_HOLD_FRAMES, "@>")
    hold(OPENING_HOLD_FRAMES, "@v")
    events[len(frames)] = [(START[0] + 1) + (len(CHAMBER) - 1) * CHAMBER_WIDTH, "pa", "()"]
    hold(PORTAL_HOLD_FRAMES, "@>")
    events[len(frames)] = [(CHAMBER_WIDTH - 1) + START[1] * CHAMBER_WIDTH, "pb", "[]"]
    hold(PORTAL_HOLD_FRAMES, "@>")
    walk_frames = round(FRAMES_A_SECOND / WALK_SQUARES_A_SECOND)
    for step in range(1, walk_frames + 1):
        frames.append(Frame(START[0] + step / walk_frames, down, "@>"))
    across = START[0] + 1.0
    floor_row = len(CHAMBER) - 2
    tick = 0
    while True:
        tick += 1
        seconds = tick / FRAMES_A_SECOND
        # Fallen from rest: half the acceleration times the time squared.
        fallen = 0.5 * FALL_ROWS_A_SECOND_SQUARED * seconds**2
        if START[1] + fallen >= floor_row + HALF_SQUARE:
            break
        frames.append(Frame(across, START[1] + fallen, "@>"))
    speed = FALL_ROWS_A_SECOND_SQUARED * seconds * FLING_KEEPS
    tick = 0
    while True:
        seconds = tick / FRAMES_A_SECOND
        across = CHAMBER_WIDTH - 1 - HALF_SQUARE - speed * seconds
        down = START[1] + 0.5 * FALL_ROWS_A_SECOND_SQUARED * seconds**2
        if down >= EXIT[1]:
            break
        frames.append(Frame(across, down, "<@"))
        tick += 1
    down = float(EXIT[1])
    require(CHAMBER[EXIT[1] + 1][int(across)] == "#", "the fling must land on the platform")
    while across > EXIT[0]:
        frames.append(Frame(across, down, "<@"))
        across -= WALK_SQUARES_A_SECOND / FRAMES_A_SECOND
    hold(EXIT_HOLD_FRAMES, "<@")
    frames[-EXIT_HOLD_FRAMES:] = [Frame(float(EXIT[0]), down, "<@")] * EXIT_HOLD_FRAMES
    return steps_from_frames(frames, events)


def steps_from_frames(frames: list[Frame], events: dict[int, stack_page.StageChange]) -> list[stack_page.StageStep]:
    """The run as the page's steps: each frame moves the player's square, with the portal that opens in it, if any."""
    steps = []
    previous = None
    for number, (across, down, glyph) in enumerate(frames):
        index = int(down) * CHAMBER_WIDTH + int(across)
        changes = [events[number]] if number in events else []
        if previous is not None and previous != index:
            changes.append([previous, ""])
        changes.append([index, maze_page.PLAYER.css_class, glyph])
        steps.append(stack_page.StageStep(round(MILLISECONDS_A_SECOND / FRAMES_A_SECOND), changes))
        previous = index
    return steps


LIVE_STEPS = real_time_run()
STAGES = {
    "chamber-live": {
        "anims": {"run": LIVE_STEPS},
        "auto": "run",
        "blank": stack_page.BLANK,
        "initial": chamber_initial() + [[START[1] * CHAMBER_WIDTH + START[0], maze_page.PLAYER.css_class, "@>"]],
    }
}
PORTAL_KEYS = key_bar([("←→", "walk"), ("↑↓", "look"), ("z x", "portals"), ("1", "solve"), ("2", "restart"), ("3", "quit")])


def chamber_title() -> str:
    """The line over the chamber."""
    return stack_page.title_html("chamber", "easy")


PLAYABLE_CAPTION = (
    "<span data-chamber-status>Click the chamber, then use the keys. Left and right walk. Up and down look."
    " z and x fire the two portals the way you are looking.</span>"
)
PLAYABLE_FRAME = frame(chamber_title() + '<div class="chamber" data-chamber="play" tabindex="0"></div>', PORTAL_KEYS, PLAYABLE_CAPTION)
PLAYABLE = f"""<div class="pair">{PLAYABLE_FRAME}
  <div class="buttons"><button type="button" class="replay" data-chamber-action="solve">1 solve</button><button type="button" \
class="replay" data-chamber-action="restart">2 restart</button></div>
</div>"""

LIVE_CAPTION = "Not playable: one run through the same chamber, timed by gravity, drawn square by square. It loops."
LIVE = f"""<div class="pair">{frame(chamber_title() + chamber_cells("chamber-live"), PORTAL_KEYS, LIVE_CAPTION)}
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
# The same room once the cube is on the button: the door has opened, and the player stands where it was.
CUBE_ROOM_OPEN = [
    "###################",
    "#                 #",
    "#                 #",
    "#            #    #",
    "#            #    #",
    "#                 #",
    "#       C   @   E #",
    "########BB#########",
]
CUBE_ROOM_SQUARES = {
    "#": f'<span class="{maze_page.LIT_WALL.css_class}">  </span>',
    "@": f'<span class="{maze_page.PLAYER.css_class}">@&gt;</span>',
    "B": '<span class="btn">__</span>',
    "C": '<span class="cube">##</span>',
    "D": '<span class="door">||</span>',
    "E": '<span class="ex">&gt;&gt;</span>',
}


def cube_room(rows: list[str]) -> str:
    """A room with a cube, a floor button and a door, drawn square by square from its rows."""
    drawn = []
    for row in rows:
        cells = "".join(CUBE_ROOM_SQUARES.get(mark, "<span>  </span>") for mark in row)
        drawn.append(f'<div class="row">{cells}</div>')
    return f'<div class="chamber">{"".join(drawn)}</div>'


CUBE_FRAMES = (
    '<div class="storyboard">'
    + frame(chamber_title() + cube_room(CUBE_ROOM), PORTAL_KEYS, "A cube, a floor button and a shut door between you and the exit.")
    + frame(chamber_title() + cube_room(CUBE_ROOM_OPEN), PORTAL_KEYS, "Push the cube on to the button and the door opens.")
    + "</div>"
)


# ---------- the page ----------


def extra_style() -> str:
    """The styles this page adds to page 3's: the chamber, the portals, the cube and its button. Page 6 uses them too."""
    return maze_page.style_block(STYLE_FILE.read_text(encoding="utf-8"))


def maze_script() -> str:
    """The script that steps through the six mazes and plays a search on the one shown, with their data."""
    data = json.dumps(MAZES, separators=maze_page.COMPACT_JSON)
    return MAZE_SCRIPT_FILE.read_text(encoding="utf-8").replace("MAZEDATA", data)


def chamber_script() -> str:
    """The playable chamber's rules, solver and drawing, with the chamber's data."""
    data = json.dumps(CHAMBER_DATA, separators=maze_page.COMPACT_JSON)
    return CHAMBER_SCRIPT_FILE.read_text(encoding="utf-8").replace("CHAMBERDATA", data)


SOLVER_LINE = (
    f"In the chamber below, the search looks at {SOLVER_POSITIONS:,} positions and finds a way out in {SOLVER_MOVES} moves;"
    " I read both numbers off this page in a browser."
    if SOLVER_MOVES
    else "The chamber below runs that search when you press solve."
)


def page_body() -> str:
    """The page's questions and mockups, after its styles."""
    return f"""
<h2>Two things to confirm, then the portal game</h2>
<p class="subtitle">The maze's key bar and the shaded bricks, as I read your notes on page 3. Then four questions on the third game, with \
a chamber you can play.</p>

<div class="context-box">
  <h3>Settled on page 3, so not asked again</h3>
  <ul>
    <li>The falling-blocks game is called <code>stack</code>, with the seven four-square shapes. Its solve marks each spot before the \
piece falls, and it finishes your board when it can and empties the well when it cannot.</li>
    <li>Mazes are generated fresh every time, never picked from a stored set. Your words: they "should be generated so they are different \
each time".</li>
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
        <p>The arrow keys still move. My additions: the other two games get the same numbered bar, and Escape still quits without being \
shown. Here 2 steps through six mazes the same program carved ahead of time; the game itself carves a new one every time.</p>
        {maze_demo()}
      </div>
    </div>
    {other("q1")}
  </div>
</section>

<h3 class="group">stack</h3>

<section class="decision-question" data-question="q2">
  <h3>2. Bricks in shades: when does a piece get its shade?</h3>
  <p>Your note: "Shades of one color is correct but they should still be bricks like C". Every square has its line now. With a line round \
every square, the shade is the only thing that shows where one piece ends and the next begins.</p>
  <div class="options">
    <div class="option" data-choice="q2-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>A piece keeps the shade it falls with</h3>
        <p>In your own play each new piece takes the next of four shades in turn. Nothing changes when it lands, which is one of the \
things the court named. In the solve the solver knows where every piece will land, so it hands each one a shade its neighbours will not \
have; where it is finishing your board it does the same around your pieces as far as four shades allow. Cost: in your own play two \
touching pieces sometimes share a shade.</p>
        {stack_frames(changes_on_landing=False)}
      </div>
    </div>
    <div class="option" data-choice="q2-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>A piece takes its shade as it lands</h3>
        <p>Workable. Touching pieces never match, in play or in the solve. Cost: a piece changes as it lands, and the summary lists "the \
way they change when they enter 'lock-down' mode" and "color changes" among what Tetris protected.</p>
        {stack_frames(changes_on_landing=True)}
      </div>
    </div>
    {other("q2")}
  </div>
</section>

<h3 class="group">The portal game</h3>

<div class="context-box">
  <h3>What you pointed at</h3>
  <p>"It's more like the 2D flash version", with <a href="https://portal.wecreatestuff.com/" target="_blank" \
rel="noopener">portal.wecreatestuff.com</a>. I read that page and looked at two of its screenshots. It shows a whole test chamber side on, \
on one screen, with a number by the way in and a door for the way out. You walk and jump, aim with the mouse, and place a blue and a \
yellow portal on walls and floors. One screenshot shows the two portals side by side on a pit floor with arrows down into one and up out \
of the other. The other shows a cube on a floor button, two more buttons, and a beam across a gap. The page lists over 40 levels, with \
energy balls, cubes, turrets and a crusher.</p>
  <h3>What a terminal changes</h3>
  <ul>
    <li>There the player moves freely and aims at any angle. Here everything sits on a grid of squares in one colour, and the games so far \
take the keyboard and nothing else. Questions 3 and 4 are about that.</li>
    <li>Your note for this game does not mention solving itself, but the issue gives all three games a solve. Whether a program can solve \
a chamber depends on question 3.</li>
  </ul>
  <h3>My calls for this game (add a Context note to change any)</h3>
  <ul>
    <li>One chamber fills the screen, side on, drawn in lit cells like the maze. The two portals are told apart by shade and by mark, \
since there is no blue and yellow here.</li>
    <li>Three chambers, one each for easy, medium and hard. Easy is the size of the one below, 19 squares by 11, which fits the terminal's \
narrowest window.</li>
    <li>The chambers are drawn new for this site by whoever builds it, and are yours to approve by playing them. If the game moves a \
square at a time, the checks run the game's own solver over every chamber, so none can ship unsolvable.</li>
    <li>The key bar reads 1 solve, 2 restart, 3 quit, as on the maze.</li>
    <li>Nothing is taken from Valve's game or from the Flash version: no chamber layout, drawing, name or line. No Aperture, no GLaDOS, no \
Companion Cube, no turrets.</li>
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
        <p>Each press is one move, and falls and flights play out by themselves: you fly out of a portal as far as you fell into the \
other. It is a puzzle you think through, with no timing to get right, and it suits a grid. A program can solve it by trying every position \
the chamber can be in, nearest first, which is the maze's flood again. {SOLVER_LINE} Cost: it is not how the Flash version feels, which is \
run, jump and aim in real time. These rules are mine, made for this page.</p>
        {PLAYABLE}
      </div>
    </div>
    <div class="option" data-choice="q3-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>In real time, as the Flash version does</h3>
        <p>Workable, and the closest to what you linked: hold a key to run, press to jump, gravity and speed carried through portals. \
Cost: on squares this size the player moves in jumps of a whole square; the speeds and jump heights have to be set by feel, as you set the \
scroll; and a search cannot solve it, so the solve would replay a way out recorded for each chamber by hand.</p>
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
        <p>As in the playable chamber: you fire the way you face, or up at the ceiling over you, or down at the floor just ahead of you, \
which is how you reach a pit from its edge. One key for each portal. Cost: three directions, where a mouse can pick any wall in sight, so \
chambers have to be drawn around straight shots.</p>
      </div>
    </div>
    <div class="option" data-choice="q4-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Click the wall, as the Flash version does</h3>
        <p>Workable: click any wall you have a clear line to, with the keys kept as a second way. Cost: it would be the one place the \
terminal's games need a mouse; a click in the terminal today hurries a running command and puts the keyboard back on the prompt, so the \
game would have to take clicks over while it is up; and the solver has many more shots to try at every position.</p>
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
        <p>The cube is what makes the later chambers more than one trick: it has to be got on to a button, through portals if need be, to \
open the way. You push it by walking into it, which is my call. Cost: a second moving thing for the rules, the solver and the checks.</p>
        {CUBE_FRAMES}
      </div>
    </div>
    <div class="option" data-choice="q5-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Portals and the fling only</h3>
        <p>Workable, and what the playable chamber above has. The cube becomes a later ticket. Cost: three chambers made of portals alone \
have less room to differ from each other.</p>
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
      <div class="content"><h3><code>portal</code></h3><p>An ordinary word, and the one anybody would try. It is also the title of Valve's \
game, and this would be a game made to play like it, which is nearer to their name than an egg that quotes a line.</p></div>
    </div>
    {other("q6")}
  </div>
</section>
{stack_page.stage_data_script(STAGES)}{stack_page.stage_player()}
{maze_script()}
{chamber_script()}
<link rel="stylesheet" href="/files/decision-page-kit.css">
<script src="/files/decision-page-kit.js" data-page-id="{PAGE_ID}"></script>
"""


def fragment() -> str:
    """The page as the companion serves it: page 3's styles, this page's, then its body."""
    return stack_page.style() + extra_style() + page_body()


def main(arguments: list[str]) -> None:
    """Write page 4 and its preview into the output folder, publish it when asked, and print what it measured.

    Args:
        arguments: The command line after the script's name: nothing, or the publish flag.

    Raises:
        CheckFailed: Asked to publish before the solver's numbers were read off the preview.
    """
    publish = folders.publish_requested(arguments)
    page = fragment()
    folders.write_page(PAGE_ID, page, preview_head=maze_page.PREVIEW_HEAD)
    if publish:
        require(SOLVER_MOVES > 0 and SOLVER_POSITIONS > 0, "read the solver's numbers off the preview first")
        print(f"published to {folders.publish_page(PAGE_ID, page)}")
    run_seconds = round(len(LIVE_STEPS) / FRAMES_A_SECOND, 1)
    print(f"page 4 bytes {len(page)}")
    print(f"touching pairs that share a shade, shades in turn: mid-game {MATCHES_MID} full board {MATCHES_FULL}")
    print(f"real-time run: {len(LIVE_STEPS)} frames, {run_seconds} seconds")


if __name__ == "__main__":
    main(sys.argv[1:])
