"""Stages what the minigames spec's pull request commits: the spec is already in commit/, this adds the pages folder.

It builds docs/superpowers/brainstorm/2026-11-29-minigames/ from this research folder, which git
ignores, in a folder beside the staged one, checks it there, and only then puts it in place. So a
check that fails leaves what was staged before as it was. Run it again after any edit to the spec,
the log or a script: the later copy into a worktree is then a plain `cp -R commit/docs <worktree>/`.
"""

import difflib
import re
import shutil
from pathlib import Path

import folders
from evidence_checks import CheckFailed, require

RESEARCH = folders.HERE
COMMIT = RESEARCH / "commit"
SPEC_IN_REPO = "docs/superpowers/specs/2026-11-29-minigames-design.md"
PAGES_IN_REPO = "docs/superpowers/brainstorm/2026-11-29-minigames"
SPEC = COMMIT / SPEC_IN_REPO
PAGES = COMMIT / PAGES_IN_REPO
BEING_STAGED = PAGES.with_name(f"{PAGES.name}.being-staged")
PAGE_COUNT = 6
PAGE_NUMBERS = range(1, PAGE_COUNT + 1)
# The spec as page 6 showed it, which is the text he approved: what the diff of later changes is taken against.
SPEC_AS_SHOWN = folders.SPEC_AS_SHOWN
AFTER_APPROVAL_DIFF = "spec-after-approval.diff"
README_NAME = "README.md"
DECISIONS_ADDED_AFTER_APPROVAL = ("### 12. After approval", "### 13. After approval")

RECORDS = ["decisions.md", SPEC_AS_SHOWN] + [f"page-{number}-answers.json" for number in PAGE_NUMBERS]
PAGE_FILES = [f"pages/minigames-page-{number}.html" for number in PAGE_NUMBERS]
GENERATORS = [f"build_page{number}.py" for number in PAGE_NUMBERS] + [
    "check_pages.py", "evidence_checks.py", "falling_pieces.py", "folders.py", "perfect_maze.py", "stage_commit.py",
]  # fmt: skip
# Text a builder reads from a file of its own, so the script stays short. Each is part of a page, byte for byte.
PAGE_TEXT = [
    "chamber_script.html", "maze_demo_script.html", "maze_player.html", "maze_style.css", "portal_style.css",
    "stack_style.css", "stage_player.html",
]  # fmt: skip
MEASUREMENTS = [
    "check_maze.py", "check_solver.py", "font_coverage.py", "font-coverage.json", "font_subset_size.py",
    "font-subset-size.json", "make_mock_font.py", "maze_measures.py", "maze-measures.json", "screen-measurements.json",
    "shade_contrast.py", "shade-contrast.json", "shot-seams.png", "solver_limits.py", "solver-limits.json",
    "well_filling.py", "well-filling.json",
]  # fmt: skip
# Left in the research folder on purpose: another publisher's article, a font file, working notes, and the git drafts.
LEFT_OUT = [
    "loeb-tetris-v-xio-summary.md", "jbm-lines-blocks.woff2", "STATE.md", "solver-limits.out", "commit-message.txt",
    "pr-body.md", "spec-before-decision-12.md",
]  # fmt: skip

