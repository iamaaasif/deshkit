"""Postcodes and post offices."""

import re
from dataclasses import dataclass
from functools import cache
from typing import Literal

from ._data import load, rows
from ._options import whole
from ._search import Entry, MatchKind, make_entry, match_names, query_keys
from .errors import DeshkitError
from .geo import get_place, parents
from .text import clean


@dataclass(frozen=True, slots=True)
class PostOffice:
    postcode: str
    name_en: str
    thana: str
    """Postal thana. It is a postal area, not always an upazila."""
    district_id: str
    upazila_id: str | None
    city_corporation_id: str | None
    link_method: Literal["thana_name", "metro_thana", "coordinates", "manual", "district"]
    """How the upazila or city corporation was found. ``district`` means neither is known."""
    lat: float
    lon: float


@dataclass(frozen=True, slots=True)
class PostcodeResult:
    postcode: str
    post_offices: tuple[PostOffice, ...]


@dataclass(frozen=True, slots=True)
class PostOfficeMatch:
    post_office: PostOffice
    match: MatchKind
    name: str


@cache
def _offices() -> list[PostOffice]:
    return [PostOffice(**row) for row in rows(load("post_offices"))]


@cache
def _entries() -> list[Entry[PostOffice]]:
    # The offices have English names only. The names of the upazila or city and of the district help to find them in
    # Bangla, and by both old and new names.
    out = []
    for office in _offices():
        area = get_place(office.upazila_id or office.city_corporation_id or office.district_id)
        areas = [p for p in (area, *parents(area.id)) if p.level != "division"]
        names = [n for p in areas for n in (p.name_en, p.name_bn, *(a.name for a in p.aliases))]
        out.append(make_entry(office, office.postcode, (office.name_en,), (office.thana, *names)))
    return out


def _read_district(id: str | None) -> str | None:
    if id is None:
        return None
    place = get_place(id)
    if place.level != "district":
        raise DeshkitError("invalid_argument", "district_id must be a district")
    return place.id


def post_offices(*, district_id: str | None = None) -> list[PostOffice]:
    """Every post office, or those of one district."""
    district = _read_district(district_id)
    return [o for o in _offices() if district is None or o.district_id == district]


def postcode_exists(code: str) -> bool:
    return any(o.postcode == code for o in _offices())


def lookup_postcode(code: str) -> PostcodeResult:
    """The post offices of a postcode, such as ``1000`` or ``১০০০``."""
    postcode = clean(str(code))
    if not re.fullmatch("[0-9]{4}", postcode):
        raise DeshkitError("invalid_argument", "a postcode has 4 digits")
    offices = tuple(o for o in _offices() if o.postcode == postcode)
    if not offices:
        raise DeshkitError("not_found", f"no post office has the postcode {postcode}")
    return PostcodeResult(postcode, offices)


def search_post_offices(query: str, *, district_id: str | None = None, limit: int = 10) -> list[PostOfficeMatch]:
    """Search by post office, postal thana, upazila, city or district, or by the first digits of a postcode."""
    whole("limit", limit, 1, 100)
    keys = query_keys(query)
    entries = _entries()
    district = _read_district(district_id)
    if district is not None:
        entries = [e for e in entries if e.item.district_id == district]
    digits = keys[0]
    if re.fullmatch("[0-9]+", digits):
        found = [e.item for e in entries if e.item.postcode.startswith(digits)][:limit]
        return [PostOfficeMatch(o, "exact" if o.postcode == digits else "prefix", o.postcode) for o in found]
    return [PostOfficeMatch(*found) for found in match_names(entries, keys, limit)]
