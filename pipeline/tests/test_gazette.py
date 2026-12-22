"""The samples copy the gazettes' layout: Bangla typed in the SutonnyMJ font comes out as Latin letters."""

import datetime as dt

from deshkit_pipeline.fetch.gazette import read_gazette

D = dt.date
HEAD = "(K) mvaviY QzwU\nµwgK bs c‡e©i bvg\n"


def general(rows: str, total: int) -> tuple[list[dt.date], list[dt.date], list[str]]:
    section = read_gazette(f"{HEAD}{rows}\n†gvU = {total} w`b", 2026)["general"]
    return section.dates, section.bangla_only, section.problems


def test_reads_a_plain_row() -> None:
    assert general("1. kwn` w`em\nkwbevi, 21 †deªyqvwi 2026 08 dvêyb 1432 1 w`b", 1) == ([D(2026, 2, 21)], [], [])


def test_reads_several_days_in_one_row() -> None:
    rows = """e„n¯úwZevi, 19 gvP© I
        kyµevi, 20 gvP© 2026 Ges
        iweevi, 22 gvP© I †mvgevi,
        23 gvP© 2026
        05, 06 ˆPÎ
        1432 I
        08, 09 ˆPÎ 1432"""
    assert general(rows, 4) == ([D(2026, 3, 19), D(2026, 3, 20), D(2026, 3, 22), D(2026, 3, 23)], [], [])


def test_two_holidays_on_one_day_count_twice() -> None:
    rows = "6. †g w`em ïµevi, 01 †g 2026 18 ˆekvL 1433 1 w`b\n7. *ey× c~wY©gv ïµevi, 01 †g 2026 18 ˆekvL 1433 1 w`b"
    assert general(rows, 2)[0] == [D(2026, 5, 1), D(2026, 5, 1)]


def test_a_lost_gregorian_date_is_read_from_the_bangla_one() -> None:
    assert general("13. weRq w`em 01 †cŠl 1433 1 w`b", 1) == ([D(2026, 12, 16)], [D(2026, 12, 16)], [])


def test_a_wrong_weekday_is_reported() -> None:
    assert general("iweevi, 21 †deªyqvwi 2026 08 dvêyb 1432", 1)[2] == ["2026-02-21: the printed weekday is wrong"]


def test_a_wrong_bangla_date_is_reported() -> None:
    dates, _, problems = general("kwbevi, 21 †deªyqvwi 2026 09 dvêyb 1432", 1)
    assert dates == [D(2026, 2, 21), D(2026, 2, 22)]
    assert problems == ["2026-02-21: no matching Bangla date (8/11/1432)", "read 2 dates, the printed total is 1"]


def test_a_wrong_total_is_reported() -> None:
    assert general("kwbevi, 21 †deªyqvwi 2026 08 dvêyb 1432", 2)[2] == ["read 1 dates, the printed total is 2"]
