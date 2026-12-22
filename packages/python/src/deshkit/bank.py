"""The scheduled banks."""

from dataclasses import dataclass
from functools import cache
from typing import Literal

from ._data import load, rows
from ._options import one_of

BankType = Literal["state", "specialised", "private", "islamic", "foreign", "digital"]


@dataclass(frozen=True, slots=True)
class Bank:
    id: str
    name_en: str
    name_bn: str
    short_name: str
    type: BankType
    website: str | None
    status: Literal["active", "merging", "not_operating"]
    note: str | None


@cache
def _all() -> tuple[Bank, ...]:
    return tuple(Bank(**row) for row in rows(load("banks")))


def banks(*, type: BankType | None = None) -> list[Bank]:
    """The scheduled banks on Bangladesh Bank's list."""
    if type is not None:
        one_of("type", type, ("state", "specialised", "private", "islamic", "foreign", "digital"))
    return [b for b in _all() if type is None or b.type == type]
