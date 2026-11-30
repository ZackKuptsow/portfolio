"""A perfect maze carved from a seed, and the three searches the maze pages play on it.

Pages 1 to 4, 6 and 7 draw these mazes, with the looks in maze_drawing.py; build_page2.py, where
they began, keeps the stills other pages take. Rows and columns count from the top left, and every
search takes a tile's neighbours in the order right, down, left, up.
"""

import random
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import NamedTuple

from evidence_checks import require

FLOOD_MILLISECONDS = 3600
WALK_MILLISECONDS = 5200
SHORTEST_FLOOD_TICK_MILLISECONDS = 12
SHORTEST_WALK_TICK_MILLISECONDS = 8
FILL_TICK_MILLISECONDS = 70
PATH_CHUNK_MILLISECONDS = 16
PATH_CHUNK_TILES = 2
MILLISECONDS_A_SECOND = 1000

# The one-letter code a page's player reads for each mark a search paints.
FILL_CODE = "f"
HEAD_CODE = "h"
PATH_CODE = "p"
PLAYER_CODE = "w"
SEEN_CODE = "s"

# The maze the pages play their searches on: its size in cells, and its seed.
MOCK_CELLS = (14, 6)
MOCK_SEED = 326
# A walker's turns are seeded from its maze's seed by this rule: one seed for each maze, in the checks
# (check_maze.py) and the measurements (maze-measures.json). The pages do otherwise: build_page2.py seeds every
# maze's walker with the seed of maze 326 (its WALKER_SEED), page 4's five other mazes included. The
# pages were drawn so and stay as he saw them, and the measured figures are not affected.
WALKER_SEED_FACTOR = 31
WALKER_SEED_OFFSET = 5


def walker_seed(maze_seed: int) -> int:
    """The seed of a walker's turns for the maze of a seed. The walker takes a turn at random, so it is not steered to the exit.

    The pages use this for maze 326 alone and seed every maze's walker with that (see the comment above).
    """
    return maze_seed * WALKER_SEED_FACTOR + WALKER_SEED_OFFSET


class Tile(NamedTuple):
    """One square of a maze's tile grid, by row and column from the top left."""

    row: int
    column: int


# (row step, column step) of each carving move: right, left, down, up. Each seed's maze depends on this order.
CARVE_STEPS = ((0, 1), (0, -1), (1, 0), (-1, 0))
# (row step, column step) to a tile's neighbours: right, down, left, up. The order the searches play in depends on it.
NEIGHBOUR_STEPS = ((0, 1), (1, 0), (0, -1), (-1, 0))


def carved_tiles(width: int, height: int, random_source: random.Random) -> list[list[bool]]:
    """Carve a perfect maze by the recursive backtracker and return its tile grid, True where open.

    The carving walks the cells by (row, column) on the cell grid, and opens each cell it reaches and
    the tile between that cell and the one it came from. The method gives long winding corridors.
    """
    tiles = [[False] * (2 * width + 1) for _ in range(2 * height + 1)]
    seen = {(0, 0)}
    stack = [(0, 0)]
    tiles[1][1] = True
    while stack:
        row, column = stack[-1]
        choices = [
            (row + row_step, column + column_step)
            for row_step, column_step in CARVE_STEPS
            if 0 <= row + row_step < height
            and 0 <= column + column_step < width
            and (row + row_step, column + column_step) not in seen
        ]
        if not choices:
            stack.pop()
            continue
        next_row, next_column = random_source.choice(choices)
        tiles[2 * next_row + 1][2 * next_column + 1] = True
        tiles[row + next_row + 1][column + next_column + 1] = True
        seen.add((next_row, next_column))
        stack.append((next_row, next_column))
    return tiles


