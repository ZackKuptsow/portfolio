"""Known answers for the maze and its three searches in `perfect_maze.py`, run before any measurement that leans on them.

Run it alone with `python3 check_maze.py`, or call `run_checks()`. `check_pages.py` cannot stand in
for it: the few mazes the pages draw come out the same when a tile's neighbours are taken in
another order, and most mazes do not.
"""

import hashlib
import json
import random

import perfect_maze
from evidence_checks import require

SEEDS = 400
CELLS_ACROSS, CELLS_DOWN = perfect_maze.MOCK_CELLS
# For each search, sha256 over its steps and counts on each maze of seeds 0 to 399, the walker seeded
# as `perfect_maze.walker_seed` says. Recorded on 2026-11-30 from code that still gave the one digest
# then kept for all three, 3c5edf7a1eb732e38077bec58290cd46acf84fdcf68a04e7712988cca9c555c4, which the
# searches gave when the pages were drawn. So a change the pages do not show still shows here, by name.
SEARCH_DIGESTS = {
    "flood": "0df2365862f33c882e6392127761ac0223410d8d6bd75ec1e4246e68326d23b8",
    "walker": "a7460c5327ad2ce9c26fb382c2e6e1a562cdb06df87317df148084a21f8004fd",
    "dead ends": "f088e74ac3025a058928a2d55c47517477f925ec7ff55a43967a9c460105ac56",
}
# (row step, column step), written out here and not read from the module, so the check does not follow a change there.
RIGHT, DOWN, LEFT, UP = (0, 1), (1, 0), (0, -1), (-1, 0)
# A tile with this many open neighbours or more is a junction, where the order the neighbours come in shows.
JUNCTION_NEIGHBOURS = 3


def mazes() -> list[perfect_maze.Maze]:
    """The mazes the checks and the measurements (`maze_measures.py`) share: the page's size, seeds 0 to 399."""
    return [perfect_maze.Maze(CELLS_ACROSS, CELLS_DOWN, seed) for seed in range(SEEDS)]


def search_runs(maze: perfect_maze.Maze) -> dict[str, perfect_maze.SearchRun]:
    """The three searches on one maze, by name, the walker seeded as `perfect_maze.walker_seed` says."""
    return {
        "flood": perfect_maze.flood_steps(maze),
        "walker": perfect_maze.walker_steps(maze, random.Random(perfect_maze.walker_seed(maze.seed)).choice),
        "dead ends": perfect_maze.dead_end_steps(maze),
    }


def check_neighbours_come_right_down_left_up() -> None:
    """A tile's open neighbours are listed right, down, left, up, on every open tile of the page's maze."""
    maze = perfect_maze.Maze(CELLS_ACROSS, CELLS_DOWN, perfect_maze.MOCK_SEED)
    with_three_or_more = 0
    for tile in maze.open_tiles():
        beside = [perfect_maze.Tile(tile.row + row_step, tile.column + column_step) for row_step, column_step in (RIGHT, DOWN, LEFT, UP)]
        expected = [neighbour for neighbour in beside if maze.is_open(neighbour)]
        require(maze.neighbours(tile) == expected, f"the neighbours of {tile} come as {maze.neighbours(tile)}, not {expected}")
        with_three_or_more += len(expected) >= JUNCTION_NEIGHBOURS
    require(with_three_or_more > 0, "the page's maze has no junction, so the order of neighbours was not put to the test")


def check_every_maze_is_perfect() -> None:
    """Every maze is a tree: one fewer joins than open tiles, the exit's gap aside, and every open tile reached."""
    for maze in mazes():
        open_tiles = maze.open_tiles()
        joins = sum(len(maze.neighbours(tile)) for tile in open_tiles) // 2
        require(joins == len(open_tiles) - 1, f"the maze of seed {maze.seed} has {joins} joins for {len(open_tiles)} open tiles")
        distance, _ = maze.distances(maze.start)
        require(len(distance) == len(open_tiles), f"the maze of seed {maze.seed} has open tiles the start cannot reach")


def check_two_seeds_give_two_mazes() -> None:
    """No two of the 400 seeds carve the same maze."""
    grids = {tuple(maze.open_tiles()) for maze in mazes()}
    require(len(grids) == SEEDS, f"{SEEDS} seeds carved {len(grids)} different mazes")


def check_the_searches_end_on_one_way_out() -> None:
    """The flood, the walker and the dead-end filling each report the same way out, the length of the path itself."""
    for maze in mazes():
        way_out = len(maze.path(maze.start)) - 1
        for name, run in search_runs(maze).items():
            require(run.counts["path"] == way_out, f"seed {maze.seed}: {name} ends on {run.counts['path']} tiles, the way out is {way_out}")


def search_digests() -> dict[str, str]:
    """For each search, the digest of every step and count it makes over the 400 mazes."""
    digests = {name: hashlib.sha256() for name in SEARCH_DIGESTS}
    for maze in mazes():
        for name, run in search_runs(maze).items():
            digests[name].update(json.dumps([[list(step) for step in run.steps], run.counts], sort_keys=True).encode("utf-8"))
    return {name: digest.hexdigest() for name, digest in digests.items()}


def check_the_searches_are_the_ones_that_drew_the_pages() -> None:
    """The three searches give, step for step, what they gave when the pages were drawn. A failure names each one that moved."""
    found = search_digests()
    moved = [name for name, recorded in SEARCH_DIGESTS.items() if found[name] != recorded]
    require(
        not moved,
        f"the steps of {' and '.join(moved)} changed on some maze of seeds 0 to {SEEDS - 1} (digest now"
        f" {', '.join(found[name] for name in moved)}). Run check_pages.py next; a change meant to be made"
        " records the new digest here and runs maze_measures.py again.",
    )


CHECKS = (
    check_neighbours_come_right_down_left_up,
    check_every_maze_is_perfect,
    check_two_seeds_give_two_mazes,
    check_the_searches_end_on_one_way_out,
    check_the_searches_are_the_ones_that_drew_the_pages,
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
