"""Builds minigames-page-2: the maze. Its look, the search you watch, and what the three levels change.

Mockups are drawn in the site's own font file. The line and block characters come from a second
file cut from JetBrains' own font file (version 2.305), because the committed file holds none of them.

The maze and its three searches are in `perfect_maze.py`; this module draws them, and pages 3, 4
and 6 take its looks and stills, so importing it computes them and writes nothing. Run it as
`python3 build_page2.py [--publish]` with MINIGAMES_OUT set; the page's styles and its player are
`maze_style.css` and `maze_player.html` beside it.
"""

import base64
import html
import json
import math
import random
import sys
from collections.abc import Mapping
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path
from types import MappingProxyType
from typing import NamedTuple

import folders
from evidence_checks import require
from perfect_maze import (
    FILL_CODE,
    HEAD_CODE,
    MILLISECONDS_A_SECOND,
    MOCK_CELLS,
    MOCK_SEED,
    PATH_CODE,
    PLAYER_CODE,
    SEEN_CODE,
    Maze,
    SearchRun,
    Tile,
    dead_end_steps,
    flood_steps,
    walker_seed,
    walker_steps,
)

PAGE_ID = "minigames-page-2"
STYLE_FILE = folders.HERE / "maze_style.css"
PLAYER_FILE = folders.HERE / "maze_player.html"

# Measured on the live site (screen-measurements.json in this folder).
SCREEN_COLUMNS = 95
SCREEN_ROWS = 35
NARROWEST_COLUMNS = 38
DOUBLE_TEXT_COLUMNS = 72
DOUBLE_TEXT_ROWS = 15
CHARACTER_PIXELS = 8.41
ROW_PIXELS = 18.89
WIDE_MARGIN_PIXELS = 66
CHROME_PIXELS = 129
TITLE_ROWS = 2
# The window sizes the page quotes are rounded up to the next ten pixels.
WINDOW_ROUNDING_PIXELS = 10

LEVELS = {"easy": (9, 5), "medium": (16, 8), "hard": (22, 13)}
# The walker on every maze the pages draw is seeded with maze 326's seed, page 4's five other mazes included;
# the checks and the measurements seed each maze's walker with its own (see `perfect_maze.walker_seed`).
WALKER_SEED = walker_seed(MOCK_SEED)
LEVEL_SEED = 11
# In the stills you stand a quarter of the way along the way out; the fogged level has walked a third of it.
PLAYER_ALONG_PATH = Fraction(1, 4)
FOG_WALKED_ALONG_PATH = Fraction(1, 3)
# The fog shows the tiles within one step, across or diagonally, of every tile walked.
FOG_STEPS = (-1, 0, 1)

# A cell is two characters wide, so that it looks square; a line look draws the walls between cells one character wide.
CELL_WIDTH = 2
LINE_WIDTH = 1
# The page's data is written without spaces, as every page's is.
COMPACT_JSON = (",", ":")
# Characters below this are ASCII, and go into the page's JavaScript as they are.
ASCII_LIMIT = 128


def escape_html(text: str) -> str:
    """Text made safe to put between tags. Quotes stay as they are, since no text here goes in an attribute."""
    return html.escape(text, quote=False)


def span(css_class: str, text: str) -> str:
    """Text in a span of one class."""
    return f'<span class="{css_class}">{escape_html(text)}</span>'


def other(question: str, text: str = "None of these.") -> str:
    """The "Other / let's discuss" option a question ends with, which the decision-page kit gives a note."""
    return f"""<div class="option" data-choice="{question}-other" data-other>
      <div class="letter">?</div>
      <div class="content"><h3>Other / let's discuss</h3><p>{text}</p></div>
    </div>"""


def font_data(font: Path) -> str:
    """A font file as base64, for a data URL in a page's styles."""
    return base64.b64encode(font.read_bytes()).decode("ascii")


