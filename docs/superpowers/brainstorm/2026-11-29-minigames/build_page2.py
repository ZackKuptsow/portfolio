"""Builds minigames-page-2: the maze. Its look, the search you watch, and what the three levels change.

Mockups are drawn in the site's own font file. The line and block characters come from a second
file cut from JetBrains' own release, because the committed file holds none of them.
"""

import base64
import html
import json
import math
import random
import sys
from collections import deque
from pathlib import Path

SCRATCH = Path("/Users/zack/.hermes/cache/scratch/minigames-companion")
SCREEN_DIR = SCRATCH / ".superpowers/brainstorm/13628-1795806080/content"
FONT_PATH = Path("/Users/zack/Projects/portfolio/projects/resume/app/fonts/jetbrains-mono/latin.woff2")
EXTRA_FONT_PATH = SCRATCH / "jbm-lines-blocks.woff2"
PAGE_ID = "minigames-page-2"

# Measured on the live site (screen-measurements.json in the research folder).
SCREEN_COLUMNS = 95
SCREEN_ROWS = 35
NARROWEST_COLUMNS = 38
CHARACTER_PIXELS = 8.41
ROW_PIXELS = 18.89
WIDE_MARGIN_PIXELS = 66
CHROME_PIXELS = 129
TITLE_ROWS = 2

LEVELS = {"easy": (9, 5), "medium": (16, 8), "hard": (22, 13)}
MOCK_CELLS = (14, 6)
MOCK_SEED = 326
# The walker takes a turn at random, so the mockup is not steered towards the exit.
WALKER_SEED = 326 * 31 + 5
LEVEL_SEED = 11

FLOOD_MILLISECONDS = 3600
WALK_MILLISECONDS = 5200
FILL_TICK_MILLISECONDS = 70
PATH_CHUNK_MILLISECONDS = 16
PATH_CHUNK_TILES = 2


def esc(text: str) -> str:
    return html.escape(text, quote=False)


def span(css_class: str, text: str) -> str:
    return f'<span class="{css_class}">{esc(text)}</span>'


class Maze:
    """A perfect maze on a tile grid: odd,odd tiles are cells, the tiles between them walls or gaps."""

    def __init__(self, width: int, height: int, seed: int) -> None:
        self.width = width
        self.height = height
        self.rows = 2 * height + 1
        self.columns = 2 * width + 1
        self.tiles = [[False] * self.columns for _ in range(self.rows)]
        self.start = (1, 1)
        self.exit = (2 * height - 1, 2 * width)
        self._carve(random.Random(seed))
        self.tiles[self.exit[0]][self.exit[1]] = True

    def _carve(self, rng: random.Random) -> None:
        seen = {(0, 0)}
        stack = [(0, 0)]
        self.tiles[1][1] = True
        while stack:
            x, y = stack[-1]
            choices = [
                (x + dx, y + dy)
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                if 0 <= x + dx < self.width and 0 <= y + dy < self.height and (x + dx, y + dy) not in seen
            ]
            if not choices:
                stack.pop()
                continue
            nx, ny = rng.choice(choices)
            self.tiles[2 * ny + 1][2 * nx + 1] = True
            self.tiles[y + ny + 1][x + nx + 1] = True
            seen.add((nx, ny))
            stack.append((nx, ny))

    def is_open(self, tile) -> bool:
        row, column = tile
        return 0 <= row < self.rows and 0 <= column < self.columns and self.tiles[row][column]

    def neighbours(self, tile):
        row, column = tile
        steps = ((0, 1), (1, 0), (0, -1), (-1, 0))
        return [(row + dr, column + dc) for dr, dc in steps if self.is_open((row + dr, column + dc))]

    def index(self, tile) -> int:
        return tile[0] * self.columns + tile[1]

    def open_tiles(self):
        return [(r, c) for r in range(self.rows) for c in range(self.columns) if self.tiles[r][c]]

    def distances(self, start):
        distance = {start: 0}
        came_from = {start: None}
        queue = deque([start])
        while queue:
            tile = queue.popleft()
            for nxt in self.neighbours(tile):
                if nxt not in distance:
                    distance[nxt] = distance[tile] + 1
                    came_from[nxt] = tile
                    queue.append(nxt)
        return distance, came_from

    def path(self, start):
        _, came_from = self.distances(start)
        tiles = []
        tile = self.exit
        while tile is not None:
            tiles.append(tile)
            tile = came_from[tile]
        return tiles[::-1]


