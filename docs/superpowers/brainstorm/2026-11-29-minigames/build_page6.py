"""Builds minigames-page-6: the approval page for the finished design.

Everything the page says about the design is read from the spec as it was shown (`folders.spec_file()`):
the words in the frames from its table of words, the calls and the tickets from its own sections,
and the whole text at the foot.

Run it as `uv run --with markdown==3.11.4 python3 build_page6.py [--publish]` with MINIGAMES_OUT set.
Publishing also reads MINIGAMES_SCREEN_DIR and MINIGAMES_STATE_DIR, and writes the page there only
while the companion's server runs and before he has touched the page. Importing it reads the spec
and the site's stylesheet, and writes nothing.
"""

import html
import os
import re
import sys
from collections.abc import Callable, Sequence
from pathlib import Path

import markdown

import build_page2 as maze_page
import build_page3 as stack_page
import build_page4 as portal_page
import folders
import shade_contrast
from evidence_checks import CheckFailed, require
from perfect_maze import Tile

PAGE_ID = "minigames-page-6"
SPEC_PATH_IN_REPO = "docs/superpowers/specs/2026-11-29-minigames-design.md"
PAGES_PATH_IN_REPO = "docs/superpowers/brainstorm/2026-11-29-minigames/"

# Not a token of the site: a grey halfway in lightness between two of the light theme's, drawn once to show the other way.
A_GREY_OF_ITS_OWN = "#454545"
# The contrast the brief asks of an edge that means something.
EDGE_CONTRAST = 3
WORD_ROWS = 22
TICKET_COUNT = 4
MENU_CHOICE_WIDTH = 10
# Signal 0 sends nothing: it only asks whether the process is there.
SIGNAL_CHECK_ONLY = 0

span = maze_page.span
key_bar = maze_page.key_bar
frame = stack_page.frame
other = maze_page.other
Cell = stack_page.Cell
SPEC_TEXT = folders.spec_file().read_text(encoding="utf-8")


# ---------- reading the spec ----------


def between(start: str, end: str) -> str:
    """The spec's text from a line that occurs once up to the next occurrence of another.

    Raises:
        CheckFailed: The start does not occur exactly once, or the end does not follow it.
    """
    require(SPEC_TEXT.count(start) == 1, f"the spec holds {start} {SPEC_TEXT.count(start)} times, where page 6 reads it once")
    at = SPEC_TEXT.index(start)
    stop = SPEC_TEXT.find(end, at)
    require(stop >= 0, f"the spec has no {end} after {start}, where page 6's reading of that part ends")
    return SPEC_TEXT[at:stop]


def first_group(pattern: str, text: str, what: str, flags: int = 0) -> str:
    """The first group of a pattern's first match.

    Raises:
        CheckFailed: The pattern does not match, so the spec lacks what page 6 reads.
    """
    found = re.search(pattern, text, flags)
    if found is None:
        raise CheckFailed(f"the spec has no {what}")
    return found.group(1)


def table_rows(block: str) -> list[list[str]]:
    """The cells of a Markdown table's rows, after its header and rule."""
    lines = [line for line in block.split("\n") if line.startswith("|")]
    return [[cell.strip() for cell in line.strip().strip("|").split(" | ")] for line in lines[2:]]


def render(text: str) -> str:
    """Markdown as HTML, every dollar sign written as an entity, which the companion's server leaves alone."""
    # sane_lists keeps the number a list starts at, so the second list of calls starts at 10 as the spec's does.
    converted = markdown.Markdown(extensions=["tables", "sane_lists"]).convert(text)
    return converted.replace("$", "&#36;")


WORDS = dict(table_rows(between("### 6. The words", "### 7. ")))
require(len(WORDS) == WORD_ROWS, f"the spec's table of words has {len(WORDS)} rows, where page 6 draws {WORD_ROWS}")
STATUS = first_group(r"^\*\*Status: (.+?)\*\*$", SPEC_TEXT, "Status line", re.MULTILINE)
require(
    STATUS.startswith("draft"),
    f"page 6 is drawn from the spec as it was shown, whose Status was a draft, and this spec's Status is {STATUS}",
)

