"""Builds minigames-page-3: the falling-blocks game, and the way to choose between the maze's three searches.

Mockups are drawn in the site's own font file and colours. Every board is made by `falling_pieces.py`,
so each perfect board on the page is one the solver really found.
"""

import base64
import html
import json
import random
import sys
from pathlib import Path

import build_page2 as maze_page
import falling_pieces as fp

SCRATCH = Path("/Users/zack/.hermes/cache/scratch/minigames-companion")
SCREEN_DIR = SCRATCH / ".superpowers/brainstorm/43195-1795895881/content"
FONT_PATH = Path("/Users/zack/Projects/portfolio/projects/resume/app/fonts/jetbrains-mono/latin.woff2")
PAGE_ID = "minigames-page-3"

WELL_WIDTH = 12
WELL_HEIGHT = 12
FIVE_SQUARE_WELL_WIDTH = 10
SOLVE_SEED = 4
FIVE_SQUARE_SEED = 3
MID_GAME_PIECES = 13
NARROWEST_COLUMNS = 38
SIDE_PANEL_COLUMNS = 8
SIDE_GAP_COLUMNS = 2
TITLE_ROWS = 2
ROWS_AT_DOUBLE_TEXT = 15

START_TICK_MILLISECONDS = 80
TICK_SHRINKS_BY = 0.88
FASTEST_TICK_MILLISECONDS = 6
TARGET_HOLD_TICKS = 3

FOUR = fp.piece_set(fp.FOUR_SQUARE_SHAPES)
FIVE = fp.piece_set(fp.FIVE_SQUARE_SHAPES, with_mirrors=True)

assert 2 * WELL_WIDTH + SIDE_GAP_COLUMNS + SIDE_PANEL_COLUMNS <= NARROWEST_COLUMNS
assert WELL_HEIGHT + TITLE_ROWS <= ROWS_AT_DOUBLE_TEXT
assert (WELL_WIDTH * WELL_HEIGHT) % 4 == 0 and (FIVE_SQUARE_WELL_WIDTH * WELL_HEIGHT) % 5 == 0


def esc(text: str) -> str:
    return html.escape(text, quote=False)


def span(css_class: str, text: str) -> str:
    return f'<span class="{css_class}">{esc(text)}</span>'


def key_bar(keys) -> str:
    return "   ".join(span("t-primary", key) + " " + span("t-muted", word) for key, word in keys)


PLAY_KEYS = key_bar([("←→", "move"), ("↑", "turn"), ("↓", "drop"), ("s", "solve"), ("q", "quit")])
DONE_KEYS = key_bar([("n", "new game"), ("q", "quit")])


def title_html(name: str, level: str) -> str:
    return f'<div class="ttl">{span("t-title", name)}   {span("t-muted", level)}</div>'


def frame(inner: str, keys: str, caption: str, *, light: bool = False) -> str:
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


def edges(cell, same) -> str:
    """Classes for the sides of a cell that face something other than its own piece."""
    row, column = cell
    sides = (("et", (row + 1, column)), ("eb", (row - 1, column)), ("el", (row, column - 1)), ("er", (row, column + 1)))
    return " ".join(name for name, beside in sides if not same(beside))


SHADES = 4


def tones(owner: dict) -> dict:
    """A shade for each piece so that pieces that touch never share one, in as few shades as will do."""
    touching: dict[int, set] = {number: set() for number in set(owner.values())}
    for (row, column), number in owner.items():
        for beside in ((row + 1, column), (row, column + 1)):
            other = owner.get(beside)
            if other is not None and other != number:
                touching[number].add(other)
                touching[other].add(number)
    order = sorted(touching, key=lambda number: -len(touching[number]))

    def shade(at: int, tone: dict, shades: int) -> bool:
        if at == len(order):
            return True
        number = order[at]
        for choice in range(shades):
            if all(tone.get(other) != choice for other in touching[number]):
                tone[number] = choice
                if shade(at + 1, tone, shades):
                    return True
                del tone[number]
        return False

    for shades in range(1, SHADES + 1):
        tone: dict = {}
        if shade(0, tone, shades):
            return tone
    raise AssertionError("this board needs more shades than the site has greens")


