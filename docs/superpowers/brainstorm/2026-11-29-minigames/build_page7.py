"""Builds minigames-page-7: where the line between lit squares goes, what a kind of square is, and a button's mark.

The page came after the design was approved, from the review of pull request 42. Its boards are drawn
here square by square with the rule each option stands for, in both themes, from the site's tokens
and at the site's own text size, since the questions turn on a line one pixel wide.

Run it as `python3 build_page7.py [--publish]` with MINIGAMES_OUT set.
"""

import html
import re
import sys
from collections.abc import Callable
from typing import NamedTuple

import build_page2 as maze_page
import build_page3 as stack_page
import build_page4 as portal_page
import folders
import shade_contrast
from evidence_checks import require
from maze_drawing import CELL_WIDTH
from page_parts import PREVIEW_HEAD, font_data, frame, key_bar, other, span, style_block
from perfect_maze import Tile
from well_drawing import title_html

PAGE_ID = "minigames-page-7"
QUESTIONS = 3
# The fewest rows a question has: two to choose between, and the Other row.
FEWEST_ROWS = 3
THEMES = ("dark", "light")
# The brief's floor for an edge that means something.
EDGE_CONTRAST = 3.0
SAME_COLOUR = 1.0
# The terminal's text on the site, and a board's row at that size (the design's decision 2: the text size times 1.35, in whole pixels).
SITE_TEXT_PIXELS = 14
SITE_ROW_PIXELS = 19
# How much of page 2's maze a frame has room for at that size: its top left, which holds you and the start of the way out.
MAZE_ROWS_SHOWN = 9
MAZE_COLUMNS_SHOWN = 24

# What each kind of lit square is lit in. A button is a floor square, so it takes the walls' token.
KIND_TOKEN = {
    "wall": "arrow",
    "way out": "primary",
    "player": "foreground",
    "first portal": "primary",
    "second portal": "foreground",
    "cube": "muted-foreground",
    "button": "arrow",
}
SIDES = (("et", (-1, 0)), ("er", (0, 1)), ("eb", (1, 0)), ("el", (0, -1)))
"""The class that puts the line on a side of a square, and the (row, column) step to the square beyond that side."""


class Square(NamedTuple):
    """One square of a board, two characters wide. A lit square has a kind; an unlit one may carry a mark in a class."""

    text: str = "  "
    kind: str | None = None
    mark_class: str | None = None


Board = list[list[Square]]
LineRule = Callable[[str, str | None], bool]
"""Whether a lit square of one kind gets the line on a side, given the kind of the square beyond it, or None for an unlit one."""

BLANK = Square()
WALL = Square(kind="wall")
MAZE_MARKS = {
    "path": Square(kind="way out"),
    "player": Square("@ ", "player"),
    "seen": Square("··", mark_class="mz-seen"),
    "trail": Square("··", mark_class="mz-seen"),
}
# A stand-in room made for this page, to hold every pair the questions turn on: a cube on the floor, a button in
# the floor, a portal in the floor, and you standing beside the second portal, having come out of it.
ROOM = [
    "###################",
    "#                 #",
    "#                 #",
    "#            #    #",
    "#            #    #",
    "#            D    #",
    "]@    C      D  E #",
    "####(###B##########",
]
ROOM_SQUARES = {
    " ": BLANK,
    "#": WALL,
    "@": Square("@>", "player"),
    "(": Square("()", "first portal"),
    "]": Square("[]", "second portal"),
    "C": Square("##", "cube"),
    "B": Square("__", "button"),
    "D": Square("||", mark_class="mark-lit-colour"),
    "E": Square(">>", mark_class="mark-lit-colour"),
}


def between_things(kind: str, kind_beside: str | None) -> bool:
    """The line goes between two lit squares that are different things, whatever their colours."""
    return kind_beside is not None and kind_beside != kind


def between_colours(kind: str, kind_beside: str | None) -> bool:
    """The line goes between two lit squares only where their colours differ."""
    return kind_beside is not None and KIND_TOKEN[kind_beside] != KIND_TOKEN[kind]


def round_every_square(_kind: str, _kind_beside: str | None) -> bool:
    """Every lit square has the line on all four sides, as a brick of `stack` has."""
    return True


def maze_board() -> Board:
    """Page 2's maze, solved from where you stand: walls, what the flood looked at, the way out, and you."""
    maze = maze_page.MOCK
    marks = maze_page.solved_marks()
    return [
        [
            WALL if not maze.is_open(Tile(row, column)) else MAZE_MARKS.get(marks.get(Tile(row, column), ""), BLANK)
            for column in range(maze.columns)
        ]
        for row in range(maze.rows)
    ]