CALLS_BLOCK = between("## Claude's calls", "## Measurements")
CALLS_HTML = render(CALLS_BLOCK.split("\n", 1)[1])
CALLS = re.findall(r"^(\d+)\. ", CALLS_BLOCK, re.MULTILINE)
require(
    CALLS == [str(number) for number in range(1, len(CALLS) + 1)] and CALLS_HTML.count("<li>") == len(CALLS),
    f"the spec's calls are not numbered 1 on, one list item each: {CALLS}",
)
SECOND_LIST_STARTS = int(first_group(r'<ol start="(\d+)">', CALLS_HTML, "second list of calls"))
require(
    SECOND_LIST_STARTS == int(first_group(r"New in this document:\n\n(\d+)\. ", CALLS_BLOCK, "list of new calls")),
    "the second list of calls, as drawn, does not start where the spec's new calls do",
)


def call_number(phrase: str) -> int:
    """The number of the one call whose text holds this phrase.

    Raises:
        CheckFailed: No call, or more than one, holds it.
    """
    items = re.split(r"^(?=\d+\. )", CALLS_BLOCK, flags=re.MULTILINE)[1:]
    found = [int(item.split(".", 1)[0]) for item in items if phrase in " ".join(item.split())]
    require(len(found) == 1, f"calls {found} hold {phrase}, where page 6 cites one")
    return found[0]


TICKETS_BLOCK = between("## Order of work", "## Later")
TICKETS = table_rows(TICKETS_BLOCK)
require(len(TICKETS) == TICKET_COUNT and TICKETS[0][0] == "1", f"the spec's tickets are not the {TICKET_COUNT} page 6 shows: {TICKETS}")
TICKETS_HTML = render("\n".join(line for line in TICKETS_BLOCK.split("\n") if line.startswith("|")))
SPEC_HTML = render(SPEC_TEXT)
SPEC_LINES = len(SPEC_TEXT.rstrip("\n").split("\n"))


# ---------- the words in the frames, checked against the spec's table ----------


def bar(where: str, pairs: list[tuple[str, str]]) -> str:
    """A key bar, checked against the spec's words for that place.

    Raises:
        CheckFailed: The spec's words for the place are not the bar drawn.
    """
    text = "   ".join(f"{keys} {word}" for keys, word in pairs)
    require(WORDS[where] == f"`{text}`", f"the spec's words for {where} are {WORDS[where]}, and the bar drawn says {text}")
    return key_bar(pairs)


MENU_BAR = bar("Opening menu, key bar", [("↑↓", "choose"), ("enter", "start"), ("esc", "quit")])
MAZE_BAR = bar("`maze`, key bar", [("←↑↓→", "move"), ("1", "solve"), ("2", "new maze"), ("3", "quit")])
LIST_BAR = bar("`maze`, after `1`, key bar", [("↑↓", "choose"), ("enter", "watch"), ("esc", "back")])
STACK_BAR = bar(
    "`stack`, key bar", [("←→", "move"), ("↑", "turn"), ("↓", "drop"), ("1", "solve"), ("2", "new game"), ("3", "quit")]
)
PORTAL_BAR = bar(
    "`portal`, key bar",
    [("←→", "walk"), ("↑↓", "look"), ("z x", "portals"), ("1", "solve"), ("2", "restart"), ("3", "quit")],
)
require(WORDS["When the keyboard leaves the game"] == "`paused`", "the spec's word for a paused game is not the one drawn")
PAUSED_BAR = span("t-muted", "paused")
require(
    WORDS["Opening menu"] == "the game's name, `easy`, `medium`, `hard`"
    and WORDS["`maze`, after `1`"] == "`solve with`, `flood`, `walker`, `dead ends`"
    and WORDS["`stack`, beside the well"] == "`next`"
    and WORDS["Over the board"] == "the name and the level, as `maze   medium`",
    "the spec's words for the menu, the list of searches, the next piece or the title are not the ones drawn",
)


def choice(word: str, *, lit: bool = False) -> str:
    """An entry of a menu, padded to the menu's width, lit when it is the one chosen."""
    padded = f" {word:<{MENU_CHOICE_WIDTH}}"
    return span("menu-on", padded) if lit else padded


# ---------- the frame all three share ----------

OPENING = stack_page.menu_frame(
    [span("t-title", "maze"), "", choice("easy"), choice("medium", lit=True), choice("hard")],
    MENU_BAR,
    "F1. <code>maze</code> typed at the prompt. The game has the whole screen, and its keys sit where the prompt was.",
)


