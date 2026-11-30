"""Builds minigames-page-1: the shared game frame. Mockups use the site's dark palette and font."""

import base64
import html
import random
import textwrap
from collections import deque
from pathlib import Path

SCREEN_DIR = Path(
    "/Users/zack/.hermes/cache/scratch/minigames-companion/.superpowers/brainstorm/13628-1795806080/content"
)
FONT_PATH = Path("/Users/zack/Projects/portfolio/projects/resume/app/fonts/jetbrains-mono/latin.woff2")
PAGE_ID = "minigames-page-1"

MAZE_WIDTH_CELLS = 15
MAZE_HEIGHT_CELLS = 7
MAZE_SEED = 32
CARD_WRAP = 60
PROMPT_PATH = "~/portfolio/work_experience"


def esc(text: str) -> str:
    return html.escape(text, quote=False)


def span(css_class: str, text: str) -> str:
    return f'<span class="{css_class}">{esc(text)}</span>'


# ---------- the maze (a placeholder drawing: its look is the next page's question) ----------


def carve_maze(width: int, height: int, seed: int) -> list[list[bool]]:
    """Recursive backtracker. Returns tiles: True is open. Tile grid is (2h+1) x (2w+1)."""
    rng = random.Random(seed)
    tiles = [[False] * (2 * width + 1) for _ in range(2 * height + 1)]
    seen = {(0, 0)}
    stack = [(0, 0)]
    tiles[1][1] = True
    while stack:
        x, y = stack[-1]
        neighbours = [
            (x + dx, y + dy)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
            if 0 <= x + dx < width and 0 <= y + dy < height and (x + dx, y + dy) not in seen
        ]
        if not neighbours:
            stack.pop()
            continue
        nx, ny = rng.choice(neighbours)
        tiles[2 * ny + 1][2 * nx + 1] = True
        tiles[y + ny + 1][x + nx + 1] = True
        seen.add((nx, ny))
        stack.append((nx, ny))
    return tiles


def breadth_first(tiles: list[list[bool]], start, goal):
    """Visit order over open tiles, and the path start..goal."""
    came_from = {start: None}
    order = []
    queue = deque([start])
    while queue:
        tile = queue.popleft()
        order.append(tile)
        if tile == goal:
            break
        row, column = tile
        for d_row, d_column in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            nxt = (row + d_row, column + d_column)
            if tiles[nxt[0]][nxt[1]] and nxt not in came_from:
                came_from[nxt] = tile
                queue.append(nxt)
    path = []
    tile = goal
    while tile is not None:
        path.append(tile)
        tile = came_from[tile]
    return order, path[::-1]


TILES = carve_maze(MAZE_WIDTH_CELLS, MAZE_HEIGHT_CELLS, MAZE_SEED)
START = (1, 1)
GOAL = (2 * MAZE_HEIGHT_CELLS - 1, 2 * MAZE_WIDTH_CELLS - 1)
# The exit opens through the right wall.
TILES[GOAL[0]][GOAL[1] + 1] = True
ORDER, PATH = breadth_first(TILES, START, GOAL)


