"""Divisions, districts, upazilas, city corporations and unions."""

from dataclasses import dataclass
from functools import cache
from math import asin, cos, floor, radians, sin, sqrt
from typing import Literal

from ._data import load, rows
from ._options import one_of, text, whole
from ._search import Entry, MatchKind, make_entry, match_names, query_keys
from .errors import DeshkitError
from .text import clean

Level = Literal["division", "district", "city_corporation", "upazila", "union"]
LEVELS: tuple[Level, ...] = ("division", "district", "city_corporation", "upazila", "union")
_EARTH_KM = 6371.0088


@dataclass(frozen=True, slots=True)
class Alias:
    name: str
    lang: Literal["en", "bn"]
    kind: Literal["former", "alternative", "short", "misspelling"]


@dataclass(frozen=True, slots=True, kw_only=True)
class Place:
    id: str
    """Deshkit's own id, such as ``ds-2019``. It never changes."""
    bbs_code: str | None
    """Code of the Bangladesh Bureau of Statistics."""
    iso_code: str | None = None
    """ISO 3166-2 code, for divisions and districts."""
    level: Level = "union"
    name_en: str
    name_bn: str
    aliases: tuple[Alias, ...]
    parent_id: str | None
    lat: float | None
    """Centre point. A few unions have none."""
    lon: float | None
    area_sqkm: float | None = None
    website: str | None
    valid_from: str | None
    valid_to: str | None
    replaced_by: str | None
    """Set when the unit no longer exists, such as a union that a city corporation took over."""


@dataclass(frozen=True, slots=True)
class PlaceMatch:
    place: Place
    parents: tuple[Place, ...]
    """The place above it, then the one above that."""
    match: MatchKind
    name: str
    """The name that matched, in the spelling Deshkit has."""


@dataclass(frozen=True, slots=True)
class NearestPlace:
    place: Place
    parents: tuple[Place, ...]
    distance_km: float


@cache
def _places(unions: bool) -> dict[str, Place]:
    """Unions are read only when they are needed: they are most of the data."""
    names: dict[str, list[Alias]] = {}
    for row in rows(load("aliases")):
        names.setdefault(row.pop("id"), []).append(Alias(**row))
    table = load("unions" if unions else "places")
    return {r["id"]: Place(**r, aliases=tuple(names.get(r["id"], ()))) for r in rows(table)}


@cache
def _codes(unions: bool) -> dict[str, Place]:
    places = _places(unions).values()
    return {code: p for p in places for code in (p.bbs_code, p.iso_code) if code}


@cache
def _children(unions: bool) -> dict[str, list[Place]]:
    out: dict[str, list[Place]] = {}
    for place in _places(unions).values():
        if place.parent_id and _current(place):
            out.setdefault(place.parent_id, []).append(place)
    return out


def _current(place: Place) -> bool:
    return place.valid_to is None and place.replaced_by is None


def _check_level(level: Level | None) -> None:
    if level is not None:
        one_of("level", level, LEVELS)


def get_place(code: str) -> Place:
    """Find a place by its Deshkit id, BBS code or ISO 3166-2 code: ``ds-2019``, ``2019`` or ``BD-08``."""
    key = clean(text("code", code))
    for unions in (False, True):
        found = _places(unions).get(key.lower()) or _codes(unions).get(key.upper())
        if found:
            return found
    raise DeshkitError("not_found", "no place has the id or code given")


def list_places(level: Level, *, include_former: bool = False) -> list[Place]:
    """Every current place of one level. With ``include_former`` also those that no longer exist."""
    one_of("level", level, LEVELS)
    return [p for p in _places(level == "union").values() if p.level == level and (include_former or _current(p))]


def children(id: str, *, level: Level | None = None) -> list[Place]:
    """The places directly below, or all of one level below when ``level`` is given."""
    place = get_place(id)
    _check_level(level)
    own = [*_children(False).get(place.id, ())]
    if place.level == "upazila":
        own += _children(True).get(place.id, ())
    if level is None:
        return own
    return [q for p in own for q in ([p] if p.level == level else children(p.id, level=level))]


def parents(id: str) -> tuple[Place, ...]:
    """The places above, nearest first."""
    out = []
    above = get_place(id).parent_id
    while above:
        place = get_place(above)
        out.append(place)
        above = place.parent_id
    return tuple(out)


@cache
def _entries() -> list[Entry[Place]]:
    return [
        make_entry(p, p.id, (p.name_en, p.name_bn), (a.name for a in p.aliases), LEVELS.index(p.level))
        for unions in (False, True)
        for p in _places(unions).values()
        if _current(p)
    ]


def search_places(
    query: str, *, level: Level | None = None, within_id: str | None = None, limit: int = 10
) -> list[PlaceMatch]:
    """Search by name in Bangla or English. Former names, other spellings and small mistakes are found too.

    ``within_id`` keeps only places inside that one. ``limit`` is 1 to 100.
    """
    _check_level(level)
    whole("limit", limit, 1, 100)
    keys = query_keys(query)
    entries = _entries()
    if level is not None:
        entries = [e for e in entries if e.item.level == level]
    if within_id is not None:
        inside = get_place(within_id).id
        entries = [e for e in entries if any(p.id == inside for p in parents(e.id))]
    return [PlaceMatch(p, parents(p.id), match, name) for p, match, name in match_names(entries, keys, limit)]


def distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    a = (
        sin(radians(lat2 - lat1) / 2) ** 2
        + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lon2 - lon1) / 2) ** 2
    )
    return 2 * _EARTH_KM * asin(sqrt(a))


def nearest_place(lat: float, lon: float, *, level: Level | None = None) -> NearestPlace:
    """The upazila or city corporation whose centre point is nearest, or the nearest place of ``level``.

    Near a border this can be the neighbour of the place the point is in; use the boundaries when that matters.
    """
    _check_level(level)
    # A box around Bangladesh, with a little room for the coast and the border.
    if not (20.3 <= lat <= 26.9 and 87.8 <= lon <= 92.9):
        raise DeshkitError("out_of_range", "the point is not in Bangladesh")
    # Cities are not in an upazila, so upazilas and city corporations together cover the country.
    levels: tuple[Level, ...] = ("upazila", "city_corporation") if level is None else (level,)
    km, place = min(
        (
            (distance_km(lat, lon, p.lat, p.lon), p)
            for name in levels
            for p in list_places(name)
            if p.lat is not None and p.lon is not None
        ),
        key=lambda found: found[0],
    )
    return NearestPlace(place, parents(place.id), floor(km * 10 + 0.5) / 10)