# ---------- maze ----------


def maze_frame(marks: dict[Tile, str], keys: str, caption: str) -> str:
    """Page 2's maze in look A with these marks, under its title."""
    rows = "\n".join(maze_page.board_rows(maze_page.MOCK, maze_page.SOLID, marks))
    return frame(f'<pre class="maze">{maze_page.title_row("medium")}\n\n{rows}</pre>', keys, caption)


MAZE_PLAYING = maze_frame(maze_page.playing_marks(), MAZE_BAR, "M1. Playing. Walls are lit cells, and your steps leave a quiet trail.")
MAZE_LIST = stack_page.menu_frame(
    [
        maze_page.title_row("medium"), "", span("t-muted", " solve with"), "",
        choice("flood", lit=True), choice("walker"), choice("dead ends"),
    ],  # fmt: skip
    LIST_BAR,
    "M2. After <code>1</code>: the three searches, in place of the board.",
)
MAZE_SOLVED = maze_frame(
    maze_page.solved_marks(), MAZE_BAR, "M3. After the flood, run from where you stood: what it looked at, and the way out. Nothing prints."
)
MAZE_PAUSED = maze_frame(maze_page.playing_marks(), PAUSED_BAR, "F2. Tab pressed, or the menu opened: the game stops and the bar says so.")


# ---------- stack ----------

PLACEMENTS = stack_page.PERFECT
WIDTH, HEIGHT = stack_page.WELL_WIDTH, stack_page.WELL_HEIGHT
NEVER_TOUCHING = stack_page.tones(stack_page.FULL)
in_turn = portal_page.in_turn


def brick(shade: int | None) -> str:
    """One square of a piece, a brick in a shade."""
    return f'<span class="pc et eb el er tone{shade}">  </span>'


def well(owner: stack_page.Owner, shade_of: Callable[[int], int | None], *, marked: frozenset[Cell] = frozenset(), side: str = "") -> str:
    """A well of bricks, the marked squares showing the solver's next spot, with what sits beside it."""
    rows = []
    for row in range(HEIGHT - 1, -1, -1):
        cells = ""
        for column in range(WIDTH):
            number = owner.get((row, column))
            if number is not None:
                cells += brick(shade_of(number))
            elif (row, column) in marked:
                cells += span("tg", "··")
            else:
                cells += "<span>  </span>"
        rows.append(f'<div class="row">{cells}</div>')
    side_html = f'<div class="side">{side}</div>' if side else ""
    return f'<div class="field"><div class="well">{"".join(rows)}</div>{side_html}</div>'


def next_piece(cells: Sequence[Cell], shade: int) -> str:
    """The next piece in bricks of one shade, under the word next."""
    inside = set(cells)
    width = max(cell_column for _, cell_column in cells) + 1
    rows = []
    for row in range(max(cell_row for cell_row, _ in cells), -1, -1):
        drawn = "".join(brick(shade) if (row, column) in inside else "<span>  </span>" for column in range(width))
        rows.append('<div class="row">' + drawn + "</div>")
    return span("t-muted", "next") + "".join(rows)


def stack_frame(inner: str, keys: str, caption: str, *, light: bool = False, extra: str = "") -> str:
    """A well under the stack title in the terminal's frame; `extra` adds a class to a light frame."""
    drawn = frame(stack_page.title_html("stack", "medium") + inner, keys, caption, light=light)
    return drawn.replace('class="term light"', f'class="term light {extra}"') if extra else drawn


FALLING_NUMBER = max(stack_page.MID_WITH_FALLING.values())
STACK_PLAYING = stack_frame(
    well(stack_page.MID_WITH_FALLING, in_turn, side=next_piece(stack_page.NEXT_UP, in_turn(FALLING_NUMBER + 1))),
    STACK_BAR,
    f"S1. Your own play. Each piece takes the next of four shades and keeps it, so {portal_page.MATCHES_MID}"
    " touching pairs share one here.",
)
SPOT_PLACEMENT = PLACEMENTS[stack_page.HALF_BUILT_PIECES]
SPOT = frozenset((SPOT_PLACEMENT.floor + row, SPOT_PLACEMENT.left + column) for row, column in SPOT_PLACEMENT.cells)
HALF_BUILT = stack_page.HALF_BUILT
require(not SPOT & set(HALF_BUILT), "the next piece's marked spot overlaps the half-built board")
STACK_SOLVING = stack_frame(
    well(HALF_BUILT, NEVER_TOUCHING.get, marked=SPOT),
    STACK_BAR,
    "S2. The solve under way. The next piece's landing spot is marked before it falls, and no line clears.",
)
STACK_SOLVED = stack_frame(
    well(stack_page.FULL, NEVER_TOUCHING.get),
    STACK_BAR,
    "S3. The solve's end: the well is full, and no two pieces that touch share a shade. Nothing prints.",
)

