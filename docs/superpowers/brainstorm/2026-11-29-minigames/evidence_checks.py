"""Checks the evidence scripts stop on. An `assert` vanishes under `python -O`; these do not."""


class CheckFailed(Exception):
    """Something a script's output rests on is not as the script needs it."""


def require(condition: bool, message: str) -> None:
    """Stop the script when a condition its output rests on does not hold.

    Args:
        condition: What has to be true.
        message: What to say when it is not: the thing that is wrong, in a sentence.

    Raises:
        CheckFailed: The condition is false.
    """
    if not condition:
        raise CheckFailed(message)