def cell_html(look: str, cell, owner: dict, tone: dict, index=None) -> str:
    data = f' data-i="{index}"' if index is not None else ""
    number = owner.get(cell)
    if number is None:
        return f"<span{data}>  </span>"
    if look == "brackets":
        return f'<span class="bk"{data}>[]</span>'
    if look == "tones":
        return f'<span class="tone{tone[number]}"{data}>  </span>'
    if look == "bricks":
        return f'<span class="pc et eb el er"{data}>  </span>'
    return f'<span class="pc {edges(cell, lambda beside: owner.get(beside) == number)}"{data}>  </span>'


def well_html(width: int, height: int, owner: dict, look: str = "solid", *, stage: str = "", side: str = "") -> str:
    tone = tones(owner) if look == "tones" else {}
    rows = []
    for row in range(height - 1, -1, -1):
        cells = "".join(
            cell_html(look, (row, column), owner, tone, row * width + column if stage else None)
            for column in range(width)
        )
        rows.append(f'<div class="row">{cells}</div>')
    stage_attribute = f' data-stage="{stage}"' if stage else ""
    side_html = f'<div class="side">{side}</div>' if side else ""
    return f'<div class="field"><div class="well"{stage_attribute}>{"".join(rows)}</div>{side_html}</div>'


def next_piece_html(cells, look: str) -> str:
    owner = {cell: 0 for cell in cells}
    height = max(row for row, _ in cells) + 1
    width = max(column for _, column in cells) + 1
    rows = []
    for row in range(height - 1, -1, -1):
        rows.append('<div class="row">' + "".join(cell_html(look, (row, column), owner, {0: 1}) for column in range(width)) + "</div>")
    return span("t-muted", "next") + "".join(rows)


def with_falling(owner: dict, placement, rows_up: int) -> dict:
    _, cells, left, floor = placement
    lifted = dict(owner)
    for row, column in cells:
        cell = (floor + rows_up + row, left + column)
        assert cell not in owner and cell[0] < WELL_HEIGHT, "the falling piece must be whole, in the well, clear of the stack"
        lifted[cell] = max(owner.values(), default=-1) + 1
    return lifted


def shapes_of(squares: int) -> int:
    """How many shapes join this many squares edge to edge, a mirror image counting as its own shape."""
    grown = {((0, 0),)}
    for _ in range(squares - 1):
        grown = {
            fp.normalise([*shape, (row + dr, column + dc)])
            for shape in grown
            for row, column in shape
            for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0))
            if (row + dr, column + dc) not in shape
        }
    return len({min(fp.turns(shape)) for shape in grown})


assert shapes_of(4) == len(FOUR) == 7 and shapes_of(5) == len(FIVE) == 18


# ---------- the boards on this page ----------

PERFECT, PERFECT_SEARCH_STEPS = fp.fill_well(WELL_WIDTH, WELL_HEIGHT, FOUR, random.Random(SOLVE_SEED))
FIVE_PERFECT, _ = fp.fill_well(FIVE_SQUARE_WELL_WIDTH, WELL_HEIGHT, FIVE, random.Random(FIVE_SQUARE_SEED))
FULL = fp.piece_of_each_cell(WELL_WIDTH, WELL_HEIGHT, PERFECT)
MID = fp.piece_of_each_cell(WELL_WIDTH, WELL_HEIGHT, PERFECT, MID_GAME_PIECES)
FALLING_NOW = PERFECT[MID_GAME_PIECES]
NEXT_UP = PERFECT[MID_GAME_PIECES + 1][1]
MID_WITH_FALLING = with_falling(MID, FALLING_NOW, 5)
assert len(FULL) == WELL_WIDTH * WELL_HEIGHT
assert len(MID_WITH_FALLING) == len(MID) + 4, "the falling piece must not overlap the stack"
SHADES_FOR_FULL_BOARD = max(tones(FULL).values()) + 1
SHADE_WORDS = {3: "three", 4: "four"}


