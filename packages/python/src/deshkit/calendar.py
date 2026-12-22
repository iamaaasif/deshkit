"""The Bangla calendar used in Bangladesh. The rules and eras are in docs/decisions/0004."""

import datetime as dt
import re
from calendar import isleap
from dataclasses import dataclass
from itertools import accumulate
from typing import Literal

from .errors import DeshkitError

Era = Literal["bd-2019", "bd-1987", "proleptic"]
DateInput = str | dt.date

_ISO = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
# Bangabda 1 began in 594, so 1 Boishakh of year Y is 14 April of Y + 593.
_YEAR_OFFSET = 593
_FIRST_YEAR = 1
_LAST_YEAR = 9999 - _YEAR_OFFSET - 1


@dataclass(frozen=True, slots=True)
class BanglaDate:
    """A Bangla date. ``month`` runs from 1 (Boishakh) to 12 (Chaitra).

    ``exact`` is false before 1394 BS, when the printed date could differ by a day or two.
    """

    year: int
    month: int
    day: int
    era: Era
    exact: bool


def parse_date(value: DateInput) -> dt.date:
    """Check a date given as ``YYYY-MM-DD``, a ``date`` or a ``datetime`` (its own calendar date is used)."""
    if isinstance(value, dt.datetime):
        return value.date()
    if isinstance(value, dt.date):
        return value
    if isinstance(value, str) and _ISO.fullmatch(value):
        try:
            return dt.date.fromisoformat(value)
        except ValueError:
            pass
    raise DeshkitError("invalid_date", "expected a real calendar date as YYYY-MM-DD or a date object")


def _era(year: int) -> Era:
    if year >= 1426:
        return "bd-2019"
    return "bd-1987" if year >= 1394 else "proleptic"


def _month_lengths(year: int) -> list[int]:
    # Falgun and Chaitra fall in the next Gregorian year.
    leap = int(isleap(year + _YEAR_OFFSET + 1))
    if _era(year) == "bd-1987":
        return [31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 30 + leap, 30]
    return [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 29 + leap, 30]


def to_bangla_date(date: DateInput) -> BanglaDate:
    """Convert a Gregorian date to the Bangla calendar used in Bangladesh."""
    value = parse_date(date)
    start_year = value.year if (value.month, value.day) >= (4, 14) else value.year - 1
    year = start_year - _YEAR_OFFSET
    if not _FIRST_YEAR <= year <= _LAST_YEAR:
        raise DeshkitError("out_of_range", "the date is outside the Bangla years 1 to 9405")
    day = (value - dt.date(start_year, 4, 14)).days + 1
    month = 1
    for length in _month_lengths(year):
        if day <= length:
            break
        day -= length
        month += 1
    era = _era(year)
    return BanglaDate(year, month, day, era, era != "proleptic")


def from_bangla_date(year: int, month: int, day: int) -> dt.date:
    """Convert a Bangla date to a Gregorian one."""
    if any(isinstance(n, bool) or not isinstance(n, int) for n in (year, month, day)):
        raise DeshkitError("invalid_date", "year, month and day must be whole numbers")
    if not _FIRST_YEAR <= year <= _LAST_YEAR:
        raise DeshkitError("out_of_range", "the year must be from 1 to 9405")
    lengths = _month_lengths(year)
    if not 1 <= month <= 12 or not 1 <= day <= lengths[month - 1]:
        raise DeshkitError("invalid_date", "no such day in that Bangla month")
    before = [0, *accumulate(lengths)][month - 1]
    return dt.date(year + _YEAR_OFFSET, 4, 14) + dt.timedelta(days=before + day - 1)