# In the spec's order: arrow, primary, foreground, muted-foreground. Numbers 1 and 2 are the two greys that look alike.
ALIKE = {1, 2}
FULL_PAIRS = stack_page.touching_pairs(stack_page.FULL)
READ_AS_ONE = sum(1 for one, beside_number in FULL_PAIRS if {NEVER_TOUCHING[one], NEVER_TOUCHING[beside_number]} == ALIKE)
require(READ_AS_ONE > 0, "the light frame should show the cost")
STACK_LIGHT = stack_frame(
    well(stack_page.FULL, NEVER_TOUCHING.get),
    STACK_BAR,
    f"S4. The same board in the light theme, as the design stands. Of its {len(FULL_PAIRS)} touching pairs, {READ_AS_ONE}"
    " hold the two greys that look alike, and read as one piece.",
    light=True,
)
STACK_LIGHT_OWN_GREY = stack_frame(
    well(stack_page.FULL, NEVER_TOUCHING.get),
    STACK_BAR,
    f"S5. Not in the design: the same board if the light theme had a grey of its own for one shade"
    f" (<code>{A_GREY_OF_ITS_OWN}</code>, my pick for this drawing). All four show.",
    light=True,
    extra="own-grey",
)


# ---------- portal ----------

CHAMBER = portal_page.CHAMBER
START_X, START_Y = portal_page.START
EXIT_X, EXIT_Y = portal_page.EXIT


def first_wall(column: int, row: int, step_across: int, step_down: int) -> tuple[int, int]:
    """The first wall a shot meets from a square, going one way, as (column, row)."""
    while CHAMBER[row + step_down][column + step_across] != "#":
        column, row = column + step_across, row + step_down
    return column + step_across, row + step_down


# The first two moves of the page-4 solver's five: looking down from the ledge's edge, then straight ahead.
FLOOR_PORTAL = first_wall(START_X + 1, START_Y, 0, 1)
WALL_PORTAL = first_wall(START_X, START_Y, 1, 0)
require(CHAMBER[START_Y][START_X + 1] == " " and FLOOR_PORTAL != WALL_PORTAL, "the two portals must be on different walls")


def chamber() -> str:
    """Page 4's chamber two moves in, with the player, the exit and both portals.

    Raises:
        CheckFailed: A square is not drawn two characters wide.
    """
    marks = {
        (START_X, START_Y): span(maze_page.PLAYER.css_class, "@>"),
        (EXIT_X, EXIT_Y): span("ex", ">>"),
        FLOOR_PORTAL: span("pa", "()"),
        WALL_PORTAL: span("pb", "[]"),
    }
    wall = f'<span class="{maze_page.LIT_WALL.css_class}">  </span>'
    rows = []
    for row_number, row in enumerate(CHAMBER):
        cells = "".join(
            marks.get((column, row_number)) or (wall if mark == "#" else "<span>  </span>") for column, mark in enumerate(row)
        )
        require(len(html.unescape(re.sub(r"<[^>]+>", "", cells))) == maze_page.CELL_WIDTH * len(row), "a cell is not two characters wide")
        rows.append(f'<div class="row">{cells}</div>')
    return f'<div class="chamber">{"".join(rows)}</div>'


PORTAL_EASY = frame(
    stack_page.title_html("portal", "easy") + chamber(),
    PORTAL_BAR,
    "P1. The chamber you played on page 4, two moves in: one portal in the floor below the ledge, one on the far wall."
    f" The solver's way out is {portal_page.SOLVER_MOVES} moves.",
)
PORTAL_CUBE = frame(
    stack_page.title_html("portal", "medium") + portal_page.cube_room(portal_page.CUBE_ROOM),
    PORTAL_BAR,
    "P2. A stand-in, as drawn on page 4: a cube, a floor button and a shut door. The real chambers are drawn in the build,"
    " and you approve each by playing it.",
)