# The payload scan's own patterns (.github/scripts/scan-for-payload.sh), so a staged file cannot fail the first gate.
PAYLOAD_PATTERNS = [r" {200,}", r"_\$jsoToArr", r"_\$_def", r"global\.o *=", r"23\.27\.20\.187"]
# Names of the machine and the tools this was made with, which no committed file may hold. Each is written so
# that the pattern does not match its own text in this file.
MACHINE_NAME_PATTERNS = [r"/User[s]/", r"[.]herme[s]", r"minigames-companio[n]", r"[.]claude/p[m]", r"\b\d{5}-17958\d{5}\b"]
DASHES = "[\u2013\u2014]"
STATUS_LINE = re.compile(r"^\*\*Status: (.+?)\*\*$", re.MULTILINE)
# A file of this folder named in backticks: a bare name, or one under pages/. `<n>` stands for each page number.
EVIDENCE_NAME = re.compile(r"`((?:pages/)?[\w<>.-]+\.(?:py|json|png|html|diff)|spec-[\w-]+\.md|decisions\.md)`")
# A file of the repository named in backticks by a path with a folder in it.
REPOSITORY_PATH = re.compile(r"`([\w./-]+/[\w./-]+\.(?:tsx?|md|css|sh|yml|json|txt))`")
# Where a path in the spec may start from: the documents name the site's files from these folders.
PATH_BASES = ["", "projects/resume", "projects/resume/app"]
# The terminal's own folder, which the documents name its engine and shell from. It has a `components/`
# of its own, and a reader takes `components/...` as the site's, so such a path is never tried from here.
TERMINAL_FOLDER = "projects/resume/components/Terminal"
AMBIGUOUS_FROM_THE_TERMINAL_FOLDER = "components/"
NOT_REPOSITORY_PATHS = ("pages/", "out/", "/")
# Paths and files the documents name that belong to another tool, so they are neither in a checkout of this
# repository nor in the pages folder: the companion's server script, and a check of the project-manager skill.
PATHS_OF_OTHER_TOOLS = {"scripts/start-server.sh"}
FILES_OF_OTHER_TOOLS = {"check_waits.py"}

