"""What a second font file holding the line and block characters would weigh, from JetBrains' own release."""

import io
import json
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

OFFICIAL = Path("jbm-official.ttf")
COMMITTED = Path("/Users/zack/Projects/portfolio/projects/resume/app/fonts/jetbrains-mono/latin.woff2")
OUT = Path("/Users/zack/Projects/portfolio/.claude/pm/2026-11-27-minigames-research/font-subset-size.json")

official = TTFont(OFFICIAL)
cmap = official.getBestCmap()
version = next(str(record) for record in official["name"].names if record.nameID == 5)
axes = [(axis.axisTag, axis.minValue, axis.maxValue) for axis in official["fvar"].axes]

committed = TTFont(COMMITTED)
units_committed = committed["head"].unitsPerEm
advance_committed = committed["hmtx"][committed.getBestCmap()[ord("0")]][0]
units_official = official["head"].unitsPerEm
advance_block = official["hmtx"][cmap[0x2588]][0]


def subset_bytes(unicodes: list[int]) -> int:
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = []
    options.name_IDs = [1, 2, 3, 4, 5, 6]
    options.notdef_outline = True
    font = TTFont(OFFICIAL)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)
    buffer = io.BytesIO()
    font.flavor = "woff2"
    font.save(buffer)
    return len(buffer.getvalue())


box = [code for code in range(0x2500, 0x2580) if code in cmap]
blocks = [code for code in range(0x2580, 0x25A0) if code in cmap]
arrows = [code for code in (0x2190, 0x2192) if code in cmap]
small = [0x2588, 0x2593, 0x2592, 0x2591, 0x2580, 0x2584, 0x2500, 0x2502, 0x250C, 0x2510, 0x2514, 0x2518,
         0x251C, 0x2524, 0x252C, 0x2534, 0x253C]

result = {
    "official_version": version,
    "official_axes": axes,
    "box_drawing_held": len(box),
    "block_elements_held": len(blocks),
    "left_right_arrows_held": len(arrows),
    "advance_per_em_committed": advance_committed / units_committed,
    "advance_per_em_official_full_block": advance_block / units_official,
    "woff2_bytes_box_and_blocks": subset_bytes(box + blocks),
    "woff2_bytes_blocks_only": subset_bytes(blocks),
    "woff2_bytes_seventeen_characters": subset_bytes([code for code in small if code in cmap]),
    "committed_latin_bytes": COMMITTED.stat().st_size,
}
OUT.write_text(json.dumps(result, indent=2), encoding="utf-8")
print(json.dumps(result, indent=1))
