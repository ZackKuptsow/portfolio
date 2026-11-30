"""Builds minigames-page-3: the falling-blocks game, and the way to choose between the maze's three searches.

Mockups are drawn in the site's own font file and colours. Every board is made by `falling_pieces.py`,
so each perfect board on the page is one the solver really found.

Pages 4 and 6 draw this page's boards, styles and player from this module, so importing it computes
them and writes nothing. Run it as `python3 build_page3.py [--publish]` with MINIGAMES_OUT set; the
page's styles and its player are `stack_style.css` and `stage_player.html` beside it.
"""

import json
import random
import sys
from collections.abc import Callable, Sequence
from typing import NamedTuple

import build_page2 as maze_page
import falling_pieces
import folders
from evidence_checks import require
from perfect_maze import MILLISECONDS_A_SECOND, Change

PAGE_ID = "minigames-page-3"
STYLE_FILE = folders.HERE / "stack_style.css"
PLAYER_FILE = folders.HERE / "stage_player.html"

WELL_WIDTH = 12
WELL_HEIGHT = 12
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
# The site has four greens, so a board can take at most four shades.
SHADES = 4
FOUR_SQUARES = 4
FIVE_SQUARES = 5
FOUR_SQUARE_SHAPE_COUNT = 7
# Counting each mirror image as its own shape, since a falling piece cannot be flipped.
FIVE_SQUARE_SHAPE_COUNT = 18
# A piece taken out from under the rest leaves a gap only if others cover at least this many of its squares.
COVERED_SQUARES_FOR_A_GAP = 2

START_TICK_MILLISECONDS = 80
TICK_SHRINKS_BY = 0.88
FASTEST_TICK_MILLISECONDS = 6
TARGET_HOLD_TICKS = 3

# Question 4's ways of drawing the pieces.
SOLID_LOOK = "solid"
TONES_LOOK = "tones"
BRICKS_LOOK = "bricks"
BRACKETS_LOOK = "brackets"
# What an empty square of a stage holds, and the mark on the solver's next spot.
BLANK = "  "
TARGET = "··"
# The four sides of a square, as (row step, column step).
SIDE_STEPS = ((0, 1), (1, 0), (0, -1), (-1, 0))
# The next piece beside the well is drawn in the second shade.
NEXT_PIECE_TONE = {0: 1}

Cell = falling_pieces.Cell
Owner = dict[Cell, int]
"""Each filled square to the number of the piece that covers it."""

StageChange = list[int | str]
"""One square repainted as this page's player reads it: [its index, its class], or [its index, its class, its text].

Page 2's player reads another form, [index, mark code], which is `perfect_maze.Change`; `maze_changes` turns one into the other.
"""


class StageStep(NamedTuple):
    """One tick of a stage this page's player plays: how long it lasts, and the squares repainted in it. Its data holds it as a pair."""

    milliseconds: int
    changes: list[StageChange]


span = maze_page.span
key_bar = maze_page.key_bar
other = maze_page.other

FOUR = falling_pieces.FOUR_SQUARE_PIECES
FIVE = falling_pieces.FIVE_SQUARE_PIECES

require(
    maze_page.CELL_WIDTH * WELL_WIDTH + SIDE_GAP_COLUMNS + SIDE_PANEL_COLUMNS <= NARROWEST_COLUMNS,
    "the well and the next piece beside it do not fit the terminal's narrowest window",
)
require(WELL_HEIGHT + TITLE_ROWS <= maze_page.DOUBLE_TEXT_ROWS, "the well and its title do not fit a laptop's screen with text at 200%")
require(
    (WELL_WIDTH * WELL_HEIGHT) % FOUR_SQUARES == 0 and (FIVE_SQUARE_WELL_WIDTH * WELL_HEIGHT) % FIVE_SQUARES == 0,
    "a well's squares do not divide by its pieces' squares, so no board can fill it",
)


class BoardNotDrawable(Exception):
    """A board the page shows cannot be drawn from the solver's pieces."""


PLAY_KEYS = key_bar([("←→", "move"), ("↑", "turn"), ("↓", "drop"), ("s", "solve"), ("q", "quit")])
DONE_KEYS = key_bar([("n", "new game"), ("q", "quit")])