def style_block(css: str) -> str:
    """Styles in the style element a page fragment opens with."""
    return f"\n<style>\n{css}</style>\n"


# ---------- the four looks ----------


class Mark(NamedTuple):
    """How a wall or a mark is drawn: its class, and its text. In a look, the text is one character that fills the tile."""

    css_class: str
    text: str


@dataclass(frozen=True)
class Look:
    """A way to draw a board: the mark on an open tile, and walls as blocks of one mark or, with no wall mark, as lines.

    A lit cell is a space on a background, as a terminal draws its cursor. Its marks are kept as a
    read-only copy of the mapping given, so a look cannot be changed once made.
    """

    box: bool
    marks: Mapping[str, Mark]
    wall: Mark | None = None

    def __post_init__(self) -> None:
        """Keep the marks as a read-only copy."""
        object.__setattr__(self, "marks", MappingProxyType(dict(self.marks)))

    @property
    def lines(self) -> bool:
        """Whether the walls are drawn as thin lines between cells."""
        return self.wall is None


# A wall drawn as a lit cell, and you: pages 4 and 6 take these classes from here for their chambers.
LIT_WALL = Mark("mz-lit-wall", " ")
PLAYER = Mark("mz-player", "@")
SOLID = Look(
    box=False,
    wall=LIT_WALL,
    marks={
        "fill": Mark("mz-seen", "×"),
        "head": Mark("mz-lit-head", " "),
        "path": Mark("mz-lit-path", " "),
        "seen": Mark("mz-seen", "·"),
        "trail": Mark("mz-seen", "·"),
    },
)
HASH = Look(
    box=False,
    wall=Mark("mz-wall", "#"),
    marks={"path": Mark("mz-path", "*"), "seen": Mark("mz-seen", "."), "trail": Mark("mz-seen", ".")},
)
PLUS_LINES = Look(box=False, marks={"path": Mark("mz-path", "*"), "seen": Mark("mz-seen", "."), "trail": Mark("mz-seen", ".")})
BOX_LINES = Look(box=True, marks={"path": Mark("mz-path", "░"), "seen": Mark("mz-seen", "·"), "trail": Mark("mz-seen", "·")})

# The one-letter code the page's players read for each mark a search paints, and the mark it paints. Page 2's
# player and page 3's both take their table from here, drawn as look A draws the mark (animation_mark).
ANIMATION_MARKS = {FILL_CODE: "fill", HEAD_CODE: "head", PATH_CODE: "path", PLAYER_CODE: "player", SEEN_CODE: "seen"}
# The rows page 2's player lays its table out in: every mark code once.
KINDS_LAYOUT = ((SEEN_CODE, PATH_CODE, PLAYER_CODE), (FILL_CODE, HEAD_CODE))
require(
    sorted(code for row in KINDS_LAYOUT for code in row) == sorted(ANIMATION_MARKS),
    f"the player's table lays out {KINDS_LAYOUT}, not each of the mark codes {sorted(ANIMATION_MARKS)} once",
)

# up, down, left, right arms of a corner, to its piece
BOX_CORNERS = {
    (1, 1, 1, 1): "┼", (1, 1, 1, 0): "┤", (1, 1, 0, 1): "├", (1, 0, 1, 1): "┴", (0, 1, 1, 1): "┬",
    (1, 1, 0, 0): "│", (0, 0, 1, 1): "─", (1, 0, 1, 0): "┘", (1, 0, 0, 1): "└", (0, 1, 1, 0): "┐",
    (0, 1, 0, 1): "┌", (1, 0, 0, 0): "│", (0, 1, 0, 0): "│", (0, 0, 1, 0): "─", (0, 0, 0, 1): "─",
    (0, 0, 0, 0): " ",
}  # fmt: skip


def drawn_mark(look: Look, mark: str, width: int) -> Mark:
    """A mark as it is drawn across a tile this many characters wide. The player is an @ and spaces."""
    if mark == "player":
        return Mark(PLAYER.css_class, PLAYER.text + " " * (width - 1))
    css_class, character = look.marks[mark]
    return Mark(css_class, character * width)


