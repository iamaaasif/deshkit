"""Checks for arguments."""

from collections.abc import Iterable
from typing import Any

from .errors import DeshkitError


def one_of(name: str, value: Any, allowed: Iterable[str]) -> None:
    if not isinstance(value, str) or value not in allowed:
        raise DeshkitError("invalid_argument", f"{name} must be {', '.join(allowed)}")


def whole(name: str, value: Any, low: int, high: int) -> None:
    if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
        raise DeshkitError("invalid_argument", f"{name} must be a whole number from {low} to {high}")


def text(name: str, value: Any) -> str:
    if not isinstance(value, str):
        raise DeshkitError("invalid_argument", f"{name} must be a string")
    return value
