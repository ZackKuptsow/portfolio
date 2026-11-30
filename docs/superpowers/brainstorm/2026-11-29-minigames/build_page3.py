"""Builds minigames-page-3: the falling-blocks game, and the way to choose between the maze's three searches.

Mockups are drawn in the site's own font file and colours. Every board is made by `falling_pieces.py`
and drawn by `well_drawing.py`, so each perfect board on the page is one the solver really found.

Pages 4 and 6 draw this page's boards, styles and player from this module, and page 7 its styles, so
importing it computes them and writes nothing. Run it as `python3 build_page3.py [--publish]` with
MINIGAMES_OUT set; the page's styles and its player are `stack_style.css` and `stage_player.html` beside it.
"""

import json
import random
import sys
from collections.abc import Sequence
from typing import NamedTuple

import build_page2 as maze_page
import falling_pieces
import folders
from evidence_checks import require
from maze_drawing import ANIMATION_MARKS, CELL_WIDTH, SOLID, animation_mark, board_rows, title_row
from page_parts import COMPACT_JSON, PREVIEW_HEAD, font_data, frame, key_bar, other, span, style_block
from perfect_maze import MILLISECONDS_A_SECOND, Change
from well_drawing import (
    BRACKETS_LOOK,
    BRICKS_LOOK,
    FIVE,
    FIVE_SQUARES,
    FOUR,
    FOUR_SQUARES,
    SOLID_LOOK,
    TONES_LOOK,
    WELL_HEIGHT,
    WELL_WIDTH,
    BoardNotDrawable,
    Cell,
    Owner,
    edges,
    next_piece_html,
    title_html,
    tones,
    well_html,
    with_falling,
)

PAGE_ID = "minigames-page-3"
STYLE_FILE = folders.HERE / "stack_style.css"
PLAYER_FILE = folders.HERE / "stage_player.html"

FIVE_SQUARE_WELL_WIDTH = 10
SOLVE_SEED = 4
FIVE_SQUARE_SEED = 3
MID_GAME_PIECES = 13
# The solve that starts over is shown part way: this many pieces down, and the next one falling.
HALF_BUILT_PIECES = 9
NARROWEST_COLUMNS = 38
SIDE_PANEL_COLUMNS = 8
SIDE_GAP_COLUMNS = 2
TITLE_ROWS = 2
# How many rows above its spot a falling piece is drawn: in the mid-game stills, and part way through a solve.
MID_GAME_FALL_ROWS = 5
PART_WAY_FALL_ROWS = 4
# A piece taken out from under the rest leaves a gap only if others cover at least this many of its squares.
COVERED_SQUARES_FOR_A_GAP = 2

START_TICK_MILLISECONDS = 80
TICK_SHRINKS_BY = 0.88
FASTEST_TICK_MILLISECONDS = 6
TARGET_HOLD_TICKS = 3

# What an empty square of a stage holds, and the mark on the solver's next spot.
BLANK = "  "
TARGET = "··"

StageChange = list[int | str]
"""One square repainted as this page's player reads it: [its index, its class], or [its index, its class, its text].

Page 2's player reads another form, [index, mark code], which is `perfect_maze.Change`; `maze_changes` turns one into the other.
"""


class StageStep(NamedTuple):
    """One tick of a stage this page's player plays: how long it lasts, and the squares repainted in it. Its data holds it as a pair."""

    milliseconds: int
    changes: list[StageChange]


require(
    CELL_WIDTH * WELL_WIDTH + SIDE_GAP_COLUMNS + SIDE_PANEL_COLUMNS <= NARROWEST_COLUMNS,
    "the well and the next piece beside it do not fit the terminal's narrowest window",
)
require(WELL_HEIGHT + TITLE_ROWS <= maze_page.DOUBLE_TEXT_ROWS, "the well and its title do not fit a laptop's screen with text at 200%")
require(
    (WELL_WIDTH * WELL_HEIGHT) % FOUR_SQUARES == 0 and (FIVE_SQUARE_WELL_WIDTH * WELL_HEIGHT) % FIVE_SQUARES == 0,
    "a well's squares do not divide by its pieces' squares, so no board can fill it",
)

