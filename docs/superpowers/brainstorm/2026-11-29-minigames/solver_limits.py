"""Two measurements for the spec: the steps the well-filling search takes, and how often it finishes a board in play.

A board in play is modelled as the game plays it: pieces come at random, each lands flush somewhere
at random, and a full row clears. A piece that has no flush landing where the board stands is drawn
again and counted, because in play it would leave a gap, and the solve does not finish a board with
a gap. So every figure here is for a board with no gap that holds exactly the pieces its label says.

Run it with `python3 solver_limits.py`. It checks the search against known answers first
(`check_solver.py`), and writes `solver-limits.json` once, when every measurement is in.
"""

import json
import random
from dataclasses import dataclass
from pathlib import Path

import check_solver
import falling_pieces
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
PIECE_SQUARES = 4
FOUR = falling_pieces.piece_set(falling_pieces.FOUR_SQUARE_SHAPES)
RESULT_FILE = Path(__file__).with_name("solver-limits.json")


@dataclass(frozen=True)
class PlayedBoard:
    """A board in play with no gap: where its stack stands, and what it took to get there."""

    well: falling_pieces.Well
    pieces_landed: int
    rows_cleared: int
    draws_with_no_flush_landing: int


def rows_cleared_from(well: falling_pieces.Well) -> tuple[falling_pieces.Well, int]:
    """The well after its full rows have cleared, and how many did. With no gap, the full rows are the lowest ones."""
    full_rows = min(well.heights)
    return falling_pieces.Well(well.width, well.height, tuple(column - full_rows for column in well.heights)), full_rows


def board_in_play(random_source: random.Random, pieces: int) -> PlayedBoard:
    """Play random pieces onto an empty well until this many have landed flush, clearing full rows as play does.

    A piece with no flush landing is counted and drawn again. A board on which no piece of any shape
    can land flush stops early, so its `pieces_landed` is short of `pieces` and the caller leaves it out.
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
    require(
        sum(well.heights) == PIECE_SQUARES * landed - WIDTH * rows_cleared,
        f"a board of {landed} pieces and {rows_cleared} cleared rows holds {sum(well.heights)} squares",
    )
    require(min(well.heights) == 0, f"a board in play was left with a full row standing: {well.heights}")
    return PlayedBoard(well, landed, rows_cleared, draws_with_no_flush_landing)


def empty_well_steps() -> dict[str, int]:
    """How many steps the search takes to fill an empty well, over a run of seeds, against the limit."""
    searches = [
        falling_pieces.fill_well(falling_pieces.Well.empty(WIDTH, HEIGHT), FOUR, random.Random(seed), budget=LIMIT)
        for seed in range(SEEDS)
    ]
    require(
        all(search.outcome is not falling_pieces.Outcome.EXHAUSTED for search in searches),
        "the search ran out of choices on an empty well, which it can always fill",
    )
    steps_when_found = sorted(search.steps for search in searches if search.outcome is falling_pieces.Outcome.FILLED)
    return {
        "seeds": SEEDS,
        "found_within_limit": len(steps_when_found),
        "passed_the_limit": SEEDS - len(steps_when_found),
        "median_steps_when_found": steps_when_found[len(steps_when_found) // 2],
        "most_steps_when_found": steps_when_found[-1],
    }


def finishing_boards(pieces: int) -> dict[str, int]:
    """How often the search finishes a board in play that holds this many pieces, in up to three tries."""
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
    measured = sum(1 for board in boards if board.pieces_landed == pieces)
    draws_with_no_flush_landing = sum(board.draws_with_no_flush_landing for board in boards)
    return {
        "boards_drawn": BOARDS,
        "boards_holding_every_piece": measured,
        "finished_within_the_tries": finished,
        "finished_on_the_first_try": first_try,
        # Every choice was tried and no filling found. Not a proof that none exists: see falling_pieces.Outcome.
        "search_exhausted": search_exhausted,
        "passed_the_limit_on_every_try": measured - finished - search_exhausted,
        "boards_on_which_a_row_cleared": sum(1 for board in boards if board.rows_cleared),
        "boards_on_which_every_piece_drawn_could_land_flush": sum(1 for board in boards if not board.draws_with_no_flush_landing),
        "pieces_drawn": sum(board.pieces_landed for board in boards) + draws_with_no_flush_landing,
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
