"""The one error type the library raises on purpose."""

from typing import Literal

ErrorKind = Literal[
    "invalid_date", "invalid_number", "out_of_range", "not_found", "year_not_covered", "invalid_argument"
]


class DeshkitError(ValueError):
    """Raised for bad input. ``kind`` is the same in all languages."""

    def __init__(self, kind: ErrorKind, message: str) -> None:
        super().__init__(message)
        self.kind: ErrorKind = kind
