"""Falling pieces that must fill a well exactly, for the mockups: shapes, a tiler, and the steps a page plays.

Rows count up from the floor. A piece only ever lands flush: every column it covers must meet the
stack with no gap under it, because a gap under a piece can never be filled once lines stay.
"""

import random

FOUR_SQUARE_SHAPES = {
    "I": [(0, 0), (0, 1), (0, 2), (0, 3)],
    "J": [(0, 0), (0, 1), (0, 2), (1, 0)],
    "L": [(0, 0), (0, 1), (0, 2), (1, 2)],
    "O": [(0, 0), (0, 1), (1, 0), (1, 1)],
    "S": [(0, 0), (0, 1), (1, 1), (1, 2)],
    "T": [(0, 0), (0, 1), (0, 2), (1, 1)],
    "Z": [(0, 1), (0, 2), (1, 0), (1, 1)],
}

# The twelve five-square shapes. A falling piece cannot be flipped, so each mirror image is its own piece.
FIVE_SQUARE_SHAPES = {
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


def normalise(cells) -> tuple:
    low_row = min(row for row, _ in cells)
    low_column = min(column for _, column in cells)
    return tuple(sorted((row - low_row, column - low_column) for row, column in cells))


def turns(cells) -> list[tuple]:
    seen = []
    current = normalise(cells)
    for _ in range(4):
        if current not in seen:
            seen.append(current)
        current = normalise([(column, -row) for row, column in current])
    return seen


def column_profile(cells):
    """Per column: (lowest row, squares). None when a column has a gap inside it, which cannot land flush."""
    width = max(column for _, column in cells) + 1
    profile = []
    for column in range(width):
        rows = sorted(row for row, at in cells if at == column)
        if rows != list(range(rows[0], rows[0] + len(rows))):
            return None
        profile.append((rows[0], len(rows)))
    return profile


def piece_set(shapes: dict, *, with_mirrors: bool = False) -> dict:
    """Name to the list of (cells, profile) it can land as."""
    pieces = {}
    for name, cells in shapes.items():
        forms = {name: cells}
        if with_mirrors:
            mirrored = normalise([(row, -column) for row, column in cells])
            if mirrored not in turns(cells):
                forms[name + "'"] = mirrored
        for form_name, form_cells in forms.items():
            landings = [(turned, column_profile(turned)) for turned in turns(form_cells)]
            pieces[form_name] = [(turned, profile) for turned, profile in landings if profile is not None]
    return pieces


def flush_landings(heights, well_height, landings):
    """Every (cells, left column, floor row) at which one of a piece's turns lands flush on the stack."""
    found = []
    width = len(heights)
    for cells, profile in landings:
        for left in range(width - len(profile) + 1):
            floor = heights[left] - profile[0][0]
            if floor < 0:
                continue
            if any(heights[left + at] - low != floor for at, (low, _) in enumerate(profile)):
                continue
            if any(floor + low + squares > well_height for low, squares in profile):
                continue
            found.append((cells, left, floor))
    return found


def land(heights, cells, left, floor):
    after = list(heights)
    for row, column in cells:
        after[left + column] = max(after[left + column], floor + row + 1)
    return after


class OutOfBudget(Exception):
    pass


def fill_well(width, height, pieces, rng, *, budget=200_000, start_heights=None):
    """A list of (name, cells, left, floor) that fills the well exactly, the solver choosing each piece."""
    placements = []
    used = {name: 0 for name in pieces}
    nodes = 0

    def search(heights):
        nonlocal nodes
        if all(column == height for column in heights):
            return True
        nodes += 1
        if nodes > budget:
            raise OutOfBudget
        lowest = min(range(width), key=lambda column: (heights[column], column))
        choices = []
        for name, landings in pieces.items():
            for cells, left, floor in flush_landings(heights, height, landings):
                covers_lowest = any(left + column == lowest and floor + row == heights[lowest] for row, column in cells)
                if covers_lowest:
                    choices.append((used[name] + rng.random(), name, cells, left, floor))
        for _, name, cells, left, floor in sorted(choices, key=lambda choice: choice[0]):
            placements.append((name, cells, left, floor))
            used[name] += 1
            if search(land(heights, cells, left, floor)):
                return True
            used[name] -= 1
            placements.pop()
        return False

    found = search(list(start_heights) if start_heights else [0] * width)
    return (placements if found else None), nodes


def seven_bag(rng, count):
    names = sorted(FOUR_SQUARE_SHAPES)
    order = []
    while len(order) < count:
        bag = names[:]
        rng.shuffle(bag)
        order.extend(bag)
    return order[:count]


def fits_in_order(width, height, pieces, order) -> bool:
    """Whether pieces arriving in this fixed order can fill the well exactly, landing flush every time."""
    dead = set()

    def search(at, heights):
        if at == len(order):
            return all(column == height for column in heights)
        key = (at, tuple(heights))
        if key in dead:
            return False
        for cells, left, floor in flush_landings(heights, height, pieces[order[at]]):
            if search(at + 1, land(heights, cells, left, floor)):
                return True
        dead.add(key)
        return False

    return search(0, [0] * width)


def piece_of_each_cell(width, height, placements, count=None):
    """(row, column) to the number of the piece that covers it, for the first `count` placements."""
    owner = {}
    for number, (_, cells, left, floor) in enumerate(placements[:count]):
        for row, column in cells:
            owner[(floor + row, left + column)] = number
    return owner


if __name__ == "__main__":
    four = piece_set(FOUR_SQUARE_SHAPES)
    five = piece_set(FIVE_SQUARE_SHAPES, with_mirrors=True)
    print("four-square turns that can land flush:", {name: len(forms) for name, forms in four.items()})
    print("five-square pieces:", len(five), "turns that can land flush:", sum(len(forms) for forms in five.values()))
    for width, height in ((12, 12), (10, 12)):
        tiling, nodes = fill_well(width, height, four, random.Random(1))
        print(f"four-square, {width} by {height}: {len(tiling)} pieces, {nodes} search steps")
    tiling, nodes = fill_well(10, 12, five, random.Random(1))
    print(f"five-square, 10 by 12: {len(tiling)} pieces, {nodes} search steps")
    steps_needed = []
    for seed in range(200):
        _, nodes = fill_well(12, 12, four, random.Random(seed))
        steps_needed.append(nodes)
    steps_needed.sort()
    print("12 by 12, 200 seeds, search steps: least", steps_needed[0], "median", steps_needed[100], "most", steps_needed[-1])
    for width, height in ((6, 6), (8, 6), (8, 8)):
        pieces_needed = width * height // 4
        tries = 300
        filled = sum(fits_in_order(width, height, four, seven_bag(random.Random(seed), pieces_needed)) for seed in range(tries))
        print(f"random order, {width} by {height} ({pieces_needed} pieces): {filled} of {tries} orders can fill the well exactly")