def room_board() -> Board:
    """The stand-in room, square by square."""
    return [[ROOM_SQUARES[mark] for mark in row] for row in ROOM]


def beside(board: Board, row: int, column: int) -> Square:
    """The square at a place on the board, or a blank one past its edge."""
    if 0 <= row < len(board) and 0 <= column < len(board[row]):
        return board[row][column]
    return BLANK


def square_html(board: Board, row: int, column: int, gets_line: LineRule) -> str:
    """One square: a lit one with the line on each side the rule gives it, an unlit one with its mark."""
    square = board[row][column]
    if square.kind is None:
        return span(square.mark_class, square.text) if square.mark_class else "<span>  </span>"
    lined = [
        name for name, (row_step, column_step) in SIDES if gets_line(square.kind, beside(board, row + row_step, column + column_step).kind)
    ]
    classes = " ".join(["lit", "kind-" + square.kind.replace(" ", "-"), *lined])
    return span(classes, square.text)


def board_html(board: Board, gets_line: LineRule, *, rows_shown: int, columns_shown: int, extra_class: str = "") -> str:
    """The top left of a board, drawn row by row. A square at the cut still takes its line from the whole board.

    Raises:
        CheckFailed: A row is not two characters to the square, so its squares would not line up.
    """
    rows = []
    for row in range(rows_shown):
        cells = "".join(square_html(board, row, column, gets_line) for column in range(columns_shown))
        drawn_width = len(html.unescape(re.sub(r"<[^>]+>", "", cells)))
        require(drawn_width == CELL_WIDTH * columns_shown, f"row {row} is {drawn_width} characters for {columns_shown} squares")
        rows.append(f'<div class="row">{cells}</div>')
    return f'<div class="board {extra_class}">{"".join(rows)}</div>'


class Drawing(NamedTuple):
    """A board as a frame shows it: how much of it, under which game's title, over which key bar."""

    board: Board
    rows_shown: int
    columns_shown: int
    title: str
    keys: str


MEASURES = shade_contrast.measure()
TOKENS = MEASURES.tokens
MAZE = Drawing(
    maze_board(),
    MAZE_ROWS_SHOWN,
    MAZE_COLUMNS_SHOWN,
    title_html("maze", "medium"),
    key_bar([("←↑↓→", "move"), ("1", "solve"), ("2", "new maze"), ("3", "quit")]),
)
ROOM_DRAWING = Drawing(room_board(), len(ROOM), len(ROOM[0]), title_html("portal", "medium"), portal_page.PORTAL_KEYS)
require(
    any(square.kind == "player" for row in MAZE.board[:MAZE_ROWS_SHOWN] for square in row[:MAZE_COLUMNS_SHOWN])
    and any(square.kind == "way out" for row in MAZE.board[:MAZE_ROWS_SHOWN] for square in row[:MAZE_COLUMNS_SHOWN]),
    "the part of the maze the frames show holds neither you nor the way out",
)
FRAMES_DRAWN: list[str] = []


def ratio(theme: str, one: str, other: str) -> float:
    """The contrast between two of a theme's tokens."""
    return shade_contrast.contrast(TOKENS[theme][one], TOKENS[theme][other])


def figure(value: float) -> str:
    """A contrast ratio as the page prints it."""
    return f"{value:.2f}"


def both_themes(first_number: int, drawing: Drawing, gets_line: LineRule, caption: str, *, extra_class: str = "") -> str:
    """The same drawing in the dark theme and then the light, in the terminal's frame, numbered from a first frame number."""
    frames = []
    for offset, theme in enumerate(THEMES):
        name = f"L{first_number + offset}"
        FRAMES_DRAWN.append(name)
        board = board_html(
            drawing.board, gets_line, rows_shown=drawing.rows_shown, columns_shown=drawing.columns_shown, extra_class=extra_class
        )
        caption_in_theme = f"{name}. {caption} The {theme} theme."
        frames.append(frame(drawing.title + board, drawing.keys, caption_in_theme, light=theme == "light"))
    return "".join(frames)


