"""Which drawing characters the site's committed JetBrains Mono holds, and what the egg data already uses."""

import json
import re
import sys
from pathlib import Path

from fontTools.ttLib import TTFont

REPO = Path("/Users/zack/Projects/portfolio/projects/resume")
FONT = REPO / "app/fonts/jetbrains-mono/latin.woff2"
OUT = Path("/Users/zack/Projects/portfolio/.claude/pm/2026-11-27-minigames-research/font-coverage.json")

CANDIDATES = "█▓▒░▀▄▌▐■□▪▫●○◆◇·•×°¦¤§¬±÷«»¶‖†‡…‹›─│┌┐└┘├┤┬┴┼═║╔╗╚╝←↑→↓⏎▶▸@#[]{}()<>+-|=_/\\*.:;'\"^~"

font = TTFont(FONT)
cmap = font.getBestCmap()
held = {character: (ord(character) in cmap) for character in CANDIDATES}
ranges = {
    "box drawing U+2500-257F": sum(1 for code in range(0x2500, 0x2580) if code in cmap),
    "block elements U+2580-259F": sum(1 for code in range(0x2580, 0x25A0) if code in cmap),
    "geometric shapes U+25A0-25FF": sum(1 for code in range(0x25A0, 0x2600) if code in cmap),
    "arrows U+2190-21FF": sorted(hex(code) for code in range(0x2190, 0x2200) if code in cmap),
    "total codepoints": len(cmap),
}

used = {}
for name in ("data/terminalEggDrawings.ts", "data/terminalEggFrames.ts", "data/terminalEasterEggs.ts",
             "components/Terminal/engine/playDownload.ts"):
    text = (REPO / name).read_text(encoding="utf-8")
    non_ascii = sorted(set(re.findall(r"[^\x00-\x7f]", text)))
    used[name] = {character: (ord(character) in cmap) for character in non_ascii}

result = {"font": str(FONT), "held": held, "ranges": ranges, "non_ascii_in_egg_data": used}
OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
print("in font:    ", "".join(c for c, ok in held.items() if ok))
print("NOT in font:", "".join(c for c, ok in held.items() if not ok))
print(json.dumps(ranges, indent=1))
print(json.dumps(used, ensure_ascii=False))
