"""Compares the holiday files with the official documents they were typed from.

Needs the local copies of the PDFs (``deshkit-pipeline fetch gov-notices``), so it is not part of the offline checks.
"""

import calendar
import datetime as dt
import re
from collections import Counter
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from .build.holidays import COMMUNITIES
from .dataset import Dataset, date
from .fetch.gazette import Section, pdf_text, read_gazette

MONTHS = {name: i for i, name in enumerate(calendar.month_name) if name}
_GAZETTE_NAMES = {name: f"optional_{name}" for name in COMMUNITIES} | {"ethnic_minorities": "optional_ethnic"}
_FIRST_DAY = re.compile(r"(?<![\d.\-/])\d{1,2}(?=\s|,)")
_TOKEN = re.compile(rf"\s*(?:(\d{{4}})|(\d{{1,2}})(?!\d)|({'|'.join(MONTHS)})\b|(,|&|and\b))")


def read_circular(text: str, year: int) -> list[dt.date]:
    """The dates in Bangladesh Bank's yearly list, such as ``31 July, 01 & 02 August 2020``."""
    out = []
    position = 0
    while start := _FIRST_DAY.search(text, position):
        position = start.start()
        waiting: list[int] = []
        found: list[tuple[int, int]] = []
        while token := _TOKEN.match(text, position):
            position = token.end()
            if token[1]:
                if int(token[1]) == year and not waiting:
                    out += [dt.date(year, month, day) for month, day in found]
                break
            if token[2]:
                waiting.append(int(token[2]))
            elif token[3]:
                found += [(MONTHS[token[3]], day) for day in waiting]
                waiting = []
        position = max(position, start.end())
    return out


def _printed(rows: Iterable[dict[str, Any]]) -> Counter[dt.date]:
    """The dates as first published: a holiday that was moved later counts on its old date."""
    return Counter(date(row.get("scheduled_date", row["date"])) for row in rows)


def _difference(what: str, ours: Counter[dt.date], theirs: Counter[dt.date]) -> list[str]:
    out = [f"{what}: {day} is in the file but not in the document" for day in sorted((ours - theirs).elements())]
    return out + [f"{what}: {day} is in the document but not in the file" for day in sorted((theirs - ours).elements())]


def compare_gazette(year: dict[str, Any], gazette: dict[str, Section], misprints: list[str]) -> list[str]:
    out = []
    for name in ("general", "executive_order", *COMMUNITIES):
        section = gazette[_GAZETTE_NAMES.get(name, name)]
        out += _difference(f"{year['year']} {name}", _printed(year.get(name) or []), Counter(section.dates))
        if section.total != year["totals"][name]:
            out.append(f"{year['year']} {name}: the gazette's total is {section.total}, not {year['totals'][name]}")
    problems = [p for section in gazette.values() for p in section.problems]
    out += [f"{year['year']}: {p}" for p in problems if p not in misprints]
    return out + [f"{year['year']}: listed misprint not found: {m}" for m in misprints if m not in problems]


def compare_circular(year: dict[str, Any], dates: list[dt.date]) -> list[str]:
    rows = [row for name in ("general", "executive_order", "bank") for row in year.get(name) or []]
    # The bank list has a shared day (such as May Day and Buddha Purnima in 2026) once.
    ours, theirs = Counter(set(_printed(rows))), Counter(set(dates))
    return _difference(f"{year['year']} bank circular", ours, theirs)


def verify(ds: Dataset, raw: Path) -> tuple[list[str], int]:
    """Problems found, and how many dates were compared."""
    problems, compared = [], 0
    for number, year in ds.holiday_years.items():
        gazette = read_gazette(pdf_text(raw / f"{year['gazette']}.pdf"), number)
        circular = read_circular(pdf_text(raw / f"{year['bank_circular']}.pdf"), number)
        compared += sum(len(s.dates) for s in gazette.values()) + len(circular)
        problems += compare_gazette(year, gazette, year.get("misprints", []))
        problems += compare_circular(year, circular)
    return problems, compared