PLAY_KEYS = key_bar([("←→", "move"), ("↑", "turn"), ("↓", "drop"), ("s", "solve"), ("q", "quit")])
DONE_KEYS = key_bar([("n", "new game"), ("q", "quit")])


# ---------- the boards on this page ----------

PERFECT_SEARCH = falling_pieces.must_fill(falling_pieces.Well.empty(WELL_WIDTH, WELL_HEIGHT), FOUR, random.Random(SOLVE_SEED))
PERFECT, PERFECT_SEARCH_STEPS = PERFECT_SEARCH.placements, PERFECT_SEARCH.steps
FIVE_PERFECT = falling_pieces.must_fill(
    falling_pieces.Well.empty(FIVE_SQUARE_WELL_WIDTH, WELL_HEIGHT), FIVE, random.Random(FIVE_SQUARE_SEED)
).placements
FULL = falling_pieces.piece_of_each_cell(PERFECT)
MID = falling_pieces.piece_of_each_cell(PERFECT, MID_GAME_PIECES)
FALLING_NOW = PERFECT[MID_GAME_PIECES]
NEXT_UP = PERFECT[MID_GAME_PIECES + 1].cells
MID_WITH_FALLING = with_falling(MID, FALLING_NOW, MID_GAME_FALL_ROWS)
require(len(FULL) == WELL_WIDTH * WELL_HEIGHT, "the perfect board does not fill the well")
require(len(MID_WITH_FALLING) == len(MID) + len(FALLING_NOW.cells), "the falling piece must not overlap the stack")
SHADES_FOR_FULL_BOARD = max(tones(FULL).values()) + 1
SHADE_WORDS = {3: "three", 4: "four"}


def look_frames(look: str) -> str:
    """One look's pair of stills: playing with a piece on its way down, and the perfect board after the solve."""
    playing = frame(
        title_html("blocks", "medium")
        + well_html(WELL_WIDTH, WELL_HEIGHT, MID_WITH_FALLING, look, side=next_piece_html(NEXT_UP, look)),
        PLAY_KEYS,
        "Playing, with a piece on its way down.",
    )
    solved = frame(
        title_html("blocks", "medium") + well_html(WELL_WIDTH, WELL_HEIGHT, FULL, look),
        DONE_KEYS,
        "After the solve: the perfect board.",
    )
    return f'<div class="storyboard">{playing}{solved}</div>'


def five_square_frames() -> str:
    """The five-square game's pair of stills: half its pieces down with the next falling, and its perfect board."""
    pieces_down = len(FIVE_PERFECT) // 2
    mid = falling_pieces.piece_of_each_cell(FIVE_PERFECT, pieces_down)
    playing = frame(
        title_html("blocks", "medium")
        + well_html(FIVE_SQUARE_WELL_WIDTH, WELL_HEIGHT, with_falling(mid, FIVE_PERFECT[pieces_down], PART_WAY_FALL_ROWS)),
        PLAY_KEYS,
        "Playing, with a five-square piece on its way down.",
    )
    solved = frame(
        title_html("blocks", "medium")
        + well_html(FIVE_SQUARE_WELL_WIDTH, WELL_HEIGHT, falling_pieces.piece_of_each_cell(FIVE_PERFECT)),
        DONE_KEYS,
        f"A perfect board of {len(FIVE_PERFECT)} five-square pieces, in a well 10 wide so the squares divide by five.",
    )
    return f'<div class="storyboard">{playing}{solved}</div>'


