"""What a second font file holding the line and block characters would weigh, from JetBrains' own
font file (version 2.305, which its changelog lists as unreleased).

JetBrains' file is not kept in this folder. Run it as

    JETBRAINS_MONO_TTF=<JetBrains Mono 2.305 Regular .ttf> uv run --with fonttools==4.69.1 --with brotli==1.2.1 python3 font_subset_size.py

to write `font-subset-size.json` beside it.
"""

import io
import json
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

import folders

OUTPUT = folders.HERE / "font-subset-size.json"
BOX_DRAWING = range(0x2500, 0x2580)
BLOCK_ELEMENTS = range(0x2580, 0x25A0)
LEFT_RIGHT_ARROWS = (0x2190, 0x2192)
FULL_BLOCK = 0x2588
VERSION_NAME_ID = 5
# The name records a cut keeps: family, subfamily, unique name, full name, version and PostScript name.
KEPT_NAME_IDS = [1, 2, 3, 4, 5, 6]
# The seventeen characters a maze drawn in blocks or in box lines would use.
SEVENTEEN = [0x2588, 0x2593, 0x2592, 0x2591, 0x2580, 0x2584, 0x2500, 0x2502, 0x250C, 0x2510, 0x2514, 0x2518,
             0x251C, 0x2524, 0x252C, 0x2534, 0x253C]  # fmt: skip


def subset_bytes(official: Path, unicodes: list[int]) -> int:
    """How many bytes a woff2 cut of the official font holding these characters weighs."""
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = []
    options.name_IDs = KEPT_NAME_IDS
    options.notdef_outline = True
    font = TTFont(official)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)
    buffer = io.BytesIO()
    font.flavor = "woff2"
    font.save(buffer)
    return len(buffer.getvalue())


def main() -> None:
    """Write font-subset-size.json beside this script and print it, with any character the official font lacks."""
    official_path = folders.official_font()
    committed_path = folders.site_file(folders.SITE_FONT)
    official = TTFont(official_path)
    character_map = official.getBestCmap()
    committed = TTFont(committed_path)
    box = [code for code in BOX_DRAWING if code in character_map]
    blocks = [code for code in BLOCK_ELEMENTS if code in character_map]
    arrows = [code for code in LEFT_RIGHT_ARROWS if code in character_map]
    seventeen = [code for code in SEVENTEEN if code in character_map]
    # Each cut and count holds only what the font has, so say which characters asked for were left out.
    lacking = sorted({code for code in [*BOX_DRAWING, *BLOCK_ELEMENTS, *LEFT_RIGHT_ARROWS, *SEVENTEEN] if code not in character_map})
    result = {
        "official_version": next(str(record) for record in official["name"].names if record.nameID == VERSION_NAME_ID),
        "official_axes": [(axis.axisTag, axis.minValue, axis.maxValue) for axis in official["fvar"].axes],
        "box_drawing_held": len(box),
        "block_elements_held": len(blocks),
        "left_right_arrows_held": len(arrows),
        "advance_per_em_committed": committed["hmtx"][committed.getBestCmap()[ord("0")]][0] / committed["head"].unitsPerEm,
        "advance_per_em_official_full_block": official["hmtx"][character_map[FULL_BLOCK]][0] / official["head"].unitsPerEm,
        "woff2_bytes_box_and_blocks": subset_bytes(official_path, box + blocks),
        "woff2_bytes_blocks_only": subset_bytes(official_path, blocks),
        "woff2_bytes_seventeen_characters": subset_bytes(official_path, seventeen),
        "committed_latin_bytes": committed_path.stat().st_size,
        "characters_the_font_lacks": [chr(code) for code in lacking],
    }
    OUTPUT.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result, indent=1))
    print(f"characters the font lacks: {''.join(chr(code) for code in lacking) or 'none'}")


if __name__ == "__main__":
    main()
