"""Two measurements for the spec: the steps the well-filling search takes, and how often it finishes a board in play.

A board in play is modelled as the game plays it: pieces come at random, each lands flush somewhere
at random, and a full row clears. A piece that has no flush landing where the board stands is drawn
again and counted, because in play it would leave a gap, and the solve does not finish a board with
a gap. So every figure here is for boards with no gap: boards on which exactly N pieces landed, full
rows clearing.

Run it with `python3 solver_limits.py`. It checks the search against known answers first
(`check_solver.py`), and writes `solver-limits.json` once, when every measurement is in.
"""

import json
import random
from dataclasses import dataclass

import check_solver
import falling_pieces
import folders
from evidence_checks import require

WIDTH = 12
HEIGHT = 12
LIMIT = 20_000
FINISH_LIMIT = 4_000
TRIES_TO_FINISH = 3
SEEDS = 200
BOARDS = 40
PIECES_DOWN = (6, 12, 18, 24)
BOARD_SEED_BASE = 10_000
TRY_SEED_STEP = 31
FOUR = falling_pieces.FOUR_SQUARE_PIECES
PIECE_SQUARES = falling_pieces.squares_per_piece(FOUR)
RESULT_FILE = folders.HERE / "solver-limits.json"


@dataclass(frozen=True)
class PlayedBoard:
    """A board in play with no gap: where its stack stands, and what it took to get there.

    It refuses a board that play could not have made, so no figure is taken from one.
    """

    well: falling_pieces.Well
    pieces_landed: int
    rows_cleared: int
    draws_with_no_flush_landing: int

    def __post_init__(self) -> None:
        """Refuse a board whose squares are not its pieces less its cleared rows, or that has a full row standing.

        Raises:
            CheckFailed: The squares do not add up, or the lowest row is full, which play would have cleared.
        """
        squares = sum(self.well.heights)
        expected = PIECE_SQUARES * self.pieces_landed - self.well.width * self.rows_cleared
        require(
            squares == expected,
            f"a board of {self.pieces_landed} pieces and {self.rows_cleared} cleared rows holds {squares} squares, not {expected}",
        )
        require(min(self.well.heights) == 0, f"a board in play was left with a full row standing: {self.well.heights}")


def rows_cleared_from(well: falling_pieces.Well) -> tuple[falling_pieces.Well, int]:
    """The well after its full rows have cleared, and how many did. With no gap, the full rows are the lowest ones."""
    full_rows = min(well.heights)
    return falling_pieces.Well(well.width, well.height, tuple(column - full_rows for column in well.heights)), full_rows


def board_in_play(random_source: random.Random, pieces: int) -> PlayedBoard:
    """Play random pieces onto an empty well until this many have landed flush, clearing full rows as play does.

    A piece with no flush landing is counted and drawn again. A board on which no piece of any shape
    can land flush stops early, so its `pieces_landed` is short of `pieces` and the caller leaves it out.

    Raises:
        CheckFailed: The board is not one play could make (see `PlayedBoard`).
    """
    well = falling_pieces.Well.empty(WIDTH, HEIGHT)
    names = sorted(FOUR)
    landed = rows_cleared = draws_with_no_flush_landing = 0
    while landed < pieces:
        landings = falling_pieces.flush_landings(well, FOUR[random_source.choice(names)])
        if not landings:
            draws_with_no_flush_landing += 1
            if not any(falling_pieces.flush_landings(well, FOUR[name]) for name in names):
                break
            continue
        well, full_rows = rows_cleared_from(falling_pieces.landed(well, random_source.choice(landings)))
        landed += 1
        rows_cleared += full_rows
    return PlayedBoard(well, landed, rows_cleared, draws_with_no_flush_landing)


