"""Draws every page again in a scratch folder and compares each with the page saved in `pages/`, byte for byte.

The saved pages are the record of what Zack was shown, so a change to a script is safe only while
every page still comes out the same. Run it from this folder, or give its path from any other:

    uv run --with markdown==3.11.4 python3 check_pages.py

Every builder is run with no argument, so none publishes, and with MINIGAMES_OUT set to the scratch
folder. Page 6 needs the `markdown` package, and is drawn from `spec-as-shown-on-page-6.md`, the
text it showed. Page 2 draws its box-line look in a small cut of JetBrains' font that is not kept
as a file, so the check reads that cut back out of the saved page 2 and names it in
MINIGAMES_FONT_CUT. Page 7 needs only MINIGAMES_OUT.
"""

import base64
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import folders
from evidence_checks import CheckFailed, require

SAVED_PAGES = folders.HERE / "pages"
# The page that carries the font cut, in its second @font-face.
FONT_CUT_PAGE = 2
# Page 2's second @font-face: the cut that holds the box-line characters, with the range it covers.
FONT_CUT_IN_PAGE = re.compile(r"url\(data:font/woff2;base64,([A-Za-z0-9+/=]+)\) format\('woff2'\); font-weight: 100 800; unicode-range")
VARIABLES_THE_CHECK_SETS = (folders.OUTPUT_VARIABLE, folders.FONT_CUT_VARIABLE, folders.SPEC_VARIABLE)
SAME = "same"


def font_cut_from_saved_page(scratch: Path) -> Path:
    """Write the font cut that the saved page 2 carries into the scratch folder, and return where.

    Raises:
        CheckFailed: The saved page 2 does not carry exactly one cut.
    """
    saved = (SAVED_PAGES / folders.page_name(FONT_CUT_PAGE)).read_text(encoding="utf-8")
    found = FONT_CUT_IN_PAGE.findall(saved)
    require(len(found) == 1, f"the saved page 2 carries {len(found)} font cuts where the check reads one")
    cut = scratch / folders.FONT_CUT
    cut.write_bytes(base64.b64decode(found[0]))
    return cut


def first_difference(drawn: bytes, saved: bytes) -> int:
    """The index of the first byte at which two pages differ, or the shorter one's length."""
    shorter = min(len(drawn), len(saved))
    return next((at for at in range(shorter) if drawn[at] != saved[at]), shorter)


def compare_page(number: int, scratch: Path, environment: dict[str, str]) -> str:
    """Draw one page into the scratch folder and say how it compares with the saved one.

    Returns:
        `same`, or a sentence saying why not: the script failed, wrote no page, or wrote another page.
    """
    script = f"build_page{number}.py"
    run = subprocess.run([sys.executable, script], cwd=folders.HERE, env=environment, capture_output=True, text=True, check=False)
    if run.returncode != 0:
        last_line = (run.stderr.strip().splitlines() or ["no error text"])[-1]
        return f"{script} exited {run.returncode}: {last_line}"
    drawn_path = scratch / folders.page_name(number)
    if not drawn_path.is_file():
        return f"{script} exited 0 and wrote no {folders.page_name(number)}"
    drawn, saved = drawn_path.read_bytes(), (SAVED_PAGES / folders.page_name(number)).read_bytes()
    if drawn != saved:
        return f"differs from the saved page at byte {first_difference(drawn, saved)} ({len(drawn)} bytes drawn, {len(saved)} saved)"
    return SAME


def compare_pages() -> dict[int, str]:
    """Draw every page in a scratch folder of its own, and return each page's outcome by number."""
    with tempfile.TemporaryDirectory(prefix="minigames-pages-") as scratch_name:
        scratch = Path(scratch_name)
        environment = {name: value for name, value in os.environ.items() if name not in VARIABLES_THE_CHECK_SETS}
        environment[folders.OUTPUT_VARIABLE] = str(scratch)
        environment[folders.FONT_CUT_VARIABLE] = str(font_cut_from_saved_page(scratch))
        return {number: compare_page(number, scratch, environment) for number in folders.PAGE_NUMBERS}


def main() -> int:
    """Print each page's outcome and the count that match. Returns the exit status: 0 only when every page matches."""
    try:
        outcomes = compare_pages()
    except (CheckFailed, folders.FolderNotFound, OSError) as error:
        print(f"pages not compared: {error}")
        return 2
    for number, outcome in outcomes.items():
        print(f"page {number}: {outcome}")
    matching = sum(1 for outcome in outcomes.values() if outcome == SAME)
    print(f"{matching} of {len(outcomes)} pages are byte for byte the saved ones")
    return 0 if matching == len(outcomes) else 1


if __name__ == "__main__":
    sys.exit(main())
