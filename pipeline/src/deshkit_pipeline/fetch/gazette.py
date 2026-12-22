"""Read the dates out of the yearly holiday gazette.

The Government Press sets the gazette in SutonnyMJ, an old font that stores Bangla as Latin letters, so its text can be
matched but not shown. Each row prints a weekday, a Gregorian date and a Bangla date, and the three must agree, which
catches a misread row. Some gazettes draw a few words in a font with no text behind it. A row that lost its Gregorian
date that way is read from its Bangla date and listed in ``bangla_only``. This checks what a person typed into
``data/calendar/holidays``; it does not write it.
"""

import datetime as dt
import re
import subprocess
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

from deshkit import from_bangla_date, to_bangla_date

SECTIONS = {
    "K": "general",
    "L": "executive_order",
    "M": "optional_muslim",
    "N": "optional_hindu",
    "O": "optional_christian",
    "P": "optional_buddhist",
    "Q": "optional_ethnic",
}
# Starts of the SutonnyMJ spellings. Monday is 0.
_WEEKDAYS = {
    "kwb": 5, "iwe": 6, "†mvg": 0, "‡mvg": 0, "g•M": 1, "g½": 1, "eya": 2, "e„n": 3, "e…n": 3, "ky": 4,
}  # fmt: skip
_MONTHS = {
    "Rvb": 1, "†d": 2, "‡d": 2, "gvP": 3, "Gwc": 4, "†g": 5, "‡g": 5, "Ryb": 6, "Ryj": 7, "AvM": 8, "†m": 9, "‡m": 9,
    "A‡": 10, "A†": 10, "b‡": 11, "b†": 11, "wW": 12,
}  # fmt: skip
_BANGLA_MONTHS = {
    "ˆek": 1, "‰ek": 1, "ˆR": 2, "‰R": 2, "Avl": 3, "kÖ": 4, "kª": 4, "kÖv": 4, "fv": 5, "Avwk": 6, "Kv": 7, "KvwZ": 7,
    "AM": 8, "†cŠ": 9, "‡cŠ": 9, "gvN": 10, "dv": 11, "ˆP": 12, "‰P": 12,
}  # fmt: skip

_HEADING = re.compile(r"\(\s*([KLMNOPQ])\s*\)\s*(?=mvavi|wbe|Hw)")
_TOTAL = re.compile(r"†gvU\s*=\s*(\d+)")
_WEEKDAY = "|".join(sorted(map(re.escape, _WEEKDAYS), key=len, reverse=True))
_MONTH = "|".join(sorted(map(re.escape, _MONTHS), key=len, reverse=True))
_DATE = re.compile(
    rf"(?:(?<!\S)({_WEEKDAY})[^\s,]*\s*,\s*)?"
    rf"(?<!\d)(\d{{1,2}})\s+({_MONTH})[^\s\d]*(?:\s+[^\s\d]{{1,4}})?\s+(?:20\d\d|I\b|Ges\b)"
)
_BANGLA_MONTH = "|".join(sorted(map(re.escape, _BANGLA_MONTHS), key=len, reverse=True))
_BANGLA = re.compile(rf"((?:\d{{1,2}}\s*(?:,|I)\s*)*\d{{1,2}})\s+({_BANGLA_MONTH})\S*(?:\s\S{{1,4}})?\s+(1[34]\d\d)")


@dataclass
class Section:
    name: str
    total: int | None = None
    dates: list[dt.date] = field(default_factory=list)
    bangla_only: list[dt.date] = field(default_factory=list)
    problems: list[str] = field(default_factory=list)


def pdf_text(path: Path) -> str:
    """Text in the order it was typed, so a cell's lines stay together. Needs poppler's pdftotext."""
    done = subprocess.run(["pdftotext", "-raw", str(path), "-"], capture_output=True, text=True, check=True)
    return done.stdout


def read_gazette(text: str, year: int) -> dict[str, Section]:
    """Split the gazette into its sections and read the dates in each."""
    flat = re.sub(r"\s+", " ", text)
    marks = list(_HEADING.finditer(flat))
    out: dict[str, Section] = {}
    for i, mark in enumerate(marks):
        body = flat[mark.end() : marks[i + 1].start() if i + 1 < len(marks) else len(flat)]
        section = Section(SECTIONS[mark[1]])
        total = _TOTAL.search(body)
        if total:
            section.total = int(total[1])
            body = body[: total.start()]
        gregorian: Counter[dt.date] = Counter()  # two holidays can share a day
        for weekday, day, month in _DATE.findall(body):
            date = dt.date(year, _MONTHS[month], int(day))
            if weekday and date.weekday() != _WEEKDAYS[weekday]:
                section.problems.append(f"{date}: the printed weekday is wrong")
            gregorian[date] += 1
        bangla = set()
        for days, month, bangla_year in _BANGLA.findall(body):
            for day in re.findall(r"\d+", days):
                date = from_bangla_date(int(bangla_year), _BANGLA_MONTHS[month], int(day))
                if date.year == year:
                    bangla.add(date)
                else:
                    month_no = _BANGLA_MONTHS[month]
                    section.problems.append(f"printed Bangla date {day}/{month_no}/{bangla_year} is {date}")

        for date in sorted(set(gregorian) - bangla):
            printed = to_bangla_date(date)
            section.problems.append(f"{date}: no matching Bangla date ({printed.day}/{printed.month}/{printed.year})")
        section.dates = sorted([*gregorian.elements(), *(bangla - set(gregorian))])
        section.bangla_only = sorted(bangla - set(gregorian))
        if section.total != len(section.dates):
            section.problems.append(f"read {len(section.dates)} dates, the printed total is {section.total}")
        out[section.name] = section
    return out
