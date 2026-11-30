"""Builds minigames-page-6: the approval page for the finished design.

Everything the page says about the design is read from the staged spec: the words in the frames from
its table of words, the calls and the tickets from its own sections, and the whole text at the foot.

Run it as `uv run --with markdown python3 build_page6.py [--serve]`. The flag is not `--go`,
`--push` or `--publish`, because importing the earlier builders with one of those would serve an
earlier page again.
"""

import html
import json
import os
import re
import sys
from pathlib import Path

import markdown

RESEARCH = Path("/Users/zack/Projects/portfolio/.claude/pm/2026-11-27-minigames-research")
sys.path.append(str(RESEARCH))

import build_page2 as maze_page  # noqa: E402
import build_page3 as stack_page  # noqa: E402
import build_page4 as portal_page  # noqa: E402
import falling_pieces as fp  # noqa: E402
import shade_contrast  # noqa: E402

SCRATCH = Path("/Users/zack/.hermes/cache/scratch/minigames-companion")
SESSION = SCRATCH / ".superpowers/brainstorm/43195-1795895881"
SCREEN_DIR = SESSION / "content"
STATE_DIR = SESSION / "state"
PAGE_ID = "minigames-page-6"
SPEC = RESEARCH / "commit/docs/superpowers/specs/2026-11-29-minigames-design.md"
SPEC_PATH_IN_REPO = "docs/superpowers/specs/2026-11-29-minigames-design.md"
PAGES_PATH_IN_REPO = "docs/superpowers/brainstorm/2026-11-29-minigames/"

HALF_BUILT_PIECES = 9
# Not a token of the site: a grey halfway in lightness between two of the light theme's, drawn once to show the other way.
A_GREY_OF_ITS_OWN = "#454545"

span = stack_page.span
key_bar = stack_page.key_bar
frame = stack_page.frame
spec_text = SPEC.read_text(encoding="utf-8")


# ---------- reading the spec ----------


def between(start: str, end: str) -> str:
    assert spec_text.count(start) == 1, start
    at = spec_text.index(start)
    return spec_text[at : spec_text.index(end, at)]


def table_rows(block: str) -> list[list[str]]:
    lines = [line for line in block.split("\n") if line.startswith("|")]
    return [[cell.strip() for cell in line.strip().strip("|").split(" | ")] for line in lines[2:]]


def render(text: str) -> str:
    # sane_lists keeps the number a list starts at, so the second list of calls starts at 10 as the spec's does.
    converted = markdown.Markdown(extensions=["tables", "sane_lists"]).convert(text)
    return converted.replace("$", "&#36;")


WORDS = dict(table_rows(between("### 6. The words", "### 7. ")))
assert len(WORDS) == 22, len(WORDS)
STATUS = re.search(r"^\*\*Status: (.+?)\*\*$", spec_text, re.MULTILINE).group(1)
assert STATUS.startswith("draft"), STATUS

calls_block = between("## Claude's calls", "## Measurements")
calls_html = render(calls_block.split("\n", 1)[1])
CALLS = re.findall(r"^(\d+)\. ", calls_block, re.MULTILINE)
assert CALLS == [str(number) for number in range(1, len(CALLS) + 1)] and calls_html.count("<li>") == len(CALLS), CALLS
SECOND_LIST_STARTS = int(re.search(r'<ol start="(\d+)">', calls_html).group(1))
assert SECOND_LIST_STARTS == int(re.search(r"New in this document:\n\n(\d+)\. ", calls_block).group(1))


def call_number(phrase: str) -> int:
    """The number of the one call whose text holds this phrase."""
    items = re.split(r"^(?=\d+\. )", calls_block, flags=re.MULTILINE)[1:]
    found = [int(item.split(".", 1)[0]) for item in items if phrase in " ".join(item.split())]
    assert len(found) == 1, (phrase, found)
    return found[0]


tickets_block = between("## Order of work", "## Later")
TICKETS = table_rows(tickets_block)
assert len(TICKETS) == 4 and TICKETS[0][0] == "1", TICKETS
tickets_html = render("\n".join(line for line in tickets_block.split("\n") if line.startswith("|")))
spec_html = render(spec_text)
SPEC_LINES = len(spec_text.rstrip("\n").split("\n"))


# ---------- the words in the frames, checked against the spec's table ----------