# Every figure the page prints, by theme, each checked below against what the design already states.
WAY_OUT_ON_WALL = {theme: ratio(theme, "primary", "arrow") for theme in THEMES}
PLAYER_ON_WALL = {theme: ratio(theme, "foreground", "arrow") for theme in THEMES}
CUBE_ON_FLOOR = {theme: ratio(theme, "muted-foreground", "arrow") for theme in THEMES}
SCREEN_ON_WALL = {theme: ratio(theme, "background", "arrow") for theme in THEMES}
FOREGROUND_ON_WALL = PLAYER_ON_WALL
require(
    (WAY_OUT_ON_WALL["dark"], PLAYER_ON_WALL["dark"], CUBE_ON_FLOOR["dark"]) == (2.53, 2.96, 1.79),
    "the dark theme's three edges are not the 2.53, 2.96 and 1.79 the design states",
)
require(
    (SCREEN_ON_WALL["dark"], SCREEN_ON_WALL["light"]) == (5.39, 3.69),
    "a mark in the screen's colour is not 5.39 and 3.69 on a wall square",
)
require(
    FOREGROUND_ON_WALL["dark"] < EDGE_CONTRAST <= FOREGROUND_ON_WALL["light"],
    "page 4's button mark is not under the brief's 3.0 in the dark theme alone, as question 3 says",
)
require(
    KIND_TOKEN["button"] == KIND_TOKEN["wall"] and KIND_TOKEN["player"] == KIND_TOKEN["second portal"],
    "the two pairs question 2 turns on no longer share a colour",
)


def theme_styles(theme: str) -> str:
    """One theme's colours for the kinds, the unlit marks and the line, from the site's tokens."""
    tokens = TOKENS[theme]
    scope = ".term.light" if theme == "light" else ".term"
    kinds = " ".join(f"{scope} .kind-{kind.replace(' ', '-')} {{ background: {tokens[token]}; }}" for kind, token in KIND_TOKEN.items())
    return (
        f"{scope} {{ --screen: {tokens['background']}; }}\n{kinds}\n"
        f"{scope} .mz-seen {{ color: {tokens['arrow']}; }} {scope} .mark-lit-colour {{ color: {tokens['primary']}; font-weight: 700; }}\n"
        f"{scope} .as-page-4 .kind-button {{ color: {tokens['foreground']}; font-weight: 400; }}\n"
    )


def light_frame_styles() -> str:
    """The terminal's frame in the light theme, which the shared styles draw only in the dark."""
    light = TOKENS["light"]
    return (
        f".term.light {{ background: {light['background']}; border-color: {light['primary']}; color: {light['foreground']}; }}\n"
        f".term.light .bar, .term.light .prompt, .term.light .foot {{ background: #fafafa; border-color: {light['border']};"
        f" color: {light['muted-foreground']}; }}\n"
        f".term.light .out {{ color: {light['foreground']}; }}\n"
        f".term.light .t-title, .term.light .t-primary {{ color: {light['primary']}; }}\n"
        f".term.light .t-muted, .term.light .dots {{ color: {light['muted-foreground']}; }}\n"
    )


PAGE_STYLES = f"""
.term .board {{ display: inline-block; font-size: {SITE_TEXT_PIXELS}px; }}
.term .board .row {{ height: {SITE_ROW_PIXELS}px; line-height: {SITE_ROW_PIXELS}px; }}
.term .board .row span {{ height: {SITE_ROW_PIXELS}px; }}
.lit {{ color: var(--screen); font-weight: 700;
       box-shadow: inset 0 var(--t, 0px) 0 0 var(--screen), inset calc(-1 * var(--r, 0px)) 0 0 0 var(--screen),
                   inset 0 calc(-1 * var(--b, 0px)) 0 0 var(--screen), inset var(--l, 0px) 0 0 0 var(--screen); }}
.context-box blockquote {{ margin: 0.35rem 0 0.35rem 0.5rem; padding-left: 0.75rem; border-left: 3px solid var(--border); color: \
var(--text-secondary); }}
"""


def style() -> str:
    """The page's styles: the shared frame with the site's font inlined, then this page's own."""
    shared = stack_page.css().replace("MAINFONT", font_data(folders.site_file(folders.SITE_FONT)))
    return style_block(shared + PAGE_STYLES + light_frame_styles() + "".join(theme_styles(theme) for theme in THEMES))


def option(choice: str, title: str, text: str, frames: str, *, recommended: bool = False) -> str:
    """One row of a question: its letter, what choosing it means, and its drawings. The choice is written as `q1-a`."""
    flag = " data-recommended" if recommended else ""
    letter = choice.rsplit("-", 1)[1].upper()
    return f"""<div class="option" data-choice="{choice}"{flag}>
      <div class="letter">{letter}</div>
      <div class="content"><h3>{title}</h3><p>{text}</p><div class="storyboard">{frames}</div></div>
    </div>"""


