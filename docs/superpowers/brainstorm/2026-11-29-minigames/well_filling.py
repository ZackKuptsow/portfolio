"""The measurements taken before page 3: can pieces in a random order fill a well, and how long the choosing search takes.

Run it with `python3 well_filling.py`. It takes a few minutes, and writes `well-filling.json`
once, when every measurement is in. The search is checked against known answers first.
"""

import json
import random
from collections.abc import Callable
from pathlib import Path

import check_solver
import falling_pieces

WELL_WIDTH = 12
WELL_HEIGHT = 12
SEEDS = 200
ORDERS_TRIED = 300
SMALL_WELLS = ((6, 6), (8, 6), (8, 8))
PIECE_SQUARES = 4
FOUR = falling_pieces.piece_set(falling_pieces.FOUR_SQUARE_SHAPES)
FIVE = falling_pieces.piece_set(falling_pieces.FIVE_SQUARE_SHAPES, with_mirrors=True)
RESULT_FILE = Path(__file__).with_name("well-filling.json")

OrderMaker = Callable[[random.Random, int], list[str]]


def steps_to_fill_an_empty_well() -> dict[str, int]:
    """How many steps the search that chooses its pieces takes to fill an empty well, over a run of seeds.

    Raises:
        NotFilled: A seed's search ended without a filling inside the default budget.
    """
    well = falling_pieces.Well.empty(WELL_WIDTH, WELL_HEIGHT)
    steps = sorted(falling_pieces.must_fill(well, FOUR, random.Random(seed)).steps for seed in range(SEEDS))
    return {"seeds": SEEDS, "least_steps": steps[0], "median_steps": steps[SEEDS // 2], "most_steps": steps[-1]}


def orders_that_fill(width: int, height: int, make_order: OrderMaker) -> int:
    """Of a run of random orders, how many can fill this well exactly when each piece must land flush."""
    pieces_needed = width * height // PIECE_SQUARES
    well = falling_pieces.Well.empty(width, height)
    return sum(
        falling_pieces.fits_in_order(well, FOUR, make_order(random.Random(seed), pieces_needed)) for seed in range(ORDERS_TRIED)
    )


def random_orders() -> dict[str, dict[str, int]]:
    """For each small well: how many random orders fill it, dealt from bags of seven and picked one at a time."""
    result = {}
    for width, height in SMALL_WELLS:
        result[f"{width} by {height}"] = {
            "orders_tried": ORDERS_TRIED,
            "pieces": width * height // PIECE_SQUARES,
            # How page 3's figures were taken: each shape once in every seven pieces.
            "filled_from_shuffled_bags_of_seven": orders_that_fill(width, height, falling_pieces.seven_bag),
            # How the game deals: each piece picked with no memory of the last.
            "filled_from_independent_picks": orders_that_fill(width, height, falling_pieces.independent_picks),
        }
        print(f"{width} by {height}", json.dumps(result[f"{width} by {height}"]), flush=True)
    return result


def main() -> None:
    """Check the search, take the measurements, and write them to `well-filling.json`."""
    print(f"{check_solver.run_checks()} checks of the search passed", flush=True)
    result = {
        "four_square_turns_that_land_flush": {name: len(turns) for name, turns in sorted(FOUR.items())},
        "five_square_pieces": len(FIVE),
        "five_square_turns_that_land_flush": sum(len(turns) for turns in FIVE.values()),
        "empty_well_12_by_12": steps_to_fill_an_empty_well(),
    }
    print(json.dumps(result["empty_well_12_by_12"]), flush=True)
    result["random_orders"] = random_orders()
    RESULT_FILE.write_text(json.dumps(result, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