def animation_mark(code: str) -> Mark:
    """What a mark code paints on a tile, drawn as look A draws that mark."""
    return drawn_mark(SOLID, ANIMATION_MARKS[code], CELL_WIDTH)


def mark_html(look: Look, mark: str | None, width: int) -> str:
    """An open tile with its mark, or blank."""
    if mark is None:
        return " " * width
    return span(*drawn_mark(look, mark, width))


def wall_html(maze: Maze, look: Look, tile: Tile, width: int) -> str:
    """A wall tile: a block in a block look; in a line look, a corner, a run across or a run down."""
    if look.wall is not None:
        return span(look.wall.css_class, look.wall.text * width)
    row, column = tile
    if row % 2 == 0 and column % 2 == 0:
        arms = (
            int(maze.is_wall(Tile(row - 1, column))), int(maze.is_wall(Tile(row + 1, column))),
            int(maze.is_wall(Tile(row, column - 1))), int(maze.is_wall(Tile(row, column + 1))),
        )  # fmt: skip
        return span("mz-wall", BOX_CORNERS[arms] if look.box else "+")
    if row % 2 == 0:
        return span("mz-wall", ("─" if look.box else "-") * width)
    return span("mz-wall", "│" if look.box else "|")


def board_rows(
    maze: Maze, look: Look, marks: dict[Tile, str], visible: set[Tile] | None = None, *, with_ids: bool = False
) -> list[str]:
    """The board as lines of HTML, one for each row of tiles.

    Args:
        maze: The maze to draw.
        look: How its walls and marks are drawn.
        marks: The mark on each open tile that has one.
        visible: The tiles to draw, or None for all of them. The rest are left blank.
        with_ids: Draw each open tile as a blank span holding its index, for a player to paint.
    """
    rows = []
    for row in range(maze.rows):
        parts = []
        for column in range(maze.columns):
            tile = Tile(row, column)
            width = LINE_WIDTH if look.lines and column % 2 == 0 else CELL_WIDTH
            if visible is not None and tile not in visible:
                parts.append(" " * width)
            elif not maze.is_open(tile):
                parts.append(wall_html(maze, look, tile, width))
            elif with_ids:
                parts.append(f'<span data-i="{maze.index(tile)}">{" " * width}</span>')
            else:
                parts.append(mark_html(look, marks.get(tile), width))
        rows.append("".join(parts))
    return rows


def board_columns(maze: Maze, look: Look) -> int:
    """How many characters wide a board is drawn."""
    if look.lines:
        return (CELL_WIDTH + LINE_WIDTH) * maze.width + LINE_WIDTH
    return CELL_WIDTH * maze.columns


# ---------- the terminal around a board ----------


def key_bar(keys: list[tuple[str, str]]) -> str:
    """A key bar: each key lit, with the word for what it does beside it."""
    return "   ".join(span("t-primary", key) + " " + span("t-muted", word) for key, word in keys)


PLAY_KEYS = key_bar([("←↑↓→", "move"), ("s", "solve"), ("q", "quit")])
DONE_KEYS = key_bar([("n", "new maze"), ("q", "quit")])


def title_row(level: str) -> str:
    """The line over the board: the game's name and the level."""
    return span("t-title", "maze") + "   " + span("t-muted", level)


def terminal(rows: list[str], keys: str, caption: str, *, light: bool = False, animation: str = "") -> str:
    """A board in the terminal's frame, at the mockups' size, with its key bar and a caption under it.

    Args:
        rows: The lines on the screen.
        keys: The key bar, in the prompt row.
        caption: What the frame shows.
        light: Draw it in the light theme.
        animation: The name of the search the page's player plays on this board, if any.
    """
    animation_attribute = f' data-anim="{animation}"' if animation else ""
    theme = " light" if light else ""
    body = "\n".join(rows)
    return f"""
<figure class="shot">
  <div class="term{theme}">
    <div class="bar"><span class="dots">● ● ●</span> zack@kups: ~/portfolio</div>
    <div class="screen"><pre class="out"{animation_attribute}>{body}</pre></div>
    <div class="prompt"><span>{keys}</span></div>
    <div class="foot">→ LinkedIn  → GitHub  → Email</div>
  </div>
  <figcaption>{caption}</figcaption>
</figure>"""


