"""The drawing of a `stack` well: its size, the four looks of question 4 on page 3, the shades, the next piece, and bricks.

Pages 3, 4, 6 and 7 draw with these. Importing it defines them, checks that the piece sets are every shape of
four and of five squares, and does nothing else.
"""

from collections.abc import Callable

import falling_pieces
from evidence_checks import require
from page_parts import span

WELL_WIDTH = 12
WELL_HEIGHT = 12
# The site has four greens, so a board can take at most four shades.
SHADES = 4
FOUR_SQUARES = 4
FIVE_SQUARES = 5
FOUR_SQUARE_SHAPE_COUNT = 7
# Counting each mirror image as its own shape, since a falling piece cannot be flipped.
FIVE_SQUARE_SHAPE_COUNT = 18
# Question 4's ways of drawing the pieces.
SOLID_LOOK = "solid"
TONES_LOOK = "tones"
BRICKS_LOOK = "bricks"
BRACKETS_LOOK = "brackets"
# The four sides of a square, as (row step, column step).
SIDE_STEPS = ((0, 1), (1, 0), (0, -1), (-1, 0))
# The next piece beside the well is drawn in the second shade.
NEXT_PIECE_TONE = {0: 1}

Cell = falling_pieces.Cell
Owner = dict[Cell, int]
"""Each filled square to the number of the piece that covers it."""

FOUR = falling_pieces.FOUR_SQUARE_PIECES
FIVE = falling_pieces.FIVE_SQUARE_PIECES


class BoardNotDrawable(Exception):
    """A board the page shows cannot be drawn from the solver's pieces."""


def title_html(name: str, level: str) -> str:
    """The line over a well: the game's name and the level."""
    return f'<div class="ttl">{span("t-title", name)}   {span("t-muted", level)}</div>'


# ---------- a well, drawn four ways ----------


def edges(cell: Cell, same: Callable[[Cell], bool]) -> str:
    """Classes for the sides of a cell that face something other than its own piece."""
    row, column = cell
    sides = (("et", (row + 1, column)), ("eb", (row - 1, column)), ("el", (row, column - 1)), ("er", (row, column + 1)))
    return " ".join(name for name, beside in sides if not same(beside))


def touching_pairs(owner: Owner) -> set[tuple[int, int]]:
    """Every pair of pieces that share a side, each pair once, the lower number first."""
    pairs = set()
    for (row, column), number in owner.items():
        for beside in ((row + 1, column), (row, column + 1)):
            beside_number = owner.get(beside)
            if beside_number is not None and beside_number != number:
                pairs.add((min(number, beside_number), max(number, beside_number)))
    return pairs


def tones(owner: Owner) -> dict[int, int]:
    """A shade for each piece so that pieces that touch never share one, in as few shades as will do.

    Raises:
        BoardNotDrawable: The board needs more shades than the site has greens.
    """
    touching: dict[int, set[int]] = {number: set() for number in set(owner.values())}
    for one, beside_number in touching_pairs(owner):
        touching[one].add(beside_number)
        touching[beside_number].add(one)
    order = sorted(touching, key=lambda number: -len(touching[number]))

    def shade(at: int, tone: dict[int, int], shades: int) -> bool:
        """Shade the pieces from `at` on in the given number of shades, backing up when one cannot be shaded."""
        if at == len(order):
            return True
        number = order[at]
        for choice in range(shades):
            if all(tone.get(beside_number) != choice for beside_number in touching[number]):
                tone[number] = choice
                if shade(at + 1, tone, shades):
                    return True
                del tone[number]
        return False

    for shades in range(1, SHADES + 1):
        tone: dict[int, int] = {}
        if shade(0, tone, shades):
            return tone
    raise BoardNotDrawable("this board needs more shades than the site has greens")


def cell_html(look: str, cell: Cell, owner: Owner, tone: dict[int, int], index: int | None = None) -> str:
    """One square of a well in a look, with its index when a player paints it."""
    data = f' data-i="{index}"' if index is not None else ""
    number = owner.get(cell)
    if number is None:
        return f"<span{data}>  </span>"
    if look == BRACKETS_LOOK:
        return f'<span class="bk"{data}>[]</span>'
    if look == TONES_LOOK:
        return f'<span class="tone{tone[number]}"{data}>  </span>'
    if look == BRICKS_LOOK:
        return f'<span class="pc et eb el er"{data}>  </span>'
    return f'<span class="pc {edges(cell, lambda beside: owner.get(beside) == number)}"{data}>  </span>'