@dataclass(frozen=True)
class Maze:
    """A perfect maze on a tile grid: tiles at an odd row and an odd column are cells, the tiles between them walls or gaps.

    The grid is carved from the seed when the maze is made, and cannot change after. The way in is the
    top left cell, and the way out a gap in the right wall beside the bottom right cell.
    """

    width: int
    height: int
    seed: int
    _tiles: tuple[tuple[bool, ...], ...] = field(init=False, repr=False, compare=False)

    def __post_init__(self) -> None:
        """Carve the grid from the seed and open the exit."""
        tiles = carved_tiles(self.width, self.height, random.Random(self.seed))
        tiles[self.exit.row][self.exit.column] = True
        object.__setattr__(self, "_tiles", tuple(tuple(row) for row in tiles))

    @property
    def rows(self) -> int:
        """How many rows of tiles the grid has."""
        return 2 * self.height + 1

    @property
    def columns(self) -> int:
        """How many columns of tiles the grid has."""
        return 2 * self.width + 1

    @property
    def start(self) -> Tile:
        """The top left cell, where you go in."""
        return Tile(1, 1)

    @property
    def exit(self) -> Tile:
        """The gap in the right wall beside the bottom right cell."""
        return Tile(2 * self.height - 1, 2 * self.width)

    def is_open(self, tile: tuple[int, int]) -> bool:
        """Whether a tile is inside the grid and open."""
        row, column = tile
        return 0 <= row < self.rows and 0 <= column < self.columns and self._tiles[row][column]

    def is_wall(self, tile: tuple[int, int]) -> bool:
        """Whether a tile is inside the grid and a wall. A tile outside the grid is neither."""
        row, column = tile
        return 0 <= row < self.rows and 0 <= column < self.columns and not self._tiles[row][column]

    def neighbours(self, tile: tuple[int, int]) -> list[Tile]:
        """The open tiles beside a tile, in the order right, down, left, up."""
        row, column = tile
        beside = (Tile(row + row_step, column + column_step) for row_step, column_step in NEIGHBOUR_STEPS)
        return [neighbour for neighbour in beside if self.is_open(neighbour)]

    def index(self, tile: tuple[int, int]) -> int:
        """A tile's number, counted along each row from the top left, which is how the page's players name it."""
        row, column = tile
        return row * self.columns + column

    def open_tiles(self) -> list[Tile]:
        """Every open tile, row by row."""
        return [Tile(row, column) for row in range(self.rows) for column in range(self.columns) if self._tiles[row][column]]

    def distances(self, start: Tile) -> tuple[dict[Tile, int], dict[Tile, Tile | None]]:
        """Breadth first from a tile: each reachable tile's distance, and the tile it was reached from.

        Both dicts hold the tiles in the order the search found them.
        """
        distance = {start: 0}
        came_from: dict[Tile, Tile | None] = {start: None}
        queue = deque([start])
        while queue:
            tile = queue.popleft()
            for neighbour in self.neighbours(tile):
                if neighbour not in distance:
                    distance[neighbour] = distance[tile] + 1
                    came_from[neighbour] = tile
                    queue.append(neighbour)
        return distance, came_from

    def path(self, start: Tile) -> list[Tile]:
        """The way out from a tile to the exit, both ends included."""
        _, came_from = self.distances(start)
        tiles = []
        tile: Tile | None = self.exit
        while tile is not None:
            tiles.append(tile)
            tile = came_from[tile]
        return tiles[::-1]


# ---------- the three searches, as steps a page plays ----------

Change = list[int | str]
"""One tile repainted, as [its index, its mark code]: the form page 2's player reads. Page 3's is `build_page3.StageChange`."""

class Step(NamedTuple):
    """One tick of a search: how long it lasts, and the changes made in it. The page's data holds it as a pair."""

    milliseconds: int
    changes: list[Change]


class SearchRun(NamedTuple):
    """A search played as steps, and the counts the page quotes for it."""

    steps: list[Step]
    counts: dict[str, int]


def chunks(items: list[Tile], size: int) -> list[list[Tile]]:
    """The items in runs of this size, the last run shorter if they do not divide."""
    return [items[at : at + size] for at in range(0, len(items), size)]


