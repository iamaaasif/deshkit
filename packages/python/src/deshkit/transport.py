"""Railway stations and airports."""

from dataclasses import dataclass
from functools import cache
from typing import Literal

from ._data import load, rows
from ._district import read_district


@dataclass(frozen=True, slots=True)
class RailwayStation:
    id: str
    name_en: str
    name_bn: str
    type: Literal["rail", "metro"]
    """``metro`` is a station of the Dhaka Metro Rail."""
    district_id: str
    upazila_id: str | None
    city_corporation_id: str | None
    lat: float
    lon: float


@dataclass(frozen=True, slots=True)
class Airport:
    id: str
    iata: str | None
    """None when the airport has no IATA code."""
    icao: str
    name_en: str
    name_bn: str
    scheduled_service: bool
    """Whether airlines fly there on a schedule."""
    district_id: str
    upazila_id: str | None
    city_corporation_id: str | None
    lat: float
    lon: float


@cache
def _stations() -> tuple[RailwayStation, ...]:
    return tuple(RailwayStation(**row) for row in rows(load("railway_stations")))


@cache
def _airports() -> tuple[Airport, ...]:
    return tuple(Airport(**row) for row in rows(load("airports")))


def railway_stations(*, district_id: str | None = None) -> list[RailwayStation]:
    """The railway and metro stations in use, or those of one district."""
    district = read_district(district_id)
    return [s for s in _stations() if district in (None, s.district_id)]


def airports() -> list[Airport]:
    """The airports with an ICAO code, also those that no airline uses."""
    return list(_airports())
