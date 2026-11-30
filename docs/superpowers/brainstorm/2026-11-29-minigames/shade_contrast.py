"""How far apart the shades a board uses are, in both themes, read from the site's own stylesheet.

Three measures for each pair: the contrast ratio the brief uses for edges, the difference in
lightness (CIE L*, 0 to 100), and the colour difference (CIEDE2000), which also counts hue and
saturation. Two greys differ only in lightness; a full green and a pale one differ in more.
"""

import colorsys
import itertools
import json
import math
import re
from pathlib import Path

STYLESHEET = Path("/Users/zack/Projects/portfolio/projects/resume/app/globals.css")
SHADES = ["arrow", "primary", "foreground", "muted-foreground"]
OTHERS = ["background", "border"]


def tokens_of(block: str) -> dict:
    found = {}
    for name, hue, saturation, lightness in re.findall(r"--([a-z-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*;", block):
        if name in SHADES + OTHERS:
            red, green, blue = colorsys.hls_to_rgb(float(hue) / 360, float(lightness) / 100, float(saturation) / 100)
            # Half rounds up, as a browser rounds it; Python's round() would send 178.5 down to 178.
            found[name] = "#" + "".join(f"{math.floor(channel * 255 + 0.5):02x}" for channel in (red, green, blue))
    assert set(found) == set(SHADES + OTHERS), sorted(set(SHADES + OTHERS) - set(found))
    return found


def linear(channel: float) -> float:
    return channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4


def channels(colour: str) -> list[float]:
    return [linear(int(colour[at : at + 2], 16) / 255) for at in (1, 3, 5)]


def luminance(colour: str) -> float:
    red, green, blue = channels(colour)
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue


def contrast(one: str, other: str) -> float:
    lighter, darker = sorted((luminance(one), luminance(other)), reverse=True)
    return round((lighter + 0.05) / (darker + 0.05), 2)


def lab(colour: str) -> tuple:
    red, green, blue = channels(colour)
    x = (0.4124564 * red + 0.3575761 * green + 0.1804375 * blue) / 0.95047
    y = 0.2126729 * red + 0.7151522 * green + 0.0721750 * blue
    z = (0.0193339 * red + 0.1191920 * green + 0.9503041 * blue) / 1.08883

    def f(value: float) -> float:
        return value ** (1 / 3) if value > 216 / 24389 else (24389 / 27 * value + 16) / 116

    return 116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))


def ciede2000(first: tuple, second: tuple) -> float:
    l1, a1, b1 = first
    l2, a2, b2 = second
    mean_c = (math.hypot(a1, b1) + math.hypot(a2, b2)) / 2
    g = 0.5 * (1 - math.sqrt(mean_c**7 / (mean_c**7 + 25**7)))
    a1p, a2p = (1 + g) * a1, (1 + g) * a2
    c1p, c2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p = math.degrees(math.atan2(b1, a1p)) % 360 if c1p else 0.0
    h2p = math.degrees(math.atan2(b2, a2p)) % 360 if c2p else 0.0
    delta_l = l2 - l1
    delta_c = c2p - c1p
    if c1p * c2p == 0:
        delta_h_angle = 0.0
    elif abs(h2p - h1p) <= 180:
        delta_h_angle = h2p - h1p
    elif h2p - h1p > 180:
        delta_h_angle = h2p - h1p - 360
    else:
        delta_h_angle = h2p - h1p + 360
    delta_h = 2 * math.sqrt(c1p * c2p) * math.sin(math.radians(delta_h_angle / 2))
    mean_l = (l1 + l2) / 2
    mean_cp = (c1p + c2p) / 2
    if c1p * c2p == 0:
        mean_h = h1p + h2p
    elif abs(h1p - h2p) <= 180:
        mean_h = (h1p + h2p) / 2
    elif h1p + h2p < 360:
        mean_h = (h1p + h2p + 360) / 2
    else:
        mean_h = (h1p + h2p - 360) / 2
    t = (
        1
        - 0.17 * math.cos(math.radians(mean_h - 30))
        + 0.24 * math.cos(math.radians(2 * mean_h))
        + 0.32 * math.cos(math.radians(3 * mean_h + 6))
        - 0.20 * math.cos(math.radians(4 * mean_h - 63))
    )
    delta_theta = 30 * math.exp(-(((mean_h - 275) / 25) ** 2))
    r_c = 2 * math.sqrt(mean_cp**7 / (mean_cp**7 + 25**7))
    s_l = 1 + 0.015 * (mean_l - 50) ** 2 / math.sqrt(20 + (mean_l - 50) ** 2)
    s_c = 1 + 0.045 * mean_cp
    s_h = 1 + 0.015 * mean_cp * t
    r_t = -math.sin(math.radians(2 * delta_theta)) * r_c
    return math.sqrt(
        (delta_l / s_l) ** 2 + (delta_c / s_c) ** 2 + (delta_h / s_h) ** 2 + r_t * (delta_c / s_c) * (delta_h / s_h)
    )


# Two pairs from the table Sharma, Wu and Dalal published with the formula, as a check on the code above.
assert abs(ciede2000((50.0, 2.6772, -79.7751), (50.0, 0.0, -82.7485)) - 2.0425) < 0.0001
assert abs(ciede2000((60.2574, -34.0099, 36.2677), (60.4626, -34.1751, 39.4387)) - 1.2644) < 0.0001

text = STYLESHEET.read_text(encoding="utf-8")
light_block = text[text.index("--background: 0 0% 100%") - 200 : text.index("html.dark {")]
dark_block = text[text.index("html.dark {") :]
dark_block = dark_block[: dark_block.index("\n}")]
themes = {"dark": tokens_of(dark_block), "light": tokens_of(light_block)}

result = {"tokens": themes, "ratios": {}, "lightness": {}, "colour difference": {}, "nearest pair of shades": {}}
for theme, tokens in themes.items():
    result["ratios"][theme] = {
        "against background": {name: contrast(tokens[name], tokens["background"]) for name in SHADES + ["border"]},
        "between shades": {
            f"{one} / {other}": contrast(tokens[one], tokens[other]) for one, other in itertools.combinations(SHADES + ["border"], 2)
        },
    }
    result["lightness"][theme] = {name: round(lab(tokens[name])[0], 1) for name in SHADES + OTHERS}
    differences = {
        f"{one} / {other}": round(ciede2000(lab(tokens[one]), lab(tokens[other])), 1) for one, other in itertools.combinations(SHADES, 2)
    }
    result["colour difference"][theme] = differences
    ranked = sorted(differences.items(), key=lambda pair: pair[1])
    result["nearest pair of shades"][theme] = {"nearest": ranked[0], "next nearest": ranked[1]}

Path(__file__).with_name("shade-contrast.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
for theme in themes:
    print(theme, themes[theme])
    print("  lightness", result["lightness"][theme])
    print("  colour difference", result["colour difference"][theme])
    print("  contrast between", {k: v for k, v in result["ratios"][theme]["between shades"].items() if "border" not in k})
