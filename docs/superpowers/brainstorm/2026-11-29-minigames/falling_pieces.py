"""Falling pieces that must fill a well exactly, for the mockups: shapes, a search that fills a well, and which piece covers each square.

Rows count up from the floor. A piece only ever lands flush: every column it covers must meet the
stack with no gap under it, because a gap under a piece can never be filled once lines stay.
"""

import random
from collections.abc import Sequence
from dataclasses import dataclass
from enum import Enum
from typing import NamedTuple

Cell = tuple[int, int]
"""One square as (row, column), rows counting up from the floor."""

Cells = tuple[Cell, ...]
"""The squares of one piece, sorted, with its lowest row and leftmost column at 0."""

DEFAULT_BUDGET = 200_000
"""The most search steps `fill_well` takes when its caller names no limit."""

FOUR_SQUARE_SHAPES: dict[str, list[Cell]] = {
    "I": [(0, 0), (0, 1), (0, 2), (0, 3)],
    "J": [(0, 0), (0, 1), (0, 2), (1, 0)],
    "L": [(0, 0), (0, 1), (0, 2), (1, 2)],
    "O": [(0, 0), (0, 1), (1, 0), (1, 1)],
    "S": [(0, 0), (0, 1), (1, 1), (1, 2)],
    "T": [(0, 0), (0, 1), (0, 2), (1, 1)],
    "Z": [(0, 1), (0, 2), (1, 0), (1, 1)],
}

# The twelve five-square shapes. A falling piece cannot be flipped, so each mirror image is its own piece.
FIVE_SQUARE_SHAPES: dict[str, list[Cell]] = {
    "F": [(0, 1), (1, 0), (1, 1), (2, 1), (2, 2)],
    "I": [(0, 0), (0, 1), (0, 2), (0, 3), (0, 4)],
    "L": [(0, 0), (0, 1), (0, 2), (0, 3), (1, 0)],
    "N": [(0, 0), (0, 1), (1, 1), (1, 2), (1, 3)],
    "P": [(0, 0), (0, 1), (1, 0), (1, 1), (2, 0)],
    "T": [(0, 1), (1, 1), (2, 0), (2, 1), (2, 2)],
    "U": [(0, 0), (0, 1), (0, 2), (1, 0), (1, 2)],
    "V": [(0, 0), (0, 1), (0, 2), (1, 0), (2, 0)],
    "W": [(0, 0), (0, 1), (1, 1), (1, 2), (2, 2)],
    "X": [(0, 1), (1, 0), (1, 1), (1, 2), (2, 1)],
    "Y": [(0, 0), (0, 1), (0, 2), (0, 3), (1, 1)],
    "Z": [(0, 1), (0, 2), (1, 1), (2, 0), (2, 1)],
}


class WellError(ValueError):
    """A well that cannot exist, or one these pieces can never fill."""


class NotFilled(Exception):
    """A search that had to fill its well and did not."""


class ColumnRun(NamedTuple):
    """One column of a turned piece: the lowest row it has there, and how many squares."""

    lowest_row: int
    squares: int


class Turn(NamedTuple):
    """One way round a piece can land: its squares, and what each of its columns rests on.

    Take turns from `piece_set`, which works the profile out from the squares: a tuple made by hand can
    hold a profile that does not match them, and nothing here would notice.
    """

    cells: Cells
    profile: tuple[ColumnRun, ...]


class Landing(NamedTuple):
    """A turn set down flush: its squares, its leftmost column, and the well row its own row 0 sits in."""

    cells: Cells
    left: int
    floor: int


class Placement(NamedTuple):
    """One piece of a filling: its name and where it landed."""

    name: str
    cells: Cells
    left: int
    floor: int


class Outcome(Enum):
    """How a search for a filling ended."""

    FILLED = "filled"
    # Every choice was tried. This search found no filling, which does not prove that none exists:
    # it only ever tries a piece that covers the lowest, leftmost open square.
    EXHAUSTED = "exhausted"
    OUT_OF_BUDGET = "out of budget"


class Search(NamedTuple):
    """What `fill_well` found: how it ended, the pieces in landing order (none unless filled), and its steps.

    Only `fill_well` makes one, and keeps the placements empty unless the well was filled.
    """

    outcome: Outcome
    placements: tuple[Placement, ...]
    steps: int


