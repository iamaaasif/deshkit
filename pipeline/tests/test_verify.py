import datetime as dt
from typing import Any

from deshkit_pipeline.fetch.gazette import SECTIONS, Section
from deshkit_pipeline.verify import compare_circular, compare_gazette, read_circular

D = dt.date
CIRCULAR = """DOS Circular Letter no-30  Date: 14 November 2019
Notification No. 05.00.0000.173.08.003.18-212 dated 30/10/2019 for the year 2020 are
01. Shahid Day 21 February 2020 Friday 1 Day
10. *Eid-ul-Fitr 24, 25 & 26 May
2020 Sunday, Monday & Tuesday 3 Days
12. *Eid-ul-Azha 31 July, 01 & 02
August 2020 Friday, Saturday & Sunday 3 Days
05. (02 days before Eid, Eid day, 02 days after Eid) 8, 9 and 10 March 2020
"""


def test_reads_every_way_the_circular_writes_dates() -> None:
    assert read_circular(CIRCULAR, 2020) == [
        D(2020, 2, 21), D(2020, 5, 24), D(2020, 5, 25), D(2020, 5, 26), D(2020, 7, 31), D(2020, 8, 1), D(2020, 8, 2),
        D(2020, 3, 8), D(2020, 3, 9), D(2020, 3, 10),
    ]  # fmt: skip


NAMES = ("general", "executive_order", "muslim", "hindu", "christian", "buddhist", "ethnic_minorities")
MILAD = {"date": D(2025, 9, 6), "scheduled_date": D(2025, 9, 5), "key": "eid_e_miladunnabi", "status": "changed"}
YEAR: dict[str, Any] = {
    "year": 2025,
    "totals": dict.fromkeys(NAMES, 0) | {"general": 1, "executive_order": 1},
    "general": [MILAD],
    "executive_order": [{"date": D(2025, 4, 14), "key": "bangla_new_year"}],
    "bank": [{"date": D(2025, 7, 1), "key": "bank_holiday"}],
}


def gazette(**dates: list[dt.date]) -> dict[str, Section]:
    return {name: Section(name, len(dates.get(name, [])), dates.get(name, [])) for name in SECTIONS.values()}


def test_a_moved_holiday_is_compared_by_its_first_date() -> None:
    assert compare_gazette(YEAR, gazette(general=[D(2025, 9, 5)], executive_order=[D(2025, 4, 14)]), []) == []


def test_a_wrong_date_is_reported_from_both_sides() -> None:
    found = compare_gazette(YEAR, gazette(general=[D(2025, 9, 5)], executive_order=[D(2025, 4, 15)]), [])
    assert found == [
        "2025 executive_order: 2025-04-14 is in the file but not in the document",
        "2025 executive_order: 2025-04-15 is in the document but not in the file",
    ]


def test_only_listed_misprints_are_let_through() -> None:
    read = gazette(general=[D(2025, 9, 5)], executive_order=[D(2025, 4, 14)])
    read["general"].problems.append("odd date")
    assert compare_gazette(YEAR, read, ["odd date"]) == []
    assert compare_gazette(YEAR, read, []) == ["2025: odd date"]
    read["general"].problems.clear()
    assert compare_gazette(YEAR, read, ["odd date"]) == ["2025: listed misprint not found: odd date"]


def test_a_missing_bank_day_is_reported() -> None:
    dates = [D(2025, 9, 5), D(2025, 4, 14), D(2025, 7, 1)]
    assert compare_circular(YEAR, dates) == []
    assert compare_circular(YEAR, dates[:2]) == [
        "2025 bank circular: 2025-07-01 is in the file but not in the document"
    ]