README = f"""# Minigames design: the pages behind the spec

The record behind `{SPEC_IN_REPO}` (issue #32): what Zack was
asked, what he answered, and how each mockup and measurement was made. The spec is the design.
This folder is its evidence.

## What was asked, in order

Each page is a set of questions with mockups, shown to Zack in a browser. His answers came back
through its Submit button and are saved beside it.

| Page | What it asked | Answers |
| --- | --- | --- |
| 1 | The frame all three games share: where a game sits, where its keys show, what a scroll does | `page-1-answers.json` |
| 2 | The maze: how a board is drawn, which search the solve shows, what the levels change | `page-2-answers.json` |
| 3 | The maze's key bar, and the falling-blocks game: its solve, its pieces, its look, its name | `page-3-answers.json` |
| 4 | Two confirmations, and the portal game: how it moves, how you aim, what a chamber holds, its name | `page-4-answers.json` |
| 5 | Every line a visitor reads, the line for `stack` in `references.txt`, and which game is built first | `page-5-answers.json` |
| 6 | The finished design, for approval | `page-6-answers.json` |

`decisions.md` is the running log: every answer in the order it was given, in his words where he
typed any, with what was measured between pages and the questions a reviewer raised before
page 6. Where he ticked a row and typed nothing, the log quotes the row and calls it option text.
Its last section is the review of 2026-11-30: what it found, his answer, what was measured again,
and every line of the log that was corrected in place.

## What each file is

- `pages/minigames-page-<n>.html`: the page as he saw it. Each is an HTML fragment for the
  brainstorming companion of the superpowers plugin, not a page that stands alone: opened from
  the folder it has no frame, no theme and no Submit. No saved page has been changed since he saw
  it, including where a later check found one wrong. `decisions.md` lists those places.
- `page-<n>-answers.json`: the Submit event of that page. `selectedChoices` is what he ticked,
  `otherText` and `note` are what he typed. `matchesRecommendation` is true when the tick was the
  recommended row. It is false when the tick was another row, and also when the question had no
  recommended row: page 4's sixth question, page 5's second, and page 6's one.
- `build_page<n>.py`: the script that drew page n. Pages 3, 4 and 6 import the earlier ones,
  so the same maze, well and chamber are drawn on every page. `perfect_maze.py` holds the maze
  and its three searches, and `falling_pieces.py` the pieces and the search that fills a well.
  `folders.py` says where the scripts read and write, so that none names a machine, and
  `evidence_checks.py` is the check they stop on.
- `maze_style.css`, `maze_player.html`, `maze_demo_script.html`, `stack_style.css`,
  `stage_player.html`, `portal_style.css` and `chamber_script.html`: the styles and the scripts
  inside the pages, each in a file of its own that a builder reads. Their short names for things
  are the pages' own, so they are left as they are.
- `spec-as-shown-on-page-6.md`: the spec as page 6 showed it, which is the text he approved.
  `build_page6.py` draws page 6 from it. It was put back together from the saved page after the
  approval, and it is right because the page drawn from it is the saved page, byte for byte.
- `spec-after-approval.diff`: every line of the spec that differs from that text. Recording the
  approval changed some (the Status line, the opening, decision 11). Drafting the build tickets
  added decision 12. The review of 2026-11-30 added decision 13 and corrected lines throughout.
- `check_pages.py`: draws the six pages again from their scripts and compares each with the
  saved page.
- `font_coverage.py` and `font-coverage.json`: which characters the site's font has.
  `font_subset_size.py` and `font-subset-size.json`: what a second font file for line-drawing
  characters would weigh. `make_mock_font.py` wrote the 3 KB cut of JetBrains' font that page 2
  draws its box-line look in.
- `screen-measurements.json`: columns and rows of terminal output on the live site at sixteen
  window sizes, read in Chrome. It has no script: the reading was done in the browser.
- `shot-seams.png`: block characters, lit cells and box lines at three times scale, the picture
  behind "block characters leave gaps". Its third panel is lit cells with a strip of the screen
  between rows, and its fourth is the way of drawing them that leaves none.
- `solver_limits.py` and `solver-limits.json`: how often the well-filling search passes a limit
  of steps, and how often it can finish a board in play. `well_filling.py` and
  `well-filling.json`: whether pieces in a random order can fill a well, and how many steps the
  search that chooses its pieces takes. `check_solver.py` holds that search to five known
  answers, and both scripts run it before they measure.
- `maze_measures.py` and `maze-measures.json`: how much of the walker's search is backing up,
  over 400 mazes, and where the page's maze sits among them. `check_maze.py` holds the maze and
  its searches to five known answers first. One of them is a digest of every step of every
  search, which the searches gave when the pages were drawn: the pages alone would not show a
  change in the order a tile's neighbours are taken.
- `shade_contrast.py` and `shade-contrast.json`: how far apart the four shades are in each
  theme, read from the site's stylesheet.
- `stage_commit.py`: the script that wrote this folder, with the list of what it copies and the
  checks it makes before it writes.

## What is not here

- The text of Loeb & Loeb's summary of Tetris Holding v. Xio Interactive, which is theirs. The
  spec links it, and `pages/minigames-page-3.html` holds the lines page 3 quoted.
- `jbm-official.ttf`, JetBrains' own font file, which `font_subset_size.py` and
  `make_mock_font.py` read, and the 3 KB cut `make_mock_font.py` wrote from it. The pages carry
  the site's font, and page 2 that cut, inside their own markup, so the mockups draw as he saw
  them. The font's licence is `projects/resume/app/fonts/jetbrains-mono/OFL.txt`.
- The two files of the decision-page kit that every page loads from `/files/`.
- The drafts of the build tickets and the reports of the review, which are in folders git
  ignores.

## The pages move

Pages 1, 3 and 4 start moving when they load. Page 1's cursor blinks, and the solve on page 3 and
the real-time run on page 4 play again and again. None has a pause or looks for reduced motion,
and the chamber you can play on page 4 has no name for a screen reader. They are the record of
what he saw, so they are left that way. The games themselves give way to the plain flow under
reduced motion (the spec's decision 8).

## To open a page again

1. Start the companion with a scratch folder as `--project-dir` (the brainstorming skill's
   `scripts/start-server.sh`). It prints a `screen_dir` and a keyed address.
2. Copy `decision-page-kit.js` and `decision-page-kit.css` from the decision-page skill's
   `assets/` into `screen_dir`.
3. Copy one `pages/minigames-page-<n>.html` into `screen_dir` last. The newest file there is the
   page the address shows.

## To draw a page again from its script

The scripts name no folder of any machine. They find the site's files from the checkout they sit
in and take the rest from the environment:

    MINIGAMES_OUT=<a folder> python3 build_page<n>.py

writes the page into that folder. With `--publish`, and `MINIGAMES_SCREEN_DIR` set to the
companion's `screen_dir`, it writes the page there too. Page 6 also wants
`MINIGAMES_STATE_DIR`, the `state` folder beside `screen_dir`, and will not replace a page he has
already touched.

- Page 2 alone needs the font cut. Set `MINIGAMES_FONT_CUT` to it, or put
  `jbm-lines-blocks.woff2` beside the scripts. `make_mock_font.py` writes one from JetBrains'
  file, named by `JETBRAINS_MONO_TTF`. A cut made again differs from the one inside the saved
  page by the time the font file carries, so page 2 drawn from it differs by those bytes.
- Page 6 needs the `markdown` package and is drawn from `spec-as-shown-on-page-6.md`. It checks
  that the text's Status says draft, so it does not draw from the spec as it is now.

To check that all six still come out as saved, with no font file to fetch, since the check reads
the cut back out of the saved page 2:

    uv run --with markdown==3.11.4 python3 check_pages.py

It ends with `6 of 6 pages are byte for byte the saved ones`.

## To take a measurement again

    python3 solver_limits.py
    python3 well_filling.py
    python3 maze_measures.py
    python3 shade_contrast.py
    uv run --with fonttools==4.69.1 --with brotli python3 font_coverage.py

`well_filling.py` takes a few minutes and the others under one. `font_subset_size.py` and
`make_mock_font.py` also need JetBrains' file, and the sizes `font_subset_size.py` gives move by
a few bytes from run to run, for the same reason a new cut differs. Every other measurement
comes out the same each time. The packages are the versions these ran with,
`markdown` 3.11.4 and `fonttools` 4.69.1, on Python 3.12 and 3.14. No manifest lists them,
because nothing in the site uses them.
"""


