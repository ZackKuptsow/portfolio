"""Stages what the minigames spec's pull request commits: the spec is already in commit/, this adds the pages folder.

It writes commit/docs/superpowers/brainstorm/2026-11-29-minigames/ from this research folder, which git ignores,
and checks that the spec is the approved one and cites nothing the folder lacks. Run it again after any edit to
the spec or the log: the later copy into a worktree is then a plain `cp -R commit/docs <worktree>/`.
"""

import difflib
import re
import shutil
from pathlib import Path

RESEARCH = Path(__file__).resolve().parent
COMMIT = RESEARCH / "commit"
SPEC_IN_REPO = "docs/superpowers/specs/2026-11-29-minigames-design.md"
PAGES_IN_REPO = "docs/superpowers/brainstorm/2026-11-29-minigames"
SPEC = COMMIT / SPEC_IN_REPO
PAGES = COMMIT / PAGES_IN_REPO
PAGE_COUNT = 6
# The spec with its approval recorded and nothing later: what decision 12 and its lines are a diff against.
BEFORE_DECISION_12 = RESEARCH / "spec-before-decision-12.md"
AFTER_APPROVAL_DIFF = "spec-after-approval.diff"

RECORDS = ["decisions.md"] + [f"page-{number}-answers.json" for number in range(1, PAGE_COUNT + 1)]
PAGE_FILES = [f"pages/minigames-page-{number}.html" for number in range(1, PAGE_COUNT + 1)]
GENERATORS = [f"build_page{number}.py" for number in range(1, PAGE_COUNT + 1)] + ["falling_pieces.py", "stage_commit.py"]
MEASUREMENTS = [
    "font_coverage.py", "font-coverage.json", "font_subset_size.py", "font-subset-size.json", "make_mock_font.py",
    "screen-measurements.json", "shot-seams.png", "solver_limits.py", "solver-limits.json", "shade_contrast.py",
    "shade-contrast.json",
]  # fmt: skip
# Left in the research folder on purpose: another publisher's article, a font file, working notes, and the git drafts.
LEFT_OUT = [
    "loeb-tetris-v-xio-summary.md", "jbm-lines-blocks.woff2", "STATE.md", "solver-limits.out", "commit-message.txt",
    "pr-body.md", "spec-before-decision-12.md",
]  # fmt: skip

# The payload scan's own patterns (.github/scripts/scan-for-payload.sh), so a staged file cannot fail the first gate.
PAYLOAD_PATTERNS = [r" {200,}", r"_\$jsoToArr", r"_\$_def", r"global\.o *=", r"23\.27\.20\.187"]

README = """# Minigames design: the pages behind the spec

The record behind `{spec}` (issue #32): what Zack was asked, what he answered, and how each
mockup and measurement was made. The spec is the design. This folder is its evidence.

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

## What each file is

- `pages/minigames-page-<n>.html`: the page as he saw it. Each is an HTML fragment for the
  brainstorming companion of the superpowers plugin, not a page that stands alone: opened from
  the folder it has no frame, no theme and no Submit.
- `page-<n>-answers.json`: the Submit event of that page. `selectedChoices` is what he ticked,
  `otherText` and `note` are what he typed, `matchesRecommendation` says whether the tick was the
  recommended row.
- `build_page<n>.py`: the script that drew page n. Pages 3, 4 and 6 import the earlier ones,
  so the same maze, well and chamber are drawn on every page. `falling_pieces.py` holds the
  pieces and the search that fills a well.
- `font_coverage.py`, `font_subset_size.py`, `make_mock_font.py` with `font-coverage.json` and
  `font-subset-size.json`: which characters the site's font has, and what a second font file
  for line-drawing characters would weigh.
- `screen-measurements.json`: columns and rows of terminal output on the live site at sixteen
  window sizes, read in Chrome.
- `shot-seams.png`: block characters against lit cells at three times scale, the picture
  behind "block characters leave gaps".
- `solver_limits.py` and `solver-limits.json`: how often the well-filling search passes a limit
  of steps, and how often it can finish a board someone was playing.
- `shade_contrast.py` and `shade-contrast.json`: how far apart the four shades are in each
  theme, read from the site's stylesheet.
- `spec-after-approval.diff`: every line of the spec that changed after Zack approved it on
  page 6, which is its decision 12 and the lines that cite it. They came from drafting the
  build tickets against the code.
- `stage_commit.py`: the script that wrote this folder, with the list of what it copies.

## What is not here

- The text of Loeb & Loeb's summary of Tetris Holding v. Xio Interactive, which is theirs. The
  spec links it, and `decisions.md` quotes the lines page 3 showed.
- `jbm-official.ttf`, JetBrains' own font file, which `font_subset_size.py` and
  `make_mock_font.py` read, and the 3 KB cut they wrote. The pages carry the site's font, and
  page 2 that cut, inside their own markup, so the mockups draw as he saw them. The font's
  licence is `projects/resume/app/fonts/jetbrains-mono/OFL.txt`.
- The two files of the decision-page kit that every page loads from `/files/`.

## To open a page again

The scripts and pages carry the paths of the machine they ran on: a scratch folder for the
companion, and this repository under the author's home. Change those constants first.

1. Start the companion with a scratch folder as `--project-dir` (the brainstorming skill's
   `scripts/start-server.sh`). It prints a `screen_dir` and a keyed address.
2. Copy `decision-page-kit.js` and `decision-page-kit.css` from the decision-page skill's
   `assets/` into `screen_dir`.
3. Copy one `pages/minigames-page-<n>.html` into `screen_dir` last. The newest file there is the
   page the address shows.

To draw a page again from its script, run `python3 build_page<n>.py` from a folder that holds
all the scripts. Page 6 also needs the `markdown` package and reads the spec.
"""