def empty_well_steps() -> dict[str, int]:
    """How many steps the search takes to fill an empty well, over a run of seeds, against the limit.

    Raises:
        CheckFailed: The search ran out of choices on an empty well, or no seed's search filled it within the limit.
    """
    searches = [
        falling_pieces.fill_well(falling_pieces.Well.empty(WIDTH, HEIGHT), FOUR, random.Random(seed), budget=LIMIT)
        for seed in range(SEEDS)
    ]
    require(
        all(search.outcome is not falling_pieces.Outcome.EXHAUSTED for search in searches),
        "the search ran out of choices on an empty well, which it can always fill",
    )
    steps_when_found = sorted(search.steps for search in searches if search.outcome is falling_pieces.Outcome.FILLED)
    require(
        bool(steps_when_found),
        f"none of {SEEDS} seeds filled an empty well within {LIMIT} steps, so there are no steps to take a median of",
    )
    return {
        "seeds": SEEDS,
        "found_within_limit": len(steps_when_found),
        "passed_the_limit": SEEDS - len(steps_when_found),
        "median_steps_when_found": steps_when_found[len(steps_when_found) // 2],
        "most_steps_when_found": steps_when_found[-1],
    }


def finishing_boards(pieces: int) -> dict[str, int]:
    """How often the search finishes a board on which this many pieces landed, full rows clearing, in up to three tries.

    Every count after `boards_drawn` is over the boards on which every piece landed, the one set measured.
    """
    boards = [board_in_play(random.Random(BOARD_SEED_BASE + seed), pieces) for seed in range(BOARDS)]
    finished = first_try = search_exhausted = 0
    for seed, board in enumerate(boards):
        if board.pieces_landed < pieces:
            continue
        outcomes = [
            falling_pieces.fill_well(board.well, FOUR, random.Random(seed * TRY_SEED_STEP + attempt), budget=FINISH_LIMIT).outcome
            for attempt in range(TRIES_TO_FINISH)
        ]
        if outcomes[0] is falling_pieces.Outcome.FILLED:
            first_try += 1
        if falling_pieces.Outcome.FILLED in outcomes:
            finished += 1
        elif falling_pieces.Outcome.EXHAUSTED in outcomes:
            search_exhausted += 1
    measured = [board for board in boards if board.pieces_landed == pieces]
    draws_with_no_flush_landing = sum(board.draws_with_no_flush_landing for board in measured)
    return {
        "boards_drawn": BOARDS,
        "boards_on_which_every_piece_landed": len(measured),
        "finished_within_the_tries": finished,
        "finished_on_the_first_try": first_try,
        # Every choice was tried and no filling found. Not a proof that none exists: see falling_pieces.Outcome.
        "search_exhausted": search_exhausted,
        "passed_the_limit_on_every_try": len(measured) - finished - search_exhausted,
        "boards_on_which_a_row_cleared": sum(1 for board in measured if board.rows_cleared),
        "boards_on_which_every_piece_drawn_could_land_flush": sum(1 for board in measured if not board.draws_with_no_flush_landing),
        "pieces_drawn": sum(board.pieces_landed for board in measured) + draws_with_no_flush_landing,
        "pieces_drawn_with_no_flush_landing": draws_with_no_flush_landing,
    }


def flush_landings_on_an_empty_floor() -> dict[str, int]:
    """For each shape, how many ways it lands flush on an empty floor. A shape with none always leaves a gap there."""
    floor = falling_pieces.Well.empty(WIDTH, HEIGHT)
    return {name: len(falling_pieces.flush_landings(floor, FOUR[name])) for name in sorted(FOUR)}


def main() -> None:
    """Check the search, take both measurements, and write them to `solver-limits.json`."""
    print(f"{check_solver.run_checks()} checks of the search passed", flush=True)
    result = {
        "limit": LIMIT,
        "empty_well": empty_well_steps(),
        "flush_landings_on_an_empty_floor": flush_landings_on_an_empty_floor(),
        "finishing_a_board": {"limit": FINISH_LIMIT, "tries": TRIES_TO_FINISH},
    }
    print(json.dumps(result["empty_well"]), flush=True)
    for pieces in PIECES_DOWN:
        result["finishing_a_board"][f"{pieces} pieces down"] = finishing_boards(pieces)
        print(pieces, json.dumps(result["finishing_a_board"][f"{pieces} pieces down"]), flush=True)
    RESULT_FILE.write_text(json.dumps(result, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