def to_scale(rows: list[str], keys: str, caption: str) -> str:
    """A whole screen of the real terminal, drawn at half size."""
    body = "\n".join(rows)
    return f"""
<figure class="shot">
  <div class="scale-box"><div class="term scale">
    <div class="bar"><span class="dots">● ● ●</span> zack@kups: ~/portfolio</div>
    <div class="screen"><pre class="out">{body}</pre></div>
    <div class="prompt"><span>{keys}</span></div>
    <div class="foot">→ LinkedIn  → GitHub  → Email</div>
  </div></div>
  <figcaption>{caption}</figcaption>
</figure>"""


# ---------- the still frames for the looks ----------

MOCK = Maze(*MOCK_CELLS, MOCK_SEED)
MOCK_PATH = MOCK.path(MOCK.start)
PLAYER_AT = MOCK_PATH[int(len(MOCK_PATH) * PLAYER_ALONG_PATH)]
WALKED = MOCK_PATH[: int(len(MOCK_PATH) * PLAYER_ALONG_PATH)]


def playing_marks() -> dict[Tile, str]:
    """The stills' game in play: your steps so far, and you."""
    marks = {tile: "trail" for tile in WALKED}
    marks[PLAYER_AT] = "player"
    return marks


def solved_marks() -> dict[Tile, str]:
    """The stills' game solved from where you stand: what the flood looked at, your steps, the way out, and you."""
    distance, _ = MOCK.distances(PLAYER_AT)
    reach = distance[MOCK.exit]
    marks = {tile: "seen" for tile, steps in distance.items() if steps <= reach}
    marks.update({tile: "trail" for tile in WALKED})
    marks.update({tile: "path" for tile in MOCK.path(PLAYER_AT)})
    marks[PLAYER_AT] = "player"
    return marks


def look_frames(look: Look, *, light: bool = False) -> str:
    """One look's pair of stills: playing, and solved."""
    playing = terminal(
        [title_row("medium"), ""] + board_rows(MOCK, look, playing_marks()),
        PLAY_KEYS,
        "Playing: you are the lit square, with your steps behind you.",
        light=light,
    )
    solved = terminal(
        [title_row("medium"), ""] + board_rows(MOCK, look, solved_marks()),
        DONE_KEYS,
        "Solved from where you stood: what the search looked at, and the way out.",
        light=light,
    )
    return f'<div class="storyboard">{playing}{solved}</div>'


# ---------- the three searches, as steps the page plays ----------


def seeded_walker_steps(maze: Maze) -> SearchRun:
    """The walker as the pages draw it: each turn picked by a random source seeded with WALKER_SEED, new for each maze."""
    return walker_steps(maze, random.Random(WALKER_SEED).choice)


SEARCHES = {"flood": flood_steps(MOCK), "walker": seeded_walker_steps(MOCK), "fill": dead_end_steps(MOCK)}
ANIMATION_DATA = {
    name: {"initial": [[MOCK.index(MOCK.start), PLAYER_CODE]], "steps": run.steps} for name, run in SEARCHES.items()
}
SECONDS = {
    name: round(sum(step.milliseconds for step in run.steps) / MILLISECONDS_A_SECOND, 1) for name, run in SEARCHES.items()
}


def search_frame(name: str, caption: str) -> str:
    """The stills' maze, blank, for the page's player to play one search on, with a button to play it again."""
    frame = terminal(
        [title_row("medium"), ""] + board_rows(MOCK, SOLID, {}, with_ids=True),
        DONE_KEYS,
        caption,
        animation=name,
    )
    return f'<div class="pair">{frame}<button type="button" class="replay" data-replay="{name}">Replay</button></div>'


