"""Writes the line and block characters of JetBrains Mono (its own release) as one small file for the mockups."""

from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

OFFICIAL = Path("jbm-official.ttf")
OUT = Path("jbm-lines-blocks.woff2")

font = TTFont(OFFICIAL)
cmap = font.getBestCmap()
options = subset.Options()
options.flavor = "woff2"
options.layout_features = []
options.notdef_outline = True
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=[code for code in range(0x2500, 0x25A0) if code in cmap])
subsetter.subset(font)
font.flavor = "woff2"
font.save(OUT)
print(OUT, OUT.stat().st_size)
