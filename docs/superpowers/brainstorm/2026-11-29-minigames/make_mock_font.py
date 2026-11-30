r"""Writes the line and block characters of JetBrains Mono (JetBrains' own font file, version 2.305)
as one small file for the mockups.

JetBrains' file is not kept in this folder. Run it as

    JETBRAINS_MONO_TTF=<JetBrains Mono 2.305 Regular .ttf> uv run --with fonttools==4.69.1 --with brotli==1.2.1 \
        python3 make_mock_font.py [output]

It writes `jbm-lines-blocks.woff2` beside itself, the cut page 2 reads, or the output path given.
"""

import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

import folders
from evidence_checks import require

LINES_AND_BLOCKS = range(0x2500, 0x25A0)


def write_cut(official: Path, output: Path) -> None:
    """Write a woff2 cut of the official font holding every line and block character it has."""
    font = TTFont(official)
    character_map = font.getBestCmap()
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = []
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=[code for code in LINES_AND_BLOCKS if code in character_map])
    subsetter.subset(font)
    font.flavor = "woff2"
    font.save(output)


def main(arguments: list[str]) -> None:
    """Write the cut, beside this script or to the one path given, and print where and its size.

    Raises:
        CheckFailed: More than one argument was given.
    """
    require(len(arguments) <= 1, f"make_mock_font.py takes at most one output path, and was given {len(arguments)} arguments")
    output = Path(arguments[0]) if arguments else folders.HERE / folders.FONT_CUT
    write_cut(folders.official_font(), output)
    print(f"{output} {output.stat().st_size}")


if __name__ == "__main__":
    main(sys.argv[1:])