def look_frames(look: str) -> str:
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
    count = len(FIVE_PERFECT) // 2
    mid = fp.piece_of_each_cell(FIVE_SQUARE_WELL_WIDTH, WELL_HEIGHT, FIVE_PERFECT, count)
    playing = frame(
        title_html("blocks", "medium")
        + well_html(FIVE_SQUARE_WELL_WIDTH, WELL_HEIGHT, with_falling(mid, FIVE_PERFECT[count], 4)),
        PLAY_KEYS,
        "Playing, with a five-square piece on its way down.",
    )
    solved = frame(
        title_html("blocks", "medium")
        + well_html(FIVE_SQUARE_WELL_WIDTH, WELL_HEIGHT, fp.piece_of_each_cell(FIVE_SQUARE_WELL_WIDTH, WELL_HEIGHT, FIVE_PERFECT)),
        DONE_KEYS,
        f"A perfect board of {len(FIVE_PERFECT)} five-square pieces, in a well 10 wide so the squares divide by five.",
    )
    return f'<div class="storyboard">{playing}{solved}</div>'


# A game someone was playing: the solver's first pieces with one taken out from under the rest, which leaves a gap.
def board_with_a_gap() -> dict:
    owner = fp.piece_of_each_cell(WELL_WIDTH, WELL_HEIGHT, PERFECT, MID_GAME_PIECES)
    for number in range(MID_GAME_PIECES):
        cells = [cell for cell, piece in owner.items() if piece == number]
        covered = sum(1 for row, column in cells if owner.get((row + 1, column), number) != number)
        open_above = sum(1 for row, column in cells if (row + 1, column) not in owner)
        if covered >= 2 and open_above == 0:
            return {cell: piece for cell, piece in owner.items() if piece != number}
    raise AssertionError("no piece of the mid-game board sits wholly under others")


GAPPED = board_with_a_gap()
HALF_BUILT = fp.piece_of_each_cell(WELL_WIDTH, WELL_HEIGHT, PERFECT, 9)


def in_progress_frames(finishes_yours: bool) -> str:
    if finishes_yours:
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
    else:
        first = frame(
            title_html("blocks", "medium") + well_html(WELL_WIDTH, WELL_HEIGHT, GAPPED),
            PLAY_KEYS,
            "Your game, gaps and all. You press <code>s</code>.",
        )
        second = frame(
            title_html("blocks", "medium") + well_html(WELL_WIDTH, WELL_HEIGHT, with_falling(HALF_BUILT, PERFECT[9], 4)),
            DONE_KEYS,
            "The well empties, and a perfect board builds from the floor (shown part way).",
        )
    return f'<div class="storyboard">{first}{second}</div>'


# ---------- the solve, as steps the page plays ----------


def piece_classes(cells) -> dict:
    inside = set(cells)
    return {cell: "pc " + edges(cell, lambda beside: beside in inside) for cell in cells}


def solve_steps(placements, *, marks_the_spot: bool) -> list:
    steps = []
    for number, (_, cells, left, floor) in enumerate(placements):
        tick = max(FASTEST_TICK_MILLISECONDS, round(START_TICK_MILLISECONDS * TICK_SHRINKS_BY**number))
        classes = piece_classes(cells)
        piece_height = max(row for row, _ in cells) + 1

        def at(rows_from_floor: int) -> dict:
            return {
                (rows_from_floor + row) * WELL_WIDTH + left + column: classes[(row, column)] for row, column in cells
            }

        resting = at(floor)
        if marks_the_spot:
            steps.append([tick * TARGET_HOLD_TICKS, [[index, "tg", "··"] for index in resting]])
        previous: dict = {}
        for rows_from_floor in range(WELL_HEIGHT - piece_height, floor - 1, -1):
            current = at(rows_from_floor)
            changes = []
            for index in previous:
                if index not in current:
                    changes.append([index, "tg", "··"] if marks_the_spot and index in resting else [index, ""])
            changes += [[index, css_class] for index, css_class in current.items()]
            steps.append([tick, changes])
            previous = current
    return steps


MAZE_KINDS = {
    "f": ["mz-seen", "××"],
    "h": ["mz-lit-head"],
    "p": ["mz-lit-path"],
    "s": ["mz-seen", "··"],
    "w": ["mz-player", "@ "],
}


def maze_changes(changes: list) -> list:
    return [[index, *MAZE_KINDS[kind]] for index, kind in changes]


