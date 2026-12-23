"""Public and bank holidays, and working days."""

import datetime as dt
import re
from collections import defaultdict
from dataclasses import dataclass
from functools import cache
from typing import Literal

from ._data import load, rows
from ._options import one_of, text, whole
from .calendar import DateInput, parse_date
from .errors import DeshkitError
from .text import clean

OfficeKind = Literal["government", "bank"]
HolidayCategory = Literal["general", "executive_order", "optional", "bank", "special"]
_CATEGORIES = ("general", "executive_order", "optional", "bank", "special")


@dataclass(frozen=True, slots=True, kw_only=True)
class Holiday:
    date: dt.date
    key: str
    """The same for a holiday every year, such as ``victory_day``."""
    name_en: str
    name_bn: str
    category: HolidayCategory
    community: Literal["muslim", "hindu", "christian", "buddhist", "ethnic_minorities"] | None
    """For optional holidays: whose holiday it is."""
    regions: tuple[str, ...]
    """Districts it applies to. Empty: the whole country."""
    closes: tuple[OfficeKind, ...]
    """Who closes. Empty for optional and cancelled holidays."""
    lunar: bool
    """The date depends on the moon and can still move while the status is ``scheduled``."""
    status: Literal["scheduled", "confirmed", "changed", "cancelled"]
    scheduled_date: dt.date | None
    """The date first announced, when it was changed."""
    verified: bool
    """False: known only from news reports."""
    documents: tuple[str, ...]
    """The official notices behind it."""

    def _closes(self, kind: OfficeKind, district: str | None) -> bool:
        return kind in self.closes and self._applies(district)

    def _applies(self, district: str | None) -> bool:
        return not self.regions or district in self.regions


@cache
def _by_year() -> dict[int, list[Holiday]]:
    data = load("holidays")
    out: dict[int, list[Holiday]] = {year: [] for year in data["years"]}
    for row in rows(data):
        date = dt.date.fromisoformat(row.pop("date"))
        moved = row.pop("scheduled_date")
        en, bn = data["names"][row["key"]]
        scheduled = dt.date.fromisoformat(moved) if moved else None
        out[date.year].append(Holiday(date=date, name_en=en, name_bn=bn, scheduled_date=scheduled, **row))
    return out


@cache
def _by_date() -> dict[dt.date, list[Holiday]]:
    out = defaultdict(list)
    for year in _by_year().values():
        for holiday in year:
            out[holiday.date].append(holiday)
    return dict(out)


@cache
def _extra_working_days() -> dict[dt.date, list[str]]:
    return {dt.date.fromisoformat(date): opens for date, opens, _ in load("holidays")["working_days"]}


def holiday_years() -> list[int]:
    """The years with holiday data."""
    return list(_by_year())


def _of_year(year: int) -> list[Holiday]:
    covered = _by_year()
    if year not in covered:
        raise DeshkitError(
            "year_not_covered", f"there is no holiday data for {year}; it covers {min(covered)} to {max(covered)}"
        )
    return covered[year]


def _district_of(region_id: str | None) -> str | None:
    """The district a region is in. The id of a place inside one starts with its code."""
    if region_id is None:
        return None
    data = load("holidays")
    id = clean(text("region_id", region_id)).lower()
    m = re.fullmatch("ds-([0-9]{4})|(?:up|cc|un)-([0-9]{4})[0-9]{4}", id)
    district: str | None = f"ds-{m[1] or m[2]}" if m else data["uncoded"].get(id)
    if district in data["districts"]:
        return district
    if id.startswith("dv-"):
        raise DeshkitError("invalid_argument", "region_id must be a district or a place inside one")
    raise DeshkitError("not_found", "no place has the region_id given")


def holidays(
    year: int,
    *,
    category: HolidayCategory | None = None,
    region_id: str | None = None,
    start: DateInput | None = None,
    end: DateInput | None = None,
    include_cancelled: bool = False,
) -> list[Holiday]:
    """Holidays of a year, by date.

    ``region_id`` is the id of a district or of a place inside one, and leaves out the holidays of other districts.
    Without it the list includes those of single districts; see ``regions``.
    """
    whole("year", year, 1, 9999)
    if category is not None:
        one_of("category", category, _CATEGORIES)
    district = _district_of(region_id)
    first = dt.date.min if start is None else parse_date(start)
    last = dt.date.max if end is None else parse_date(end)
    return [
        h
        for h in _of_year(year)
        if (category is None or h.category == category)
        and (district is None or h._applies(district))
        and first <= h.date <= last
        and (include_cancelled or h.status != "cancelled")
    ]


def _closed(date: dt.date, kind: OfficeKind, district: str | None) -> bool:
    _of_year(date.year)
    return any(h._closes(kind, district) for h in _by_date().get(date, ()))


def is_holiday(date: DateInput, *, kind: OfficeKind = "government", region_id: str | None = None) -> bool:
    """Whether offices or banks are closed for a holiday. Weekends are not holidays."""
    one_of("kind", kind, ("government", "bank"))
    district = _district_of(region_id)
    return _closed(parse_date(date), kind, district)


def _works(date: dt.date, kind: OfficeKind, district: str | None) -> bool:
    closed = _closed(date, kind, district)
    if kind in _extra_working_days().get(date, ()):
        return True
    return date.weekday() not in (4, 5) and not closed


def is_working_day(date: DateInput, *, kind: OfficeKind = "government", region_id: str | None = None) -> bool:
    """Whether government offices or banks are open: not Friday, Saturday or a holiday."""
    one_of("kind", kind, ("government", "bank"))
    district = _district_of(region_id)
    return _works(parse_date(date), kind, district)


def next_working_day(date: DateInput, *, kind: OfficeKind = "government", region_id: str | None = None) -> dt.date:
    """The first working day after a date."""
    return add_working_days(date, 1, kind=kind, region_id=region_id)


def add_working_days(
    date: DateInput, days: int, *, kind: OfficeKind = "government", region_id: str | None = None
) -> dt.date:
    """Move by a number of working days, forward or back. 0 gives the same date."""
    one_of("kind", kind, ("government", "bank"))
    district = _district_of(region_id)
    day = parse_date(date)
    whole("days", days, -5000, 5000)
    step = dt.timedelta(days=-1 if days < 0 else 1)
    left = abs(days)
    while left:
        try:
            day += step
        except OverflowError:
            raise DeshkitError("year_not_covered", "there is no holiday data for that year") from None
        left -= _works(day, kind, district)
    return day