def copy(name: str) -> None:
    source = RESEARCH / name
    assert source.is_file(), f"{name} is missing from the research folder"
    target = PAGES / name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)


spec_text = SPEC.read_text(encoding="utf-8")
status_line = re.search(r"^\*\*Status: (.+?)\*\*$", spec_text, re.MULTILINE)
assert status_line, "the spec has no Status line"
status = status_line.group(1)
assert status.startswith("approved by Zack"), status
for stale in ("awaiting", "not yet put to him", "has not seen"):
    assert stale not in spec_text, f"the spec still says {stale!r}"
assert ".claude/pm" not in spec_text and "research folder" not in spec_text, "the spec cites the ignored folder"
assert f"`{PAGES_IN_REPO}/`" in spec_text

if PAGES.exists():
    shutil.rmtree(PAGES)
for name in RECORDS + PAGE_FILES + GENERATORS + MEASUREMENTS:
    copy(name)
(PAGES / "README.md").write_text(README.format(spec=SPEC_IN_REPO), encoding="utf-8")
after_approval = "".join(
    difflib.unified_diff(
        BEFORE_DECISION_12.read_text(encoding="utf-8").splitlines(keepends=True),
        spec_text.splitlines(keepends=True),
        fromfile="the spec as approved on page 6, with the approval recorded",
        tofile=SPEC_IN_REPO,
    )
)
assert "### 12. After approval" in after_approval, "the diff should show decision 12 being added"
(PAGES / AFTER_APPROVAL_DIFF).write_text(after_approval, encoding="utf-8")

staged = sorted(path.relative_to(PAGES).as_posix() for path in PAGES.rglob("*") if path.is_file())
unsorted = sorted(
    path.relative_to(RESEARCH).as_posix()
    for path in RESEARCH.rglob("*")
    if path.is_file() and COMMIT not in path.parents and "__pycache__" not in path.parts
)
unaccounted = [name for name in unsorted if name not in staged and name not in LEFT_OUT and not name.startswith("pages/decision-page-kit.")]
assert AFTER_APPROVAL_DIFF in staged
assert not unaccounted, f"neither staged nor listed as left out: {unaccounted}"

cited = set(re.findall(r"`((?:pages/)?[\w.-]+\.(?:py|json|png|html))`", spec_text))
missing = sorted(name for name in cited if name not in staged)
assert not missing, f"the spec cites files the pages folder lacks: {missing}"
readme_cited = set(re.findall(r"`((?:pages/)?[\w-]+\.(?:py|json|png|diff))`", README))
assert all(name in staged for name in readme_cited), sorted(name for name in readme_cited if name not in staged)

flagged = []
for path in [SPEC] + [PAGES / name for name in staged]:
    content = path.read_bytes().decode("utf-8", errors="replace")
    flagged += [(path.name, pattern) for pattern in PAYLOAD_PATTERNS if re.search(pattern, content)]
assert not flagged, f"the payload scan would stop on: {flagged}"
for path in [SPEC, PAGES / "README.md", PAGES / "decisions.md"]:
    assert not re.search("[\u2013\u2014]", path.read_text(encoding="utf-8")), f"{path.name} holds an em or en dash"

total = sum((PAGES / name).stat().st_size for name in staged)
print(f"spec: {SPEC_IN_REPO} ({len(spec_text.splitlines())} lines), status: {status}")
print(f"pages folder: {len(staged)} files, {total:,} bytes ({total / 1_000_000:.2f} MB)")
print("cited by the spec and present:", sorted(cited))
for name in staged:
    print(f"  {(PAGES / name).stat().st_size:>9,}  {name}")