STAGES = {
    "maze": {
        "anims": {
            name: [[delay, maze_changes(changes)] for delay, changes in animation["steps"]]
            for name, animation in maze_page.ANIMATION_DATA.items()
        },
        "auto": None,
        "blank": "  ",
        "initial": maze_changes(maze_page.ANIMATION_DATA["flood"]["initial"]),
    },
    "solve-plain": {
        "anims": {"run": solve_steps(PERFECT, marks_the_spot=False)},
        "auto": "run",
        "blank": "  ",
        "initial": [],
    },
    "solve-marked": {
        "anims": {"run": solve_steps(PERFECT, marks_the_spot=True)},
        "auto": "run",
        "blank": "  ",
        "initial": [],
    },
}
SOLVE_SECONDS = {
    name: round(sum(step[0] for step in STAGES[name]["anims"]["run"]) / 1000, 1)
    for name in ("solve-plain", "solve-marked")
}

EMPTY_WELL: dict = {}


def solve_frame(stage: str, caption: str) -> str:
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


def maze_title() -> str:
    return span("t-title", "maze") + "   " + span("t-muted", "medium")


def maze_demo() -> str:
    keys = key_bar([("1", "flood"), ("2", "walker"), ("3", "dead ends"), ("n", "new maze"), ("q", "quit")])
    board = frame(
        f'<pre class="maze" data-stage="maze">{maze_title()}\n\n{MAZE_BOARD}</pre>',
        keys,
        "Press one of the three buttons below, then another: each search plays on the same maze.",
    )
    buttons = "".join(
        f'<button type="button" class="replay" data-play-stage="maze" data-play-anim="{name}">{label}</button>'
        for name, label in (("flood", "1 flood"), ("walker", "2 walker"), ("fill", "3 dead ends"))
    )
    return f'<div class="pair">{board}<div class="buttons">{buttons}</div></div>'


def menu_frame(rows: list[str], keys: str, caption: str) -> str:
    return frame('<pre class="maze menu">' + "\n".join(rows) + "</pre>", keys, caption)