def board_with_a_gap() -> Owner:
    """A game someone was playing: the solver's first pieces with one taken out from under the rest, which leaves a gap.

    Raises:
        BoardNotDrawable: No piece of the mid-game board sits wholly under others.
    """
    owner = falling_pieces.piece_of_each_cell(PERFECT, MID_GAME_PIECES)
    for number in range(MID_GAME_PIECES):
        cells = [cell for cell, piece in owner.items() if piece == number]
        covered = sum(1 for row, column in cells if owner.get((row + 1, column), number) != number)
        open_above = sum(1 for row, column in cells if (row + 1, column) not in owner)
        if covered >= COVERED_SQUARES_FOR_A_GAP and open_above == 0:
            return {cell: piece for cell, piece in owner.items() if piece != number}
    raise BoardNotDrawable("no piece of the mid-game board sits wholly under others")


GAPPED = board_with_a_gap()
HALF_BUILT = falling_pieces.piece_of_each_cell(PERFECT, HALF_BUILT_PIECES)


def finishing_frames() -> str:
    """Question 3's second way: your board with no gap, then the solver filling the rest on top of it."""
    first = frame(
        title_html("blocks", "medium") + well_html(WELL_WIDTH, WELL_HEIGHT, MID),
        PLAY_KEYS,
        "Your game, with no gap under any piece. You press <code>s</code>.",
    )
    second = frame(
        title_html("blocks", "medium") + well_html(WELL_WIDTH, WELL_HEIGHT, FULL),
        DONE_KEYS,
        "The solver fills the rest of the well on top of what you built.",
    )
    return f'<div class="storyboard">{first}{second}</div>'


def restarting_frames() -> str:
    """Question 3's first way: your board, gaps and all, then a perfect board building from the floor."""
    first = frame(
        title_html("blocks", "medium") + well_html(WELL_WIDTH, WELL_HEIGHT, GAPPED),
        PLAY_KEYS,
        "Your game, gaps and all. You press <code>s</code>.",
    )
    part_way = with_falling(HALF_BUILT, PERFECT[HALF_BUILT_PIECES], PART_WAY_FALL_ROWS)
    second = frame(
        title_html("blocks", "medium") + well_html(WELL_WIDTH, WELL_HEIGHT, part_way),
        DONE_KEYS,
        "The well empties, and a perfect board builds from the floor (shown part way).",
    )
    return f'<div class="storyboard">{first}{second}</div>'


# ---------- the solve, as steps the page plays ----------


def piece_classes(cells: Sequence[Cell]) -> dict[Cell, str]:
    """Each square of a piece with its classes: lit, with a line on each side that faces out of the piece."""
    inside = set(cells)
    return {cell: "pc " + edges(cell, lambda beside: beside in inside) for cell in cells}


def piece_at(placement: falling_pieces.Placement, classes: dict[Cell, str], rows_from_floor: int) -> dict[int, str]:
    """A piece's squares by index, with their classes, when its own row 0 sits this many rows up the well."""
    return {
        (rows_from_floor + row) * WELL_WIDTH + placement.left + column: classes[(row, column)] for row, column in placement.cells
    }


def solve_steps(placements: Sequence[falling_pieces.Placement], *, marks_the_spot: bool) -> list[StageStep]:
    """The solve as steps: each piece falls a row a tick from the top to its spot, each one faster than the last.

    Args:
        placements: The solver's pieces, in landing order.
        marks_the_spot: Mark each piece's spot for a moment before it falls.
    """
    steps = []
    for number, placement in enumerate(placements):
        tick = max(FASTEST_TICK_MILLISECONDS, round(START_TICK_MILLISECONDS * TICK_SHRINKS_BY**number))
        classes = piece_classes(placement.cells)
        piece_height = max(row for row, _ in placement.cells) + 1
        resting = piece_at(placement, classes, placement.floor)
        if marks_the_spot:
            steps.append(StageStep(tick * TARGET_HOLD_TICKS, [[index, "tg", TARGET] for index in resting]))
        previous: dict[int, str] = {}
        for rows_from_floor in range(WELL_HEIGHT - piece_height, placement.floor - 1, -1):
            current = piece_at(placement, classes, rows_from_floor)
            changes: list[StageChange] = []
            for index in previous:
                if index not in current:
                    changes.append([index, "tg", TARGET] if marks_the_spot and index in resting else [index, ""])
            changes += [[index, css_class] for index, css_class in current.items()]
            steps.append(StageStep(tick, changes))
            previous = current
    return steps