def context_box() -> str:
    """The box the page opens with: what he has settled, why the matter is back, and what the drawings are."""
    return f"""<div class="context-box">
  <h3>What you have already settled</h3>
  <ul>
    <li>Page 2, the row you picked (its text, not your words):
      <blockquote>Solid walls. Each wall is a lit cell, so nothing is added to the font and the walls have no gaps.</blockquote></li>
    <li>Page 3, your note: <blockquote>Shades of one color is correct but they should still be bricks like C</blockquote>
      So in <code>stack</code> every square of a piece keeps the line round it on all four sides, whatever you pick here.
      Nothing on this page changes <code>stack</code>.</li>
    <li>2026-11-30, the row you picked in the terminal (its text, not your words):
      <blockquote>A thin screen-coloured line round lit cells that touch, as the bricks already have</blockquote>
      It was offered because lit things that touch are told apart by colour alone, and the colours are close. In the dark theme
      the way out against a wall is {figure(WAY_OUT_ON_WALL["dark"])} to 1, you against a wall {figure(PLAYER_ON_WALL["dark"])},
      and the cube against its floor {figure(CUBE_ON_FLOOR["dark"])}. The brief asks {EDGE_CONTRAST:.1f} of an edge that means \
something.</li>
  </ul>
  <h3>Why it is back</h3>
  <ul>
    <li>I wrote that pick into the design as "only between lit squares of different kinds", so that the walls stay solid.
      That is my reading. Your row said "round lit cells". Question 1 puts both in front of you.</li>
    <li>The design never said what a kind is, and two reviewers found pairs that get two answers. Question 2.</li>
    <li>Question 3 is one mark I changed from how page 4 drew it, which you have not seen.</li>
  </ul>
  <h3>What these drawings are</h3>
  <ul>
    <li>Drawn by a script from the site's colour tokens, and the ratios are computed from the same tokens.</li>
    <li>Each board is at the site's own text size, {SITE_TEXT_PIXELS} pixel text in rows {SITE_ROW_PIXELS} pixels high, and the line is
      one pixel on each square. So the line is as fine here as it would be on the site. The frame round each board, with its title
      and key bar, is the mockups' smaller one.</li>
    <li>The maze is the top left of page 2's, after a flood from where you stand. The room is a stand-in made for this page, to
      put every pair in one drawing. No chamber of <code>portal</code> is drawn yet.</li>
    <li>Not seen anywhere: any of this in a built game.</li>
  </ul>
</div>"""


def line_question() -> str:
    """Question 1's rows: the line only between kinds, or round every lit square."""
    between = both_themes(1, MAZE, between_things, "The line between kinds: round the way out and you.") + both_themes(
        3, ROOM_DRAWING, between_things, "The line between kinds: under the cube and you, beside each portal and the button."
    )
    every = both_themes(5, MAZE, round_every_square, "A line round every lit square.") + both_themes(
        7, ROOM_DRAWING, round_every_square, "A line round every lit square."
    )
    return (
        option(
            "q1-a",
            "Only between lit things of different kinds",
            "The walls stay one solid shape, as on page 2. The line shows only where the way out, you, a portal, the cube or a button"
            " meets a wall or another of them. This is how the design reads today.",
            between,
            recommended=True,
        )
        + option(
            "q1-b",
            "Round every lit square, as the bricks have it",
            "The plainest reading of the row you picked, and one rule for all three games. Workable. Cost: every wall square is"
            " outlined, so the walls read as a grid of tiles and not as one solid shape, which is the look you picked on page 2.",
            every,
        )
        + other("q1", "None of these, or a mix: say which game gets which.")
    )


def kind_question() -> str:
    """Question 2's rows: a kind is what a square is, or the colour it is lit in."""
    dark = TOKENS["dark"]
    return (
        option(
            "q2-a",
            "What the square is",
            "A wall, the way out, you, each portal, the cube and a button are each a kind. So a button has the line against the"
            " floor it sits in, and you have it beside the second portal, though each of those pairs is one colour"
            f" ({figure(SAME_COLOUR)} to 1).",
            both_themes(
                9,
                ROOM_DRAWING,
                between_things,
                "By what a square is: the button is lined off from the floor, and you from the portal beside you.",
            ),
            recommended=True,
        )
        + option(
            "q2-b",
            "Its colour",
            f"Fewer lines. Workable. Cost: the button and the floor are both <code>{dark[KIND_TOKEN['button']]}</code> in the dark"
            " theme, so only its <code>__</code> tells it from the floor. You and the second portal are both"
            f" <code>{dark[KIND_TOKEN['player']]}</code>, so standing beside it the two of you read as one bar.",
            both_themes(11, ROOM_DRAWING, between_colours, "By colour: the button joins the floor, and you join the portal beside you."),
        )
        + other("q2")
    )


