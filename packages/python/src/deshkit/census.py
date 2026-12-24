"""Population of places in the census."""

from dataclasses import dataclass
from functools import cache

from ._data import load, rows
from .errors import DeshkitError
from .geo import get_place


@dataclass(frozen=True, slots=True)
class Population:
    place_id: str
    population: int
    male: int | None
    """Male, female and hijra are known for divisions and districts only."""
    female: int | None
    hijra: int | None
    census_year: int


@cache
def _by_place() -> dict[str, Population]:
    return {row["place_id"]: Population(**row) for row in rows(load("population"))}


def population(id: str) -> Population | None:
    """The population of a division, district, upazila or city corporation, as counted in the 2022 census.

    None for a place that is newer than the census. The figure of an upazila includes the part of a city corporation
    that lies in it.
    """
    place = get_place(id)
    if place.level == "union":
        raise DeshkitError("not_found", "there are no figures for unions")
    return _by_place().get(place.id)


def populations() -> list[Population]:
    """Every figure of the 2022 census, for exports."""
    return list(_by_place().values())