CHOOSER = menu_frame(
    [maze_title(), "", span("t-muted", "solve with"), "", span("menu-on", "> flood    "), "  walker   ", "  dead ends"],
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

font = base64.b64encode(FONT_PATH.read_bytes()).decode("ascii")

STYLE = """
<style>
@font-face { font-family: 'JBM Mock'; src: url(data:font/woff2;base64,MAINFONT) format('woff2'); font-weight: 100 800; }
a { color: var(--accent); }
.context-box { border: 1px solid var(--border); border-radius: 8px; padding: 1rem 1.25rem; margin: 1rem 0 2rem; background: var(--bg-secondary); }
.context-box h3 { margin-top: 0.25rem; }
.context-box li { margin: 0.35rem 0; }
.context-box blockquote { margin: 0.35rem 0 0.35rem 0.5rem; padding-left: 0.75rem; border-left: 3px solid var(--border); color: var(--text-secondary); }
.group { margin: 2.5rem 0 0.5rem; padding-bottom: 0.25rem; border-bottom: 1px solid var(--border); }
.storyboard { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 0.75rem; }
.pair { display: grid; grid-template-columns: 1fr; gap: 8px; margin-top: 0.75rem; max-width: 470px; }
.buttons { display: flex; gap: 8px; flex-wrap: wrap; }
.shot { margin: 0; }
.shot figcaption { font-size: 0.82rem; margin-top: 6px; color: var(--text-secondary); line-height: 1.35; }
.term { font-family: 'JBM Mock', ui-monospace, SFMono-Regular, monospace; font-size: 10px; background: #121212;
        border: 1px solid #00ff00; border-radius: 4px; display: flex; flex-direction: column; overflow: hidden; color: #93d093; }
.term .bar { flex: none; height: 20px; background: #0a0a0a; border-bottom: 1px solid #004d00; color: #a3c2a3; font-size: 8.5px;
             padding: 0 8px; display: flex; align-items: center; gap: 8px; }
.term .dots { color: #a3c2a3; letter-spacing: 1px; font-size: 7px; }
.term .screen { height: 232px; display: flex; align-items: center; justify-content: center; }
.term .out { text-align: center; line-height: 13px; font-size: 10px; color: #93d093; white-space: pre; }
.term .maze { margin: 0; padding: 0; font: inherit; line-height: 13px; color: inherit; background: none; border: 0; white-space: pre; text-align: center; overflow: visible; }
.term .maze.menu { text-align: left; display: inline-block; line-height: 16px; }
.term .ttl { height: 26px; }
.term .field { display: inline-flex; align-items: flex-start; gap: 12px; }
.term .well { border: 1px solid #07a007; border-top: 0; }
.term .row { height: 13px; white-space: pre; text-align: left; }
.term .row span { display: inline-block; height: 13px; vertical-align: top; }
.term .side { text-align: left; min-width: 48px; }
.term .prompt { flex: none; height: 22px; background: #0a0a0a; border-top: 1px solid #004d00; padding: 0 8px; display: flex; align-items: center; white-space: pre; }
.term .foot { flex: none; height: 16px; background: #0a0a0a; border-top: 1px solid #004d00; color: #a3c2a3; font-size: 7.5px; padding: 0 8px; display: flex; align-items: center; white-space: pre; }
.t-title { color: #00ff00; font-weight: 600; }
.t-muted { color: #a3c2a3; }
.t-primary { color: #00ff00; }
.menu-on { background: #00ff00; color: #000000; }
.pc { background: #00ff00; box-shadow: inset 0 var(--t, 0px) 0 0 #121212, inset calc(-1 * var(--r, 0px)) 0 0 0 #121212,
      inset 0 calc(-1 * var(--b, 0px)) 0 0 #121212, inset var(--l, 0px) 0 0 0 #121212; }
.et { --t: 1px; } .er { --r: 1px; } .eb { --b: 1px; } .el { --l: 1px; }
.tg { color: #07a007; }
.bk { color: #00ff00; }
.tone0 { background: #07a007; } .tone1 { background: #00ff00; } .tone2 { background: #b3ffb3; } .tone3 { background: #a3c2a3; }
.mz-seen { color: #07a007; }
.mz-lit-wall { background: #07a007; }
.mz-lit-path { background: #00ff00; }
.mz-lit-head { background: #b3ffb3; }
.mz-player { background: #b3ffb3; color: #121212; font-weight: 700; }
.replay { justify-self: start; font: inherit; font-size: 0.8rem; padding: 0.25rem 0.75rem; border: 1px solid var(--border); border-radius: 6px; background: var(--bg-secondary); color: var(--text-primary); cursor: pointer; }
</style>
""".replace("MAINFONT", font)

PLAYER_SCRIPT = """
<script type="application/json" id="stage-data">STAGEDATA</script>
<script>
(function () {
  var HOLD_AT_END = 3200;
  var WAIT_AT_START = 700;
  var stages = JSON.parse(document.getElementById('stage-data').textContent);
  Object.keys(stages).forEach(function (name) {
    var spec = stages[name];
    var root = document.querySelector('[data-stage="' + name + '"]');
    if (!root) { return; }
    var cells = {};
    root.querySelectorAll('[data-i]').forEach(function (cell) { cells[cell.getAttribute('data-i')] = cell; });
    var run = 0;
    function paint(change) {
      var cell = cells[change[0]];
      cell.className = change[1];
      cell.textContent = change.length > 2 ? change[2] : spec.blank;
    }
    function reset() {
      Object.keys(cells).forEach(function (key) { cells[key].className = ''; cells[key].textContent = spec.blank; });
      spec.initial.forEach(paint);
    }
    function play(animName, loop) {
      run += 1;
      var mine = run;
      var steps = spec.anims[animName];
      var index = 0;
      var due = 0;
      var began = null;
      reset();
      function tick(now) {
        if (mine !== run) { return; }
        if (began === null) { began = now + WAIT_AT_START; }
        while (index < steps.length && due <= now - began) {
          steps[index][1].forEach(paint);
          due += steps[index][0];
          index += 1;
        }
        if (index >= steps.length) {
          if (loop) { setTimeout(function () { if (mine === run) { play(animName, loop); } }, HOLD_AT_END); }
          return;
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }
    document.querySelectorAll('[data-play-stage="' + name + '"]').forEach(function (button) {
      button.addEventListener('click', function (event) {
        event.stopPropagation();
        event.preventDefault();
        play(button.getAttribute('data-play-anim'), button.hasAttribute('data-loop'));
      });
    });
    reset();
    if (spec.auto) { play(spec.auto, true); }
  });
})();
</script>
""".replace("STAGEDATA", json.dumps(STAGES, separators=(",", ":")))

OTHER_ROW = """<div class="option" data-choice="{question}-other" data-other>
      <div class="letter">?</div>
      <div class="content"><h3>Other / let's discuss</h3><p>None of these.</p></div>
    </div>"""


def other(question: str) -> str:
    return OTHER_ROW.format(question=question)


page = f"""
<h2>The falling-blocks game, and choosing between the maze's searches</h2>
<p class="subtitle">One question left over from the maze, then five on the falling-blocks game: the solve you described, drawn; what it does to a game in progress; how the pieces look; which pieces; and its name. The Tetris case is set out in the box before those.</p>

<div class="context-box">
  <h3>Settled on page 2, so not asked again</h3>
  <ul>
    <li>The maze has solid walls, drawn as lit cells.</li>
    <li>My reading of "default is A. setting should be added later for B": easy, medium and hard change only the maze's size. Seeing only where you have been is not in the first build; it comes later as a setting of its own, with its own ticket.</li>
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
        <p><code>1</code>, <code>2</code> and <code>3</code> replace the single <code>s</code>. After one search has played, another key plays a different one on the same maze, so the three can be compared. This one you can try here. Cost: three keys to explain in the key bar, which has to shorten to <code>1 2 3 solve</code> in a narrow window.</p>
        {maze_demo()}
      </div>
    </div>
    <div class="option" data-choice="q1-b">
      <div class="letter">B</div>
      <div class="content">
        <h3><code>s</code>, then a short list</h3>
        <p>Workable. The key bar keeps one solve key, and the list names the searches in full. Cost: two more presses every time, and comparing means going through the list again.</p>
        <div class="pair">{CHOOSER}</div>
      </div>
    </div>
    <div class="option" data-choice="q1-c">
      <div class="letter">C</div>
      <div class="content">
        <h3>A second row in the opening menu</h3>
        <p>Workable. The search is chosen with the level before the maze starts, and the later "see only where you have been" setting would be a third row here. Cost: you choose before you have seen the maze, and watching another search means quitting to the menu and getting a new maze.</p>
        <div class="pair">{OPENING_MENU}</div>
      </div>
    </div>
    {other("q1")}
  </div>
</section>

<h3 class="group">The falling-blocks game</h3>

<div class="context-box">
  <h3>What you said</h3>
  <blockquote>"It speeds up and each piece falls in its optimal spot but the lines don't disappear. This was a CS101 assignment that we did with python and turtle so would be cool to have it in my portfolio site"</blockquote>
  <h3>How I read it (add a Context note where I have it wrong)</h3>
  <ul>
    <li>When you play it yourself, a full line clears, as in the game you know. Only the solve leaves the lines, so the well fills into one board with no gaps: the perfect board.</li>
    <li>"Its optimal spot" is the spot that leaves no gap under the piece, and the last piece closes the top row.</li>
  </ul>
  <h3>Measured, and it shapes the solve</h3>
  <ul>
    <li>For the board to come out perfect every time, the solver has to choose which piece comes next. With pieces arriving in a random order a perfect board is usually out of reach: of 300 random orders, 20 could fill a well 6 by 6 exactly, 88 a well 8 by 6, and 84 a well 8 by 8. I checked small wells only; one this game's size takes too long to check that way.</li>
    <li>Choosing the pieces, the solver finds a perfect board fast: over 200 tries on a well 12 by 12, half needed 127 steps of search or fewer. The slowest needed 167,321, so the build puts a limit on the search and starts over when one runs long.</li>
  </ul>
  <h3>My calls for this game (add a Context note to change any)</h3>
  <ul>
    <li>The well is 12 squares wide and 12 tall: a square, where the Tetris field is 10 wide and 20 tall. It fits the terminal's narrowest window (38 columns) and a 1280 by 800 laptop with text at 200%, so it is one size everywhere.</li>
    <li>Easy, medium and hard change how fast the pieces fall, and nothing else.</li>
    <li>Left and right move a piece, up turns it, down drops it, and the next piece shows beside the well.</li>
    <li>One colour. A piece looks the same falling and landed. No outline showing where a piece will land, no rows pushed up from below, and nothing fills the well when a game ends: the board rests and the key bar offers a new game or quit.</li>
    <li>Every word in these mockups is a placeholder, the game's name included (question 6).</li>
  </ul>
  <h3>The Tetris case, from the summary the issue links</h3>
  <p>I read <a href="https://www.loeb.com/en/insights/publications/2012/06/tetris-holding-llc-v-xio-interactive-inc" target="_blank" rel="noopener">Loeb &amp; Loeb's summary</a> of Tetris Holding v. Xio Interactive. I am not a lawyer. It is one district court's ruling, on a clone whose maker said she copied the game on purpose, and the court found the two "nearly identical".</p>
  <ul>
    <li>Not protected, in the summary's words: "the idea of a game that required one to rotate figures into a field".</li>
    <li>What Tetris said was copied, among 14 things:
      <blockquote>"the composition of the tetriminos (four square blocks, each block visually delineated, attached together to form seven different shapes) and their vivid coloring, the way the pieces fall from top to bottom, the way they appear to rotate, and the way they change when they enter 'lock-down' mode at the bottom of the screen, as well as the size, shape and depiction of the playing field on the screen."</blockquote></li>
    <li>What the court called protected choices:
      <blockquote>"the Tetris design, movement, playing field dimensions, display of 'garbage lines,' appearance of 'ghost' pieces, color changes and automatic fill-in of the game board at the end of the game"</blockquote></li>
    <li>And: "The style, design, shape and movement of the puzzle pieces were not inextricably connected to the ideas, rules and functioning of the game and therefore were protectible elements."</li>
    <li>"Tetris" is a trademark, so the command needs another name.</li>
  </ul>
  <p><strong>Two things in this design sit near that list, and they are yours to weigh.</strong> One is the seven four-square shapes themselves (question 5). The other is a board that fills up by itself: the summary lists "automatic fill-in of the game board at the end of the game". Here it is a solver placing whole pieces when asked, not an effect when a game ends, but it is the part of your idea closest to that line.</p>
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
        <p>Workable. You answered earlier that the solves should show the algorithm, and this shows the solver's choice a moment before it happens. Cost: a mark showing where a piece will land is close to the "ghost" pieces the court named, and it makes the solve a little longer.</p>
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
        <p>The same show every time, and it always ends perfect. Cost: the game you were playing is gone, where the maze solves from where you stand.</p>
        {in_progress_frames(finishes_yours=False)}
      </div>
    </div>
    <div class="option" data-choice="q3-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>The solver finishes your board when it can, and empties the well when it cannot</h3>
        <p>Workable. If your board has no gap under any piece, the solver fills the rest around it. A gap under a piece can never be filled once lines stay, so then the well empties as in A. Cost: two behaviours to build and check, and a visitor cannot tell beforehand which one they will get.</p>
        {in_progress_frames(finishes_yours=True)}
      </div>
    </div>
    {other("q3")}
  </div>
</section>

<section class="decision-question" data-question="q4">
  <h3>4. How are the pieces drawn?</h3>
  <p>The screen has one colour, and lit cells with nothing between them would run together into one slab, so something has to tell the pieces apart. The same board in each.</p>
  <div class="options">
    <div class="option" data-choice="q4-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>Solid shapes, with a dark line around each piece</h3>
        <p>Each piece is one solid shape. Its four squares are not marked off from each other, which is the furthest of these from "each block visually delineated".</p>
        {look_frames("solid")}
      </div>
    </div>
    <div class="option" data-choice="q4-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Shades of the one colour, so that touching pieces differ</h3>
        <p>Workable, with the site's own greens and no lines; this board needs {SHADE_WORDS[SHADES_FOR_FULL_BOARD]} of them. The shade is set by a piece's neighbours, not by its shape. Cost: a piece's shade can only be chosen once it lands beside others, so it either changes on landing, which the court named, or falls in a shade that may match a neighbour. In the light theme the shades are greys.</p>
        {look_frames("tones")}
      </div>
    </div>
    <div class="option" data-choice="q4-c">
      <div class="letter">C</div>
      <div class="content">
        <h3>Bricks: a line around every square</h3>
        <p>Workable, and the look most people know. Cost: it is the summary's "four square blocks, each block visually delineated", so it is the closest of these to Tetris, and in one colour the pieces of a full board cannot be told apart.</p>
        {look_frames("bricks")}
      </div>
    </div>
    <div class="option" data-choice="q4-d">
      <div class="letter">D</div>
      <div class="content">
        <h3>Brackets, a pair for every square</h3>
        <p>Workable, in plain characters, as terminal versions of the 1980s drew it. Cost: each square is marked off here too, and the pieces in a full board are hard to tell apart.</p>
        {look_frames("brackets")}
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
        <p>The game people will recognise, and I take it the one your CS101 assignment drew. The seven shapes are every way there is to join four squares edge to edge (I counted them by program), so they were not invented for the game. Against that, the summary counts "seven different shapes" among what Tetris said was copied, and "shape" among what the court protected. What this design does not share is in my calls above: the colours, the field, the landing change, the outline, the pushed-up rows.</p>
        {look_frames("solid")}
      </div>
    </div>
    <div class="option" data-choice="q5-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Five-square shapes</h3>
        <p>Workable, and the furthest from Tetris: eighteen shapes of five squares, counting mirror images. Cost: it is a harder game, it is not the assignment you did, and fewer people will see at a glance what it is.</p>
        {five_square_frames()}
      </div>
    </div>
    {other("q5")}
  </div>
</section>

<section class="decision-question" data-question="q6">
  <h3>6. What is the command called?</h3>
  <p>No recommendation: the name is yours. It cannot be "tetris", and I would keep clear of anything built from it. None of these is taken by a command or an egg today.</p>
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
      <div class="content"><h3><code>cs101</code></h3><p>Named for where it came from. It tells nobody what the game is until they run it.</p></div>
    </div>
    {other("q6")}
  </div>
</section>
{PLAYER_SCRIPT}
<link rel="stylesheet" href="/files/decision-page-kit.css">
<script src="/files/decision-page-kit.js" data-page-id="{PAGE_ID}"></script>
"""

fragment = STYLE + page
assert "$" not in fragment, "a dollar sign in the fragment is rewritten by the server"
(SCRATCH / f"{PAGE_ID}.html").write_text(fragment, encoding="utf-8")
PREVIEW_HEAD = (
    "<!doctype html><meta charset='utf-8'><style>:root{--bg-secondary:#1c1c1e;--border:#3a3a3c;--text-primary:#f2f2f2;"
    "--text-secondary:#a0a0a5;--accent:#4ea1ff}body{background:#111113;color:var(--text-primary);font:15px/1.5 -apple-system,"
    "sans-serif;max-width:1000px;margin:2rem auto}.option{display:flex;gap:1rem;border:1px solid var(--border);border-radius:8px;"
    "padding:1rem;margin:0.75rem 0}.option .content{flex:1;min-width:0}.letter{font-weight:700}</style>"
)
(SCRATCH / f"{PAGE_ID}-preview.html").write_text(PREVIEW_HEAD + fragment, encoding="utf-8")
if "--push" in sys.argv:
    (SCREEN_DIR / f"{PAGE_ID}.html").write_text(fragment, encoding="utf-8")
    print("pushed to", SCREEN_DIR / f"{PAGE_ID}.html")
print("bytes", len(fragment))
print("perfect board:", len(PERFECT), "pieces,", PERFECT_SEARCH_STEPS, "search steps; five-square:", len(FIVE_PERFECT), "pieces")
print("solve seconds", SOLVE_SECONDS)
print("pieces used", {name: sum(1 for placed in PERFECT if placed[0] == name) for name in sorted(FOUR)})
print("shades needed", SHADES_FOR_FULL_BOARD, "for the full board,", max(tones(MID_WITH_FALLING).values()) + 1, "mid-game")