# ---------- the three levels, at the size of a real screen ----------


def level_frame(level: str, *, fog: bool = False) -> str:
    """A level's new maze on a whole screen at half size; with fog, a third of the way in, drawn only where you have been."""
    width, height = LEVELS[level]
    maze = Maze(width, height, LEVEL_SEED)
    marks = {maze.start: "player"}
    visible = None
    if fog:
        path = maze.path(maze.start)
        walked = path[: int(len(path) * FOG_WALKED_ALONG_PATH)]
        marks = {tile: "trail" for tile in walked}
        marks[walked[-1]] = "player"
        visible = {
            Tile(tile.row + row_step, tile.column + column_step)
            for tile in walked
            for row_step in FOG_STEPS
            for column_step in FOG_STEPS
        }
    board = board_rows(maze, SOLID, marks, visible)
    columns = board_columns(maze, SOLID)
    caption = f"{level}: {width} by {height} cells, {columns} columns by {maze.rows} rows"
    if fog:
        caption = f"{level}, a third of the way in: only what you have passed is drawn"
    return to_scale([title_row(level), ""] + board, PLAY_KEYS, caption)


def fits(columns: int, rows: int, screen_columns: int, screen_rows: int) -> bool:
    """Whether a board and its title fit a screen of this many columns and rows."""
    return columns <= screen_columns and rows + TITLE_ROWS <= screen_rows


def rounded_up(pixels: float) -> int:
    """A window size rounded up to the next ten pixels, as the page quotes it."""
    return math.ceil(pixels / WINDOW_ROUNDING_PIXELS) * WINDOW_ROUNDING_PIXELS


def level_size(cells_wide: int, cells_high: int) -> dict[str, int]:
    """A level's board in look A, in columns and rows, and the window it needs."""
    columns = CELL_WIDTH * (2 * cells_wide + 1)
    rows = 2 * cells_high + 1
    return {
        "columns": columns,
        "rows": rows,
        "window_wide": rounded_up(columns * CHARACTER_PIXELS + WIDE_MARGIN_PIXELS),
        "window_tall": rounded_up((rows + TITLE_ROWS) * ROW_PIXELS + CHROME_PIXELS),
    }


LEVEL_SIZES = {name: level_size(*cells) for name, cells in LEVELS.items()}
LEVELS_TOO_BIG = [
    name for name, size in LEVEL_SIZES.items() if not fits(size["columns"], size["rows"], SCREEN_COLUMNS, SCREEN_ROWS)
]
require(not LEVELS_TOO_BIG, f"these levels do not fit a 1280 by 800 window: {LEVELS_TOO_BIG}")
require(LEVEL_SIZES["easy"]["columns"] <= NARROWEST_COLUMNS, "easy does not fit the terminal's narrowest window")
require(
    fits(LEVEL_SIZES["easy"]["columns"], LEVEL_SIZES["easy"]["rows"], DOUBLE_TEXT_COLUMNS, DOUBLE_TEXT_ROWS),
    "easy does not fit 1280 by 800 with text at 200%, which the page says it does",
)
require(
    not fits(LEVEL_SIZES["medium"]["columns"], LEVEL_SIZES["medium"]["rows"], DOUBLE_TEXT_COLUMNS, DOUBLE_TEXT_ROWS),
    "medium fits 1280 by 800 with text at 200%, where the page says only easy does",
)

HARD_COLUMNS = LEVEL_SIZES["hard"]["columns"]
CELLS_ACROSS_IN_LINES = (HARD_COLUMNS - LINE_WIDTH) // (CELL_WIDTH + LINE_WIDTH)
HARD_CELLS_ACROSS = LEVELS["hard"][0]


# ---------- the page ----------