def path_steps(maze: Maze, tiles: list[Tile]) -> list[Step]:
    """The way out drawn in, a few tiles a tick, in the order given."""
    return [
        Step(PATH_CHUNK_MILLISECONDS, [[maze.index(tile), PATH_CODE] for tile in part]) for part in chunks(tiles, PATH_CHUNK_TILES)
    ]


def flood_steps(maze: Maze) -> SearchRun:
    """The flood, breadth first from the start: a ring of tiles a tick until it touches the exit, then the way back."""
    distance, _ = maze.distances(maze.start)
    reach = distance[maze.exit]
    by_distance: dict[int, list[Tile]] = {}
    for tile, away in distance.items():
        if 0 < away <= reach:
            by_distance.setdefault(away, []).append(tile)
    tick = max(SHORTEST_FLOOD_TICK_MILLISECONDS, FLOOD_MILLISECONDS // reach)
    steps = [Step(tick, [[maze.index(tile), SEEN_CODE] for tile in by_distance[at]]) for at in range(1, reach + 1)]
    way_back = maze.path(maze.start)[:0:-1]
    steps += path_steps(maze, way_back)
    return SearchRun(steps, {"explored": sum(len(tiles) for tiles in by_distance.values()), "path": len(way_back)})


def walker_steps(maze: Maze, choose_turn: Callable[[list[Tile]], Tile]) -> SearchRun:
    """The walker, depth first: one explorer walks until a dead end, backs up, and takes another turn.

    Args:
        maze: The maze to walk.
        choose_turn: Picks the next tile from the fresh neighbours, given in the order right, down, left, up.
            The pages pass `random.Random(WALKER_SEED).choice`, a new one for each maze (build_page2's `seeded_walker_steps`).

    Returns:
        The moves as steps, and how many tiles it explored and how long its way out is.
    """
    stack = [maze.start]
    visited = {maze.start}
    moves = []
    while stack[-1] != maze.exit:
        current = stack[-1]
        fresh = [tile for tile in maze.neighbours(current) if tile not in visited]
        if fresh:
            turn = choose_turn(fresh)
            visited.add(turn)
            stack.append(turn)
            left_behind = PLAYER_CODE if current == maze.start else PATH_CODE
            moves.append([[maze.index(current), left_behind], [maze.index(turn), HEAD_CODE]])
        else:
            stack.pop()
            moves.append([[maze.index(current), SEEN_CODE], [maze.index(stack[-1]), HEAD_CODE]])
    moves.append([[maze.index(maze.exit), PATH_CODE], [maze.index(maze.start), PLAYER_CODE]])
    tick = max(SHORTEST_WALK_TICK_MILLISECONDS, WALK_MILLISECONDS // len(moves))
    return SearchRun([Step(tick, changes) for changes in moves], {"explored": len(visited) - 1, "path": len(stack) - 1})


def dead_end_steps(maze: Maze) -> SearchRun:
    """Dead-end filling: every dead end closes a tile a tick until only the way out is open, which is then drawn in.

    Raises:
        CheckFailed: What is left open is not the way out, which a perfect maze rules out.
    """
    still_open = set(maze.open_tiles())
    ends = {maze.start, maze.exit}
    steps: list[Step] = []
    filled = 0
    while True:
        dead = [
            tile
            for tile in still_open
            if tile not in ends and sum(1 for neighbour in maze.neighbours(tile) if neighbour in still_open) == 1
        ]
        if not dead:
            break
        still_open -= set(dead)
        filled += len(dead)
        steps.append(Step(FILL_TICK_MILLISECONDS, [[maze.index(tile), FILL_CODE] for tile in sorted(dead)]))
    way_out = maze.path(maze.start)[1:]
    require(set(way_out) | {maze.start} == still_open, "what is left open after the filling is not the way out")
    steps += path_steps(maze, way_out)
    return SearchRun(steps, {"filled": filled, "path": len(way_out)})
