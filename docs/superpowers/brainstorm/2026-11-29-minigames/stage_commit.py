"""Stages what the minigames spec's pull request commits: the spec is already in commit/, this adds the pages folder.

It ran from the author's research folder, which git ignores, and builds
docs/superpowers/brainstorm/2026-11-29-minigames/ from it. This committed copy is the record of what
it did: here there is no `commit/`, and it stops at its first read. It builds the folder beside the
staged one, checks it there, and only then swaps it in, so a run that fails, for any reason, leaves
what was staged before as it was. Run it again after any edit to the spec, the log or a script: the
later copy into a worktree is then a plain `cp -R commit/docs <worktree>/`.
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
SET_ASIDE = PAGES.with_name(f"{PAGES.name}.set-aside")
# The spec as page 6 showed it, which is the text he approved: what the diff of later changes is taken against.
SPEC_AS_SHOWN = folders.SPEC_AS_SHOWN
AFTER_APPROVAL_DIFF = "spec-after-approval.diff"
README_NAME = "README.md"
DECISIONS_NAME = "decisions.md"
DECISIONS_ADDED_AFTER_APPROVAL = (
    "### 12. After approval",
    "### 13. After approval",
    "### 14. After the merge",
    "### 15. After the answers",
)

# His answers on the forms put to him in chat and not on a page: two on the evening of 2026-11-30, one the next morning.
FORM_ANSWERS = ["closing-form-1-answers.json", "closing-form-2-answers.json", "closing-form-3-answers.json"]
RECORDS = [DECISIONS_NAME, README_NAME, SPEC_AS_SHOWN] + [f"page-{number}-answers.json" for number in folders.PAGE_NUMBERS]
RECORDS += FORM_ANSWERS
PAGE_FILES = [f"pages/{folders.page_name(number)}" for number in folders.PAGE_NUMBERS]
GENERATORS = [f"build_page{number}.py" for number in folders.PAGE_NUMBERS] + [
    "check_pages.py", "evidence_checks.py", "falling_pieces.py", "folders.py", "maze_drawing.py", "page_parts.py",
    "perfect_maze.py", "stage_commit.py", "well_drawing.py",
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
# Git's own file for the folder: the repository does not ignore Python's byte-code cache, which running a script leaves.
FOLDER_SETTINGS = [".gitignore"]
# The drafts of what git and the pull request publish: the commit message, the pull request's body and the squash
# commit's message. Each is left out of the folder, and scanned like a staged file when it exists.
GIT_DRAFTS = ["commit-message.txt", "pr-body.md", "squash-message.txt"]
# Left in the research folder on purpose: another publisher's article, a font file, working notes, and the git drafts.
LEFT_OUT = ["loeb-tetris-v-xio-summary.md", "jbm-lines-blocks.woff2", "STATE.md", "solver-limits.out", "spec-before-decision-12.md"]
LEFT_OUT += GIT_DRAFTS

# The payload scan's own patterns (.github/scripts/scan-for-payload.sh), so a staged file cannot fail the first gate.
PAYLOAD_PATTERNS = [r" {200,}", r"_\$jsoToArr", r"_\$_def", r"global\.o *=", r"23\.27\.20\.187"]
# Names of the machine and the tools this was made with, which no committed file may hold. Each is written so
# that the pattern does not match its own text in this file.
MACHINE_NAME_PATTERNS = [
    r"(?i)/(?:user[s]|hom[e])/[^/\s`\"']+",  # a macOS or Linux home, of any user, in any case
    r"(?i)\b[a-z]:[\\/]+user[s][\\/]",  # a Windows home
    r"(?:~|\$HOM[E])/[.]",  # a hidden folder in a home: a tool's
    r"/var/folder[s]/|/private/va[r]/",  # macOS's per-user temporary folders
    r"(?i)[.]herme[s]|[.]superpower[s]|[.]claud[e]/",  # the agent's, the companion's and the tools' folders
    r"minigames-companio[n]",
    r"\b\d{1,7}-\d{10}\b",  # a companion session folder: a pid, then the epoch in seconds
    r"(?i)\blocalhos[t]\b|\b127[.]0[.]0[.]1\b|[?&]ke[y]=",  # a local address, or a key in one
    r"\b[\w-]+[.]loca[l]\b",  # a machine's network name
]
DASHES = "[\u2013\u2014]"
STATUS_LINE = re.compile(r"^\*\*Status: (.+?)\*\*$", re.MULTILINE)
# No check refuses a spec that says "awaiting", "not yet put to him" or "has not seen", as the first staging
# did: since decision 13 the spec says on purpose what is not yet put to him. Its Status line is checked instead.
# A file of this folder named in backticks: a bare name, or one under pages/. `<n>` stands for each page number.
EVIDENCE_NAME = re.compile(r"`((?:pages/)?[\w<>.-]+\.(?:py|json|png|html|diff|css)|spec-[\w-]+\.md|decisions\.md)`")
# A file of the repository named in backticks by a path with a folder in it.
REPOSITORY_PATH = re.compile(r"`([\w./-]+/[\w./-]+\.(?:tsx?|md|css|sh|yml|json|txt|py|html|diff|png))`")
# Where a path in the spec may start from: the documents name the site's files from these folders.
PATH_BASES = ["", "projects/resume", "projects/resume/app"]
# The terminal's own folder, which the documents name its engine and shell from. It has a `components/`
# of its own, and a reader takes `components/...` as the site's, so such a path is never tried from here.
TERMINAL_FOLDER = "projects/resume/components/Terminal"
AMBIGUOUS_FROM_THE_TERMINAL_FOLDER = "components/"
NOT_REPOSITORY_PATHS = ("pages/", "out/", "/")
# Paths and files the documents name that belong to another tool, so they are neither in a checkout of this
# repository nor in the pages folder: the companion's server script, a check of the project-manager skill,
# and the decision-page skill's stylesheet.
PATHS_OF_OTHER_TOOLS = {"scripts/start-server.sh"}
FILES_OF_OTHER_TOOLS = {"check_waits.py", "decision-page-kit.css"}
# Files of the site the documents name by a bare name, each with its path, which must lead to a file.
SITE_FILES_BY_NAME = {"terminal.css": f"{TERMINAL_FOLDER}/terminal.css"}
# Names each document must be found to cite, so a pattern that stops matching fails here and does not pass in silence.
SPEC_NAMES_FLOOR = {
    "solver-limits.json", "well-filling.json", "maze-measures.json", "check_solver.py", "check_maze.py", AFTER_APPROVAL_DIFF,
}  # fmt: skip
README_NAMES_FLOOR = SPEC_NAMES_FLOOR | {"check_pages.py", "maze_style.css"}
DECISIONS_NAMES_FLOOR = {"check_solver.py", "solver_limits.py", "well-filling.json", AFTER_APPROVAL_DIFF}
SPEC_PATHS_FLOOR = {"components/Terminal/components/Prompt.tsx"}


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
    return RECORDS + PAGE_FILES + GENERATORS + PAGE_TEXT + MEASUREMENTS + FOLDER_SETTINGS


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
    """Write the whole pages folder into an empty folder: the copies and the diff.

    Raises:
        CheckFailed: A file to copy is missing from the research folder.
    """
    missing = [name for name in names_to_stage() if not (RESEARCH / name).is_file()]
    require(not missing, f"missing from the research folder: {missing}")
    for name in names_to_stage():
        target = folder / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(RESEARCH / name, target)
    (folder / AFTER_APPROVAL_DIFF).write_text(after_approval_diff(spec_text), encoding="utf-8")


def files_in(folder: Path) -> list[str]:
    """Every file under a folder, by its path from that folder, sorted."""
    return sorted(path.relative_to(folder).as_posix() for path in folder.rglob("*") if path.is_file())


def evidence_names(text: str) -> set[str]:
    """The files of the pages folder a document names, with `<n>` written out for each page."""
    names = set()
    for name in EVIDENCE_NAME.findall(text):
        names.update(name.replace("<n>", str(number)) for number in folders.PAGE_NUMBERS)
    return names - FILES_OF_OTHER_TOOLS - set(SITE_FILES_BY_NAME)


def bases_for(path: str) -> list[str]:
    """The folders a named path is tried from."""
    if path.startswith(AMBIGUOUS_FROM_THE_TERMINAL_FOLDER):
        return PATH_BASES
    return PATH_BASES + [TERMINAL_FOLDER]


def is_staged_or_committed(path: str, folder: Path) -> bool:
    """Whether a path is in what this run stages: the pages folder being built, or the spec already in commit/.

    A path into the pages folder is looked for in the folder being built, never in what an earlier run staged.
    """
    pages_prefix = f"{PAGES_IN_REPO}/"
    if path.startswith(pages_prefix):
        return (folder / path.removeprefix(pages_prefix)).is_file()
    return (COMMIT / path).is_file()


def cited_paths(text: str) -> set[str]:
    """The repository paths a document names, leaving out the pages' own and other tools' paths."""
    return {
        path
        for path in REPOSITORY_PATH.findall(text)
        if not path.startswith(NOT_REPOSITORY_PATHS) and path not in PATHS_OF_OTHER_TOOLS
    }


def paths_not_in_the_repository(text: str, folder: Path) -> list[str]:
    """The repository paths a document names that lead to no file.

    Each is tried from every folder the documents name paths from, in the checkout and in what this
    run stages, since the spec and the pages folder are in no checkout until they are committed.
    """
    root = folders.repository_root()
    return sorted(
        path
        for path in cited_paths(text)
        if not is_staged_or_committed(path, folder) and not any((root / base / path).is_file() for base in bases_for(path))
    )


def check_documents(folder: Path, spec_text: str, staged: list[str]) -> None:
    """Hold the spec, the README and the log to the files the folder holds and the paths the repository holds.

    Raises:
        CheckFailed: A document names a file or path that is not there, is not found to name its floor of
            files, or holds a dash where none may be.
    """
    documents = {
        SPEC_IN_REPO: (spec_text, SPEC_NAMES_FLOOR),
        README_NAME: ((folder / README_NAME).read_text(encoding="utf-8"), README_NAMES_FLOOR),
        DECISIONS_NAME: ((folder / DECISIONS_NAME).read_text(encoding="utf-8"), DECISIONS_NAMES_FLOOR),
    }
    for document, (text, floor) in documents.items():
        found = evidence_names(text)
        require(floor <= found, f"{document} is not found to name {sorted(floor - found)}: has the pattern stopped matching?")
        missing = sorted(name for name in found if name not in staged)
        require(not missing, f"{document} names files the pages folder lacks: {missing}")
        require(not re.search(DASHES, text), f"{document} holds an em dash or an en dash")
        lost = paths_not_in_the_repository(text, folder)
        require(not lost, f"{document} names paths that lead to no file in the repository: {lost}")
    spec_paths = cited_paths(spec_text)
    require(SPEC_PATHS_FLOOR <= spec_paths, f"the spec is not found to name {sorted(SPEC_PATHS_FLOOR - spec_paths)}")
    root = folders.repository_root()
    lost_site_files = sorted(path for path in SITE_FILES_BY_NAME.values() if not (root / path).is_file())
    require(not lost_site_files, f"the site files the documents name by a bare name are not in the repository: {lost_site_files}")
    require(f"`{PAGES_IN_REPO}/`" in spec_text, "the spec does not name the pages folder")
    require(f"`{SPEC_IN_REPO}`" in documents[README_NAME][0], "the README does not name the spec")


def git_drafts() -> dict[str, str]:
    """The drafts of what git and the pull request publish, by name, each that exists."""
    return {name: (RESEARCH / name).read_text(encoding="utf-8") for name in GIT_DRAFTS if (RESEARCH / name).is_file()}


def check_staged(folder: Path, spec_text: str) -> None:
    """Hold the folder about to be staged, the spec and the git drafts to what the first gate and the readers need.

    Raises:
        CheckFailed: A file is unaccounted for, a document names a file that is not there, or a staged
            file, the spec or a git draft holds a payload pattern, a dash where none may be, or the name of a
            machine or tool.
    """
    staged = files_in(folder)
    research_files = [
        name
        for name in files_in(RESEARCH)
        if not name.startswith("commit/") and "__pycache__" not in name and not name.startswith("pages/decision-page-kit.")
    ]
    unaccounted = [name for name in research_files if name not in staged and name not in LEFT_OUT]
    require(not unaccounted, f"neither staged nor listed as left out: {unaccounted}")

    check_documents(folder, spec_text, staged)
    drafts = git_drafts()
    for name, text in drafts.items():
        require(not re.search(DASHES, text), f"{name} holds an em dash or an en dash")

    contents = {SPEC_IN_REPO: spec_text, **drafts}
    contents.update({name: (folder / name).read_bytes().decode("utf-8", errors="replace") for name in staged})
    flagged = [
        (name, pattern)
        for name, content in contents.items()
        for pattern in PAYLOAD_PATTERNS + MACHINE_NAME_PATTERNS
        if re.search(pattern, content)
    ]
    require(not flagged, f"a payload pattern, or the name of a machine or tool, is in: {flagged}")


def put_in_place(built: Path) -> None:
    """Swap the built folder in for the staged one: the old one moved aside, the new one renamed in, then the old deleted.

    Should the rename fail, the old folder is moved back, so a failure never leaves nothing staged.
    """
    if SET_ASIDE.exists():
        shutil.rmtree(SET_ASIDE)
    if PAGES.exists():
        PAGES.rename(SET_ASIDE)
    try:
        built.rename(PAGES)
    except OSError:
        if SET_ASIDE.exists():
            SET_ASIDE.rename(PAGES)
        raise
    if SET_ASIDE.exists():
        shutil.rmtree(SET_ASIDE)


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
        put_in_place(BEING_STAGED)
    finally:
        if BEING_STAGED.exists():
            shutil.rmtree(BEING_STAGED)

    staged = files_in(PAGES)
    total = sum((PAGES / name).stat().st_size for name in staged)
    print(f"spec: {SPEC_IN_REPO} ({len(spec_text.splitlines())} lines), status: {status}")
    print(f"pages folder: {len(staged)} files, {total:,} bytes ({total / 1_000_000:.2f} MB)")
    for name in staged:
        print(f"  {(PAGES / name).stat().st_size:>9,}  {name}")


if __name__ == "__main__":
    main()