def maze_kind(code: str) -> list[str]:
    """What a maze mark code paints, as this page's player reads it: a class, then the text unless it is the blank."""
    paint = animation_mark(code)
    return [paint.css_class] if paint.text == BLANK else [paint.css_class, paint.text]


MAZE_KINDS = {code: maze_kind(code) for code in ANIMATION_MARKS}


def maze_changes(changes: list[Change]) -> list[StageChange]:
    """A maze search's changes, from page 2's mark codes to this page's classes and text."""
    return [[index, *MAZE_KINDS[kind]] for index, kind in changes]


SOLVE_RUNS = {
    "solve-plain": solve_steps(PERFECT, marks_the_spot=False),
    "solve-marked": solve_steps(PERFECT, marks_the_spot=True),
}
STAGES = {
    "maze": {
        "anims": {
            name: [[delay, maze_changes(changes)] for delay, changes in animation["steps"]]
            for name, animation in maze_page.ANIMATION_DATA.items()
        },
        "auto": None,
        "blank": BLANK,
        "initial": maze_changes(maze_page.ANIMATION_DATA["flood"]["initial"]),
    },
    "solve-plain": {"anims": {"run": SOLVE_RUNS["solve-plain"]}, "auto": "run", "blank": BLANK, "initial": []},
    "solve-marked": {"anims": {"run": SOLVE_RUNS["solve-marked"]}, "auto": "run", "blank": BLANK, "initial": []},
}
SOLVE_SECONDS = {
    name: round(sum(step.milliseconds for step in steps) / MILLISECONDS_A_SECOND, 1)
    for name, steps in SOLVE_RUNS.items()
}

EMPTY_WELL: Owner = {}


def solve_frame(stage: str, caption: str) -> str:
    """An empty well for the page's player to play a solve in, with a button to play it again."""
    board = frame(
        title_html("blocks", "medium") + well_html(WELL_WIDTH, WELL_HEIGHT, EMPTY_WELL, stage=stage),
        DONE_KEYS,
        caption,
    )
    replay = f'<button type="button" class="replay" data-play-stage="{stage}" data-play-anim="run" data-loop>Replay</button>'
    return f'<div class="pair">{board}{replay}</div>'


# ---------- the maze's three searches ----------

MAZE = maze_page.MOCK
MAZE_BOARD = "\n".join(board_rows(MAZE, SOLID, {}, with_ids=True))


def maze_demo() -> str:
    """Page 2's maze with a button for each search, each playing on the same maze."""
    keys = key_bar([("1", "flood"), ("2", "walker"), ("3", "dead ends"), ("n", "new maze"), ("q", "quit")])
    board = frame(
        f'<pre class="maze" data-stage="maze">{title_row("medium")}\n\n{MAZE_BOARD}</pre>',
        keys,
        "Press one of the three buttons below, then another: each search plays on the same maze.",
    )
    buttons = "".join(
        f'<button type="button" class="replay" data-play-stage="maze" data-play-anim="{name}">{label}</button>'
        for name, label in (("flood", "1 flood"), ("walker", "2 walker"), ("fill", "3 dead ends"))
    )
    return f'<div class="pair">{board}<div class="buttons">{buttons}</div></div>'


def menu_frame(rows: list[str], keys: str, caption: str) -> str:
    """A menu on the game's screen, its lines set left."""
    return frame('<pre class="maze menu">' + "\n".join(rows) + "</pre>", keys, caption)


