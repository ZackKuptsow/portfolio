"""Where the scripts of this folder read and write, so that none of them names a machine.

A folder that belongs to one machine comes from the environment. A file of the site is found from
the repository these scripts sit in, wherever that is checked out.
"""

import os
from pathlib import Path

from evidence_checks import require

HERE = Path(__file__).resolve().parent
"""The folder that holds these scripts, their measurements and the saved pages."""

OUTPUT_VARIABLE = "MINIGAMES_OUT"
SCREEN_VARIABLE = "MINIGAMES_SCREEN_DIR"
STATE_VARIABLE = "MINIGAMES_STATE_DIR"
SPEC_VARIABLE = "MINIGAMES_SPEC"
FONT_CUT_VARIABLE = "MINIGAMES_FONT_CUT"
OFFICIAL_FONT_VARIABLE = "JETBRAINS_MONO_TTF"

PUBLISH_FLAG = "--publish"
"""The one argument a builder takes: also write the page into the companion's folder, where the browser shows it."""

SITE_MARKER = "projects/resume/app/globals.css"
SITE_FONT = "projects/resume/app/fonts/jetbrains-mono/latin.woff2"
SITE_STYLESHEET = "projects/resume/app/globals.css"
SPEC_AS_SHOWN = "spec-as-shown-on-page-6.md"
FONT_CUT = "jbm-lines-blocks.woff2"
OFFICIAL_FONT = "jbm-official.ttf"


class FolderNotFound(Exception):
    """A folder or file a script needs, and how to say where it is."""


def repository_root() -> Path:
    """The checkout these scripts sit in: the nearest folder above them that holds the site.

    Raises:
        FolderNotFound: No folder above this one holds the site's stylesheet.
    """
    for folder in HERE.parents:
        if (folder / SITE_MARKER).is_file():
            return folder
    raise FolderNotFound(f"no folder above {HERE.name} holds {SITE_MARKER}")


def site_file(path_in_repository: str) -> Path:
    """A file of the site, by its path from the top of the repository."""
    return repository_root() / path_in_repository


def folder_from(variable: str, purpose: str) -> Path:
    """The folder an environment variable names.

    Args:
        variable: The variable to read.
        purpose: What the folder is for, said in the error when the variable is not set.

    Raises:
        FolderNotFound: The variable is not set, or names no folder.
    """
    value = os.environ.get(variable)
    if not value:
        raise FolderNotFound(f"set {variable} to {purpose}")
    folder = Path(value)
    if not folder.is_dir():
        raise FolderNotFound(f"{variable} names {value}, which is not a folder")
    return folder


def output_folder() -> Path:
    """Where a builder writes its page, from MINIGAMES_OUT."""
    return folder_from(OUTPUT_VARIABLE, "the folder the pages are written to")


def screen_folder() -> Path:
    """The companion's content folder, from MINIGAMES_SCREEN_DIR. Read only when a page is published."""
    return folder_from(SCREEN_VARIABLE, "the companion's screen_dir, the folder it shows pages from")


def state_folder() -> Path:
    """The companion's state folder, from MINIGAMES_STATE_DIR. Read only when page 6 is published."""
    return folder_from(STATE_VARIABLE, "the companion's state folder, beside its screen_dir")


def file_from(variable: str, default_name: str) -> Path:
    """A file an environment variable names, or the file of that name beside these scripts.

    Raises:
        FolderNotFound: Neither the variable nor this folder gives the file.
    """
    path = Path(os.environ[variable]) if os.environ.get(variable) else HERE / default_name
    if not path.is_file():
        raise FolderNotFound(f"{path.name} is not here: put it beside the scripts or set {variable} to it")
    return path


def spec_file() -> Path:
    """The spec page 6 is drawn from: the text as he was shown it, unless MINIGAMES_SPEC names another."""
    return file_from(SPEC_VARIABLE, SPEC_AS_SHOWN)


def font_cut() -> Path:
    """The small cut of JetBrains' font that page 2's box-line look is drawn in. `make_mock_font.py` writes it."""
    return file_from(FONT_CUT_VARIABLE, FONT_CUT)


def official_font() -> Path:
    """JetBrains' own font file, which is not kept in this folder."""
    return file_from(OFFICIAL_FONT_VARIABLE, OFFICIAL_FONT)


PREVIEW_SUFFIX = "-preview"
"""Added to a page's name for the copy that opens on its own in a browser, with a stand-in for the companion's styles."""

PAGE_COUNT = 7
PAGE_NUMBERS = range(1, PAGE_COUNT + 1)
"""Every page he was shown, by number: the pages check_pages.py draws again and stage_commit.py stages."""


def page_name(number: int) -> str:
    """The file name of a page, saved or drawn."""
    return f"minigames-page-{number}.html"


def publish_requested(arguments: list[str]) -> bool:
    """Whether a builder's arguments ask it to publish its page, the one thing a builder can be asked.

    Raises:
        CheckFailed: An argument other than the publish flag, such as one of the flags the builders used to take.
    """
    unknown = [argument for argument in arguments if argument != PUBLISH_FLAG]
    require(not unknown, f"a builder takes only {PUBLISH_FLAG}, and was given {' '.join(unknown)}")
    return PUBLISH_FLAG in arguments


def write_page(page_id: str, fragment: str, *, preview_head: str | None = None) -> Path:
    """Write a page into the output folder, and its preview beside it when given the preview's head.

    Every builder writes its page here before it publishes, so this check comes before anything is shown.

    Returns:
        Where the page was written.

    Raises:
        CheckFailed: The fragment holds a dollar sign, which the companion's server would rewrite.
    """
    require("$" not in fragment, "a dollar sign in the fragment is rewritten by the server")
    folder = output_folder()
    page = folder / f"{page_id}.html"
    page.write_text(fragment, encoding="utf-8")
    if preview_head is not None:
        (folder / f"{page_id}{PREVIEW_SUFFIX}.html").write_text(preview_head + fragment, encoding="utf-8")
    return page


def publish_page(page_id: str, fragment: str) -> Path:
    """Write a page into the companion's screen folder, where his browser shows it, and return where."""
    page = screen_folder() / f"{page_id}.html"
    page.write_text(fragment, encoding="utf-8")
    return page