def maze_rows(mode: str) -> list[str]:
    """mode: 'play' (player partway, nothing shown) or 'solving' (explored + half the path)."""
    explored = set(ORDER) if mode == "solving" else set()
    path = set(PATH[: len(PATH) * 3 // 5]) if mode == "solving" else set()
    player = PATH[len(PATH) // 4]
    rows = []
    for row_index, row in enumerate(TILES):
        parts = []
        for column_index, is_open in enumerate(row):
            tile = (row_index, column_index)
            if not is_open:
                parts.append(span("mz-wall", "██"))
            elif mode == "play" and tile == player:
                parts.append(span("mz-player", "@ "))
            elif tile in path:
                parts.append(span("mz-path", "░░"))
            elif tile in explored:
                parts.append(span("mz-seen", "··"))
            else:
                parts.append("  ")
        rows.append("".join(parts))
    return rows


# ---------- the terminal around it ----------

CARD_HIGHLIGHTS = [
    "Set architecture and technical direction for an AI-powered mortgage lead-conversion "
    "platform managing a $60M loan pipeline, built on Python/Quart, GCP/Terraform, and "
    "React/TypeScript.",
    "Led detection, containment, and recovery from a targeted supply-chain attack as sole "
    "responder, then shipped fail-closed CI scanning, immutable dependency pinning, and hardened "
    "org-level controls that automatically blocked subsequent attempts.",
]


def card_rows() -> list[str]:
    rows = [
        span("t-heading", "# Work Experience"),
        span("t-muted", "low_rate_co.txt   draynow.txt   teampay.txt   qlik.txt"),
        "",
        span("t-title", "Low Rate Co."),
        span("t-muted", "Founding Lead Engineer · March 2026 - October 2026 · Remote"),
        "",
    ]
    for highlight in CARD_HIGHLIGHTS:
        wrapped = textwrap.wrap(highlight, CARD_WRAP - 3)
        rows.append(span("t-arrow", "→ ") + " " + esc(wrapped[0]))
        rows.extend("   " + esc(line) for line in wrapped[1:])
        rows.append("")
    return rows


def echo_row() -> str:
    return span("t-fg", PROMPT_PATH + " ") + span("t-primary", "$") + span("t-fg", " maze")


MENU_ROWS = [
    "",
    "",
    " " * 26 + span("t-title", "maze"),
    "",
    " " * 24 + span("menu-on", "> easy  "),
    " " * 24 + "  medium",
    " " * 24 + "  hard",
]


def key_bar(keys: list[tuple[str, str]]) -> str:
    return "   ".join(span("t-primary", key) + " " + span("t-muted", word) for key, word in keys)


MENU_KEYS = [("↑↓", "choose"), ("⏎", "start"), ("q", "quit")]
PLAY_KEYS = [("←↑↓→", "move"), ("s", "solve"), ("q", "quit")]


def prompt_row(typed: str = "", cursor: str = "blink") -> str:
    cursor_html = f'<span class="cursor {cursor}"> </span>'
    return span("t-primary-dim", PROMPT_PATH + " ") + span("t-primary", "$") + " " + span("t-fg", typed) + cursor_html


def terminal(out_rows: list[str], bottom: str, caption: str, title_path: str = PROMPT_PATH) -> str:
    body = "\n".join(out_rows)
    return f"""
<figure class="shot">
  <div class="term">
    <div class="bar"><span class="dots">● ● ●</span> zack@kups: {esc(title_path)}</div>
    <pre class="out">{body}</pre>
    <div class="prompt"><span>{bottom}</span></div>
    <div class="foot">→ LinkedIn  → GitHub  → Email</div>
  </div>
  <figcaption>{caption}</figcaption>
</figure>"""


def note_row(text: str) -> str:
    return f'<span class="later">{esc(text)}</span>'


CARD = card_rows()
PLAY = maze_rows("play")
SOLVING = maze_rows("solving")
GAME_TITLE = " " * 26 + span("t-title", "maze") + "   " + span("t-muted", "medium")

option_a_frames = [
    terminal(CARD, prompt_row("maze"), "1. You type <code>maze</code> under a card."),
    terminal(MENU_ROWS, key_bar(MENU_KEYS), "2. The game takes the whole screen. The menu opens."),
    terminal(
        [GAME_TITLE, ""] + SOLVING,
        key_bar(PLAY_KEYS),
        "3. You play. <code>s</code> solves it, the search spreading (shown halfway).",
    ),
    terminal(
        CARD + [note_row("[ one line about the game here, or nothing: decided later ]")],
        prompt_row(),
        "4. <code>q</code>: the card comes back exactly as it was. The prompt is back.",
    ),
]

option_b_frames = [
    terminal(CARD, prompt_row("maze"), "1. You type <code>maze</code> under a card."),
    terminal(
        CARD[-6:] + [echo_row()] + MENU_ROWS[1:],
        key_bar(MENU_KEYS),
        "2. The menu prints under the card, after the echoed line.",
    ),
    terminal(
        [echo_row(), GAME_TITLE, ""] + SOLVING,
        key_bar(PLAY_KEYS),
        "3. The board prints below it; the screen scrolls to hold it whole.",
    ),
    terminal(
        [echo_row(), GAME_TITLE, ""] + SOLVING,
        prompt_row(),
        "4. <code>q</code>: the board stays in the scrollback as you left it, until the next clear.",
    ),
]

keys_in_prompt = terminal(
    [GAME_TITLE, ""] + PLAY,
    key_bar(PLAY_KEYS),
    "The prompt row becomes the key bar while the game is up.",
)
keys_under_board = terminal(
    [GAME_TITLE, ""] + PLAY + ["", "   " + key_bar(PLAY_KEYS)],
    prompt_row("maze", "still"),
    "The keys print under the board; the prompt shows <code>maze</code> running.",
)


def grid(frames: list[str]) -> str:
    return '<div class="storyboard">' + "".join(frames) + "</div>"


font_data = base64.b64encode(FONT_PATH.read_bytes()).decode("ascii")

STYLE = """
<style>
@font-face { font-family: 'JBM Mock'; src: url(data:font/woff2;base64,FONTDATA) format('woff2'); font-weight: 100 800; }
a { color: var(--accent); }
.context-box { border: 1px solid var(--border); border-radius: 8px; padding: 1rem 1.25rem; margin: 1rem 0 2rem; background: var(--bg-secondary); }
.context-box h3 { margin-top: 0.25rem; }
.context-box li { margin: 0.35rem 0; }
.storyboard { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 0.75rem; }
.pair { display: grid; grid-template-columns: 1fr; gap: 14px; margin-top: 0.75rem; max-width: 470px; }
.shot { margin: 0; }
.shot figcaption { font-size: 0.82rem; margin-top: 6px; color: var(--text-secondary); line-height: 1.35; }
.term { font-family: 'JBM Mock', ui-monospace, SFMono-Regular, monospace; font-size: 10px; background: #121212;
        border: 1px solid #00ff00; border-radius: 4px; display: flex; flex-direction: column; height: 360px; overflow: hidden; color: #93d093; }
.term .bar { flex: none; height: 20px; background: #0a0a0a; border-bottom: 1px solid #004d00; color: #a3c2a3; font-size: 8.5px;
             padding: 0 8px; display: flex; align-items: center; gap: 8px; }
.term .dots { color: #a3c2a3; letter-spacing: 1px; font-size: 7px; }
.term .out { flex: 1; margin: 0; padding: 8px 12px; overflow: hidden; white-space: pre; line-height: 1.35; font-family: inherit; font-size: 10px; color: #93d093; background: none; border: 0; }
.term .prompt { flex: none; height: 22px; background: #0a0a0a; border-top: 1px solid #004d00; padding: 0 8px; display: flex; align-items: center; white-space: pre; }
.term .foot { flex: none; height: 16px; background: #0a0a0a; border-top: 1px solid #004d00; color: #a3c2a3; font-size: 7.5px; padding: 0 8px; display: flex; align-items: center; white-space: pre; }
.t-heading { color: #00ff00; font-weight: 700; }
.t-title { color: #00ff00; font-weight: 600; }
.t-muted { color: #a3c2a3; }
.t-arrow { color: #07a007; }
.t-fg { color: #b3ffb3; }
.t-primary { color: #00ff00; }
.t-primary-dim { color: #07a007; }
.menu-on { background: #00ff00; color: #000; }
.mz-wall { color: #004d00; }
.mz-seen { color: #07a007; }
.mz-path { color: #00ff00; }
.mz-player { color: #b3ffb3; font-weight: 700; }
.later { color: #a3c2a3; font-style: italic; outline: 1px dashed #07a007; }
.cursor { display: inline-block; width: 0.6em; background: #00ff00; }
.cursor.blink { animation: mock-blink 1s steps(1, end) infinite; }
@keyframes mock-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
.option .content p.cost { margin-top: 0.4rem; }
</style>
""".replace("FONTDATA", font_data)

page = f"""
<h2>The frame all three games share</h2>
<p class="subtitle">How a game sits in the terminal, where its keys show, and what a scroll does while one is up. The maze, its look and its solve are placeholders here: they are the next page.</p>

<div class="context-box">
  <h3>Already settled, so not asked again</h3>
  <ul>
    <li>Hybrid: the solves show the algorithm working, and stay fun to watch (your answer in chat).</li>
    <li>A game opens on a menu of easy, medium and hard, picked with the arrow keys and Enter; <code>maze hard</code> skips it (your pick).</li>
  </ul>
  <h3>My calls in this frame (add a Context note to change any)</h3>
  <ul>
    <li>A game starts by its name, is listed in <code>/usr/games</code>, can come up in <code>hint</code>, and is never in <code>help</code>, like the eggs. It is a new kind of egg, because today's eggs print once and stop.</li>
    <li>While a game is up it owns every key except Tab, which still moves focus off it (the page never traps the keyboard); with focus gone, the game pauses. <code>q</code> and Escape quit.</li>
    <li>The solve is a key inside the game (<code>s</code>), shown in the key bar. It plays on the terminal's clock, so a key or a click while it plays jumps to the solved board, as every animation on the site does.</li>
    <li>A level whose board does not fit the window is greyed out in the menu. If none fits, the command prints the drawings' approved line, <code>maze: window too narrow</code>. Measured on the live site: 95 columns by 35 rows at 1280 by 800, 55 by 35 in a window 500 wide, but 72 by 15 at 1280 by 800 with text at 200%.</li>
    <li>No game in plain view, under reduced motion, with no script, or on phones (#27): there is no prompt there. Nothing in the HTML changes.</li>
    <li>The scroll distances and times in <code>constants.ts</code> do not change. The games live in their own folder, and the engine (667 lines today) only gains a small surface for them.</li>
    <li>Every word on a game screen (its name, the menu, the key bar) is copy for your approval. The words in these mockups are placeholders.</li>
  </ul>
</div>

<section class="decision-question" data-question="q1">
  <h3>1. While a game is up, where is it on the screen?</h3>
  <div class="options">
    <div class="option" data-choice="q1-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>It takes the whole screen, and quitting puts everything back</h3>
        <p>What <code>vim</code>, <code>less</code> and <code>top</code> do in a real terminal: the cards go while the game runs, and on quitting the screen comes back exactly as it was, scroll position included. It is the same terminal, not a window, so it keeps "no window inside the terminal". The board always has the full screen to fit in, and there is nothing to scroll past. Cost: the engine needs a way to set the output aside and bring it back, which is new.</p>
        {grid(option_a_frames)}
      </div>
    </div>
    <div class="option" data-choice="q1-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>It prints in the output, after the card, like <code>breach</code> and <code>sl</code></h3>
        <p>Workable, and closest to today's code: the board is output in the session container, and the last board stays in the scrollback after quitting, since what is printed stays printed. Cost: the screen has to be held on the board while you play, three games leave three boards behind, and the board shares the screen with whatever printed above it.</p>
        {grid(option_b_frames)}
      </div>
    </div>
    <div class="option" data-choice="q1-other" data-other>
      <div class="letter">?</div>
      <div class="content"><h3>Other / let's discuss</h3><p>None of these.</p></div>
    </div>
  </div>
</section>

<section class="decision-question" data-question="q2">
  <h3>2. Where do the game's keys show?</h3>
  <div class="options">
    <div class="option" data-choice="q2-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>In the prompt row, as nano and htop show theirs at the bottom</h3>
        <p>One place to look, the bottom row, and the board keeps every row of the screen, which matters at 200% text where only 15 rows fit. The prompt and its path come back when the game ends.</p>
        <div class="pair">{keys_in_prompt}</div>
      </div>
    </div>
    <div class="option" data-choice="q2-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Under the board, with the prompt showing <code>maze</code> running</h3>
        <p>Workable: the prompt stays as it always is, the cursor held still as it is while the tour's commands run. Cost: the keys take two rows from the board, and they sit in a different place on each game.</p>
        <div class="pair">{keys_under_board}</div>
      </div>
    </div>
    <div class="option" data-choice="q2-other" data-other>
      <div class="letter">?</div>
      <div class="content"><h3>Other / let's discuss</h3><p>None of these.</p></div>
    </div>
  </div>
</section>

<section class="decision-question" data-question="q3">
  <h3>3. What does a scroll do while a game is up?</h3>
  <div class="options">
    <div class="option" data-choice="q3-a" data-recommended>
      <div class="letter">A</div>
      <div class="content">
        <h3>A deliberate swipe leaves the game, and does nothing else</h3>
        <p>Scrolling stays the main road, as it is over a half-typed line today. The swipe that leaves is spent, since one swipe does one thing; the next swipe goes on with the tour. The menu leaves the game and types its section's command. A swipe while the solve plays jumps to the solved board first, as it hurries any command. Cost: a hard flick by accident ends the game, though your hands are on the arrow keys while you play.</p>
      </div>
    </div>
    <div class="option" data-choice="q3-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Scrolling does nothing until you quit</h3>
        <p>Workable: no stray flick can end a game. Only <code>q</code>, Escape or the menu leave. Cost: the one place on the site where scrolling does nothing, and someone who reaches for the wheel has to read the key bar to get out.</p>
      </div>
    </div>
    <div class="option" data-choice="q3-other" data-other>
      <div class="letter">?</div>
      <div class="content"><h3>Other / let's discuss</h3><p>None of these.</p></div>
    </div>
  </div>
</section>

<link rel="stylesheet" href="/files/decision-page-kit.css">
<script src="/files/decision-page-kit.js" data-page-id="{PAGE_ID}"></script>
"""

fragment = (STYLE + page).replace("$", "&#36;")
assert "$" not in fragment
out_path = SCREEN_DIR / f"{PAGE_ID}.html"
out_path.write_text(fragment, encoding="utf-8")
print(out_path, len(fragment), "path tiles:", len(PATH), "explored:", len(ORDER))