def style() -> str:
    """The page's styles, with the site's font and the cut of JetBrains' line and block characters inlined."""
    main_font = font_data(folders.site_file(folders.SITE_FONT))
    extra_font = font_data(folders.font_cut())
    css = STYLE_FILE.read_text(encoding="utf-8").replace("MAINFONT", main_font).replace("EXTRAFONT", extra_font)
    return style_block(css)


def javascript_string(text: str) -> str:
    """Text as a single-quoted JavaScript string, each character past ASCII written as a backslash-u escape."""
    escaped = "".join(character if ord(character) < ASCII_LIMIT else f"\\u{ord(character):04x}" for character in text)
    return f"'{escaped}'"


def kinds_entry(code: str) -> str:
    """One entry of the player's table of marks: the code, the text it paints and its class."""
    paint = animation_mark(code)
    return f"{code}: [{javascript_string(paint.text)}, '{paint.css_class}']"


def player_script() -> str:
    """The script that plays the three searches, with its table of marks and the searches' steps filled in."""
    kinds = ",\n    ".join(", ".join(kinds_entry(code) for code in row) for row in KINDS_LAYOUT)
    script = PLAYER_FILE.read_text(encoding="utf-8").replace("KINDSTABLE", kinds)
    return script.replace("ANIMATIONDATA", json.dumps(ANIMATION_DATA, separators=COMPACT_JSON))