def bar(where: str, pairs) -> str:
    text = "   ".join(f"{keys} {word}" for keys, word in pairs)
    assert WORDS[where] == f"`{text}`", (where, WORDS[where], text)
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
assert WORDS["When the keyboard leaves the game"] == "`paused`"
PAUSED_BAR = span("t-muted", "paused")
assert WORDS["Opening menu"] == "the game's name, `easy`, `medium`, `hard`"
assert WORDS["`maze`, after `1`"] == "`solve with`, `flood`, `walker`, `dead ends`"
assert WORDS["`stack`, beside the well"] == "`next`"
assert WORDS["Over the board"] == "the name and the level, as `maze   medium`"


def title(name: str, level: str) -> str:
    return span("t-title", name) + "   " + span("t-muted", level)


def choice(word: str, *, lit: bool = False) -> str:
    padded = f" {word:<10}"
    return span("menu-on", padded) if lit else padded


# ---------- the frame all three share ----------

OPENING = stack_page.menu_frame(
    [span("t-title", "maze"), "", choice("easy"), choice("medium", lit=True), choice("hard")],
    MENU_BAR,
    "F1. <code>maze</code> typed at the prompt. The game has the whole screen, and its keys sit where the prompt was.",
)


# ---------- maze ----------


def maze_frame(marks: dict, keys: str, caption: str) -> str:
    rows = "\n".join(maze_page.board_rows(maze_page.MOCK, maze_page.SOLID, marks))
    return frame(f'<pre class="maze">{title("maze", "medium")}\n\n{rows}</pre>', keys, caption)


