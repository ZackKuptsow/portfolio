"""How far apart the shades a board uses are, in both themes, read from the site's own stylesheet.

Three measures for each pair: the contrast ratio the brief uses for edges, the difference in
lightness (CIE L*, 0 to 100), and the colour difference (CIEDE2000), which also counts hue and
saturation. Two greys differ only in lightness; a full green and a pale one differ in more.

Run it as `python3 shade_contrast.py` to write `shade-contrast.json` beside it. build_page6.py and
build_page7.py call `measure()` for the same numbers. Importing it reads and writes nothing.
"""

import colorsys
import itertools
import json
import math
import re
from collections.abc import Mapping
from dataclasses import dataclass, fields
from types import MappingProxyType
from typing import NamedTuple

import folders
from evidence_checks import require

OUTPUT = folders.HERE / "shade-contrast.json"
SHADES = ["arrow", "primary", "foreground", "muted-foreground"]
OTHERS = ["background", "border"]
# Where each theme's tokens start in the stylesheet: the light theme in :root, the dark one in html.dark.
LIGHT_THEME_START = "--background: 0 0% 100%"
DARK_THEME_START = "html.dark {"
BLOCK_END = "\n}"
TOKEN = re.compile(r"--([a-z-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*;")
DEGREES_IN_A_TURN = 360
HALF_TURN = 180
PERCENT = 100
CHANNEL_MAX = 255
# The sRGB standard's transfer function: a straight line near black, a power curve above it.
SRGB_LINEAR_LIMIT = 0.04045
SRGB_LINEAR_SLOPE = 12.92
SRGB_OFFSET = 0.055
SRGB_SCALE = 1.055
SRGB_GAMMA = 2.4
DECIMALS = 1
# How close the code must come to a published answer.
KNOWN_ANSWER_TOLERANCE = 0.0001


class Lab(NamedTuple):
    """A colour in CIE L*a*b*: its lightness, then its place from green to red and from blue to yellow."""

    lightness: float
    green_red: float
    blue_yellow: float


def tokens_of(block: str) -> dict[str, str]:
    """The colours a block of the stylesheet sets for the shades and the other tokens, each as #rrggbb.

    Raises:
        CheckFailed: The block does not set every token the measures need.
    """
    found = {}
    for name, hue, saturation, lightness in TOKEN.findall(block):
        if name in SHADES + OTHERS:
            red, green, blue = colorsys.hls_to_rgb(
                float(hue) / DEGREES_IN_A_TURN, float(lightness) / PERCENT, float(saturation) / PERCENT
            )
            # Half rounds up, as a browser rounds it; Python's round() would send 178.5 down to 178.
            found[name] = "#" + "".join(f"{math.floor(channel * CHANNEL_MAX + 0.5):02x}" for channel in (red, green, blue))
    missing = sorted(set(SHADES + OTHERS) - set(found))
    require(not missing, f"the stylesheet's theme block sets none of {missing}")
    return found


def linear(channel: float) -> float:
    """An sRGB channel, 0 to 1, as linear light: the sRGB standard's transfer function undone."""
    return channel / SRGB_LINEAR_SLOPE if channel <= SRGB_LINEAR_LIMIT else ((channel + SRGB_OFFSET) / SRGB_SCALE) ** SRGB_GAMMA


def channels(colour: str) -> list[float]:
    """A #rrggbb colour's red, green and blue as linear light."""
    return [linear(int(colour[at : at + 2], 16) / CHANNEL_MAX) for at in (1, 3, 5)]


def luminance(colour: str) -> float:
    """A colour's relative luminance, as WCAG defines it."""
    red, green, blue = channels(colour)
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue


def contrast(one: str, other: str) -> float:
    """The WCAG contrast ratio of two colours, to two decimals."""
    lighter, darker = sorted((luminance(one), luminance(other)), reverse=True)
    return round((lighter + 0.05) / (darker + 0.05), 2)


