"""Bangla dates as text, and the seasons."""

from dataclasses import dataclass
from typing import Literal

from ._data import load
from ._options import one_of, whole
from .calendar import DateInput, parse_date, to_bangla_date
from .text import to_bangla_digits


@dataclass(frozen=True, slots=True)
class Season:
    number: int
    bn: str
    en: str
    meaning: str
    """The nearest English word, such as ``monsoon``."""


def format_bangla_date(date: DateInput, *, lang: Literal["bn", "en"] = "bn", weekday: bool = False) -> str:
    """``format_bangla_date("2026-12-16")`` is ``১ পৌষ ১৪৩৩``. ``weekday`` puts the day of the week in front."""
    one_of("lang", lang, ("bn", "en"))
    names = load("bangla_calendar")
    bangla = to_bangla_date(date)
    out = f"{bangla.day} {names['months'][bangla.month - 1][lang]} {bangla.year}"
    if weekday:
        out = f"{names['weekdays'][parse_date(date).weekday()][lang]}, {out}"
    return to_bangla_digits(out) if lang == "bn" else out


def season(month: int) -> Season:
    """The season of a Bangla month, 1 (Boishakh) to 12 (Chaitra)."""
    whole("month", month, 1, 12)
    names = load("bangla_calendar")
    return Season(**names["seasons"][names["months"][month - 1]["season"] - 1])