def title_html(name: str, level: str) -> str:
    """The line over a well: the game's name and the level."""
    return f'<div class="ttl">{span("t-title", name)}   {span("t-muted", level)}</div>'


def frame(inner: str, keys: str, caption: str, *, light: bool = False) -> str:
    """Whatever is on the screen, in the terminal's frame at the mockups' size, with its key bar and a caption."""
    theme = " light" if light else ""
    return f"""
<figure class="shot">
  <div class="term{theme}">
    <div class="bar"><span class="dots">● ● ●</span> zack@kups: ~/portfolio</div>
    <div class="screen"><div class="out">{inner}</div></div>
    <div class="prompt"><span>{keys}</span></div>
    <div class="foot">→ LinkedIn  → GitHub  → Email</div>
  </div>
  <figcaption>{caption}</figcaption>
</figure>"""


# ---------- a well, drawn four ways ----------


def edges(cell: Cell, same: Callable[[Cell], bool]) -> str:
    """Classes for the sides of a cell that face something other than its own piece."""
    row, column = cell
    sides = (("et", (row + 1, column)), ("eb", (row - 1, column)), ("el", (row, column - 1)), ("er", (row, column + 1)))
    return " ".join(name for name, beside in sides if not same(beside))


def touching_pairs(owner: Owner) -> set[tuple[int, int]]:
    """Every pair of pieces that share a side, each pair once, the lower number first."""
    pairs = set()
    for (row, column), number in owner.items():
        for beside in ((row + 1, column), (row, column + 1)):
            beside_number = owner.get(beside)
            if beside_number is not None and beside_number != number:
                pairs.add((min(number, beside_number), max(number, beside_number)))
    return pairs


def tones(owner: Owner) -> dict[int, int]:
    """A shade for each piece so that pieces that touch never share one, in as few shades as will do.

    Raises:
        BoardNotDrawable: The board needs more shades than the site has greens.
    """
    touching: dict[int, set[int]] = {number: set() for number in set(owner.values())}
    for one, beside_number in touching_pairs(owner):
        touching[one].add(beside_number)
        touching[beside_number].add(one)
    order = sorted(touching, key=lambda number: -len(touching[number]))

    def shade(at: int, tone: dict[int, int], shades: int) -> bool:
        """Shade the pieces from `at` on in the given number of shades, backing up when one cannot be shaded."""
        if at == len(order):
            return True
        number = order[at]
        for choice in range(shades):
            if all(tone.get(beside_number) != choice for beside_number in touching[number]):
                tone[number] = choice
                if shade(at + 1, tone, shades):
                    return True
                del tone[number]
        return False

    for shades in range(1, SHADES + 1):
        tone: dict[int, int] = {}
        if shade(0, tone, shades):
            return tone
    raise BoardNotDrawable("this board needs more shades than the site has greens")


def cell_html(look: str, cell: Cell, owner: Owner, tone: dict[int, int], index: int | None = None) -> str:
    """One square of a well in a look, with its index when a player paints it."""
    data = f' data-i="{index}"' if index is not None else ""
    number = owner.get(cell)
    if number is None:
        return f"<span{data}>  </span>"
    if look == BRACKETS_LOOK:
        return f'<span class="bk"{data}>[]</span>'
    if look == TONES_LOOK:
        return f'<span class="tone{tone[number]}"{data}>  </span>'
    if look == BRICKS_LOOK:
        return f'<span class="pc et eb el er"{data}>  </span>'
    return f'<span class="pc {edges(cell, lambda beside: owner.get(beside) == number)}"{data}>  </span>'