CHOOSER = menu_frame(
    [title_row("medium"), "", span("t-muted", "solve with"), "", span("menu-on", "> flood    "), "  walker   ", "  dead ends"],
    key_bar([("↑↓", "choose"), ("⏎", "watch"), ("esc", "back")]),
    "After <code>s</code>: a short list on the game's screen.",
)
OPENING_MENU = menu_frame(
    [
        span("t-title", "maze"),
        "",
        span("t-muted", "level    ") + "easy   " + span("menu-on", " medium ") + "   hard     ",
        span("t-muted", "search   ") + span("menu-on", " flood ") + "   walker   dead ends",
    ],
    key_bar([("↑↓", "row"), ("←→", "change"), ("⏎", "start"), ("q", "quit")]),
    "The opening menu grows a second row. <code>s</code> in the game then plays the search chosen here.",
)


# ---------- the page ----------


def css() -> str:
    """The page's styles as written, before the site's font is put in. Pages 4, 6 and 7 open with them too."""
    return STYLE_FILE.read_text(encoding="utf-8")


def style() -> str:
    """The page's styles, with the site's font inlined."""
    return style_block(css().replace("MAINFONT", font_data(folders.site_file(folders.SITE_FONT))))


def stage_data_script(stages: dict[str, dict[str, object]]) -> str:
    """The stages a page's player plays, as the data script it reads."""
    data = json.dumps(stages, separators=COMPACT_JSON)
    return f'\n<script type="application/json" id="stage-data">{data}</script>'


def stage_player() -> str:
    """The script that plays every stage on a page, from the data `stage_data_script` writes. Page 4 uses it too."""
    return PLAYER_FILE.read_text(encoding="utf-8")