def mark_question() -> str:
    """Question 3's rows: the button's mark in the screen's colour, or as page 4 drew it."""
    return (
        option(
            "q3-a",
            "The screen's colour",
            f"{figure(SCREEN_ON_WALL['dark'])} to 1 on its square in the dark theme and {figure(SCREEN_ON_WALL['light'])} in the light."
            " One rule for every mark on a lit square.",
            both_themes(13, ROOM_DRAWING, between_things, "The button's mark in the screen's colour."),
            recommended=True,
        )
        + option(
            "q3-b",
            "The foreground colour, as page 4 drew it",
            f"{figure(FOREGROUND_ON_WALL['dark'])} to 1 in the dark theme, under the brief's {EDGE_CONTRAST:.1f}, and"
            f" {figure(FOREGROUND_ON_WALL['light'])} in the light. Workable if you liked the look: with A in question 2 the button"
            " is still lined off from the floor.",
            both_themes(15, ROOM_DRAWING, between_things, "The button's mark as page 4 drew it.", extra_class="as-page-4"),
        )
        + other("q3")
    )


def page_body() -> str:
    """The page's box and its three questions, after its styles."""
    return f"""
<h2>Where lit squares meet</h2>
<p class="subtitle">Three short questions the review of the design left with you. Every board is drawn in both themes from the site's own \
colours.</p>

{context_box()}

<section class="decision-question" data-question="q1">
  <h3>1. Where does the line go?</h3>
  <p>In the rows below, a kind is what a square is (question 2, A).</p>
  <div class="options">{line_question()}</div>
</section>

<section class="decision-question" data-question="q2">
  <h3>2. With A in question 1: what makes two lit squares different kinds?</h3>
  <p>This only matters when the line goes between kinds. With B in question 1 every square is lined, and your answer here changes \
nothing.</p>
  <div class="options">{kind_question()}</div>
</section>

<section class="decision-question" data-question="q3">
  <h3>3. What colour is the mark on a button?</h3>
  <p>Page 4 drew the button's <code>__</code> in the foreground colour on a wall-coloured square. The design now says a mark on a lit
  square is in the screen's colour, as your <code>@</code> is. That was my call, made while fixing the review's findings. The portals'
  marks do not change to the eye: page 4 drew them in black, and the screen's colour is <code>{TOKENS["dark"]["background"]}</code>.</p>
  <div class="options">{mark_question()}</div>
</section>

<link rel="stylesheet" href="/files/decision-page-kit.css">
<script src="/files/decision-page-kit.js" data-page-id="{PAGE_ID}"></script>
"""


def fragment() -> str:
    """The page as the companion serves it: its styles, then its body.

    Raises:
        CheckFailed: The questions, their rows or the frames are out of step.
    """
    FRAMES_DRAWN.clear()
    text = style() + page_body()
    questions = re.findall(r'data-question="(q\d+)"', text)
    require(questions == [f"q{number}" for number in range(1, QUESTIONS + 1)], f"the questions are {questions}")
    for question in questions:
        rows = text.count(f'data-choice="{question}-')
        others = text.count(f'data-choice="{question}-other" data-other')
        require(rows >= FEWEST_ROWS and others == 1, f"{question} has {rows} rows, {others} of them the Other row")
    require(text.count(" data-recommended") == QUESTIONS, "each question has one recommended row")
    require(FRAMES_DRAWN == [f"L{number}" for number in range(1, len(FRAMES_DRAWN) + 1)], f"the frames are numbered {FRAMES_DRAWN}")
    return text


def main(arguments: list[str]) -> None:
    """Write page 7 and its preview into the output folder, publish it when asked, and print what it drew and measured.

    Args:
        arguments: The command line after the script's name: nothing, or the publish flag.
    """
    publish = folders.publish_requested(arguments)
    page = fragment()
    folders.write_page(PAGE_ID, page, preview_head=PREVIEW_HEAD)
    if publish:
        print(f"published to {folders.publish_page(PAGE_ID, page)}")
    print(f"bytes {len(page)} | questions {QUESTIONS} | frames {len(FRAMES_DRAWN)}")
    print(
        f"way out on wall {WAY_OUT_ON_WALL} | you on wall {PLAYER_ON_WALL} | cube on floor {CUBE_ON_FLOOR}"
        f" | screen on wall {SCREEN_ON_WALL}"
    )


if __name__ == "__main__":
    main(sys.argv[1:])
