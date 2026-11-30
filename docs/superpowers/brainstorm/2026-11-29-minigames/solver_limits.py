"""Two measurements for the spec: how often the well-filling search passes a limit, and how often it can finish a board."""

import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import falling_pieces as fp  # noqa: E402

WIDTH = 12
HEIGHT = 12
LIMIT = 20_000
FINISH_LIMIT = 4_000
TRIES_TO_FINISH = 3
SEEDS = 200
BOARDS = 40
FOUR = fp.piece_set(fp.FOUR_SQUARE_SHAPES)


def steps_or_none(seed: int, start_heights=None, limit: int = LIMIT):
    try:
        placements, steps = fp.fill_well(WIDTH, HEIGHT, FOUR, random.Random(seed), budget=limit, start_heights=start_heights)
    except fp.OutOfBudget:
        return None
    return steps if placements is not None else -1


def board_someone_played(rng: random.Random, pieces: int):
    """Column heights after this many random pieces, each landed flush somewhere at random: no gap under any."""
    heights = [0] * WIDTH
    names = sorted(FOUR)
    for _ in range(pieces):
        landings = fp.flush_landings(heights, HEIGHT, FOUR[rng.choice(names)])
        if not landings:
            continue
        cells, left, floor = rng.choice(landings)
        heights = fp.land(heights, cells, left, floor)
    return heights


empty = [steps_or_none(seed) for seed in range(SEEDS)]
found = sorted(steps for steps in empty if steps is not None)
result = {
    "limit": LIMIT,
    "empty_well": {
        "seeds": SEEDS,
        "found_within_limit": len(found),
        "passed_the_limit": sum(1 for steps in empty if steps is None),
        "median_steps_when_found": found[len(found) // 2],
        "most_steps_when_found": found[-1],
    },
    "finishing_a_board": {"limit": FINISH_LIMIT, "tries": TRIES_TO_FINISH},
}
out = Path(__file__).with_name("solver-limits.json")
out.write_text(json.dumps(result, indent=2), encoding="utf-8")
print(json.dumps(result["empty_well"]), flush=True)
for pieces in (6, 12, 18, 24):
    finished = 0
    proved_impossible = 0
    first_try = 0
    for seed in range(BOARDS):
        heights = board_someone_played(random.Random(10_000 + seed), pieces)
        outcomes = [steps_or_none(seed * 31 + attempt, heights, FINISH_LIMIT) for attempt in range(TRIES_TO_FINISH)]
        if outcomes[0] is not None and outcomes[0] >= 0:
            first_try += 1
        if any(steps is not None and steps >= 0 for steps in outcomes):
            finished += 1
        elif any(steps == -1 for steps in outcomes):
            proved_impossible += 1
    result["finishing_a_board"][f"{pieces} pieces down"] = {
        "boards": BOARDS,
        "finished_within_the_tries": finished,
        "finished_on_the_first_try": first_try,
        "no_filling_exists": proved_impossible,
        "gave_up": BOARDS - finished - proved_impossible,
    }
    out.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(pieces, json.dumps(result["finishing_a_board"][f"{pieces} pieces down"]), flush=True)