# ---------- colours ----------

MEASURES = shade_contrast.measure()
DARK, LIGHT = MEASURES.tokens["dark"], MEASURES.tokens["light"]
ORDER = shade_contrast.SHADES
STACK_CSS = stack_page.css()
TONES_NOT_IN_STYLE = [token for number, token in enumerate(ORDER) if f".tone{number} {{ background: {DARK[token]}; }}" not in STACK_CSS]
require(not TONES_NOT_IN_STYLE, f"page 3's styles do not shade the tones as the dark theme does: {TONES_NOT_IN_STYLE}")
NEAREST_LIGHT = MEASURES.nearest["light"]["nearest"]
NEAREST_DARK = MEASURES.nearest["dark"]["nearest"]
require(
    NEAREST_LIGHT[0] == "primary / foreground" and ORDER.index("primary") in ALIKE and ORDER.index("foreground") in ALIKE,
    "the light theme's two nearest greys are not the two the page says look alike",
)
OWN_GREY_LAB = shade_contrast.lab(A_GREY_OF_ITS_OWN)
OWN_GREY_NEAREST = min(
    round(shade_contrast.ciede2000(OWN_GREY_LAB, shade_contrast.lab(LIGHT[token])), 1) for token in ORDER if token != "primary"
)
OWN_GREY_ON_WHITE = shade_contrast.contrast(A_GREY_OF_ITS_OWN, LIGHT["background"])
require(OWN_GREY_ON_WHITE >= EDGE_CONTRAST, "the grey of its own is too faint on white for an edge")


def inset(colour: str) -> str:
    """The line round each square of a piece, as inset shadows in a colour, on the sides its classes turn on."""
    return (
        f"inset 0 var(--t, 0px) 0 0 {colour}, inset calc(-1 * var(--r, 0px)) 0 0 0 {colour}, "
        f"inset 0 calc(-1 * var(--b, 0px)) 0 0 {colour}, inset var(--l, 0px) 0 0 0 {colour}"
    )


LIGHT_TONES = " ".join(f".term.light .pc.tone{number} {{ background: {LIGHT[token]}; }}" for number, token in enumerate(ORDER))
PAGE_STYLE = f"""
<style>
.term.light {{ background: {LIGHT["background"]}; border-color: {LIGHT["primary"]}; color: {LIGHT["foreground"]}; }}
.term.light .bar, .term.light .prompt, .term.light .foot {{ background: #fafafa; border-color: {LIGHT["border"]}; \
color: {LIGHT["muted-foreground"]}; }}
.term.light .out {{ color: {LIGHT["foreground"]}; }}
.term.light .t-title, .term.light .t-primary {{ color: {LIGHT["primary"]}; }}
.term.light .t-muted, .term.light .dots {{ color: {LIGHT["muted-foreground"]}; }}
.term.light .well {{ border-color: {LIGHT["arrow"]}; }}
.term.light .pc {{ box-shadow: {inset(LIGHT["background"])}; }}
{LIGHT_TONES}
.term.light.own-grey .pc.tone1 {{ background: {A_GREY_OF_ITS_OWN}; }}
.frames {{ display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin: 0.75rem 0 1.5rem; }}
.frames .shot {{ max-width: 470px; }}
.from-spec {{ border: 1px solid var(--border); border-radius: 8px; padding: 0.5rem 1.25rem 1rem; margin: 1rem 0 2rem; }}
.from-spec li {{ margin: 0.35rem 0; }}
.from-spec ol, .whole ol {{ padding-left: 2.6rem; }}
.from-spec table, .whole table {{ border-collapse: collapse; margin: 0.75rem 0 1rem; font-size: 0.9rem; }}
.from-spec th, .from-spec td, .whole th, .whole td {{ border: 1px solid var(--border); padding: 0.35rem 0.6rem; text-align: left; \
vertical-align: top; color: var(--text-primary); }}
.from-spec th, .whole th {{ background: var(--bg-secondary); }}
.whole {{ border: 1px solid var(--border); border-radius: 8px; padding: 0.5rem 1.25rem; margin: 1rem 0 2rem; }}
.whole summary {{ cursor: pointer; font-weight: 600; color: var(--text-primary); padding: 0.4rem 0; }}
.whole .text {{ max-width: 46rem; line-height: 1.5; color: var(--text-primary); }}
.whole .text h1 {{ font-size: 1.4rem; }} .whole .text h2 {{ font-size: 1.2rem; margin-top: 2rem; }} .whole .text h3 {{ font-size: 1.05rem; \
margin-top: 1.5rem; }}
.whole .text p, .whole .text ul, .whole .text ol, .whole .text table {{ margin: 0.8rem 0; }}
.whole .text li {{ margin: 0.3rem 0; }}
.from-spec p {{ margin: 0.5rem 0; }}
.whole code, .from-spec code {{ white-space: pre-wrap; }}
</style>
"""