def page_body() -> str:
    """The page's questions and mockups, after its styles."""
    return f"""
<h2>The falling-blocks game, and choosing between the maze's searches</h2>
<p class="subtitle">One question left over from the maze, then five on the falling-blocks game: the solve you described, drawn; what it \
does to a game in progress; how the pieces look; which pieces; and its name. The Tetris case is set out in the box before those.</p>

<div class="context-box">
  <h3>Settled on page 2, so not asked again</h3>
  <ul>
    <li>The maze has solid walls, drawn as lit cells.</li>
    <li>My reading of "default is A. setting should be added later for B": easy, medium and hard change only the maze's size. Seeing only \
where you have been is not in the first build; it comes later as a setting of its own, with its own ticket.</li>
  </ul>
</div>

<h3 class="group">The maze</h3>

<section class="decision-question" data-question="q1">
  <h3>1. You asked for "an option to decide between the three" searches. How does the visitor choose?</h3>
  <p>My reading: all three stay in the game and whoever is playing picks which one to watch.</p>
  <div class="options">
    <div class="option" data-choice="q1-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>Three keys, one for each search</h3>
        <p><code>1</code>, <code>2</code> and <code>3</code> replace the single <code>s</code>. After one search has played, another key \
plays a different one on the same maze, so the three can be compared. This one you can try here. Cost: three keys to explain in the key \
bar, which has to shorten to <code>1 2 3 solve</code> in a narrow window.</p>
        {maze_demo()}
      </div>
    </div>
    <div class="option" data-choice="q1-b">
      <div class="letter">B</div>
      <div class="content">
        <h3><code>s</code>, then a short list</h3>
        <p>Workable. The key bar keeps one solve key, and the list names the searches in full. Cost: two more presses every time, and \
comparing means going through the list again.</p>
        <div class="pair">{CHOOSER}</div>
      </div>
    </div>
    <div class="option" data-choice="q1-c">
      <div class="letter">C</div>
      <div class="content">
        <h3>A second row in the opening menu</h3>
        <p>Workable. The search is chosen with the level before the maze starts, and the later "see only where you have been" setting \
would be a third row here. Cost: you choose before you have seen the maze, and watching another search means quitting to the menu and \
getting a new maze.</p>
        <div class="pair">{OPENING_MENU}</div>
      </div>
    </div>
    {other("q1")}
  </div>
</section>

<h3 class="group">The falling-blocks game</h3>

<div class="context-box">
  <h3>What you said</h3>
  <blockquote>"It speeds up and each piece falls in its optimal spot but the lines don't disappear. This was a CS101 assignment that we \
did with python and turtle so would be cool to have it in my portfolio site"</blockquote>
  <h3>How I read it (add a Context note where I have it wrong)</h3>
  <ul>
    <li>When you play it yourself, a full line clears, as in the game you know. Only the solve leaves the lines, so the well fills into \
one board with no gaps: the perfect board.</li>
    <li>"Its optimal spot" is the spot that leaves no gap under the piece, and the last piece closes the top row.</li>
  </ul>
  <h3>Measured, and it shapes the solve</h3>
  <ul>
    <li>For the board to come out perfect every time, the solver has to choose which piece comes next. With pieces arriving in a random \
order a perfect board is usually out of reach: of 300 random orders, 20 could fill a well 6 by 6 exactly, 88 a well 8 by 6, and 84 a well \
8 by 8. I checked small wells only; one this game's size takes too long to check that way.</li>
    <li>Choosing the pieces, the solver finds a perfect board fast: over 200 tries on a well 12 by 12, half needed 127 steps of search or \
fewer. The slowest needed 167,321, so the build puts a limit on the search and starts over when one runs long.</li>
  </ul>
  <h3>My calls for this game (add a Context note to change any)</h3>
  <ul>
    <li>The well is 12 squares wide and 12 tall: a square, where the Tetris field is 10 wide and 20 tall. It fits the terminal's narrowest \
window (38 columns) and a 1280 by 800 laptop with text at 200%, so it is one size everywhere.</li>
    <li>Easy, medium and hard change how fast the pieces fall, and nothing else.</li>
    <li>Left and right move a piece, up turns it, down drops it, and the next piece shows beside the well.</li>
    <li>One colour. A piece looks the same falling and landed. No outline showing where a piece will land, no rows pushed up from below, \
and nothing fills the well when a game ends: the board rests and the key bar offers a new game or quit.</li>
    <li>Every word in these mockups is a placeholder, the game's name included (question 6).</li>
  </ul>
  <h3>The Tetris case, from the summary the issue links</h3>
  <p>I read <a href="https://www.loeb.com/en/insights/publications/2012/06/tetris-holding-llc-v-xio-interactive-inc" target="_blank" \
rel="noopener">Loeb &amp; Loeb's summary</a> of Tetris Holding v. Xio Interactive. I am not a lawyer. It is one district court's ruling, \
on a clone whose maker said she copied the game on purpose, and the court found the two "nearly identical".</p>
  <ul>
    <li>Not protected, in the summary's words: "the idea of a game that required one to rotate figures into a field".</li>
    <li>What Tetris said was copied, among 14 things:
      <blockquote>"the composition of the tetriminos (four square blocks, each block visually delineated, attached together to form seven \
different shapes) and their vivid coloring, the way the pieces fall from top to bottom, the way they appear to rotate, and the way they \
change when they enter 'lock-down' mode at the bottom of the screen, as well as the size, shape and depiction of the playing field on the \
screen."</blockquote></li>
    <li>What the court called protected choices:
      <blockquote>"the Tetris design, movement, playing field dimensions, display of 'garbage lines,' appearance of 'ghost' pieces, color \
changes and automatic fill-in of the game board at the end of the game"</blockquote></li>
    <li>And: "The style, design, shape and movement of the puzzle pieces were not inextricably connected to the ideas, rules and \
functioning of the game and therefore were protectible elements."</li>
    <li>"Tetris" is a trademark, so the command needs another name.</li>
  </ul>
  <p><strong>Two things in this design sit near that list, and they are yours to weigh.</strong> One is the seven four-square shapes \
themselves (question 5). The other is a board that fills up by itself: the summary lists "automatic fill-in of the game board at the end \
of the game". Here it is a solver placing whole pieces when asked, not an effect when a game ends, but it is the part of your idea closest \
to that line.</p>
</div>

<section class="decision-question" data-question="q2">
  <h3>2. Is this the solve you pictured?</h3>
  <p>Both play here and loop: {len(PERFECT)} pieces into the 12 by 12 well, each one faster than the last, and no line disappears.</p>
  <div class="options">
    <div class="option" data-choice="q2-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>As you described it</h3>
        <p>The pieces speed up, each falls straight into its spot, and the well ends as one perfect board.</p>
        {solve_frame("solve-plain", f"Plays in {SOLVE_SECONDS['solve-plain']} seconds here, rests, and starts again.")}
      </div>
    </div>
    <div class="option" data-choice="q2-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>The same, with each spot marked before the piece falls</h3>
        <p>Workable. You answered earlier that the solves should show the algorithm, and this shows the solver's choice a moment before it \
happens. Cost: a mark showing where a piece will land is close to the "ghost" pieces the court named, and it makes the solve a little \
longer.</p>
        {solve_frame("solve-marked", f"Plays in {SOLVE_SECONDS['solve-marked']} seconds here, rests, and starts again.")}
      </div>
    </div>
    {other("q2")}
  </div>
</section>

<section class="decision-question" data-question="q3">
  <h3>3. You are mid-game and ask for the solve. What happens to your board?</h3>
  <div class="options">
    <div class="option" data-choice="q3-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>The well empties, and the solver builds a perfect board from the floor</h3>
        <p>The same show every time, and it always ends perfect. Cost: the game you were playing is gone, where the maze solves from where \
you stand.</p>
        {restarting_frames()}
      </div>
    </div>
    <div class="option" data-choice="q3-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>The solver finishes your board when it can, and empties the well when it cannot</h3>
        <p>Workable. If your board has no gap under any piece, the solver fills the rest around it. A gap under a piece can never be \
filled once lines stay, so then the well empties as in A. Cost: two behaviours to build and check, and a visitor cannot tell beforehand \
which one they will get.</p>
        {finishing_frames()}
      </div>
    </div>
    {other("q3")}
  </div>
</section>

<section class="decision-question" data-question="q4">
  <h3>4. How are the pieces drawn?</h3>
  <p>The screen has one colour, and lit cells with nothing between them would run together into one slab, so something has to tell the \
pieces apart. The same board in each.</p>
  <div class="options">
    <div class="option" data-choice="q4-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>Solid shapes, with a dark line around each piece</h3>
        <p>Each piece is one solid shape. Its four squares are not marked off from each other, which is the furthest of these from "each \
block visually delineated".</p>
        {look_frames(SOLID_LOOK)}
      </div>
    </div>
    <div class="option" data-choice="q4-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Shades of the one colour, so that touching pieces differ</h3>
        <p>Workable, with the site's own greens and no lines; this board needs {SHADE_WORDS[SHADES_FOR_FULL_BOARD]} of them. The shade is \
set by a piece's neighbours, not by its shape. Cost: a piece's shade can only be chosen once it lands beside others, so it either changes \
on landing, which the court named, or falls in a shade that may match a neighbour. In the light theme the shades are greys.</p>
        {look_frames(TONES_LOOK)}
      </div>
    </div>
    <div class="option" data-choice="q4-c">
      <div class="letter">C</div>
      <div class="content">
        <h3>Bricks: a line around every square</h3>
        <p>Workable, and the look most people know. Cost: it is the summary's "four square blocks, each block visually delineated", so it \
is the closest of these to Tetris, and in one colour the pieces of a full board cannot be told apart.</p>
        {look_frames(BRICKS_LOOK)}
      </div>
    </div>
    <div class="option" data-choice="q4-d">
      <div class="letter">D</div>
      <div class="content">
        <h3>Brackets, a pair for every square</h3>
        <p>Workable, in plain characters, as terminal versions of the 1980s drew it. Cost: each square is marked off here too, and the \
pieces in a full board are hard to tell apart.</p>
        {look_frames(BRACKETS_LOOK)}
      </div>
    </div>
    {other("q4")}
  </div>
</section>

<section class="decision-question" data-question="q5">
  <h3>5. Which pieces fall?</h3>
  <p>No recommendation: how much of that risk to carry is yours to say, as it was with the Triforce and the Vault symbol.</p>
  <div class="options">
    <div class="option" data-choice="q5-a">
      <div class="letter">A</div>
      <div class="content">
        <h3>The seven four-square shapes</h3>
        <p>The game people will recognise, and I take it the one your CS101 assignment drew. The seven shapes are every way there is to \
join four squares edge to edge (I counted them by program), so they were not invented for the game. Against that, the summary counts \
"seven different shapes" among what Tetris said was copied, and "shape" among what the court protected. What this design does not share is \
in my calls above: the colours, the field, the landing change, the outline, the pushed-up rows.</p>
        {look_frames(SOLID_LOOK)}
      </div>
    </div>
    <div class="option" data-choice="q5-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Five-square shapes</h3>
        <p>Workable, and the furthest from Tetris: eighteen shapes of five squares, counting mirror images. Cost: it is a harder game, it \
is not the assignment you did, and fewer people will see at a glance what it is.</p>
        {five_square_frames()}
      </div>
    </div>
    {other("q5")}
  </div>
</section>

<section class="decision-question" data-question="q6">
  <h3>6. What is the command called?</h3>
  <p>No recommendation: the name is yours. It cannot be "tetris", and I would keep clear of anything built from it. None of these is taken \
by a command or an egg today.</p>
  <div class="options">
    <div class="option" data-choice="q6-a">
      <div class="letter">A</div>
      <div class="content"><h3><code>blocks</code></h3><p>Says what it is.</p></div>
    </div>
    <div class="option" data-choice="q6-b">
      <div class="letter">B</div>
      <div class="content"><h3><code>stack</code></h3><p>Says what you do, and is a word a programmer already knows.</p></div>
    </div>
    <div class="option" data-choice="q6-c">
      <div class="letter">C</div>
      <div class="content"><h3><code>cs101</code></h3><p>Named for where it came from. It tells nobody what the game is until they run \
it.</p></div>
    </div>
    {other("q6")}
  </div>
</section>
{stage_data_script(STAGES)}{stage_player()}
<link rel="stylesheet" href="/files/decision-page-kit.css">
<script src="/files/decision-page-kit.js" data-page-id="{PAGE_ID}"></script>
"""


def fragment() -> str:
    """The page as the companion serves it: its styles, then its body."""
    return style() + page_body()


def main(arguments: list[str]) -> None:
    """Write page 3 and its preview into the output folder, publish it when asked, and print what it measured.

    Args:
        arguments: The command line after the script's name: nothing, or the publish flag.
    """
    publish = folders.publish_requested(arguments)
    page = fragment()
    folders.write_page(PAGE_ID, page, preview_head=PREVIEW_HEAD)
    if publish:
        print(f"published to {folders.publish_page(PAGE_ID, page)}")
    pieces_used = {name: sum(1 for placed in PERFECT if placed.name == name) for name in sorted(FOUR)}
    shades_mid_game = max(tones(MID_WITH_FALLING).values()) + 1
    print(f"bytes {len(page)}")
    print(
        f"perfect board: {len(PERFECT)} pieces, {PERFECT_SEARCH_STEPS} search steps; five-square: {len(FIVE_PERFECT)} pieces"
    )
    print(f"solve seconds {SOLVE_SECONDS}")
    print(f"pieces used {pieces_used}")
    print(f"shades needed {SHADES_FOR_FULL_BOARD} for the full board, {shades_mid_game} mid-game")


if __name__ == "__main__":
    main(sys.argv[1:])
