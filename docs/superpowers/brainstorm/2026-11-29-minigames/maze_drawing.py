"""The looks of a maze board and its drawing as lines of HTML: walls, marks, you, and the line over the board.

Pages 2, 3, 4, 6 and 7 draw with these, and page 1 takes the line over the board. Importing it defines them,
checks that page 2's player lays out every mark code once, and does nothing else.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from types import MappingProxyType
from typing import NamedTuple

from evidence_checks import require
from page_parts import span
from perfect_maze import FILL_CODE, HEAD_CODE, PATH_CODE, PLAYER_CODE, SEEN_CODE, Maze, Tile

# A cell is two characters wide, so that it looks square; a line look draws the walls between cells one character wide.
CELL_WIDTH = 2
LINE_WIDTH = 1


# ---------- the four looks ----------


class Mark(NamedTuple):
    """How a wall or a mark is drawn: its class, and its text. In a look, the text is one character that fills the tile."""

    css_class: str
    text: str


@dataclass(frozen=True)
class Look:
    """A way to draw a board: the mark on an open tile, and walls as blocks of one mark or, with no wall mark, as lines.

    A lit cell is a space on a background, as a terminal draws its cursor. Its marks are kept as a
    read-only copy of the mapping given, so a look cannot be changed once made.
    """

    box: bool
    marks: Mapping[str, Mark]
    wall: Mark | None = None

    def __post_init__(self) -> None:
        """Keep the marks as a read-only copy."""
        object.__setattr__(self, "marks", MappingProxyType(dict(self.marks)))

    @property
    def lines(self) -> bool:
        """Whether the walls are drawn as thin lines between cells."""
        return self.wall is None


# A wall drawn as a lit cell, and you: pages 4 and 6 take these classes from here for their chambers.
LIT_WALL = Mark("mz-lit-wall", " ")
PLAYER = Mark("mz-player", "@")
SOLID = Look(
    box=False,
    wall=LIT_WALL,
    marks={
        "fill": Mark("mz-seen", "×"),
        "head": Mark("mz-lit-head", " "),
        "path": Mark("mz-lit-path", " "),
        "seen": Mark("mz-seen", "·"),
        "trail": Mark("mz-seen", "·"),
    },
)
HASH = Look(
    box=False,
    wall=Mark("mz-wall", "#"),
    marks={"path": Mark("mz-path", "*"), "seen": Mark("mz-seen", "."), "trail": Mark("mz-seen", ".")},
)
PLUS_LINES = Look(box=False, marks={"path": Mark("mz-path", "*"), "seen": Mark("mz-seen", "."), "trail": Mark("mz-seen", ".")})
BOX_LINES = Look(box=True, marks={"path": Mark("mz-path", "░"), "seen": Mark("mz-seen", "·"), "trail": Mark("mz-seen", "·")})

# The one-letter code the page's players read for each mark a search paints, and the mark it paints. Page 2's
# player and page 3's both take their table from here, drawn as look A draws the mark (animation_mark).
ANIMATION_MARKS = {FILL_CODE: "fill", HEAD_CODE: "head", PATH_CODE: "path", PLAYER_CODE: "player", SEEN_CODE: "seen"}
# The rows page 2's player lays its table out in: every mark code once.
KINDS_LAYOUT = ((SEEN_CODE, PATH_CODE, PLAYER_CODE), (FILL_CODE, HEAD_CODE))
require(
    sorted(code for row in KINDS_LAYOUT for code in row) == sorted(ANIMATION_MARKS),
    f"the player's table lays out {KINDS_LAYOUT}, not each of the mark codes {sorted(ANIMATION_MARKS)} once",
)

# up, down, left, right arms of a corner, to its piece
BOX_CORNERS = {
    (1, 1, 1, 1): "┼", (1, 1, 1, 0): "┤", (1, 1, 0, 1): "├", (1, 0, 1, 1): "┴", (0, 1, 1, 1): "┬",
    (1, 1, 0, 0): "│", (0, 0, 1, 1): "─", (1, 0, 1, 0): "┘", (1, 0, 0, 1): "└", (0, 1, 1, 0): "┐",
    (0, 1, 0, 1): "┌", (1, 0, 0, 0): "│", (0, 1, 0, 0): "│", (0, 0, 1, 0): "─", (0, 0, 0, 1): "─",
    (0, 0, 0, 0): " ",
}  # fmt: skip


def drawn_mark(look: Look, mark: str, width: int) -> Mark:
    """A mark as it is drawn across a tile this many characters wide. The player is an @ and spaces."""
    if mark == "player":
        return Mark(PLAYER.css_class, PLAYER.text + " " * (width - 1))
    css_class, character = look.marks[mark]
    return Mark(css_class, character * width)


def animation_mark(code: str) -> Mark:
    """What a mark code paints on a tile, drawn as look A draws that mark."""
    return drawn_mark(SOLID, ANIMATION_MARKS[code], CELL_WIDTH)


def mark_html(look: Look, mark: str | None, width: int) -> str:
    """An open tile with its mark, or blank."""
    if mark is None:
        return " " * width
    return span(*drawn_mark(look, mark, width))


def wall_html(maze: Maze, look: Look, tile: Tile, width: int) -> str:
    """A wall tile: a block in a block look; in a line look, a corner, a run across or a run down."""
    if look.wall is not None:
        return span(look.wall.css_class, look.wall.text * width)
    row, column = tile
    if row % 2 == 0 and column % 2 == 0:
        arms = (
            int(maze.is_wall(Tile(row - 1, column))), int(maze.is_wall(Tile(row + 1, column))),
            int(maze.is_wall(Tile(row, column - 1))), int(maze.is_wall(Tile(row, column + 1))),
        )  # fmt: skip
        return span("mz-wall", BOX_CORNERS[arms] if look.box else "+")
    if row % 2 == 0:
        return span("mz-wall", ("─" if look.box else "-") * width)
    return span("mz-wall", "│" if look.box else "|")


def board_rows(
    maze: Maze, look: Look, marks: dict[Tile, str], visible: set[Tile] | None = None, *, with_ids: bool = False
) -> list[str]:
    """The board as lines of HTML, one for each row of tiles.

    Args:
        maze: The maze to draw.
        look: How its walls and marks are drawn.
        marks: The mark on each open tile that has one.
        visible: The tiles to draw, or None for all of them. The rest are left blank.
        with_ids: Draw each open tile as a blank span holding its index, for a player to paint.
    """
    rows = []
    for row in range(maze.rows):
        parts = []
        for column in range(maze.columns):
            tile = Tile(row, column)
            width = LINE_WIDTH if look.lines and column % 2 == 0 else CELL_WIDTH
            if visible is not None and tile not in visible:
                parts.append(" " * width)
            elif not maze.is_open(tile):
                parts.append(wall_html(maze, look, tile, width))
            elif with_ids:
                parts.append(f'<span data-i="{maze.index(tile)}">{" " * width}</span>')
            else:
                parts.append(mark_html(look, marks.get(tile), width))
        rows.append("".join(parts))
    return rows


def board_columns(maze: Maze, look: Look) -> int:
    """How many characters wide a board is drawn."""
    if look.lines:
        return (CELL_WIDTH + LINE_WIDTH) * maze.width + LINE_WIDTH
    return CELL_WIDTH * maze.columns


def title_row(level: str) -> str:
    """The line over the board: the game's name and the level."""
    return span("t-title", "maze") + "   " + span("t-muted", level)
