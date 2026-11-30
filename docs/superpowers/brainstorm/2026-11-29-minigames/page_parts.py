"""The HTML helpers the page builders share, none of which draws a game.

Text in a span, a question's Other row, a page's styles, a key bar, the terminal's frame around a screen,
and the head a preview opens with. All seven builders use them. Importing it defines them and does nothing else.
"""

import base64
import html
from pathlib import Path

# The page's data is written without spaces, as every page's is.
COMPACT_JSON = (",", ":")


def escape_html(text: str) -> str:
    """Text made safe to put between tags. Quotes stay as they are, since no text here goes in an attribute."""
    return html.escape(text, quote=False)


def span(css_class: str, text: str) -> str:
    """Text in a span of one class."""
    return f'<span class="{css_class}">{escape_html(text)}</span>'


def other(question: str, text: str = "None of these.") -> str:
    """The "Other / let's discuss" option a question ends with, which the decision-page kit gives a note."""
    return f"""<div class="option" data-choice="{question}-other" data-other>
      <div class="letter">?</div>
      <div class="content"><h3>Other / let's discuss</h3><p>{text}</p></div>
    </div>"""


def font_data(font: Path) -> str:
    """A font file as base64, for a data URL in a page's styles."""
    return base64.b64encode(font.read_bytes()).decode("ascii")


def style_block(css: str) -> str:
    """Styles in the style element a page fragment opens with."""
    return f"\n<style>\n{css}</style>\n"


def key_bar(keys: list[tuple[str, str]]) -> str:
    """A key bar: each key lit, with the word for what it does beside it."""
    return "   ".join(span("t-primary", key) + " " + span("t-muted", word) for key, word in keys)


def terminal_frame(screen: str, keys: str, caption: str, *, light: bool = False, at_half_size: bool = False) -> str:
    """What a screen holds, in the terminal's frame at the mockups' size, with its key bar and a caption under it.

    Args:
        screen: What the screen holds: the output, in an element of class out.
        keys: The key bar, in the prompt row.
        caption: What the frame shows.
        light: Draw it in the light theme.
        at_half_size: Draw a whole screen of the real terminal at half size, in a box cut to that size.
    """
    theme = " light" if light else ""
    opening, closing = f'<div class="term{theme}">', "</div>"
    if at_half_size:
        opening, closing = f'<div class="scale-box"><div class="term scale{theme}">', "</div></div>"
    return f"""
<figure class="shot">
  {opening}
    <div class="bar"><span class="dots">● ● ●</span> zack@kups: ~/portfolio</div>
    <div class="screen">{screen}</div>
    <div class="prompt"><span>{keys}</span></div>
    <div class="foot">→ LinkedIn  → GitHub  → Email</div>
  {closing}
  <figcaption>{caption}</figcaption>
</figure>"""


def frame(inner: str, keys: str, caption: str, *, light: bool = False) -> str:
    """Whatever is on the screen, in the terminal's frame at the mockups' size, with its key bar and a caption."""
    return terminal_frame(f'<div class="out">{inner}</div>', keys, caption, light=light)


PREVIEW_HEAD = (
    "<!doctype html><meta charset='utf-8'><style>:root{--bg-secondary:#1c1c1e;--border:#3a3a3c;--text-primary:#f2f2f2;"
    "--text-secondary:#a0a0a5;--accent:#4ea1ff}body{background:#111113;color:var(--text-primary);font:15px/1.5 -apple-system,"
    "sans-serif;max-width:1000px;margin:2rem auto}.option{display:flex;gap:1rem;border:1px solid var(--border);border-radius:8px;"
    "padding:1rem;margin:0.75rem 0}.option .content{flex:1;min-width:0}.letter{font-weight:700}</style>"
)
"""What a preview opens with: a stand-in for the companion's styles, so the fragment can be opened on its own."""