# ---------- the four looks ----------

# A wall or a mark is (class, character). A lit cell is a space on a background, as a terminal draws its cursor.
SOLID = {
    "box": False, "lines": False, "wall": ("mz-lit-wall", " "),
    "marks": {"fill": ("mz-seen", "×"), "path": ("mz-lit-path", " "), "seen": ("mz-seen", "·"), "trail": ("mz-seen", "·")},
}  # fmt: skip
HASH = {
    "box": False, "lines": False, "wall": ("mz-wall", "#"),
    "marks": {"path": ("mz-path", "*"), "seen": ("mz-seen", "."), "trail": ("mz-seen", ".")},
}  # fmt: skip
PLUS_LINES = {
    "box": False, "lines": True,
    "marks": {"path": ("mz-path", "*"), "seen": ("mz-seen", "."), "trail": ("mz-seen", ".")},
}  # fmt: skip
BOX_LINES = {
    "box": True, "lines": True,
    "marks": {"path": ("mz-path", "░"), "seen": ("mz-seen", "·"), "trail": ("mz-seen", "·")},
}  # fmt: skip

# up, down, left, right arms of a corner, to its piece
BOX_CORNERS = {
    (1, 1, 1, 1): "┼", (1, 1, 1, 0): "┤", (1, 1, 0, 1): "├", (1, 0, 1, 1): "┴", (0, 1, 1, 1): "┬",
    (1, 1, 0, 0): "│", (0, 0, 1, 1): "─", (1, 0, 1, 0): "┘", (1, 0, 0, 1): "└", (0, 1, 1, 0): "┐",
    (0, 1, 0, 1): "┌", (1, 0, 0, 0): "│", (0, 1, 0, 0): "│", (0, 0, 1, 0): "─", (0, 0, 0, 1): "─",
    (0, 0, 0, 0): " ",
}  # fmt: skip


def is_wall(maze: Maze, row: int, column: int) -> bool:
    return 0 <= row < maze.rows and 0 <= column < maze.columns and not maze.tiles[row][column]


def mark_html(look, mark, width: int) -> str:
    if mark is None:
        return " " * width
    if mark == "player":
        return span("mz-player", "@" + " " * (width - 1))
    css_class, character = look["marks"][mark]
    return span(css_class, character * width)


def board_rows(maze: Maze, look, marks, visible=None, with_ids: bool = False) -> list[str]:
    rows = []
    for row in range(maze.rows):
        parts = []
        for column in range(maze.columns):
            tile = (row, column)
            is_line_slot = look["lines"] and column % 2 == 0
            width = 1 if is_line_slot else 2
            if visible is not None and tile not in visible:
                parts.append(" " * width)
            elif maze.tiles[row][column]:
                if with_ids:
                    parts.append(f'<span data-i="{maze.index(tile)}">{" " * width}</span>')
                else:
                    parts.append(mark_html(look, marks.get(tile), width))
            elif not look["lines"]:
                css_class, character = look["wall"]
                parts.append(span(css_class, character * width))
            elif row % 2 == 0 and column % 2 == 0:
                arms = (
                    int(is_wall(maze, row - 1, column)), int(is_wall(maze, row + 1, column)),
                    int(is_wall(maze, row, column - 1)), int(is_wall(maze, row, column + 1)),
                )  # fmt: skip
                parts.append(span("mz-wall", BOX_CORNERS[arms] if look["box"] else "+"))
            elif row % 2 == 0:
                parts.append(span("mz-wall", ("─" if look["box"] else "-") * width))
            else:
                parts.append(span("mz-wall", "│" if look["box"] else "|"))
        rows.append("".join(parts))
    return rows


def board_columns(maze: Maze, look) -> int:
    return (3 * maze.width + 1) if look["lines"] else 2 * maze.columns


# ---------- the terminal around a board ----------


