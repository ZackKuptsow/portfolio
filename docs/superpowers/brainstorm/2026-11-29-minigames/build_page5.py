"""Builds minigames-page-5: every line a visitor reads, the references file, and which game is built first.

Run it as `python3 build_page5.py [--publish]` with MINIGAMES_OUT set.
"""

import html
import sys
from typing import NamedTuple

import folders
from evidence_checks import require

PAGE_ID = "minigames-page-5"

MINE = "my draft"
ALREADY = "already on the site"
BLANK = "blank"


class CopyRow(NamedTuple):
    """One row of the table of words: where it shows, what it says, and whose words they are.

    A list in `pieces` is several pieces of copy shown apart; an empty one prints nothing.
    """

    where: str
    pieces: list[str]
    whose: str


GROUPS = [
    (
        "All three games",
        [
            CopyRow("The commands", ["maze", "stack", "portal"], "stack and portal are yours; maze is the word I have used since page 1"),
            CopyRow("Words after a command", ["easy", "medium", "hard", "solve"], "the levels are yours; solve is my draft"),
            CopyRow("Opening menu", ["the game's name", "easy", "medium", "hard"], "a level that does not fit the window is dimmed, with no words"),
            CopyRow("Opening menu, key bar", ["↑↓ choose   enter start   esc quit"], MINE),
            CopyRow("Over the board", ["maze   medium"], "the name and the level, nothing else"),
            CopyRow("When the keyboard leaves the game", ["paused"], MINE),
            CopyRow("Window too small for any level", ["maze: window too narrow"], ALREADY + ", for drawings"),
            CopyRow("After quitting", [], BLANK + ": nothing prints. The line you typed stays echoed, as every typed line is"),
        ],
    ),
    (
        "maze",
        [
            CopyRow("Key bar", ["←↑↓→ move   1 solve   2 new maze   3 quit"], "yours, with my word for the arrows"),
            CopyRow("After 1", ["solve with", "flood", "walker", "dead ends"], MINE + ", as drawn on pages 3 and 4"),
            CopyRow("After 1, key bar", ["↑↓ choose   enter watch   esc back"], MINE),
            CopyRow("Walking out, or a solve ending", [], BLANK + ": nothing prints, the board rests"),
        ],
    ),
    (
        "stack",
        [
            CopyRow("Key bar", ["←→ move   ↑ turn   ↓ drop   1 solve   2 new game   3 quit"], MINE + ", on your pattern"),
            CopyRow("Beside the well", ["next"], MINE),
            CopyRow("The well filling to the top, or a solve ending", [], BLANK + ": nothing prints, the board rests"),
        ],
    ),
    (
        "portal",
        [
            CopyRow("Key bar", ["←→ walk   ↑↓ look   z x portals   1 solve   2 restart   3 quit"], MINE + ", on your pattern"),
            CopyRow("Reaching the exit, or a solve ending", [], BLANK + ": nothing prints, the board rests"),
        ],
    ),
    (
        "In /usr/games",
        [
            CopyRow("ls /usr/games", ["maze", "portal", "stack"], "listed with the eggs, as every hidden command is"),
            CopyRow("hint", ["Try: maze"], ALREADY),
            CopyRow("references.txt, for portal", ["Portal (video game): portal"], "in the file's own form"),
            CopyRow(
                "references.txt, for maze",
                [],
                "left out: it comes from no work. The check that every egg is in the file gets a named exception",
            ),
            CopyRow("references.txt, for stack", [], "question 2"),
        ],
    ),
]


def cell(pieces: list[str]) -> str:
    """The "what it says" cell: each piece of copy in its own box, or the word nothing."""
    if not pieces:
        return '<span class="none">nothing</span>'
    return " ".join(f"<code>{html.escape(piece, quote=False)}</code>" for piece in pieces)


def table() -> str:
    """The table of words, a heading row for each group."""
    rows = []
    for group, lines in GROUPS:
        rows.append(f'<tr class="group-row"><th colspan="3">{html.escape(group)}</th></tr>')
        for line in lines:
            rows.append(f"<tr><td>{html.escape(line.where)}</td><td>{cell(line.pieces)}</td><td>{html.escape(line.whose)}</td></tr>")
    return '<table class="copy"><thead><tr><th>Where</th><th>What it says</th><th>Whose words</th></tr></thead><tbody>' + "".join(rows) + "</tbody></table>"


LINES = sum(len(lines) for _, lines in GROUPS)
BLANKS = sum(1 for _, lines in GROUPS for line in lines if not line.pieces)

STYLE = """
<style>
a { color: var(--accent); }
.context-box { border: 1px solid var(--border); border-radius: 8px; padding: 1rem 1.25rem; margin: 1rem 0 2rem; background: var(--bg-secondary); }
.context-box h3 { margin-top: 0.25rem; }
.context-box li { margin: 0.35rem 0; }
table.copy { border-collapse: collapse; width: 100%; margin: 0.75rem 0 1rem; font-size: 0.9rem; }
table.copy th, table.copy td { border: 1px solid var(--border); padding: 0.4rem 0.6rem; text-align: left; vertical-align: top; color: var(--text-primary); }
table.copy thead th { background: var(--bg-secondary); }
table.copy .group-row th { background: var(--bg-secondary); color: var(--accent); font-weight: 600; }
table.copy code { white-space: pre; display: inline-block; margin: 2px 4px 2px 0; padding: 0 0.4rem; border: 1px solid var(--border); border-radius: 4px; }
table.copy td:first-child { width: 24%; }
table.copy td:last-child { width: 30%; color: var(--text-secondary); }
.none { color: var(--text-secondary); font-style: italic; }
</style>
"""