MAZE_PLAYING = maze_frame(maze_page.playing_marks(), MAZE_BAR, "M1. Playing. Walls are lit cells, and your steps leave a quiet trail.")
MAZE_LIST = stack_page.menu_frame(
    [title("maze", "medium"), "", span("t-muted", " solve with"), "", choice("flood", lit=True), choice("walker"), choice("dead ends")],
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
never_touching = stack_page.tones(stack_page.FULL)
in_turn = portal_page.in_turn


def brick(shade: int) -> str:
    return f'<span class="pc et eb el er tone{shade}">  </span>'


def well(owner: dict, shade_of, *, marked=(), side: str = "") -> str:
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


def next_piece(cells, shade: int) -> str:
    inside = set(cells)
    rows = []
    for row in range(max(r for r, _ in cells), -1, -1):
        width = max(c for _, c in cells) + 1
        rows.append('<div class="row">' + "".join(brick(shade) if (row, column) in inside else "<span>  </span>" for column in range(width)) + "</div>")
    return span("t-muted", "next") + "".join(rows)


def stack_frame(inner: str, keys: str, caption: str, *, light: bool = False, extra: str = "") -> str:
    drawn = frame(stack_page.title_html("stack", "medium") + inner, keys, caption, light=light)
    return drawn.replace('class="term light"', f'class="term light {extra}"') if extra else drawn


FALLING_NUMBER = max(stack_page.MID_WITH_FALLING.values())
STACK_PLAYING = stack_frame(
    well(stack_page.MID_WITH_FALLING, in_turn, side=next_piece(stack_page.NEXT_UP, in_turn(FALLING_NUMBER + 1))),
    STACK_BAR,
    f"S1. Your own play. Each piece takes the next of four shades and keeps it, so {portal_page.MATCHES_MID} touching pairs share one here.",
)
_, spot_cells, spot_left, spot_floor = PLACEMENTS[HALF_BUILT_PIECES]
SPOT = {(spot_floor + row, spot_left + column) for row, column in spot_cells}
HALF_BUILT = fp.piece_of_each_cell(WIDTH, HEIGHT, PLACEMENTS, HALF_BUILT_PIECES)
assert not SPOT & set(HALF_BUILT)
STACK_SOLVING = stack_frame(
    well(HALF_BUILT, never_touching.get, marked=SPOT),
    STACK_BAR,
    "S2. The solve under way. The next piece's landing spot is marked before it falls, and no line clears.",
)
STACK_SOLVED = stack_frame(
    well(stack_page.FULL, never_touching.get),
    STACK_BAR,
    "S3. The solve's end: the well is full, and no two pieces that touch share a shade. Nothing prints.",
)


def touching_pairs(owner: dict) -> set:
    pairs = set()
    for (row, column), number in owner.items():
        for beside in ((row + 1, column), (row, column + 1)):
            other = owner.get(beside)
            if other is not None and other != number:
                pairs.add((min(number, other), max(number, other)))
    return pairs


# In the spec's order: arrow, primary, foreground, muted-foreground. Numbers 1 and 2 are the two greys that look alike.
ALIKE = {1, 2}
FULL_PAIRS = touching_pairs(stack_page.FULL)
READ_AS_ONE = sum(1 for one, other in FULL_PAIRS if {never_touching[one], never_touching[other]} == ALIKE)
assert READ_AS_ONE > 0, "the light frame should show the cost"
STACK_LIGHT = stack_frame(
    well(stack_page.FULL, never_touching.get),
    STACK_BAR,
    f"S4. The same board in the light theme, as the design stands. Of its {len(FULL_PAIRS)} touching pairs, {READ_AS_ONE} hold the two greys that look alike, and read as one piece.",
    light=True,
)
STACK_LIGHT_OWN_GREY = stack_frame(
    well(stack_page.FULL, never_touching.get),
    STACK_BAR,
    f"S5. Not in the design: the same board if the light theme had a grey of its own for one shade (<code>{A_GREY_OF_ITS_OWN}</code>, my pick for this drawing). All four show.",
    light=True,
    extra="own-grey",
)


# ---------- portal ----------

CHAMBER = portal_page.CHAMBER
START_X, START_Y = portal_page.START
EXIT_X, EXIT_Y = portal_page.EXIT


def first_wall(x: int, y: int, step_x: int, step_y: int) -> tuple:
    while CHAMBER[y + step_y][x + step_x] != "#":
        x, y = x + step_x, y + step_y
    return x + step_x, y + step_y


# The first two moves of the page-4 solver's five: looking down from the ledge's edge, then straight ahead.
FLOOR_PORTAL = first_wall(START_X + 1, START_Y, 0, 1)
WALL_PORTAL = first_wall(START_X, START_Y, 1, 0)
assert CHAMBER[START_Y][START_X + 1] == " " and FLOOR_PORTAL != WALL_PORTAL


def chamber() -> str:
    marks = {
        (START_X, START_Y): span("mz-player", "@>"),
        (EXIT_X, EXIT_Y): span("ex", ">>"),
        FLOOR_PORTAL: span("pa", "()"),
        WALL_PORTAL: span("pb", "[]"),
    }
    rows = []
    for y, row in enumerate(CHAMBER):
        cells = "".join(
            marks.get((x, y)) or ('<span class="mz-lit-wall">  </span>' if mark == "#" else "<span>  </span>") for x, mark in enumerate(row)
        )
        assert len(html.unescape(re.sub(r"<[^>]+>", "", cells))) == 2 * len(row), "a cell is not two characters wide"
        rows.append(f'<div class="row">{cells}</div>')
    return f'<div class="chamber">{"".join(rows)}</div>'


PORTAL_EASY = frame(
    stack_page.title_html("portal", "easy") + chamber(),
    PORTAL_BAR,
    f"P1. The chamber you played on page 4, two moves in: one portal in the floor below the ledge, one on the far wall. The solver's way out is {portal_page.SOLVER_MOVES} moves.",
)
PORTAL_CUBE = frame(
    stack_page.title_html("portal", "medium") + portal_page.cube_room(cube_on_button=False),
    PORTAL_BAR,
    "P2. A stand-in, as drawn on page 4: a cube, a floor button and a shut door. The real chambers are drawn in the build, and you approve each by playing it.",
)


# ---------- colours ----------

shades = json.loads((RESEARCH / "shade-contrast.json").read_text(encoding="utf-8"))
dark, light = shades["tokens"]["dark"], shades["tokens"]["light"]
ORDER = ["arrow", "primary", "foreground", "muted-foreground"]
for number, token in enumerate(ORDER):
    assert f".tone{number} {{ background: {dark[token]}; }}" in stack_page.STYLE, token
nearest_light = shades["nearest pair of shades"]["light"]["nearest"]
nearest_dark = shades["nearest pair of shades"]["dark"]["nearest"]
assert nearest_light[0] == "primary / foreground" and ORDER.index("primary") in ALIKE and ORDER.index("foreground") in ALIKE
own_grey_lab = shade_contrast.lab(A_GREY_OF_ITS_OWN)
OWN_GREY_NEAREST = min(
    round(shade_contrast.ciede2000(own_grey_lab, shade_contrast.lab(light[token])), 1) for token in ORDER if token != "primary"
)
OWN_GREY_ON_WHITE = shade_contrast.contrast(A_GREY_OF_ITS_OWN, light["background"])
assert OWN_GREY_ON_WHITE >= 3


def inset(colour: str) -> str:
    return (
        f"inset 0 var(--t, 0px) 0 0 {colour}, inset calc(-1 * var(--r, 0px)) 0 0 0 {colour}, "
        f"inset 0 calc(-1 * var(--b, 0px)) 0 0 {colour}, inset var(--l, 0px) 0 0 0 {colour}"
    )


LIGHT_TONES = " ".join(f".term.light .pc.tone{number} {{ background: {light[token]}; }}" for number, token in enumerate(ORDER))
PAGE_STYLE = f"""
<style>
.term.light {{ background: {light["background"]}; border-color: {light["primary"]}; color: {light["foreground"]}; }}
.term.light .bar, .term.light .prompt, .term.light .foot {{ background: #fafafa; border-color: {light["border"]}; color: {light["muted-foreground"]}; }}
.term.light .out {{ color: {light["foreground"]}; }}
.term.light .t-title, .term.light .t-primary {{ color: {light["primary"]}; }}
.term.light .t-muted, .term.light .dots {{ color: {light["muted-foreground"]}; }}
.term.light .well {{ border-color: {light["arrow"]}; }}
.term.light .pc {{ box-shadow: {inset(light["background"])}; }}
{LIGHT_TONES}
.term.light.own-grey .pc.tone1 {{ background: {A_GREY_OF_ITS_OWN}; }}
.frames {{ display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin: 0.75rem 0 1.5rem; }}
.frames .shot {{ max-width: 470px; }}
.from-spec {{ border: 1px solid var(--border); border-radius: 8px; padding: 0.5rem 1.25rem 1rem; margin: 1rem 0 2rem; }}
.from-spec li {{ margin: 0.35rem 0; }}
.from-spec ol, .whole ol {{ padding-left: 2.6rem; }}
.from-spec table, .whole table {{ border-collapse: collapse; margin: 0.75rem 0 1rem; font-size: 0.9rem; }}
.from-spec th, .from-spec td, .whole th, .whole td {{ border: 1px solid var(--border); padding: 0.35rem 0.6rem; text-align: left; vertical-align: top; color: var(--text-primary); }}
.from-spec th, .whole th {{ background: var(--bg-secondary); }}
.whole {{ border: 1px solid var(--border); border-radius: 8px; padding: 0.5rem 1.25rem; margin: 1rem 0 2rem; }}
.whole summary {{ cursor: pointer; font-weight: 600; color: var(--text-primary); padding: 0.4rem 0; }}
.whole .text {{ max-width: 46rem; line-height: 1.5; color: var(--text-primary); }}
.whole .text h1 {{ font-size: 1.4rem; }} .whole .text h2 {{ font-size: 1.2rem; margin-top: 2rem; }} .whole .text h3 {{ font-size: 1.05rem; margin-top: 1.5rem; }}
.whole .text p, .whole .text ul, .whole .text ol, .whole .text table {{ margin: 0.8rem 0; }}
.whole .text li {{ margin: 0.3rem 0; }}
.from-spec p {{ margin: 0.5rem 0; }}
.whole code, .from-spec code {{ white-space: pre-wrap; }}
</style>
"""


def other(question: str, text: str) -> str:
    return f"""<div class="option" data-choice="{question}-other" data-other>
      <div class="letter">?</div>
      <div class="content"><h3>Other / let's discuss</h3><p>{text}</p></div>
    </div>"""


CUBE_CALL = call_number("The cube's rules")
LIGHT_CALL = call_number("shows three shades, not four")
SOLVE_WORD_CALL = call_number("`solve` with no level opens the menu")
FOCUS_CALL = call_number("A solve does not pause")
MENU_CALL = call_number("The menu: its theme switch")
NEW_FROM = call_number("shows three shades, not four")

page = f"""
<h2>The design, for your approval</h2>
<p class="subtitle">One question, at the foot. Above it: what approving sets going, the three games drawn with every pick applied, the calls that are mine, and the whole document.</p>

<div class="context-box">
  <h3>What approving sets going</h3>
  <ul>
    <li>The document's Status line changes from "{html.escape(STATUS)}" to approved, with the date and this page.</li>
    <li>The five pages, your answers, the log of decisions, the scripts and the measurements are staged as <code>{PAGES_PATH_IN_REPO}</code>, beside the document at <code>{SPEC_PATH_IN_REPO}</code>. Staged means a copy outside the repository's tree.</li>
    <li>The {len(TICKETS)} tickets in the table below are drafted. None is filed without your word.</li>
    <li>Every git command (the worktree, the add, the commit, the push, the pull request) comes to you as the literal command and waits for your go-ahead. The pull request says "Issue #32", with no closing keyword.</li>
    <li>Nothing in the site changes. This is a document and its pages.</li>
  </ul>
  <h3>Since page 5</h3>
  <ul>
    <li>A reviewer read the document cold, as someone about to plan the build, and came back with five questions. Four I settled as my own calls, numbered {CUBE_CALL}, {SOLVE_WORD_CALL}, {FOCUS_CALL} and {MENU_CALL} below: the cube's finer rules, what <code>maze solve</code> does with no level, what a solve does when you tab away, and what each entry of the menu does to a game.</li>
    <li>The fifth is the one thing on this page you have not seen drawn: <code>stack</code> in the light theme, frames S4 and S5. Two of the light theme's four greys are {nearest_light[1]} apart in colour difference, where the closest two of the dark theme's greens are {nearest_dark[1]} apart, so a light board shows three shades to the eye. Your brief says "Don't add colour to the light theme, because he chose it as it is", so I left the light theme alone (call {LIGHT_CALL}). S5 shows the other way. If you want it, say so in the note.</li>
    <li>The frames are stills at the size of the earlier pages' mockups, on the small maze those pages used. What moves was on pages 2, 3 and 4.</li>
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
<p>S5's grey measures {OWN_GREY_ON_WHITE} to 1 on white, and sits {OWN_GREY_NEAREST} in colour difference from the nearest of the other three, where S4's closest two are {nearest_light[1]} apart.</p>

<h3 class="group">portal</h3>
<div class="frames">{PORTAL_EASY}{PORTAL_CUBE}</div>

<h3 class="group">The calls that are mine</h3>
<p>Read from the document. Each stands unless your note overrules it. These are the places it settled what no question asked. Calls 1 to {NEW_FROM - 1} you saw in a page's box; {NEW_FROM} to {len(CALLS)} are new here.</p>
<div class="from-spec">{calls_html}</div>

<h3 class="group">The build tickets</h3>
<p>Read from the document. The order is your pick on page 5.</p>
<div class="from-spec">{tickets_html}</div>

<details class="whole">
  <summary>The whole document ({SPEC_LINES} lines)</summary>
  <div class="text">{spec_html}</div>
</details>

<section class="decision-question" data-question="q1">
  <h3>1. Is this the design?</h3>
  <p>No recommendation: the approval is yours to give.</p>
  <div class="options">
    <div class="option" data-choice="q1-a">
      <div class="letter">A</div>
      <div class="content"><h3>Approved as written</h3><p>The Status line becomes approved, and the steps in the box at the top begin.</p></div>
    </div>
    <div class="option" data-choice="q1-b">
      <div class="letter">B</div>
      <div class="content"><h3>Approved once the changes in my note are made</h3><p>Write the changes in the note under this question. I make them and show you the diff, and the Status line then becomes approved with no further page.</p></div>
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

fragment = stack_page.STYLE + portal_page.EXTRA_STYLE + PAGE_STYLE + page
assert "$" not in fragment, "a dollar sign in the fragment is rewritten by the server"
assert fragment.count('class="decision-question"') == 1
for name in re.findall(r'="/files/([^"]+)"', fragment):
    assert (SCREEN_DIR / name).exists(), f"{name} is not in the screen directory"
(SCRATCH / f"{PAGE_ID}.html").write_text(fragment, encoding="utf-8")
(SCRATCH / f"{PAGE_ID}-preview.html").write_text(stack_page.PREVIEW_HEAD + fragment, encoding="utf-8")
if "--serve" in sys.argv:
    os.kill(int((STATE_DIR / "server.pid").read_text().strip()), 0)
    events = STATE_DIR / "events"
    assert not events.exists() or PAGE_ID not in events.read_text(encoding="utf-8"), "he has touched this page: a new copy would drop his clicks"
    (SCREEN_DIR / f"{PAGE_ID}.html").write_text(fragment, encoding="utf-8")
    print("served from", SCREEN_DIR / f"{PAGE_ID}.html")
print("page 6 bytes", len(fragment), "| calls", len(CALLS), "| tickets", len(TICKETS), "| spec lines", SPEC_LINES)
print("light board: touching pairs", len(FULL_PAIRS), "read as one", READ_AS_ONE, "| own grey nearest", OWN_GREY_NEAREST, "on white", OWN_GREY_ON_WHITE)
print("portals at", FLOOR_PORTAL, WALL_PORTAL, "| calls cited", CUBE_CALL, SOLVE_WORD_CALL, FOCUS_CALL, MENU_CALL, LIGHT_CALL)
