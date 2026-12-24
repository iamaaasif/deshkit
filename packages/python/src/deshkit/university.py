"""The universities."""

from dataclasses import dataclass
from functools import cache
from typing import Literal

from ._data import load, rows
from ._district import read_district
from ._options import one_of

UniversityType = Literal["public", "private", "international"]


@dataclass(frozen=True, slots=True)
class University:
    id: str
    name_en: str
    name_bn: str
    type: UniversityType
    district_id: str | None
    """The district of the address on the list. None when the list has no address."""
    established: int | None
    website: str | None


@cache
def _all() -> tuple[University, ...]:
    return tuple(University(**row) for row in rows(load("universities")))


def universities(*, type: UniversityType | None = None, district_id: str | None = None) -> list[University]:
    """The universities on the lists of the University Grants Commission, without those that it says are closed."""
    if type is not None:
        one_of("type", type, ("public", "private", "international"))
    district = read_district(district_id)
    return [u for u in _all() if type in (None, u.type) and district in (None, u.district_id)]
