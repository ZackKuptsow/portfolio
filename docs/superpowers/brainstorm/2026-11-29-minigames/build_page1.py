"""Builds minigames-page-1: the shared game frame. Mockups use the site's dark palette and font.

The maze in the mockups is a placeholder drawing, carved by the Maze of `perfect_maze.py`, as page 2's is. Run it as
`python3 build_page1.py [--publish]` with MINIGAMES_OUT set.
"""

import sys
import textwrap
from fractions import Fraction

import build_page2 as maze_page
import folders
from evidence_checks import require
from perfect_maze import Maze, Tile

PAGE_ID = "minigames-page-1"

MAZE_WIDTH_CELLS = 15
MAZE_HEIGHT_CELLS = 7
MAZE_SEED = 32
CARD_WRAP = 60
# A highlight's first line starts with the arrow and two spaces; its later lines are indented to match.
HIGHLIGHT_INDENT = "   "
# The menu's title and the game's title share a column, so the game opens where the menu was.
MENU_TITLE_INDENT = 26
MENU_ITEM_INDENT = 24
PROMPT_PATH = "~/portfolio/work_experience"
# The player stands a quarter of the way along the way out; the solving frame has drawn three fifths of it.
PLAYER_ALONG_PATH = Fraction(1, 4)
PATH_DRAWN_WHILE_SOLVING = Fraction(3, 5)
# The cards' last lines, which the second option's menu prints under.
CARD_LINES_KEPT = 6

span = maze_page.span
escape_html = maze_page.escape_html
key_bar = maze_page.key_bar
other = maze_page.other


# ---------- the maze (a placeholder drawing: its look is the next page's question) ----------

MAZE = Maze(MAZE_WIDTH_CELLS, MAZE_HEIGHT_CELLS, MAZE_SEED)
START = MAZE.start
# This page's search stops at the last cell, beside the exit, and does not step out through it.
GOAL = Tile(MAZE.exit.row, MAZE.exit.column - 1)
PATH = MAZE.path(START)[:-1]
VISITED = list(MAZE.distances(START)[0])
ORDER = VISITED[: VISITED.index(GOAL) + 1]
require(PATH[-1] == GOAL, "the way out must reach the exit through the last cell")


def maze_rows(explored: set[Tile], path: set[Tile], player: Tile | None) -> list[str]:
    """The maze drawn in blocks: walls, then the player, the path drawn so far, and the tiles the search looked at.

    The page draws it twice: playing, with the player a quarter of the way along and nothing else shown;
    and solving, with explored + three fifths of the path.

    Args:
        explored: The tiles the search has looked at.
        path: The part of the way out drawn so far.
        player: Where the player stands, or None while the maze solves itself.
    """
    rows = []
    for row in range(MAZE.rows):
        parts = []
        for column in range(MAZE.columns):
            tile = Tile(row, column)
            if not MAZE.is_open(tile):
                parts.append(span("mz-wall", "██"))
            elif tile == player:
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
    """The work experience card the game is typed under, as the site prints it."""
    rows = [
        span("t-heading", "# Work Experience"),
        span("t-muted", "low_rate_co.txt   draynow.txt   teampay.txt   qlik.txt"),
        "",
        span("t-title", "Low Rate Co."),
        span("t-muted", "Founding Lead Engineer · March 2026 - October 2026 · Remote"),
        "",
    ]
    for highlight in CARD_HIGHLIGHTS:
        wrapped = textwrap.wrap(highlight, CARD_WRAP - len(HIGHLIGHT_INDENT))
        rows.append(span("t-arrow", "→ ") + " " + escape_html(wrapped[0]))
        rows.extend(HIGHLIGHT_INDENT + escape_html(line) for line in wrapped[1:])
        rows.append("")
    return rows


def echo_row() -> str:
    """The typed command, echoed in the output as every typed line is."""
    return span("t-fg", PROMPT_PATH + " ") + span("t-primary", "$") + span("t-fg", " maze")


MENU_ROWS = [
    "",
    "",
    " " * MENU_TITLE_INDENT + span("t-title", "maze"),
    "",
    " " * MENU_ITEM_INDENT + span("menu-on", "> easy  "),
    " " * MENU_ITEM_INDENT + "  medium",
    " " * MENU_ITEM_INDENT + "  hard",
]

MENU_KEYS = [("↑↓", "choose"), ("⏎", "start"), ("q", "quit")]
PLAY_KEYS = [("←↑↓→", "move"), ("s", "solve"), ("q", "quit")]


def prompt_row(typed: str = "", cursor: str = "blink") -> str:
    """The prompt, with what has been typed and the cursor: blinking, or held still while a command runs."""
    cursor_html = f'<span class="cursor {cursor}"> </span>'
    return span("t-primary-dim", PROMPT_PATH + " ") + span("t-primary", "$") + " " + span("t-fg", typed) + cursor_html