def well_html(width: int, height: int, owner: Owner, look: str = SOLID_LOOK, *, stage: str = "", side: str = "") -> str:
    """A well drawn row by row from the top, with what sits beside it.

    Args:
        width: Squares across.
        height: Squares up.
        owner: The piece over each filled square.
        look: How the pieces are drawn.
        stage: The name a player knows this well by; its squares then carry their indexes.
        side: What is drawn beside the well, such as the next piece.
    """
    tone = tones(owner) if look == TONES_LOOK else {}
    rows = []
    for row in range(height - 1, -1, -1):
        cells = "".join(
            cell_html(look, (row, column), owner, tone, row * width + column if stage else None) for column in range(width)
        )
        rows.append(f'<div class="row">{cells}</div>')
    stage_attribute = f' data-stage="{stage}"' if stage else ""
    side_html = f'<div class="side">{side}</div>' if side else ""
    return f'<div class="field"><div class="well"{stage_attribute}>{"".join(rows)}</div>{side_html}</div>'


def next_piece_html(cells: falling_pieces.Cells, look: str) -> str:
    """The next piece, drawn beside the well under the word next."""
    owner = {cell: 0 for cell in cells}
    height = max(row for row, _ in cells) + 1
    width = max(column for _, column in cells) + 1
    rows = []
    for row in range(height - 1, -1, -1):
        drawn = "".join(cell_html(look, (row, column), owner, NEXT_PIECE_TONE) for column in range(width))
        rows.append('<div class="row">' + drawn + "</div>")
    return span("t-muted", "next") + "".join(rows)


def with_falling(owner: Owner, placement: falling_pieces.Placement, rows_up: int) -> Owner:
    """The board with a placement's piece drawn this many rows above its spot, as the next piece number.

    Raises:
        CheckFailed: The lifted piece leaves the well or overlaps the stack.
    """
    lifted = dict(owner)
    for row, column in placement.cells:
        cell = (placement.floor + rows_up + row, placement.left + column)
        require(cell not in owner and cell[0] < WELL_HEIGHT, "the falling piece must be whole, in the well, clear of the stack")
        lifted[cell] = max(owner.values(), default=-1) + 1
    return lifted


def shapes_of(squares: int) -> int:
    """How many shapes join this many squares edge to edge, a mirror image counting as its own shape."""
    grown = {((0, 0),)}
    for _ in range(squares - 1):
        grown = {
            falling_pieces.normalise([*shape, (row + row_step, column + column_step)])
            for shape in grown
            for row, column in shape
            for row_step, column_step in SIDE_STEPS
            if (row + row_step, column + column_step) not in shape
        }
    return len({min(falling_pieces.turns(shape)) for shape in grown})


require(
    shapes_of(FOUR_SQUARES) == len(FOUR) == FOUR_SQUARE_SHAPE_COUNT
    and shapes_of(FIVE_SQUARES) == len(FIVE) == FIVE_SQUARE_SHAPE_COUNT,
    "the piece sets are not every shape of four and of five squares",
)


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
    paint = maze_page.animation_mark(code)
    return [paint.css_class] if paint.text == BLANK else [paint.css_class, paint.text]


MAZE_KINDS = {code: maze_kind(code) for code in maze_page.ANIMATION_MARKS}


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
MAZE_BOARD = "\n".join(maze_page.board_rows(MAZE, maze_page.SOLID, {}, with_ids=True))


def maze_demo() -> str:
    """Page 2's maze with a button for each search, each playing on the same maze."""
    keys = key_bar([("1", "flood"), ("2", "walker"), ("3", "dead ends"), ("n", "new maze"), ("q", "quit")])
    board = frame(
        f'<pre class="maze" data-stage="maze">{maze_page.title_row("medium")}\n\n{MAZE_BOARD}</pre>',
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
    [maze_page.title_row("medium"), "", span("t-muted", "solve with"), "", span("menu-on", "> flood    "), "  walker   ", "  dead ends"],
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
    """The page's styles as written, before the site's font is put in. Pages 4 and 6 open with them too."""
    return STYLE_FILE.read_text(encoding="utf-8")


def style() -> str:
    """The page's styles, with the site's font inlined."""
    return maze_page.style_block(css().replace("MAINFONT", maze_page.font_data(folders.site_file(folders.SITE_FONT))))


def stage_data_script(stages: dict[str, dict[str, object]]) -> str:
    """The stages a page's player plays, as the data script it reads."""
    data = json.dumps(stages, separators=maze_page.COMPACT_JSON)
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
    folders.write_page(PAGE_ID, page, preview_head=maze_page.PREVIEW_HEAD)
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