def page_body() -> str:
    """The page's questions and mockups, after its styles."""
    medium, hard = (LEVEL_SIZES[name] for name in ("medium", "hard"))
    light_sample = terminal(
        [title_row("medium"), ""] + board_rows(MOCK, SOLID, solved_marks()),
        DONE_KEYS,
        "The first look in question 1, solved, in the light theme.",
        light=True,
    )
    return f"""
<h2>The maze</h2>
<p class="subtitle">How it is drawn, which search you watch when it solves itself, and what easy, medium and hard change. Every mockup is \
in the site's own font and colours, and the three searches play.</p>

<div class="context-box">
  <h3>Settled on page 1, so not asked again</h3>
  <ul>
    <li>A game takes the whole screen and quitting puts everything back; its keys show in the prompt row; scrolling does nothing until you \
quit.</li>
    <li>My reading of that last one: a scroll does not skip a running solve either. A key or a click does.</li>
  </ul>
  <h3>Found since page 1, and it changes question 1</h3>
  <ul>
    <li>The stand-in maze on page 1 was drawn with block characters. <strong>The site's font has none.</strong> I read the committed font \
file's character table: no block and no line-drawing characters, and every drawing on the site today is plain ASCII. On your Mac a system \
font filled them in; on Windows or Linux another font would, at another width, and the rows of a board would drift apart.</li>
    <li>Block characters also leave hairline gaps between them in a browser. I drew them at the site's text size and looked. A lit cell, \
the way a terminal draws its cursor, leaves none and needs no font, so that is how look A draws its walls.</li>
    <li>Line-drawing characters do join (checked the same way), but they need a second font file. JetBrains' own release has them at the \
same width under the same licence, and a file with only those is about 3 KB beside the site's 40 KB. Only look B needs it.</li>
  </ul>
  <h3>My calls for the maze (add a Context note to change any)</h3>
  <ul>
    <li>A new maze every time, carved at random by the method that gives long winding corridors (the "recursive backtracker"), in at the \
top left and out at the bottom right. The checks use a fixed seed.</li>
    <li>The arrow keys move one square a press, and holding one repeats. Your steps leave a quiet trail.</li>
    <li><code>s</code> solves from where you stand. The solve takes about the same few seconds on every size, and a key or a click jumps \
to the solved board.</li>
    <li>After you walk out, or after a solve, the board rests and the key bar offers a new maze or quit.</li>
    <li>The board sits in the middle of the screen.</li>
    <li>Walls are in the arrows' green, <code>#07a007</code>, not the darker border green: the border colour measures 1.94 to 1 on the \
screen, under the 3.0 the brief asks of an edge that means something. The light theme takes the same named colours and no new one:
      <div class="light-sample">{light_sample}</div></li>
    <li><code>maze solve</code>, and <code>maze hard solve</code>, open the game already solving, so "solves itself on command" is also \
true at the prompt. This one is my own addition.</li>
    <li>Every word in these mockups is a placeholder. The lines come to you in one table at the end.</li>
  </ul>
</div>

<section class="decision-question" data-question="q1">
  <h3>1. How is the maze drawn?</h3>
  <p>The same maze in each, playing on the left and solved on the right.</p>
  <div class="options">
    <div class="option" data-choice="q1-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>Solid walls</h3>
        <p>Each wall is a lit cell, so nothing is added to the font and the walls have no gaps. The walls give the search and the way out \
the most to stand out against, and the falling-blocks game can draw solid pieces the same way. Cost: the fewest cells \
across, {HARD_CELLS_ACROSS} where thin walls fit {CELLS_ACROSS_IN_LINES} in the same {HARD_COLUMNS} columns.</p>
        {look_frames(SOLID)}
      </div>
    </div>
    <div class="option" data-choice="q1-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Box lines</h3>
        <p>Workable. Thin walls with joined corners, so more maze fits across: {CELLS_ACROSS_IN_LINES} cells in the {HARD_COLUMNS} columns \
where solid walls fit {HARD_CELLS_ACROSS}. Cost: the second font file, about 3 KB, to add and record in the fonts README, with a look at \
the page at 360 wide afterwards, as that README asks after any font change; and a table of corner pieces for the builder.</p>
        {look_frames(BOX_LINES)}
      </div>
    </div>
    <div class="option" data-choice="q1-c">
      <div class="letter">C</div>
      <div class="content">
        <h3>Hash walls, plain ASCII</h3>
        <p>Workable, and nothing is added to the font. The look of Rogue and NetHack. Cost: busier to read than solid walls, and the way \
out has to be drawn in characters too, which stand out less than a lit path.</p>
        {look_frames(HASH)}
      </div>
    </div>
    <div class="option" data-choice="q1-d">
      <div class="letter">D</div>
      <div class="content">
        <h3>Plus and minus lines, plain ASCII</h3>
        <p>Workable, and nothing is added to the font. Thin walls, with the same extra room across as B. The look of a maze printed by an \
old BASIC program. Cost: the corners do not join.</p>
        {look_frames(PLUS_LINES)}
      </div>
    </div>
    {other("q1")}
  </div>
</section>

<section class="decision-question" data-question="q2">
  <h3>2. When the maze solves itself, which search do you watch?</h3>
  <p>These mazes have one way out, so all three end on the same path. They differ in what you watch on the way. Each plays here on the \
same maze, drawn in look A, and loops. Tick more than one to keep them, and I will ask how they share the key.</p>
  <div class="options" data-multiselect>
    <div class="option" data-choice="q2-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>The flood (breadth-first search)</h3>
        <p>It spreads from where you stand down every corridor at once, one square further each tick, and stops when it touches the exit. \
Then the way out draws back from the exit to you. It is what most pathfinding demos show, and it never backs up, so every moment of it is \
progress.</p>
        {search_frame("flood", f"Plays in {SECONDS['flood']} seconds here, then rests and starts again.")}
      </div>
    </div>
    <div class="option" data-choice="q2-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>The walker (depth-first search)</h3>
        <p>Workable. One explorer walks until it hits a dead end, backs up, and takes another turn; what is still lit when it reaches the \
exit is the way out. It reads like someone solving it by hand. Cost: it tries one corridor at a time, so it is the slowest to get \
anywhere. Over 400 mazes of this size, about a fifth of its moves were backing up, and how far it wanders is luck.</p>
        {search_frame("walker", f"Plays in {SECONDS['walker']} seconds here, then rests and starts again.")}
      </div>
    </div>
    <div class="option" data-choice="q2-c">
      <div class="letter">C</div>
      <div class="content">
        <h3>The dead ends close (dead-end filling)</h3>
        <p>Workable. Every dead end closes at once, a square a tick, until the only corridor left open is the way out. Cost: it reads less \
like a search and more like a trick, and it changes the whole board, not only the part between you and the exit.</p>
        {search_frame("fill", f"Plays in {SECONDS['fill']} seconds here, then rests and starts again.")}
      </div>
    </div>
    {other("q2")}
  </div>
</section>

<section class="decision-question" data-question="q3">
  <h3>3. What do easy, medium and hard change?</h3>
  <p>Each frame is a whole screen at half size: the {SCREEN_COLUMNS} columns by {SCREEN_ROWS} rows a 1280 by 800 window gives. Drawn in \
look A; a line look fits more cells in the same room.</p>
  <div class="options">
    <div class="option" data-choice="q3-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>Only the size of the maze</h3>
        <p>Easy fits the narrowest window the terminal has ({NARROWEST_COLUMNS} columns, at 360 wide) and a 1280 by 800 laptop with text \
at 200%. Medium needs a window about {medium['window_wide']} by {medium['window_tall']}, and hard about {hard['window_wide']} \
by {hard['window_tall']}. A level that does not fit is greyed out in the menu, as on page 1.</p>
        <div class="triple">{level_frame("easy")}{level_frame("medium")}{level_frame("hard")}</div>
      </div>
    </div>
    <div class="option" data-choice="q3-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>The size, and on hard you see only where you have been</h3>
        <p>Workable. Easy and medium are as in A. On hard the maze stays dark beyond the walls you have passed, and the solve lights it up \
as it searches. Cost: one more rule to build and check, and a second kind of hard to explain in the menu.</p>
        <div class="triple">{level_frame("hard", fog=True)}</div>
      </div>
    </div>
    {other("q3")}
  </div>
</section>
{player_script()}
<link rel="stylesheet" href="/files/decision-page-kit.css">
<script src="/files/decision-page-kit.js" data-page-id="{PAGE_ID}"></script>
"""


