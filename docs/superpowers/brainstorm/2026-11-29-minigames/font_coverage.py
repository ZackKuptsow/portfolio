"""Which drawing characters the site's committed JetBrains Mono holds, and what the egg data already uses.

Run it as `uv run --with fonttools==4.69.1 --with brotli==1.2.1 python3 font_coverage.py` to write
`font-coverage.json` beside it. The site's font is a woff2 file, which fontTools reads only with brotli.
"""

import json
import re

from fontTools.ttLib import TTFont

import folders

OUTPUT = folders.HERE / "font-coverage.json"
SITE = "projects/resume"
EGG_DATA = (
    "data/terminalEggDrawings.ts",
    "data/terminalEggFrames.ts",
    "data/terminalEasterEggs.ts",
    "components/Terminal/engine/playDownload.ts",
)
NOT_ASCII = re.compile(r"[^\x00-\x7f]")
BOX_DRAWING = range(0x2500, 0x2580)
BLOCK_ELEMENTS = range(0x2580, 0x25A0)
GEOMETRIC_SHAPES = range(0x25A0, 0x2600)
ARROWS = range(0x2190, 0x2200)

CANDIDATES = "█▓▒░▀▄▌▐■□▪▫●○◆◇·•×°¦¤§¬±÷«»¶‖†‡…‹›─│┌┐└┘├┤┬┴┼═║╔╗╚╝←↑→↓⏎▶▸@#[]{}()<>+-|=_/\\*.:;'\"^~"


def range_label(name: str, codes: range) -> str:
    """A block's name with its first and last code point, as font-coverage.json labels it."""
    return f"{name} U+{codes.start:04X}-{codes.stop - 1:04X}"


def ranges_held(character_map: dict[int, str]) -> dict[str, int | list[str]]:
    """How much of each drawing block the font holds, the arrows by name, and how many characters it holds in all."""
    return {
        range_label("box drawing", BOX_DRAWING): sum(1 for code in BOX_DRAWING if code in character_map),
        range_label("block elements", BLOCK_ELEMENTS): sum(1 for code in BLOCK_ELEMENTS if code in character_map),
        range_label("geometric shapes", GEOMETRIC_SHAPES): sum(1 for code in GEOMETRIC_SHAPES if code in character_map),
        range_label("arrows", ARROWS): sorted(hex(code) for code in ARROWS if code in character_map),
        "total codepoints": len(character_map),
    }


def egg_data_characters(character_map: dict[int, str]) -> dict[str, dict[str, bool]]:
    """Each egg data file's characters past ASCII, and whether the font holds each."""
    used = {}
    for name in EGG_DATA:
        text = folders.site_file(f"{SITE}/{name}").read_text(encoding="utf-8")
        not_ascii = sorted(set(NOT_ASCII.findall(text)))
        used[name] = {character: (ord(character) in character_map) for character in not_ascii}
    return used


def main() -> None:
    """Write font-coverage.json beside this script, and print what the font holds and lacks."""
    character_map = TTFont(folders.site_file(folders.SITE_FONT)).getBestCmap()
    held = {character: (ord(character) in character_map) for character in CANDIDATES}
    ranges = ranges_held(character_map)
    used = egg_data_characters(character_map)
    result = {"font": folders.SITE_FONT, "held": held, "ranges": ranges, "non_ascii_in_egg_data": used}
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    in_font = "".join(character for character, is_held in held.items() if is_held)
    not_in_font = "".join(character for character, is_held in held.items() if not is_held)
    print(f"in font:     {in_font}")
    print(f"NOT in font: {not_in_font}")
    print(json.dumps(ranges, indent=1))
    print(json.dumps(used, ensure_ascii=False))


if __name__ == "__main__":
    main()