def well_html(width: int, height: int, owner: Owner, look: str = SOLID_LOOK, *, stage: str = "", side: str = "") -> str:
    """A well drawn row by row from the top, with what sits beside it.

    Args:
        width: Squares across.
        height: Squares up.
        owner: The piece over each filled square.
        look: How the pieces are drawn.
        stage: The name a player knows this well by; its squares then carry their indexes.
        side: What is drawn beside the well, such as the next piece.
    """
    tone = tones(owner) if look == TONES_LOOK else {}
    rows = []
    for row in range(height - 1, -1, -1):
        cells = "".join(
            cell_html(look, (row, column), owner, tone, row * width + column if stage else None) for column in range(width)
        )
        rows.append(f'<div class="row">{cells}</div>')
    stage_attribute = f' data-stage="{stage}"' if stage else ""
    side_html = f'<div class="side">{side}</div>' if side else ""
    return f'<div class="field"><div class="well"{stage_attribute}>{"".join(rows)}</div>{side_html}</div>'


def next_piece_html(cells: falling_pieces.Cells, look: str) -> str:
    """The next piece, drawn beside the well under the word next."""
    owner = {cell: 0 for cell in cells}
    height = max(row for row, _ in cells) + 1
    width = max(column for _, column in cells) + 1
    rows = []
    for row in range(height - 1, -1, -1):
        drawn = "".join(cell_html(look, (row, column), owner, NEXT_PIECE_TONE) for column in range(width))
        rows.append('<div class="row">' + drawn + "</div>")
    return span("t-muted", "next") + "".join(rows)


def with_falling(owner: Owner, placement: falling_pieces.Placement, rows_up: int) -> Owner:
    """The board with a placement's piece drawn this many rows above its spot, as the next piece number.

    Raises:
        CheckFailed: The lifted piece leaves the well or overlaps the stack.
    """
    lifted = dict(owner)
    for row, column in placement.cells:
        cell = (placement.floor + rows_up + row, placement.left + column)
        require(cell not in owner and cell[0] < WELL_HEIGHT, "the falling piece must be whole, in the well, clear of the stack")
        lifted[cell] = max(owner.values(), default=-1) + 1
    return lifted


def shapes_of(squares: int) -> int:
    """How many shapes join this many squares edge to edge, a mirror image counting as its own shape."""
    grown = {((0, 0),)}
    for _ in range(squares - 1):
        grown = {
            falling_pieces.normalise([*shape, (row + row_step, column + column_step)])
            for shape in grown
            for row, column in shape
            for row_step, column_step in SIDE_STEPS
            if (row + row_step, column + column_step) not in shape
        }
    return len({min(falling_pieces.turns(shape)) for shape in grown})


require(
    shapes_of(FOUR_SQUARES) == len(FOUR) == FOUR_SQUARE_SHAPE_COUNT
    and shapes_of(FIVE_SQUARES) == len(FIVE) == FIVE_SQUARE_SHAPE_COUNT,
    "the piece sets are not every shape of four and of five squares",
)


# ---------- a well of bricks, each piece in a shade ----------


def brick(shade: int | None) -> str:
    """One square of a piece, a brick in a shade."""
    return f'<span class="pc et eb el er tone{shade}">  </span>'


def brick_well(owner: Owner, shade_of: Callable[[int], int | None], *, marked: frozenset[Cell] = frozenset(), side: str = "") -> str:
    """A well of bricks, each piece in the shade given for its number, with what sits beside it.

    The marked squares, if any, show the solver's next spot.
    """
    rows = []
    for row in range(WELL_HEIGHT - 1, -1, -1):
        cells = ""
        for column in range(WELL_WIDTH):
            number = owner.get((row, column))
            if number is not None:
                cells += brick(shade_of(number))
            elif (row, column) in marked:
                cells += span("tg", "··")
            else:
                cells += "<span>  </span>"
        rows.append(f'<div class="row">{cells}</div>')
    side_html = f'<div class="side">{side}</div>' if side else ""
    return f'<div class="field"><div class="well">{"".join(rows)}</div>{side_html}</div>'