def status_of(spec_text: str) -> str:
    """The words of the spec's Status line.

    Raises:
        CheckFailed: The spec has no Status line, or it does not open with his approval.
    """
    status_line = STATUS_LINE.search(spec_text)
    if status_line is None:
        raise CheckFailed("the spec has no Status line")
    status = status_line.group(1)
    require(status.startswith("approved by Zack"), f"the spec's Status does not open with his approval: {status}")
    return status


def names_to_stage() -> list[str]:
    """Every file copied from the research folder, by its path in the pages folder."""
    return RECORDS + PAGE_FILES + GENERATORS + PAGE_TEXT + MEASUREMENTS


def after_approval_diff(spec_text: str) -> str:
    """A unified diff from the spec as page 6 showed it to the spec as it is now.

    Raises:
        CheckFailed: The diff does not show a decision that was added after the approval.
    """
    lines = difflib.unified_diff(
        (RESEARCH / SPEC_AS_SHOWN).read_text(encoding="utf-8").splitlines(keepends=True),
        spec_text.splitlines(keepends=True),
        fromfile=f"{PAGES_IN_REPO}/{SPEC_AS_SHOWN} (the text he approved on page 6)",
        tofile=SPEC_IN_REPO,
    )
    diff = "".join(lines)
    for heading in DECISIONS_ADDED_AFTER_APPROVAL:
        require(f"+{heading}" in diff, f"the diff does not show `{heading}` being added")
    return diff


def build_in(folder: Path, spec_text: str) -> None:
    """Write the whole pages folder into an empty folder: the copies, the README and the diff.

    Raises:
        CheckFailed: A file to copy is missing from the research folder.
    """
    missing = [name for name in names_to_stage() if not (RESEARCH / name).is_file()]
    require(not missing, f"missing from the research folder: {missing}")
    for name in names_to_stage():
        target = folder / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(RESEARCH / name, target)
    (folder / README_NAME).write_text(README, encoding="utf-8")
    (folder / AFTER_APPROVAL_DIFF).write_text(after_approval_diff(spec_text), encoding="utf-8")


def files_in(folder: Path) -> list[str]:
    """Every file under a folder, by its path from that folder, sorted."""
    return sorted(path.relative_to(folder).as_posix() for path in folder.rglob("*") if path.is_file())