@dataclass(frozen=True)
class Well:
    """A well and how high the stack stands in each column, with no gap under any square."""

    width: int
    height: int
    heights: tuple[int, ...]

    def __post_init__(self) -> None:
        """Keep the heights as a tuple, so a list given for them cannot change the well later, and refuse a stack that does not fit.

        Raises:
            WellError: the heights are not one per column, or one is outside the well.
        """
        object.__setattr__(self, "heights", tuple(self.heights))
        if len(self.heights) != self.width:
            raise WellError(f"{len(self.heights)} column heights for a well {self.width} wide")
        if any(not 0 <= column <= self.height for column in self.heights):
            raise WellError(f"a column height outside 0 to {self.height}: {self.heights}")

    @classmethod
    def empty(cls, width: int, height: int) -> "Well":
        """A well with nothing in it."""
        return cls(width, height, (0,) * width)

    @property
    def open_squares(self) -> int:
        """How many squares are still to fill."""
        return self.width * self.height - sum(self.heights)


def normalise(cells: Sequence[Cell]) -> Cells:
    """The same squares moved so the lowest row and leftmost column are 0, in sorted order."""
    low_row = min(row for row, _ in cells)
    low_column = min(column for _, column in cells)
    return tuple(sorted((row - low_row, column - low_column) for row, column in cells))


def turns(cells: Sequence[Cell]) -> list[Cells]:
    """Each different way round a piece can be, by quarter turns. In this frame, rows counting up, a turn is anticlockwise."""
    seen: list[Cells] = []
    current = normalise(cells)
    for _ in range(4):
        if current not in seen:
            seen.append(current)
        current = normalise([(column, -row) for row, column in current])
    return seen


def column_profile(cells: Cells) -> tuple[ColumnRun, ...] | None:
    """Per column: the lowest row and the squares there. None when a column has a gap inside it, which cannot land flush."""
    width = max(column for _, column in cells) + 1
    profile = []
    for column in range(width):
        rows = sorted(row for row, at in cells if at == column)
        if rows != list(range(rows[0], rows[0] + len(rows))):
            return None
        profile.append(ColumnRun(rows[0], len(rows)))
    return tuple(profile)


def piece_set(shapes: dict[str, list[Cell]], *, with_mirrors: bool = False) -> dict[str, list[Turn]]:
    """Each piece's name to the turns it can land as. With mirrors, a mirror image that is a new piece is named with a prime."""
    pieces = {}
    for name, cells in shapes.items():
        forms: dict[str, Sequence[Cell]] = {name: cells}
        if with_mirrors:
            mirrored = normalise([(row, -column) for row, column in cells])
            if mirrored not in turns(cells):
                forms[name + "'"] = mirrored
        for form_name, form_cells in forms.items():
            profiled = [(turned, column_profile(turned)) for turned in turns(form_cells)]
            pieces[form_name] = [Turn(turned, profile) for turned, profile in profiled if profile is not None]
    return pieces


def squares_per_piece(pieces: dict[str, list[Turn]]) -> int:
    """How many squares each piece of a set has, read from its first piece."""
    return len(next(iter(pieces.values()))[0].cells)


# The game's pieces, and the five-square set page 3 also drew. Every script that measures or draws them takes them from here.
FOUR_SQUARE_PIECES = piece_set(FOUR_SQUARE_SHAPES)
FIVE_SQUARE_PIECES = piece_set(FIVE_SQUARE_SHAPES, with_mirrors=True)


def _flush_landings(heights: Sequence[int], well_height: int, turns_of_piece: Sequence[Turn]) -> list[Landing]:
    found = []
    width = len(heights)
    for cells, profile in turns_of_piece:
        for left in range(width - len(profile) + 1):
            floor = heights[left] - profile[0].lowest_row
            if floor < 0:
                continue
            if any(heights[left + at] - low != floor for at, (low, _) in enumerate(profile)):
                continue
            if any(floor + low + squares > well_height for low, squares in profile):
                continue
            found.append(Landing(cells, left, floor))
    return found


def _stack_after(heights: Sequence[int], landing: Landing) -> list[int]:
    after = list(heights)
    for row, column in landing.cells:
        after[landing.left + column] = max(after[landing.left + column], landing.floor + row + 1)
    return after


def flush_landings(well: Well, turns_of_piece: Sequence[Turn]) -> list[Landing]:
    """Every place one of a piece's turns lands flush on the stack and stays inside the well."""
    return _flush_landings(well.heights, well.height, turns_of_piece)


def landed(well: Well, landing: Landing) -> Well:
    """The well after a piece has landed there."""
    return Well(well.width, well.height, tuple(_stack_after(well.heights, landing)))


class _BudgetSpent(Exception):
    """Unwinds a search that has taken more steps than it was allowed."""