def lab(colour: str) -> Lab:
    """A #rrggbb colour in CIE L*a*b* under the D65 white. The letters are the CIE's own: X, Y, Z and its f."""
    red, green, blue = channels(colour)
    x = (0.4124564 * red + 0.3575761 * green + 0.1804375 * blue) / 0.95047
    y = 0.2126729 * red + 0.7151522 * green + 0.0721750 * blue
    z = (0.0193339 * red + 0.1191920 * green + 0.9503041 * blue) / 1.08883

    def f(value: float) -> float:
        """The CIE's f: a cube root, with a straight line near black."""
        return value ** (1 / 3) if value > 216 / 24389 else (24389 / 27 * value + 16) / 116

    return Lab(116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z)))


def ciede2000(first: Lab, second: Lab) -> float:
    """The CIEDE2000 colour difference between two colours. The names follow the formula's published notation."""
    l1, a1, b1 = first
    l2, a2, b2 = second
    mean_c = (math.hypot(a1, b1) + math.hypot(a2, b2)) / 2
    g = 0.5 * (1 - math.sqrt(mean_c**7 / (mean_c**7 + 25**7)))
    a1p, a2p = (1 + g) * a1, (1 + g) * a2
    c1p, c2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p = math.degrees(math.atan2(b1, a1p)) % DEGREES_IN_A_TURN if c1p else 0.0
    h2p = math.degrees(math.atan2(b2, a2p)) % DEGREES_IN_A_TURN if c2p else 0.0
    delta_l = l2 - l1
    delta_c = c2p - c1p
    if c1p * c2p == 0:
        delta_h_angle = 0.0
    elif abs(h2p - h1p) <= HALF_TURN:
        delta_h_angle = h2p - h1p
    elif h2p - h1p > HALF_TURN:
        delta_h_angle = h2p - h1p - DEGREES_IN_A_TURN
    else:
        delta_h_angle = h2p - h1p + DEGREES_IN_A_TURN
    delta_h = 2 * math.sqrt(c1p * c2p) * math.sin(math.radians(delta_h_angle / 2))
    mean_l = (l1 + l2) / 2
    mean_cp = (c1p + c2p) / 2
    if c1p * c2p == 0:
        mean_h = h1p + h2p
    elif abs(h1p - h2p) <= HALF_TURN:
        mean_h = (h1p + h2p) / 2
    elif h1p + h2p < DEGREES_IN_A_TURN:
        mean_h = (h1p + h2p + DEGREES_IN_A_TURN) / 2
    else:
        mean_h = (h1p + h2p - DEGREES_IN_A_TURN) / 2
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


def check_ciede2000() -> None:
    """Stop before measuring anything if `ciede2000` misses a published answer.

    Raises:
        CheckFailed: The code's difference for a published pair is off by more than the tolerance.
    """
    # Two pairs from Table I of Sharma, Wu and Dalal's implementation notes for CIEDE2000 (Color Res. Appl. 30, 2005),
    # as a check on the code above.
    require(
        abs(ciede2000(Lab(50.0, 2.6772, -79.7751), Lab(50.0, 0.0, -82.7485)) - 2.0425) < KNOWN_ANSWER_TOLERANCE,
        "ciede2000 misses the published answer for the first pair",
    )
    require(
        abs(ciede2000(Lab(60.2574, -34.0099, 36.2677), Lab(60.4626, -34.1751, 39.4387)) - 1.2644) < KNOWN_ANSWER_TOLERANCE,
        "ciede2000 misses the published answer for the second pair",
    )


def position_of(text: str, marker: str, what: str, start: int = 0) -> int:
    """Where a marker first stands in the stylesheet, from a place on.

    Raises:
        CheckFailed: The marker is not there, so the measures cannot find what it marks.
    """
    at = text.find(marker, start)
    require(at >= 0, f"the site's stylesheet has no {marker!r}, which marks {what}")
    return at


def theme_blocks(stylesheet: str) -> dict[str, str]:
    """The stylesheet's two blocks of theme tokens: the dark one in html.dark, the light one in :root before it.

    Raises:
        CheckFailed: A theme's start, or the end of the dark block, is not in the stylesheet.
    """
    light_start = position_of(stylesheet, LIGHT_THEME_START, "where the light theme's tokens start")
    dark_start = position_of(stylesheet, DARK_THEME_START, "where the dark theme's tokens start", light_start)
    dark_end = position_of(stylesheet, BLOCK_END, "where the dark theme's block ends", dark_start)
    return {"dark": stylesheet[dark_start:dark_end], "light": stylesheet[light_start:dark_start]}