def terminal(rows: list[str], bottom: str, caption: str, title_path: str = PROMPT_PATH) -> str:
    """The terminal at the mockups' size: the output, the prompt row, the links, and a caption under it."""
    body = "\n".join(rows)
    return f"""
<figure class="shot">
  <div class="term">
    <div class="bar"><span class="dots">● ● ●</span> zack@kups: {escape_html(title_path)}</div>
    <pre class="out">{body}</pre>
    <div class="prompt"><span>{bottom}</span></div>
    <div class="foot">→ LinkedIn  → GitHub  → Email</div>
  </div>
  <figcaption>{caption}</figcaption>
</figure>"""


def note_row(text: str) -> str:
    """A note in the mockup for something decided later, marked off from what the terminal prints."""
    return f'<span class="later">{escape_html(text)}</span>'


CARD = card_rows()
PLAY = maze_rows(set(), set(), PATH[int(len(PATH) * PLAYER_ALONG_PATH)])
SOLVING = maze_rows(set(ORDER), set(PATH[: int(len(PATH) * PATH_DRAWN_WHILE_SOLVING)]), None)
GAME_TITLE = " " * MENU_TITLE_INDENT + span("t-title", "maze") + "   " + span("t-muted", "medium")

OPTION_A_FRAMES = [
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

OPTION_B_FRAMES = [
    terminal(CARD, prompt_row("maze"), "1. You type <code>maze</code> under a card."),
    terminal(
        CARD[-CARD_LINES_KEPT:] + [echo_row()] + MENU_ROWS[1:],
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

KEYS_IN_PROMPT = terminal(
    [GAME_TITLE, ""] + PLAY,
    key_bar(PLAY_KEYS),
    "The prompt row becomes the key bar while the game is up.",
)
KEYS_UNDER_BOARD = terminal(
    [GAME_TITLE, ""] + PLAY + ["", "   " + key_bar(PLAY_KEYS)],
    prompt_row("maze", "still"),
    "The keys print under the board; the prompt shows <code>maze</code> running.",
)


def grid(frames: list[str]) -> str:
    """Frames side by side, two to a row."""
    return '<div class="storyboard">' + "".join(frames) + "</div>"


STYLE_TEMPLATE = """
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
"""


def style() -> str:
    """The page's styles, with the site's font inlined."""
    return STYLE_TEMPLATE.replace("FONTDATA", maze_page.font_data(folders.site_file(folders.SITE_FONT)))


def page_body() -> str:
    """The page's questions and mockups, after its styles."""
    return f"""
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
        {grid(OPTION_A_FRAMES)}
      </div>
    </div>
    <div class="option" data-choice="q1-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>It prints in the output, after the card, like <code>breach</code> and <code>sl</code></h3>
        <p>Workable, and closest to today's code: the board is output in the session container, and the last board stays in the scrollback after quitting, since what is printed stays printed. Cost: the screen has to be held on the board while you play, three games leave three boards behind, and the board shares the screen with whatever printed above it.</p>
        {grid(OPTION_B_FRAMES)}
      </div>
    </div>
    {other("q1")}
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
        <div class="pair">{KEYS_IN_PROMPT}</div>
      </div>
    </div>
    <div class="option" data-choice="q2-b">
      <div class="letter">B</div>
      <div class="content">
        <h3>Under the board, with the prompt showing <code>maze</code> running</h3>
        <p>Workable: the prompt stays as it always is, the cursor held still as it is while the tour's commands run. Cost: the keys take two rows from the board, and they sit in a different place on each game.</p>
        <div class="pair">{KEYS_UNDER_BOARD}</div>
      </div>
    </div>
    {other("q2")}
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
    {other("q3")}
  </div>
</section>

<link rel="stylesheet" href="/files/decision-page-kit.css">
<script src="/files/decision-page-kit.js" data-page-id="{PAGE_ID}"></script>
"""


def fragment() -> str:
    """The page as the companion serves it, every dollar sign written as an entity, which the server leaves alone.

    Raises:
        CheckFailed: A dollar sign is left in the page.
    """
    text = (style() + page_body()).replace("$", "&#36;")
    require("$" not in text, "a dollar sign is left in the fragment, and the server would rewrite it")
    return text


def main(arguments: list[str]) -> None:
    """Write page 1 into the output folder, publish it when asked, and print its size and the maze's counts.

    Args:
        arguments: The command line after the script's name: nothing, or the publish flag.
    """
    publish = folders.publish_requested(arguments)
    page = fragment()
    written = folders.write_page(PAGE_ID, page)
    if publish:
        print(f"published to {folders.publish_page(PAGE_ID, page)}")
    print(f"{written} {len(page)} path tiles: {len(PATH)} explored: {len(ORDER)}")


if __name__ == "__main__":
    main(sys.argv[1:])
