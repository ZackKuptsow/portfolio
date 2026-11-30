"""Measurements of the maze's searches over many mazes: how much the walker backs up, and which maze is nearest the middle.

Run it with `python3 maze_measures.py`. It checks the maze against known answers first
(`check_maze.py`), and writes `maze-measures.json`. The mazes are the ones those checks run on
(`check_maze.mazes()`): the pages' own kind (`perfect_maze.Maze`, the recursive backtracker) at the
size of the pages' mock maze.
"""

import json
import random
from collections.abc import Callable
from dataclasses import dataclass

import check_maze
import folders
import perfect_maze

NEAREST_LISTED = 5
PERCENT = 100
RESULT_FILE = folders.HERE / "maze-measures.json"
MEASURES = ("path_tiles", "tiles_the_flood_looks_at", "walker_moves", "fill_ticks")

TurnChooser = Callable[[list[perfect_maze.Tile]], perfect_maze.Tile]


@dataclass(frozen=True)
class MazeMeasures:
    """What the three searches do on one maze."""

    seed: int
    path_tiles: int
    tiles_the_flood_looks_at: int
    walker_moves: int
    walker_moves_backing_up: int
    fixed_order_moves_backing_up: int
    fill_ticks: int


def first_turn(turns: list[perfect_maze.Tile]) -> perfect_maze.Tile:
    """The walker's choice under a fixed order: `Maze.neighbours` lists right, down, left, up, so the first is it."""
    return turns[0]


def walker_moves(maze: perfect_maze.Maze, choose_turn: TurnChooser) -> tuple[int, int]:
    """How many moves the walker makes to the exit, and how many of them are backing up."""
    walk = perfect_maze.walker_steps(maze, choose_turn)
    moves = len(walk.steps) - 1  # the last step is not a move: it marks the exit and the start once the walker is out
    return moves, moves - walk.counts["explored"]


def measure(maze: perfect_maze.Maze) -> MazeMeasures:
    """Run the three searches on one maze, the walker seeded from the maze's own seed."""
    flood = perfect_maze.flood_steps(maze)
    moves, backing_up = walker_moves(maze, random.Random(perfect_maze.walker_seed(maze.seed)).choice)
    _, fixed_order_backing_up = walker_moves(maze, first_turn)
    fill = perfect_maze.dead_end_steps(maze)
    return MazeMeasures(
        seed=maze.seed,
        path_tiles=flood.counts["path"],
        tiles_the_flood_looks_at=flood.counts["explored"],
        walker_moves=moves,
        walker_moves_backing_up=backing_up,
        fixed_order_moves_backing_up=fixed_order_backing_up,
        fill_ticks=sum(1 for step in fill.steps if step.milliseconds == perfect_maze.FILL_TICK_MILLISECONDS),
    )


def quartiles(values: list[float]) -> dict[str, float]:
    """The lower quartile, median and upper quartile of a list, each a value that is in the list."""
    ordered = sorted(values)
    count = len(ordered)
    return {"lower_quartile": ordered[count // 4], "median": ordered[count // 2], "upper_quartile": ordered[3 * count // 4]}


def distance_from_the_medians(maze: MazeMeasures, medians: dict[str, float]) -> float:
    """How far a maze is from the middle: over the four measures, the sum of |value - median| / median."""
    return sum(abs(getattr(maze, name) - medians[name]) / medians[name] for name in MEASURES)


def main() -> None:
    """Check the maze and its searches, measure every maze, and write the figures to `maze-measures.json`."""
    print(f"{check_maze.run_checks()} checks of the maze passed", flush=True)
    mazes = [measure(maze) for maze in check_maze.mazes()]
    medians = {name: quartiles([getattr(maze, name) for maze in mazes])["median"] for name in MEASURES}
    by_distance = sorted(mazes, key=lambda maze: distance_from_the_medians(maze, medians))
    share_backing_up = quartiles([PERCENT * maze.walker_moves_backing_up / maze.walker_moves for maze in mazes])
    page_maze = mazes[perfect_maze.MOCK_SEED]
    result = {
        "mazes": check_maze.SEEDS,
        "cells": list(perfect_maze.MOCK_CELLS),
        "maze_seeds": f"0 to {check_maze.SEEDS - 1}",
        "walker_seed": (
            f"maze seed * {perfect_maze.WALKER_SEED_FACTOR} + {perfect_maze.WALKER_SEED_OFFSET}, each maze's own here;"
            f" the pages seed every maze's walker with maze {perfect_maze.MOCK_SEED}'s,"
            f" {perfect_maze.walker_seed(perfect_maze.MOCK_SEED)}"
        ),
        "walker_taking_a_turn_at_random": {
            "percent_of_moves_backing_up": {name: round(value) for name, value in share_backing_up.items()},
        },
        "walker_with_the_fixed_order_right_down_left_up": {
            "moves_backing_up": quartiles([maze.fixed_order_moves_backing_up for maze in mazes]),
            "mazes_with_no_move_backing_up": sum(1 for maze in mazes if not maze.fixed_order_moves_backing_up),
        },
        "medians": medians,
        "distance": "over the four medians, the sum of |value - median| / median",
        "nearest_the_medians": [
            {"seed": maze.seed, "distance": round(distance_from_the_medians(maze, medians), 3)} for maze in by_distance[:NEAREST_LISTED]
        ],
        "the_page's_maze": {
            "seed": perfect_maze.MOCK_SEED,
            "place_among_the_mazes": by_distance.index(page_maze) + 1,
            **{name: getattr(page_maze, name) for name in MEASURES},
        },
    }
    RESULT_FILE.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result, indent=1))


if __name__ == "__main__":
    main()