def evidence_names(text: str) -> set[str]:
    """The files of the pages folder a document names, with `<n>` written out for each page."""
    names = set()
    for name in EVIDENCE_NAME.findall(text):
        names.update(name.replace("<n>", str(number)) for number in PAGE_NUMBERS)
    return names - FILES_OF_OTHER_TOOLS


def bases_for(path: str) -> list[str]:
    """The folders a named path is tried from."""
    if path.startswith(AMBIGUOUS_FROM_THE_TERMINAL_FOLDER):
        return PATH_BASES
    return PATH_BASES + [TERMINAL_FOLDER]


def paths_not_in_the_repository(text: str) -> list[str]:
    """The repository paths a document names that lead to no file.

    Each is tried from every folder the documents name paths from, in the checkout and in what this
    script stages, since the spec and the pages folder are in no checkout until they are committed.
    """
    root = folders.repository_root()
    cited = {
        path
        for path in REPOSITORY_PATH.findall(text)
        if not path.startswith(NOT_REPOSITORY_PATHS) and path not in PATHS_OF_OTHER_TOOLS
    }
    return sorted(path for path in cited if not (COMMIT / path).is_file() and not any((root / base / path).is_file() for base in bases_for(path)))


def check_staged(folder: Path, spec_text: str) -> None:
    """Hold the folder about to be staged, and the spec, to what the pull request's first gate and its readers need.

    Raises:
        CheckFailed: A file is unaccounted for, a document names a file that is not there, or a staged
            file holds a payload pattern, a dash where none may be, or the name of a machine or tool.
    """
    staged = files_in(folder)
    research_files = [
        name
        for name in files_in(RESEARCH)
        if not name.startswith("commit/") and "__pycache__" not in name and not name.startswith("pages/decision-page-kit.")
    ]
    unaccounted = [name for name in research_files if name not in staged and name not in LEFT_OUT]
    require(not unaccounted, f"neither staged nor listed as left out: {unaccounted}")

    documents = {
        SPEC_IN_REPO: spec_text,
        README_NAME: README,
        "decisions.md": (folder / "decisions.md").read_text(encoding="utf-8"),
    }
    for document, text in documents.items():
        missing = sorted(name for name in evidence_names(text) if name not in staged)
        require(not missing, f"{document} names files the pages folder lacks: {missing}")
        require(not re.search(DASHES, text), f"{document} holds an em dash or an en dash")
        lost = paths_not_in_the_repository(text)
        require(not lost, f"{document} names paths that lead to no file in the repository: {lost}")
    require(f"`{PAGES_IN_REPO}/`" in spec_text, "the spec does not name the pages folder")

    contents = {SPEC_IN_REPO: spec_text}
    contents.update({name: (folder / name).read_bytes().decode("utf-8", errors="replace") for name in staged})
    flagged = [
        (name, pattern)
        for name, content in contents.items()
        for pattern in PAYLOAD_PATTERNS + MACHINE_NAME_PATTERNS
        if re.search(pattern, content)
    ]
    require(not flagged, f"a payload pattern, or the name of a machine or tool, is in: {flagged}")


def main() -> None:
    """Build the pages folder beside the staged one, check it, and only then put it in place."""
    spec_text = SPEC.read_text(encoding="utf-8")
    status = status_of(spec_text)
    if BEING_STAGED.exists():
        shutil.rmtree(BEING_STAGED)
    BEING_STAGED.mkdir(parents=True)
    try:
        build_in(BEING_STAGED, spec_text)
        check_staged(BEING_STAGED, spec_text)
    except (CheckFailed, OSError):
        shutil.rmtree(BEING_STAGED)
        raise
    if PAGES.exists():
        shutil.rmtree(PAGES)
    BEING_STAGED.rename(PAGES)

    staged = files_in(PAGES)
    total = sum((PAGES / name).stat().st_size for name in staged)
    print(f"spec: {SPEC_IN_REPO} ({len(spec_text.splitlines())} lines), status: {status}")
    print(f"pages folder: {len(staged)} files, {total:,} bytes ({total / 1_000_000:.2f} MB)")
    for name in staged:
        print(f"  {(PAGES / name).stat().st_size:>9,}  {name}")


if __name__ == "__main__":
    main()