def fill_well(well: Well, pieces: dict[str, list[Turn]], random_source: random.Random, *, budget: int = DEFAULT_BUDGET) -> Search:
    """Search for pieces that fill the well exactly from where its stack stands, the search choosing each piece.

    It always fills the lowest, leftmost open square, trying each flush landing that covers it, the
    piece used least so far first, and backs up when a choice cannot be finished. Boards exist that
    can be filled and that this search cannot fill, because the piece that must go down first does
    not cover that square.

    Args:
        well: The well and the stack to start from.
        pieces: Each piece's name to the turns it can land as, from `piece_set`.
        random_source: Breaks ties between pieces used equally often, so each seed gives another filling.
        budget: The most search steps to take.

    Returns:
        How the search ended, the placements in landing order when it filled the well, and the steps it took.

    Raises:
        WellError: The open squares are not a multiple of a piece's squares, so no filling can exist.
    """
    piece_squares = squares_per_piece(pieces)
    if well.open_squares % piece_squares:
        raise WellError(f"{well.open_squares} open squares cannot be filled by pieces of {piece_squares}")
    width, height = well.width, well.height
    placements: list[Placement] = []
    used = {name: 0 for name in pieces}
    steps = 0

    def search(heights: Sequence[int]) -> bool:
        nonlocal steps
        if all(column == height for column in heights):
            return True
        steps += 1
        if steps > budget:
            raise _BudgetSpent
        lowest = min(range(width), key=lambda column: (heights[column], column))
        choices = []
        for name, turns_of_piece in pieces.items():
            for landing in _flush_landings(heights, height, turns_of_piece):
                covers_lowest = any(
                    landing.left + column == lowest and landing.floor + row == heights[lowest] for row, column in landing.cells
                )
                if covers_lowest:
                    choices.append((used[name] + random_source.random(), name, landing))
        for _, name, landing in sorted(choices, key=lambda choice: choice[0]):
            placements.append(Placement(name, landing.cells, landing.left, landing.floor))
            used[name] += 1
            if search(_stack_after(heights, landing)):
                return True
            used[name] -= 1
            placements.pop()
        return False

    try:
        found = search(list(well.heights))
    except _BudgetSpent:
        return Search(Outcome.OUT_OF_BUDGET, (), steps)
    if not found:
        return Search(Outcome.EXHAUSTED, (), steps)
    return Search(Outcome.FILLED, tuple(placements), steps)


def must_fill(well: Well, pieces: dict[str, list[Turn]], random_source: random.Random, *, budget: int = DEFAULT_BUDGET) -> Search:
    """`fill_well` for a caller that cannot go on without a filling.

    Raises:
        NotFilled: The search ran out of choices or of budget.
    """
    search = fill_well(well, pieces, random_source, budget=budget)
    if search.outcome is not Outcome.FILLED:
        raise NotFilled(f"the search ended {search.outcome.value} after {search.steps} steps")
    return search


def seven_bag(random_source: random.Random, count: int) -> list[str]:
    """An order of four-square pieces dealt from shuffled bags of the seven, each shape once a bag."""
    names = sorted(FOUR_SQUARE_SHAPES)
    order: list[str] = []
    while len(order) < count:
        bag = names[:]
        random_source.shuffle(bag)
        order.extend(bag)
    return order[:count]


def independent_picks(random_source: random.Random, count: int) -> list[str]:
    """An order of four-square pieces, each picked at random with no memory of the last."""
    names = sorted(FOUR_SQUARE_SHAPES)
    return [random_source.choice(names) for _ in range(count)]


def fits_in_order(well: Well, pieces: dict[str, list[Turn]], order: Sequence[str]) -> bool:
    """Whether pieces arriving in this fixed order can fill the well exactly, landing flush every time. Every landing is tried."""
    dead = set()

    def search(at: int, heights: Sequence[int]) -> bool:
        if at == len(order):
            return all(column == well.height for column in heights)
        key = (at, tuple(heights))
        if key in dead:
            return False
        for landing in _flush_landings(heights, well.height, pieces[order[at]]):
            if search(at + 1, _stack_after(heights, landing)):
                return True
        dead.add(key)
        return False

    return search(0, list(well.heights))


def piece_of_each_cell(placements: Sequence[Placement], count: int | None = None) -> dict[Cell, int]:
    """Each filled (row, column) to the number of the piece that covers it, for the first `count` placements, or all of them."""
    owner = {}
    for number, placement in enumerate(placements[:count]):
        for row, column in placement.cells:
            owner[(placement.floor + row, placement.left + column)] = number
    return owner