def other(question: str, text: str) -> str:
    """The "Other / let's discuss" option a question ends with, which the decision-page kit gives a note."""
    return f"""<div class="option" data-choice="{question}-other" data-other>
      <div class="letter">?</div>
      <div class="content"><h3>Other / let's discuss</h3><p>{text}</p></div>
    </div>"""


def page_body() -> str:
    """The page's table and questions, after its styles."""
    return f"""
<h2>The words, and which game is built first</h2>
<p class="subtitle">The last page before I write the design up. Every line a visitor reads in the three games is in one table, then two short questions.</p>

<div class="context-box">
  <h3>Settled on page 4, so not asked again</h3>
  <ul>
    <li>The maze's key bar is 1 solve, 2 new maze, 3 quit, and 1 opens the list of searches. The other two games get the same numbered bar, and Escape still quits without being shown.</li>
    <li>In <code>stack</code> a piece keeps the shade it falls with.</li>
    <li>The third game is called <code>portal</code>. It moves a square at a time, you look and then fire on the keyboard, and its chambers have portals, the fling, and a cube with a button and a door.</li>
  </ul>
  <h3>How the table is drafted</h3>
  <ul>
    <li>Only labels a game cannot work without, in plain words. I have written no line for a win, a loss or a finished solve: those rows say "nothing", and stay that way unless you write one.</li>
    <li>The arrows left and right, like the arrows already on the site, are drawn by the browser's fallback font, since the site's own font has only up and down.</li>
    <li>A key bar too long for a narrow window wraps into the rows the prompt already keeps free. Where it still does not fit, the build drops the words and keeps the keys, which is my call.</li>
  </ul>
</div>

<section class="decision-question" data-question="q1">
  <h3>1. Are these the words?</h3>
  <p>{LINES} rows. {BLANKS} of them print nothing.</p>
  {table()}
  <div class="options">
    <div class="option" data-choice="q1-a" data-recommended>
      <div class="letter">A</div>
      <div class="content"><h3>Yes, as shown</h3><p>Every row is approved as written, and the rows that say "nothing" print nothing.</p></div>
    </div>
    {other("q1", "Write the rows to change, and any line you want where the table says nothing. Every row you do not mention is approved as shown.")}
  </div>
</section>

<section class="decision-question" data-question="q2">
  <h3>2. What does references.txt say for <code>stack</code>?</h3>
  <p>No recommendation: it is your line, and it bears on the Tetris question from page 3. The file is the one in <code>/usr/games</code> that says what each egg comes from, one line a work, as in <code>Borderlands (video game): claptrap, guns, loot, stairs</code>. A check fails when an egg is missing from it.</p>
  <div class="options">
    <div class="option" data-choice="q2-a">
      <div class="letter">A</div>
      <div class="content"><h3>Nothing: <code>stack</code> is left out, as <code>maze</code> is</h3><p>The site never names Tetris. The check that every egg is in the file gets a named exception for the two games.</p></div>
    </div>
    <div class="option" data-choice="q2-b">
      <div class="letter">B</div>
      <div class="content"><h3><code>Tetris (video game): stack</code></h3><p>The file does for this game what it does for every other egg. It also puts the trademark on the site, beside a game made to play like it.</p></div>
    </div>
    {other("q2", "Your own line, such as one that names the CS101 assignment.")}
  </div>
</section>

<section class="decision-question" data-question="q3">
  <h3>3. Which game is built first?</h3>
  <p>Whichever goes first carries the frame all three share: the full screen, the opening menu, the numbered key bar and the solve on the terminal's clock.</p>
  <div class="options">
    <div class="option" data-choice="q3-a" data-recommended>
      <div class="letter">A</div>
      <div class="content"><h3>maze, then stack, then portal</h3><p>The maze is the smallest game and uses every part of the frame, so the frame is proven on the least code. stack adds pieces falling in real time. portal has the most rules and needs chambers drawn and approved by you, so it gains the most from the other two being settled.</p></div>
    </div>
    <div class="option" data-choice="q3-b">
      <div class="letter">B</div>
      <div class="content"><h3>stack, then maze, then portal</h3><p>Workable: your CS101 game is on the site soonest. Cost: the first ticket is bigger, since the frame is built together with the one game that runs on a timer and has a solver with a limit on it.</p></div>
    </div>
    <div class="option" data-choice="q3-c">
      <div class="letter">C</div>
      <div class="content"><h3>portal, then maze, then stack</h3><p>Workable. Cost: the biggest first ticket of the three, and the frame waits on chambers being drawn and approved.</p></div>
    </div>
    {other("q3", "None of these.")}
  </div>
</section>

<link rel="stylesheet" href="/files/decision-page-kit.css">
<script src="/files/decision-page-kit.js" data-page-id="{PAGE_ID}"></script>
"""


def fragment() -> str:
    """The page as the companion serves it: its styles, then its body.

    Raises:
        CheckFailed: The page holds a dollar sign, which the companion's server would rewrite.
    """
    text = STYLE + page_body()
    require("$" not in text, "a dollar sign in the fragment is rewritten by the server")
    return text


def main(arguments: list[str]) -> None:
    """Write page 5 into the output folder, publish it when asked, and print its size and the table's counts.

    Args:
        arguments: The command line after the script's name: nothing, or the publish flag.
    """
    publish = folders.publish_requested(arguments)
    page = fragment()
    folders.write_page(PAGE_ID, page)
    if publish:
        print(f"published to {folders.publish_page(PAGE_ID, page)}")
    print(f"bytes {len(page)} rows {LINES} blank {BLANKS}")


if __name__ == "__main__":
    main(sys.argv[1:])