def fragment() -> str:
    """The page as the companion serves it: its styles, then its body."""
    return style() + page_body()


PREVIEW_HEAD = (
    "<!doctype html><meta charset='utf-8'><style>:root{--bg-secondary:#1c1c1e;--border:#3a3a3c;--text-primary:#f2f2f2;"
    "--text-secondary:#a0a0a5;--accent:#4ea1ff}body{background:#111113;color:var(--text-primary);font:15px/1.5 -apple-system,"
    "sans-serif;max-width:1000px;margin:2rem auto}.option{display:flex;gap:1rem;border:1px solid var(--border);border-radius:8px;"
    "padding:1rem;margin:0.75rem 0}.option .content{flex:1;min-width:0}.letter{font-weight:700}</style>"
)
"""What a preview opens with: a stand-in for the companion's styles, so the fragment can be opened on its own."""


def main(arguments: list[str]) -> None:
    """Write page 2 and its preview into the output folder, publish it when asked, and print what it measured.

    Args:
        arguments: The command line after the script's name: nothing, or the publish flag.
    """
    publish = folders.publish_requested(arguments)
    page = fragment()
    folders.write_page(PAGE_ID, page, preview_head=PREVIEW_HEAD)
    if publish:
        print(f"published to {folders.publish_page(PAGE_ID, page)}")
    counts = {name: run.counts for name, run in SEARCHES.items()}
    print(f"bytes {len(page)}")
    print(f"seconds {SECONDS}")
    print(f"searches {counts}")
    print(f"levels {LEVEL_SIZES}")
    print(f"cells across in lines {CELLS_ACROSS_IN_LINES} of {HARD_COLUMNS} columns; solid {HARD_CELLS_ACROSS}")


if __name__ == "__main__":
    main(sys.argv[1:])
