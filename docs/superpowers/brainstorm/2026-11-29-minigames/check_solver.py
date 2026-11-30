"""Known answers for the search in `falling_pieces.py`, run before any measurement that leans on it.

Run it alone with `python3 check_solver.py`, or call `run_checks()`. Each check is a case whose
answer is known by hand, so a change to the search that breaks one stops the measurement.
"""

import itertools
import random

import falling_pieces
from evidence_checks import require

FOUR = falling_pieces.piece_set(falling_pieces.FOUR_SQUARE_SHAPES)
PIECE_SQUARES = 4

# Columns 0 and 2 to 3 stand at 2, columns 1 and 4 at 3. An S on columns 2 to 4 and then an L on
# columns 0 to 2 fill it flush, and that is the only order of two that does. No flush piece covers
# the lowest, leftmost open square first, so the search finds nothing.
FILLABLE_BUT_NOT_BY_THIS_SEARCH = falling_pieces.Well(5, 4, (2, 3, 2, 2, 3))

# Four lone open squares on top: four squares to fill, and no four-square piece fits a lone square.
NO_FILLING_EXISTS = falling_pieces.Well(12, 12, (11, 12, 11, 12, 11, 12, 11, 12, 12, 12, 12, 12))


def check_one_row_takes_one_flat_piece() -> None:
    """A well four wide and one high is filled by one I lying flat."""
    search = falling_pieces.fill_well(falling_pieces.Well.empty(4, 1), FOUR, random.Random(0))
    require(search.outcome is falling_pieces.Outcome.FILLED, f"a well 4 by 1 ended {search.outcome.value}")
    require(
        search.placements == (falling_pieces.Placement("I", ((0, 0), (0, 1), (0, 2), (0, 3)), 0, 0),),
        f"a well 4 by 1 was filled by {search.placements}",
    )


def check_exhausted_is_not_impossible() -> None:
    """The search runs out of choices on a board that two pieces fill, so running out proves nothing."""
    search = falling_pieces.fill_well(FILLABLE_BUT_NOT_BY_THIS_SEARCH, FOUR, random.Random(0))
    require(search.outcome is falling_pieces.Outcome.EXHAUSTED, f"the search ended {search.outcome.value} on the board it is known to miss")
    orders = itertools.product(sorted(FOUR), repeat=FILLABLE_BUT_NOT_BY_THIS_SEARCH.open_squares // PIECE_SQUARES)
    filling_orders = [order for order in orders if falling_pieces.fits_in_order(FILLABLE_BUT_NOT_BY_THIS_SEARCH, FOUR, order)]
    require(filling_orders == [("S", "L")], f"the board the search is known to miss is filled by {filling_orders}, not by an S then an L")


def check_lone_squares_cannot_be_filled() -> None:
    """A board whose open squares are four lone ones is exhausted, never filled."""
    search = falling_pieces.fill_well(NO_FILLING_EXISTS, FOUR, random.Random(0))
    require(search.outcome is falling_pieces.Outcome.EXHAUSTED, f"four lone squares ended {search.outcome.value}")


def check_a_spent_budget_is_reported() -> None:
    """A search stopped by its budget says so, and counts one step past it."""
    search = falling_pieces.fill_well(falling_pieces.Well.empty(12, 12), FOUR, random.Random(0), budget=3)
    require(search.outcome is falling_pieces.Outcome.OUT_OF_BUDGET, f"a budget of 3 steps ended {search.outcome.value}")
    require(search.steps == 4 and search.placements == (), f"a spent budget reported {search.steps} steps and {search.placements}")


def check_a_well_refuses_what_cannot_be() -> None:
    """A stack that does not fit its well, or squares no piece count can fill, is refused."""
    for width, height, heights in ((3, 4, (0, 0)), (3, 4, (0, 5, 0)), (3, 4, (0, -1, 0))):
        try:
            falling_pieces.Well(width, height, heights)
        except falling_pieces.WellError:
            continue
        require(False, f"a well {width} by {height} took the heights {heights}")
    try:
        falling_pieces.fill_well(falling_pieces.Well(4, 4, (1, 0, 0, 0)), FOUR, random.Random(0))
    except falling_pieces.WellError:
        return
    require(False, "fifteen open squares were searched for four-square pieces")


CHECKS = (
    check_one_row_takes_one_flat_piece,
    check_exhausted_is_not_impossible,
    check_lone_squares_cannot_be_filled,
    check_a_spent_budget_is_reported,
    check_a_well_refuses_what_cannot_be,
)


def run_checks() -> int:
    """Run every check and return how many there are.

    Raises:
        CheckFailed: One of them does not hold.
    """
    for check in CHECKS:
        check()
    return len(CHECKS)


if __name__ == "__main__":
    print(f"{run_checks()} checks passed")