CUBE_CALL = call_number("The cube's rules")
LIGHT_CALL = call_number("shows three shades, not four")
SOLVE_WORD_CALL = call_number("`solve` with no level opens the menu")
FOCUS_CALL = call_number("A solve does not pause")
MENU_CALL = call_number("The menu: its theme switch")
# The first call of the spec's second list, which is the first one new on this page.
NEW_FROM = SECOND_LIST_STARTS


def page_body() -> str:
    """The page's frames, the calls, the tickets, the whole spec and the one question, after its styles."""
    return f"""
<h2>The design, for your approval</h2>
<p class="subtitle">One question, at the foot. Above it: what approving sets going, the three games drawn with every pick applied, the \
calls that are mine, and the whole document.</p>

<div class="context-box">
  <h3>What approving sets going</h3>
  <ul>
    <li>The document's Status line changes from "{html.escape(STATUS)}" to approved, with the date and this page.</li>
    <li>The five pages, your answers, the log of decisions, the scripts and the measurements are staged as \
<code>{PAGES_PATH_IN_REPO}</code>, beside the document at <code>{SPEC_PATH_IN_REPO}</code>. Staged means a copy outside the repository's \
tree.</li>
    <li>The {len(TICKETS)} tickets in the table below are drafted. None is filed without your word.</li>
    <li>Every git command (the worktree, the add, the commit, the push, the pull request) comes to you as the literal command and waits \
for your go-ahead. The pull request says "Issue #32", with no closing keyword.</li>
    <li>Nothing in the site changes. This is a document and its pages.</li>
  </ul>
  <h3>Since page 5</h3>
  <ul>
    <li>A reviewer read the document cold, as someone about to plan the build, and came back with five questions. Four I settled as my own \
calls, numbered {CUBE_CALL}, {SOLVE_WORD_CALL}, {FOCUS_CALL} and {MENU_CALL} below: the cube's finer rules, what <code>maze solve</code> \
does with no level, what a solve does when you tab away, and what each entry of the menu does to a game.</li>
    <li>The fifth is the one thing on this page you have not seen drawn: <code>stack</code> in the light theme, frames S4 and S5. Two of \
the light theme's four greys are {NEAREST_LIGHT[1]} apart in colour difference, where the closest two of the dark theme's greens \
are {NEAREST_DARK[1]} apart, so a light board shows three shades to the eye. Your brief says "Don't add colour to the light theme, because \
he chose it as it is", so I left the light theme alone (call {LIGHT_CALL}). S5 shows the other way. If you want it, say so in the note.</li>
    <li>The frames are stills at the size of the earlier pages' mockups, on the small maze those pages used. What moves was on pages 2, 3 \
and 4.</li>
  </ul>
</div>

<h3 class="group">The frame all three share</h3>
<div class="frames">{OPENING}{MAZE_PAUSED}</div>

<h3 class="group">maze</h3>
<div class="frames">{MAZE_PLAYING}{MAZE_LIST}{MAZE_SOLVED}</div>

<h3 class="group">stack</h3>
<div class="frames">{STACK_PLAYING}{STACK_SOLVING}{STACK_SOLVED}</div>
<p>The light theme, side by side: the design as it stands, and the other way.</p>
<div class="frames">{STACK_LIGHT}{STACK_LIGHT_OWN_GREY}</div>
<p>S5's grey measures {OWN_GREY_ON_WHITE} to 1 on white, and sits {OWN_GREY_NEAREST} in colour difference from the nearest of the other \
three, where S4's closest two are {NEAREST_LIGHT[1]} apart.</p>

<h3 class="group">portal</h3>
<div class="frames">{PORTAL_EASY}{PORTAL_CUBE}</div>

<h3 class="group">The calls that are mine</h3>
<p>Read from the document. Each stands unless your note overrules it. These are the places it settled what no question asked. Calls 1 \
to {NEW_FROM - 1} you saw in a page's box; {NEW_FROM} to {len(CALLS)} are new here.</p>
<div class="from-spec">{CALLS_HTML}</div>

<h3 class="group">The build tickets</h3>
<p>Read from the document. The order is your pick on page 5.</p>
<div class="from-spec">{TICKETS_HTML}</div>

<details class="whole">
  <summary>The whole document ({SPEC_LINES} lines)</summary>
  <div class="text">{SPEC_HTML}</div>
</details>

<section class="decision-question" data-question="q1">
  <h3>1. Is this the design?</h3>
  <p>No recommendation: the approval is yours to give.</p>
  <div class="options">
    <div class="option" data-choice="q1-a">
      <div class="letter">A</div>
      <div class="content"><h3>Approved as written</h3><p>The Status line becomes approved, and the steps in the box at the top \
begin.</p></div>
    </div>
    <div class="option" data-choice="q1-b">
      <div class="letter">B</div>
      <div class="content"><h3>Approved once the changes in my note are made</h3><p>Write the changes in the note under this question. I \
make them and show you the diff, and the Status line then becomes approved with no further page.</p></div>
    </div>
    <div class="option" data-choice="q1-c">
      <div class="letter">C</div>
      <div class="content"><h3>Not yet</h3><p>Say in the note what is missing or wrong. Nothing in the box at the top begins.</p></div>
    </div>
    {other("q1", "None of these.")}
  </div>
</section>

<link rel="stylesheet" href="/files/decision-page-kit.css">
<script src="/files/decision-page-kit.js" data-page-id="{PAGE_ID}"></script>
"""