def ratios(tokens: dict[str, str]) -> dict[str, dict[str, float]]:
    """A theme's contrast ratios: each shade and the border against the background, and between each other."""
    edged = SHADES + ["border"]
    return {
        "against background": {name: contrast(tokens[name], tokens["background"]) for name in edged},
        "between shades": {f"{one} / {other}": contrast(tokens[one], tokens[other]) for one, other in itertools.combinations(edged, 2)},
    }


def colour_differences(tokens: dict[str, str]) -> dict[str, float]:
    """A theme's CIEDE2000 difference between each pair of shades, to one decimal."""
    return {
        f"{one} / {other}": round(ciede2000(lab(tokens[one]), lab(tokens[other])), DECIMALS)
        for one, other in itertools.combinations(SHADES, 2)
    }


def nearest_pairs(differences: dict[str, float]) -> dict[str, tuple[str, float]]:
    """The two pairs of shades closest in colour, nearest first."""
    ranked = sorted(differences.items(), key=lambda pair: pair[1])
    return {"nearest": ranked[0], "next nearest": ranked[1]}


def read_only(value: object) -> object:
    """A mapping, and every mapping inside it, as read-only copies. Anything else is returned as it is."""
    if isinstance(value, Mapping):
        return MappingProxyType({key: read_only(inner) for key, inner in value.items()})
    return value


def plain(value: object) -> object:
    """A read-only mapping, and every one inside it, as plain dicts, which `json` can write."""
    if isinstance(value, Mapping):
        return {key: plain(inner) for key, inner in value.items()}
    return value


@dataclass(frozen=True)
class Measures:
    """Every measure for both themes, each by theme name. Each is kept read-only, so no page can change a figure."""

    tokens: Mapping[str, Mapping[str, str]]
    ratios: Mapping[str, Mapping[str, Mapping[str, float]]]
    lightness: Mapping[str, Mapping[str, float]]
    colour_difference: Mapping[str, Mapping[str, float]]
    nearest: Mapping[str, Mapping[str, tuple[str, float]]]

    def __post_init__(self) -> None:
        """Keep every measure as a read-only copy."""
        for field in fields(self):
            object.__setattr__(self, field.name, read_only(getattr(self, field.name)))

    def as_json(self) -> dict[str, object]:
        """The measures under the names shade-contrast.json gives them, in its order, as plain dicts."""
        return {
            "tokens": plain(self.tokens),
            "ratios": plain(self.ratios),
            "lightness": plain(self.lightness),
            "colour difference": plain(self.colour_difference),
            "nearest pair of shades": plain(self.nearest),
        }


def measure() -> Measures:
    """Every measure, for both themes, read from the site's stylesheet: what shade-contrast.json holds.

    Raises:
        CheckFailed: The colour difference misses a published answer, or a theme lacks a token.
    """
    check_ciede2000()
    blocks = theme_blocks(folders.site_file(folders.SITE_STYLESHEET).read_text(encoding="utf-8"))
    themes = {theme: tokens_of(block) for theme, block in blocks.items()}
    differences = {theme: colour_differences(tokens) for theme, tokens in themes.items()}
    return Measures(
        tokens=themes,
        ratios={theme: ratios(tokens) for theme, tokens in themes.items()},
        lightness={
            theme: {name: round(lab(tokens[name]).lightness, DECIMALS) for name in SHADES + OTHERS} for theme, tokens in themes.items()
        },
        colour_difference=differences,
        nearest={theme: nearest_pairs(found) for theme, found in differences.items()},
    )


def main() -> None:
    """Write shade-contrast.json beside this script, and print each theme's numbers."""
    measures = measure()
    result = measures.as_json()
    OUTPUT.write_text(json.dumps(result, indent=2), encoding="utf-8")
    for theme, tokens in result["tokens"].items():
        between = {pair: ratio for pair, ratio in result["ratios"][theme]["between shades"].items() if "border" not in pair}
        print(f"{theme} {tokens}")
        print(f"  lightness {result['lightness'][theme]}")
        print(f"  colour difference {result['colour difference'][theme]}")
        print(f"  contrast between {between}")


if __name__ == "__main__":
    main()