def key_bar(keys) -> str:
    return "   ".join(span("t-primary", key) + " " + span("t-muted", word) for key, word in keys)


PLAY_KEYS = key_bar([("←↑↓→", "move"), ("s", "solve"), ("q", "quit")])
DONE_KEYS = key_bar([("n", "new maze"), ("q", "quit")])


def title_row(level: str) -> str:
    return span("t-title", "maze") + "   " + span("t-muted", level)


def terminal(rows: list[str], keys: str, caption: str, *, light: bool = False, anim: str = "") -> str:
    anim_attribute = f' data-anim="{anim}"' if anim else ""
    theme = " light" if light else ""
    body = "\n".join(rows)
    return f"""
<figure class="shot">
  <div class="term{theme}">
    <div class="bar"><span class="dots">● ● ●</span> zack@kups: ~/portfolio</div>
    <div class="screen"><pre class="out"{anim_attribute}>{body}</pre></div>
    <div class="prompt"><span>{keys}</span></div>
    <div class="foot">→ LinkedIn  → GitHub  → Email</div>
  </div>
  <figcaption>{caption}</figcaption>
</figure>"""


def to_scale(rows: list[str], keys: str, caption: str) -> str:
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
PLAYER_AT = MOCK_PATH[len(MOCK_PATH) // 4]
WALKED = MOCK_PATH[: len(MOCK_PATH) // 4]


def playing_marks() -> dict:
    marks = {tile: "trail" for tile in WALKED}
    marks[PLAYER_AT] = "player"
    return marks


def solved_marks() -> dict:
    distance, _ = MOCK.distances(PLAYER_AT)
    reach = distance[MOCK.exit]
    marks = {tile: "seen" for tile, steps in distance.items() if steps <= reach}
    marks.update({tile: "trail" for tile in WALKED})
    marks.update({tile: "path" for tile in MOCK.path(PLAYER_AT)})
    marks[PLAYER_AT] = "player"
    return marks


def look_frames(look, *, light: bool = False) -> str:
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


def chunks(items: list, size: int) -> list[list]:
    return [items[at : at + size] for at in range(0, len(items), size)]


def flood_steps(maze: Maze):
    distance, _ = maze.distances(maze.start)
    reach = distance[maze.exit]
    by_distance: dict[int, list] = {}
    for tile, steps in distance.items():
        if 0 < steps <= reach:
            by_distance.setdefault(steps, []).append(tile)
    tick = max(12, FLOOD_MILLISECONDS // reach)
    steps = [[tick, [[maze.index(tile), "s"] for tile in by_distance[at]]] for at in range(1, reach + 1)]
    way_back = maze.path(maze.start)[:0:-1]
    steps += [[PATH_CHUNK_MILLISECONDS, [[maze.index(t), "p"] for t in part]] for part in chunks(way_back, PATH_CHUNK_TILES)]
    return steps, {"explored": sum(len(v) for v in by_distance.values()), "path": len(way_back)}


def walker_steps(maze: Maze):
    rng = random.Random(WALKER_SEED)
    stack = [maze.start]
    visited = {maze.start}
    moves = []
    while stack[-1] != maze.exit:
        current = stack[-1]
        fresh = [tile for tile in maze.neighbours(current) if tile not in visited]
        if fresh:
            turn = rng.choice(fresh)
            visited.add(turn)
            stack.append(turn)
            left_behind = "w" if current == maze.start else "p"
            moves.append([[maze.index(current), left_behind], [maze.index(turn), "h"]])
        else:
            stack.pop()
            moves.append([[maze.index(current), "s"], [maze.index(stack[-1]), "h"]])
    moves.append([[maze.index(maze.exit), "p"], [maze.index(maze.start), "w"]])
    tick = max(8, WALK_MILLISECONDS // len(moves))
    return [[tick, changes] for changes in moves], {"explored": len(visited) - 1, "path": len(stack) - 1}


def dead_end_steps(maze: Maze):
    still_open = set(maze.open_tiles())
    ends = {maze.start, maze.exit}
    steps = []
    filled = 0
    while True:
        dead = [
            tile
            for tile in still_open
            if tile not in ends and sum(1 for n in maze.neighbours(tile) if n in still_open) == 1
        ]
        if not dead:
            break
        still_open -= set(dead)
        filled += len(dead)
        steps.append([FILL_TICK_MILLISECONDS, [[maze.index(tile), "f"] for tile in sorted(dead)]])
    way_out = maze.path(maze.start)[1:]
    assert set(way_out) | {maze.start} == still_open, "what is left after filling must be the path"
    steps += [[PATH_CHUNK_MILLISECONDS, [[maze.index(t), "p"] for t in part]] for part in chunks(way_out, PATH_CHUNK_TILES)]
    return steps, {"filled": filled, "path": len(way_out)}


SEARCHES = {"flood": flood_steps(MOCK), "walker": walker_steps(MOCK), "fill": dead_end_steps(MOCK)}
ANIMATION_DATA = {
    name: {"initial": [[MOCK.index(MOCK.start), "w"]], "steps": steps} for name, (steps, _) in SEARCHES.items()
}
SECONDS = {name: round(sum(step[0] for step in steps) / 1000, 1) for name, (steps, _) in SEARCHES.items()}


def search_frame(name: str, caption: str) -> str:
    frame = terminal(
        [title_row("medium"), ""] + board_rows(MOCK, SOLID, {}, with_ids=True),
        DONE_KEYS,
        caption,
        anim=name,
    )
    return f'<div class="pair">{frame}<button type="button" class="replay" data-replay="{name}">Replay</button></div>'


# ---------- the three levels, at the size of a real screen ----------


def level_frame(level: str, *, fog: bool = False) -> str:
    width, height = LEVELS[level]
    maze = Maze(width, height, LEVEL_SEED)
    marks = {maze.start: "player"}
    visible = None
    if fog:
        path = maze.path(maze.start)
        walked = path[: len(path) // 3]
        marks = {tile: "trail" for tile in walked}
        marks[walked[-1]] = "player"
        visible = {(r + dr, c + dc) for r, c in walked for dr in (-1, 0, 1) for dc in (-1, 0, 1)}
    board = board_rows(maze, SOLID, marks, visible)
    columns = board_columns(maze, SOLID)
    caption = f"{level}: {width} by {height} cells, {columns} columns by {maze.rows} rows"
    if fog:
        caption = f"{level}, a third of the way in: only what you have passed is drawn"
    return to_scale([title_row(level), ""] + board, PLAY_KEYS, caption)


def fits(columns: int, rows: int, screen_columns: int, screen_rows: int) -> bool:
    return columns <= screen_columns and rows + TITLE_ROWS <= screen_rows


LEVEL_SIZES = {}
for level_name, (cells_wide, cells_high) in LEVELS.items():
    solid_columns = 2 * (2 * cells_wide + 1)
    board_height = 2 * cells_high + 1
    LEVEL_SIZES[level_name] = {
        "columns": solid_columns,
        "rows": board_height,
        "window_wide": math.ceil((solid_columns * CHARACTER_PIXELS + WIDE_MARGIN_PIXELS) / 10) * 10,
        "window_tall": math.ceil(((board_height + TITLE_ROWS) * ROW_PIXELS + CHROME_PIXELS) / 10) * 10,
    }
    assert fits(solid_columns, board_height, SCREEN_COLUMNS, SCREEN_ROWS), level_name

assert LEVEL_SIZES["easy"]["columns"] <= NARROWEST_COLUMNS
assert fits(LEVEL_SIZES["easy"]["columns"], LEVEL_SIZES["easy"]["rows"], 72, 15), "easy at 200% text on 1280 by 800"
assert not fits(LEVEL_SIZES["medium"]["columns"], LEVEL_SIZES["medium"]["rows"], 72, 15)

HARD_COLUMNS = LEVEL_SIZES["hard"]["columns"]
CELLS_ACROSS_IN_LINES = (HARD_COLUMNS - 1) // 3
HARD_CELLS_ACROSS = LEVELS["hard"][0]

main_font = base64.b64encode(FONT_PATH.read_bytes()).decode("ascii")
extra_font = base64.b64encode(EXTRA_FONT_PATH.read_bytes()).decode("ascii")

STYLE = """
<style>
@font-face { font-family: 'JBM Mock'; src: url(data:font/woff2;base64,MAINFONT) format('woff2'); font-weight: 100 800; }
@font-face { font-family: 'JBM Mock'; src: url(data:font/woff2;base64,EXTRAFONT) format('woff2'); font-weight: 100 800; unicode-range: U+2500-259F; }
a { color: var(--accent); }
.context-box { border: 1px solid var(--border); border-radius: 8px; padding: 1rem 1.25rem; margin: 1rem 0 2rem; background: var(--bg-secondary); }
.context-box h3 { margin-top: 0.25rem; }
.context-box li { margin: 0.35rem 0; }
.storyboard { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 0.75rem; }
.triple { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 0.75rem; }
.pair { display: grid; grid-template-columns: 1fr; gap: 8px; margin-top: 0.75rem; max-width: 470px; }
.shot { margin: 0; }
.shot figcaption { font-size: 0.82rem; margin-top: 6px; color: var(--text-secondary); line-height: 1.35; }
.term { font-family: 'JBM Mock', ui-monospace, SFMono-Regular, monospace; font-size: 10px; background: #121212;
        border: 1px solid #00ff00; border-radius: 4px; display: flex; flex-direction: column; overflow: hidden; color: #93d093; }
.term .bar { flex: none; height: 20px; background: #0a0a0a; border-bottom: 1px solid #004d00; color: #a3c2a3; font-size: 8.5px;
             padding: 0 8px; display: flex; align-items: center; gap: 8px; }
.term .dots { color: #a3c2a3; letter-spacing: 1px; font-size: 7px; }
.term .screen { height: 232px; display: flex; align-items: center; justify-content: center; }
.term .out { margin: 0; padding: 0; white-space: pre; text-align: center; line-height: 13px; font-family: inherit; font-size: 10px; color: #93d093; background: none; border: 0; overflow: visible; }
.term .prompt { flex: none; height: 22px; background: #0a0a0a; border-top: 1px solid #004d00; padding: 0 8px; display: flex; align-items: center; white-space: pre; }
.term .foot { flex: none; height: 16px; background: #0a0a0a; border-top: 1px solid #004d00; color: #a3c2a3; font-size: 7.5px; padding: 0 8px; display: flex; align-items: center; white-space: pre; }
.t-title { color: #00ff00; font-weight: 600; }
.t-muted { color: #a3c2a3; }
.t-primary { color: #00ff00; }
.mz-wall { color: #07a007; }
.mz-seen { color: #07a007; }
.mz-fill { color: #07a007; }
.mz-path { color: #00ff00; }
.mz-lit-wall { background: #07a007; }
.mz-lit-path { background: #00ff00; }
.mz-lit-head { background: #b3ffb3; }
.mz-player { background: #b3ffb3; color: #121212; font-weight: 700; }
.term.light { background: #ffffff; border-color: #333333; color: #262626; }
.term.light .bar, .term.light .prompt, .term.light .foot { background: #fafafa; border-color: #cccccc; color: #666666; }
.term.light .out { color: #262626; }
.term.light .t-title, .term.light .t-primary { color: #333333; }
.term.light .t-muted, .term.light .dots { color: #666666; }
.term.light .mz-wall, .term.light .mz-seen, .term.light .mz-fill { color: #858585; }
.term.light .mz-path { color: #333333; }
.term.light .mz-lit-wall { background: #858585; }
.term.light .mz-lit-path { background: #333333; }
.term.light .mz-lit-head { background: #262626; }
.term.light .mz-player { background: #262626; color: #ffffff; }
.scale-box { width: 287px; height: 276px; overflow: hidden; }
.term.scale { width: 572px; transform: scale(0.5); transform-origin: top left; }
.term.scale .screen { height: 490px; }
.term.scale .out { line-height: 14px; }
.term.scale .out span { display: inline-block; height: 14px; vertical-align: top; }
.replay { justify-self: start; font: inherit; font-size: 0.8rem; padding: 0.25rem 0.75rem; border: 1px solid var(--border); border-radius: 6px; background: var(--bg-secondary); color: var(--text-primary); cursor: pointer; }
.light-sample { max-width: 470px; margin-top: 0.5rem; }
</style>
""".replace("MAINFONT", main_font).replace("EXTRAFONT", extra_font)

PLAYER_SCRIPT = """
<script type="application/json" id="maze-anim-data">ANIMATIONDATA</script>
<script>
(function () {
  var KINDS = {
    s: ['\\u00b7\\u00b7', 'mz-seen'], p: ['  ', 'mz-lit-path'], w: ['@ ', 'mz-player'],
    f: ['\\u00d7\\u00d7', 'mz-seen'], h: ['  ', 'mz-lit-head']
  };
  var HOLD_AT_END = 3200;
  var WAIT_AT_START = 700;
  var data = JSON.parse(document.getElementById('maze-anim-data').textContent);
  Object.keys(data).forEach(function (name) {
    var root = document.querySelector('[data-anim="' + name + '"]');
    if (!root) { return; }
    var cells = {};
    root.querySelectorAll('span[data-i]').forEach(function (cell) { cells[cell.getAttribute('data-i')] = cell; });
    var steps = data[name].steps;
    var run = 0;
    function paint(change) {
      var kind = KINDS[change[1]];
      cells[change[0]].textContent = kind[0];
      cells[change[0]].className = kind[1];
    }
    function reset() {
      Object.keys(cells).forEach(function (key) { cells[key].textContent = '  '; cells[key].className = ''; });
      data[name].initial.forEach(paint);
    }
    function play() {
      run += 1;
      var mine = run;
      var index = 0;
      var due = 0;
      var began = null;
      reset();
      function frame(now) {
        if (mine !== run) { return; }
        if (began === null) { began = now + WAIT_AT_START; }
        while (index < steps.length && due <= now - began) {
          steps[index][1].forEach(paint);
          due += steps[index][0];
          index += 1;
        }
        if (index >= steps.length) {
          setTimeout(function () { if (mine === run) { play(); } }, HOLD_AT_END);
          return;
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }
    var button = document.querySelector('[data-replay="' + name + '"]');
    if (button) {
      button.addEventListener('click', function (event) { event.stopPropagation(); event.preventDefault(); play(); });
    }
    play();
  });
})();
</script>
""".replace("ANIMATIONDATA", json.dumps(ANIMATION_DATA, separators=(",", ":")))

easy, medium, hard = (LEVEL_SIZES[name] for name in ("easy", "medium", "hard"))

page = f"""
<h2>The maze</h2>
<p class="subtitle">How it is drawn, which search you watch when it solves itself, and what easy, medium and hard change. Every mockup is in the site's own font and colours, and the three searches play.</p>

<div class="context-box">
  <h3>Settled on page 1, so not asked again</h3>
  <ul>
    <li>A game takes the whole screen and quitting puts everything back; its keys show in the prompt row; scrolling does nothing until you quit.</li>
    <li>My reading of that last one: a scroll does not skip a running solve either. A key or a click does.</li>
  </ul>
  <h3>Found since page 1, and it changes question 1</h3>
  <ul>
    <li>The stand-in maze on page 1 was drawn with block characters. <strong>The site's font has none.</strong> I read the committed font file's character table: no block and no line-drawing characters, and every drawing on the site today is plain ASCII. On your Mac a system font filled them in; on Windows or Linux another font would, at another width, and the rows of a board would drift apart.</li>
    <li>Block characters also leave hairline gaps between them in a browser. I drew them at the site's text size and looked. A lit cell, the way a terminal draws its cursor, leaves none and needs no font, so that is how look A draws its walls.</li>
    <li>Line-drawing characters do join (checked the same way), but they need a second font file. JetBrains' own release has them at the same width under the same licence, and a file with only those is about 3 KB beside the site's 40 KB. Only look B needs it.</li>
  </ul>
  <h3>My calls for the maze (add a Context note to change any)</h3>
  <ul>
    <li>A new maze every time, carved at random by the method that gives long winding corridors (the "recursive backtracker"), in at the top left and out at the bottom right. The checks use a fixed seed.</li>
    <li>The arrow keys move one square a press, and holding one repeats. Your steps leave a quiet trail.</li>
    <li><code>s</code> solves from where you stand. The solve takes about the same few seconds on every size, and a key or a click jumps to the solved board.</li>
    <li>After you walk out, or after a solve, the board rests and the key bar offers a new maze or quit.</li>
    <li>The board sits in the middle of the screen.</li>
    <li>Walls are in the arrows' green, <code>#07a007</code>, not the darker border green: the border colour measures 1.94 to 1 on the screen, under the 3.0 the brief asks of an edge that means something. The light theme takes the same named colours and no new one:
      <div class="light-sample">{terminal([title_row("medium"), ""] + board_rows(MOCK, SOLID, solved_marks()), DONE_KEYS, "The first look in question 1, solved, in the light theme.", light=True)}</div></li>
    <li><code>maze solve</code>, and <code>maze hard solve</code>, open the game already solving, so "solves itself on command" is also true at the prompt. This one is my own addition.</li>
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
        <p>Each wall is a lit cell, so nothing is added to the font and the walls have no gaps. The walls give the search and the way out the most to stand out against, and the falling-blocks game can draw solid pieces the same way. Cost: the fewest cells across, {HARD_CELLS_ACROSS} where thin walls fit {CELLS_ACROSS_IN_LINES} in the same {HARD_COLUMNS} columns.</p>
        {look_frames(SOLID)}
      </div>
    </div>
    <div class="option" data-choice="q1-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Box lines</h3>
        <p>Workable. Thin walls with joined corners, so more maze fits across: {CELLS_ACROSS_IN_LINES} cells in the {HARD_COLUMNS} columns where solid walls fit {HARD_CELLS_ACROSS}. Cost: the second font file, about 3 KB, to add and record in the fonts README, with a look at the page at 360 wide afterwards, as that README asks after any font change; and a table of corner pieces for the builder.</p>
        {look_frames(BOX_LINES)}
      </div>
    </div>
    <div class="option" data-choice="q1-c">
      <div class="letter">C</div>
      <div class="content">
        <h3>Hash walls, plain ASCII</h3>
        <p>Workable, and nothing is added to the font. The look of Rogue and NetHack. Cost: busier to read than solid walls, and the way out has to be drawn in characters too, which stand out less than a lit path.</p>
        {look_frames(HASH)}
      </div>
    </div>
    <div class="option" data-choice="q1-d">
      <div class="letter">D</div>
      <div class="content">
        <h3>Plus and minus lines, plain ASCII</h3>
        <p>Workable, and nothing is added to the font. Thin walls, with the same extra room across as B. The look of a maze printed by an old BASIC program. Cost: the corners do not join.</p>
        {look_frames(PLUS_LINES)}
      </div>
    </div>
    <div class="option" data-choice="q1-other" data-other>
      <div class="letter">?</div>
      <div class="content"><h3>Other / let's discuss</h3><p>None of these.</p></div>
    </div>
  </div>
</section>

<section class="decision-question" data-question="q2">
  <h3>2. When the maze solves itself, which search do you watch?</h3>
  <p>These mazes have one way out, so all three end on the same path. They differ in what you watch on the way. Each plays here on the same maze, drawn in look A, and loops. Tick more than one to keep them, and I will ask how they share the key.</p>
  <div class="options" data-multiselect>
    <div class="option" data-choice="q2-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>The flood (breadth-first search)</h3>
        <p>It spreads from where you stand down every corridor at once, one square further each tick, and stops when it touches the exit. Then the way out draws back from the exit to you. It is what most pathfinding demos show, and it never backs up, so every moment of it is progress.</p>
        {search_frame("flood", f"Plays in {SECONDS['flood']} seconds here, then rests and starts again.")}
      </div>
    </div>
    <div class="option" data-choice="q2-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>The walker (depth-first search)</h3>
        <p>Workable. One explorer walks until it hits a dead end, backs up, and takes another turn; what is still lit when it reaches the exit is the way out. It reads like someone solving it by hand. Cost: it tries one corridor at a time, so it is the slowest to get anywhere. Over 400 mazes of this size, about a fifth of its moves were backing up, and how far it wanders is luck.</p>
        {search_frame("walker", f"Plays in {SECONDS['walker']} seconds here, then rests and starts again.")}
      </div>
    </div>
    <div class="option" data-choice="q2-c">
      <div class="letter">C</div>
      <div class="content">
        <h3>The dead ends close (dead-end filling)</h3>
        <p>Workable. Every dead end closes at once, a square a tick, until the only corridor left open is the way out. Cost: it reads less like a search and more like a trick, and it changes the whole board, not only the part between you and the exit.</p>
        {search_frame("fill", f"Plays in {SECONDS['fill']} seconds here, then rests and starts again.")}
      </div>
    </div>
    <div class="option" data-choice="q2-other" data-other>
      <div class="letter">?</div>
      <div class="content"><h3>Other / let's discuss</h3><p>None of these.</p></div>
    </div>
  </div>
</section>

<section class="decision-question" data-question="q3">
  <h3>3. What do easy, medium and hard change?</h3>
  <p>Each frame is a whole screen at half size: the {SCREEN_COLUMNS} columns by {SCREEN_ROWS} rows a 1280 by 800 window gives. Drawn in look A; a line look fits more cells in the same room.</p>
  <div class="options">
    <div class="option" data-choice="q3-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>Only the size of the maze</h3>
        <p>Easy fits the narrowest window the terminal has ({NARROWEST_COLUMNS} columns, at 360 wide) and a 1280 by 800 laptop with text at 200%. Medium needs a window about {medium['window_wide']} by {medium['window_tall']}, and hard about {hard['window_wide']} by {hard['window_tall']}. A level that does not fit is greyed out in the menu, as on page 1.</p>
        <div class="triple">{level_frame("easy")}{level_frame("medium")}{level_frame("hard")}</div>
      </div>
    </div>
    <div class="option" data-choice="q3-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>The size, and on hard you see only where you have been</h3>
        <p>Workable. Easy and medium are as in A. On hard the maze stays dark beyond the walls you have passed, and the solve lights it up as it searches. Cost: one more rule to build and check, and a second kind of hard to explain in the menu.</p>
        <div class="triple">{level_frame("hard", fog=True)}</div>
      </div>
    </div>
    <div class="option" data-choice="q3-other" data-other>
      <div class="letter">?</div>
      <div class="content"><h3>Other / let's discuss</h3><p>None of these.</p></div>
    </div>
  </div>
</section>
{PLAYER_SCRIPT}
<link rel="stylesheet" href="/files/decision-page-kit.css">
<script src="/files/decision-page-kit.js" data-page-id="{PAGE_ID}"></script>
"""

fragment = STYLE + page
assert "$" not in fragment, "a dollar sign in the fragment is rewritten by the server"
(SCRATCH / f"{PAGE_ID}.html").write_text(fragment, encoding="utf-8")
if "--publish" in sys.argv:
    (SCREEN_DIR / f"{PAGE_ID}.html").write_text(fragment, encoding="utf-8")
    print("published to", SCREEN_DIR / f"{PAGE_ID}.html")
PREVIEW_HEAD = (
    "<!doctype html><meta charset='utf-8'><style>:root{--bg-secondary:#1c1c1e;--border:#3a3a3c;--text-primary:#f2f2f2;"
    "--text-secondary:#a0a0a5;--accent:#4ea1ff}body{background:#111113;color:var(--text-primary);font:15px/1.5 -apple-system,"
    "sans-serif;max-width:1000px;margin:2rem auto}.option{display:flex;gap:1rem;border:1px solid var(--border);border-radius:8px;"
    "padding:1rem;margin:0.75rem 0}.option .content{flex:1;min-width:0}.letter{font-weight:700}</style>"
)
(SCRATCH / f"{PAGE_ID}-preview.html").write_text(PREVIEW_HEAD + fragment, encoding="utf-8")
print("bytes", len(fragment))
print("seconds", SECONDS)
print("searches", {name: counts for name, (_, counts) in SEARCHES.items()})
print("levels", LEVEL_SIZES)
print("cells across in lines", CELLS_ACROSS_IN_LINES, "of", HARD_COLUMNS, "columns; solid", HARD_CELLS_ACROSS)