def fragment() -> str:
    """The page as the companion serves it: page 3's styles, page 4's, this page's, then its body.

    Raises:
        CheckFailed: The page asks other than one question.
    """
    text = stack_page.style() + portal_page.extra_style() + PAGE_STYLE + page_body()
    require(text.count('class="decision-question"') == 1, "page 6 asks one question, and this draft asks another number")
    return text


def publish(page: str) -> Path:
    """Write page 6 into the companion's screen folder, guarded so that no click of his is lost, and return where.

    Raises:
        ProcessLookupError: The companion's server, by its pid file, is not running.
        CheckFailed: A file the page links is not in the screen folder, or he has already touched the page there.
    """
    screen = folders.screen_folder()
    state = folders.state_folder()
    missing = [name for name in re.findall(r'="/files/([^"]+)"', page) if not (screen / name).exists()]
    require(not missing, f"{missing} are not in the screen folder")
    os.kill(int((state / "server.pid").read_text().strip()), SIGNAL_CHECK_ONLY)
    events = state / "events"
    require(
        not events.exists() or PAGE_ID not in events.read_text(encoding="utf-8"),
        "he has touched this page: a new copy would drop his clicks",
    )
    return folders.publish_page(PAGE_ID, page)


def main(arguments: list[str]) -> None:
    """Write page 6 and its preview into the output folder, publish it when asked, and print what it read and measured.

    Args:
        arguments: The command line after the script's name: nothing, or the publish flag.
    """
    wants_publish = folders.publish_requested(arguments)
    page = fragment()
    folders.write_page(PAGE_ID, page, preview_head=maze_page.PREVIEW_HEAD)
    if wants_publish:
        print(f"published to {publish(page)}")
    print(f"page 6 bytes {len(page)} | calls {len(CALLS)} | tickets {len(TICKETS)} | spec lines {SPEC_LINES}")
    print(
        f"light board: touching pairs {len(FULL_PAIRS)} read as one {READ_AS_ONE}"
        f" | own grey nearest {OWN_GREY_NEAREST} on white {OWN_GREY_ON_WHITE}"
    )
    print(f"portals at {FLOOR_PORTAL} {WALL_PORTAL} | calls cited {CUBE_CALL} {SOLVE_WORD_CALL} {FOCUS_CALL} {MENU_CALL} {LIGHT_CALL}")


if __name__ == "__main__":
    main(sys.argv[1:])
