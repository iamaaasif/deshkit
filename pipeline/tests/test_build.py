import datetime as dt

import pytest
from shapely.geometry import Polygon

from deshkit_pipeline.build import boundaries, holidays
from deshkit_pipeline.build.geo import Overrides, upazila_of_office
from deshkit_pipeline.build.ids import Registry
from deshkit_pipeline.dataset import Dataset, load
from deshkit_pipeline.text import clean, fold

TODAY = dt.date(2027, 1, 2)


@pytest.fixture(scope="module")
def real() -> Dataset:
    return load()


def test_ids_come_from_the_bbs_code_and_never_change() -> None:
    ids = Registry([], TODAY)
    assert ids.get("up", "bbs/20190040", "20190040", "Debidwar") == "up-20190040"
    assert ids.get("up", "bbs/20190040", "20190040", "Renamed") == "up-20190040"
    assert len(ids.rows) == 1


def test_a_unit_without_a_code_gets_the_next_number_and_keeps_it() -> None:
    ids = Registry([{"id": "up-x0007", "source_key": "nuhil/upazilas/1", "name_en": "A", "added": "2026-12-22"}], TODAY)
    assert ids.get("up", "nuhil/upazilas/2", "", "B") == "up-x0008"
    assert ids.get("up", "nuhil/upazilas/1", "30260099", "A") == "up-x0007"


def test_an_id_is_never_given_to_a_second_unit() -> None:
    ids = Registry([{"id": "up-20190040", "source_key": "old", "name_en": "A", "added": "2026-12-22"}], TODAY)
    with pytest.raises(ValueError, match="already belongs"):
        ids.get("up", "bbs/20190040", "20190040", "B")


def test_overrides_that_match_nothing_are_reported() -> None:
    rows = [
        {"source_key": "bbs/1", "field": "name_en", "value": "New"},
        {"source_key": "bbs/2", "field": "drop", "value": ""},
    ]
    overrides = Overrides(rows)
    assert overrides.value("bbs/1", "name_en", "Old") == "New"
    assert overrides.value("bbs/1", "name_bn", "Old") == "Old"
    assert overrides.unused() == [rows[1]]


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        (" শাহরাস্তি\t", "শাহরাস্তি"),
        ("ব্রা\u200fহ্মন্দী", "ব্রাহ্মন্দী"),
        ("উৎসব".replace("ৎ", "ত\u09cd\u200d"), "উৎসব"),
        ("ব\u09dcগুনা", "ব\u09a1\u09bcগুনা"),
        ("Cox\u2019s  Bazar", "Cox's Bazar"),
    ],
)
def test_clean(raw: str, expected: str) -> None:
    assert clean(raw) == expected


def test_fold_ignores_case_spaces_and_marks() -> None:
    assert fold("Cox's Bazar") == fold("coxs  bazar")


NAMES = {"kaliganj": {"up-1"}, "comillasadar": {"up-2"}, "sadar": {"up-3", "up-4"}}


@pytest.mark.parametrize(
    ("thana", "method", "vague", "expected"),
    [
        ("Kaliganj UPO", "coordinates", False, ("up-1", "thana_name")),  # the name is better than the point
        ("Kaliganj U.P.O", "coordinates", True, ("up-1", "thana_name")),
        ("Comilla Sadar", "coordinates", True, ("up-2", "thana_name")),
        ("Gorakghat", "coordinates", False, ("up-9", "coordinates")),
        ("Gorakghat", "coordinates", True, ("", "district")),  # an estimated point that several thanas share
        ("Sadar", "coordinates", True, ("", "district")),  # a name of two upazilas decides nothing
        ("Gorakghat", "thana_name", True, ("up-9", "thana_name")),
        ("Kaliganj", "manual", True, ("up-9", "manual")),
    ],
)
def test_upazila_of_a_post_office(thana: str, method: str, vague: bool, expected: tuple[str, str]) -> None:
    assert upazila_of_office(thana, "up-9", method, NAMES, vague) == expected


def test_an_office_in_a_city_has_no_upazila() -> None:
    assert upazila_of_office("Kaliganj", "", "coordinates", NAMES, True) == ("", "coordinates")


def test_no_upazila_rests_on_an_estimated_point_that_several_thanas_share(real: Dataset) -> None:
    offices = {row["postcode"]: row for row in real.tables["postal/post_offices"]}
    assert (offices["3500"]["upazila_id"], offices["3500"]["link_method"]) == ("up-20190067", "thana_name")
    assert (offices["9440"]["upazila_id"], offices["9440"]["link_method"]) == ("up-40870047", "thana_name")
    assert (offices["4710"]["upazila_id"], offices["4710"]["link_method"]) == ("", "district")


def test_neighbours_still_share_a_border_after_simplifying() -> None:
    wiggle = [(1 + (0.0005 if i % 2 else 0), i / 100) for i in range(101)]
    left = Polygon([(0, 1), (0, 0), *wiggle])
    right = Polygon([(2, 1), (2, 0), *wiggle])
    a, b = boundaries.simplify([left, right])
    assert len(a.exterior.coords) < len(left.exterior.coords) / 2
    assert a.intersection(b).area == 0
    assert a.union(b).area == pytest.approx(2, abs=0.01)


def day(ds: Dataset, date: str) -> list[holidays.Holiday]:
    return [h for h in holidays.holidays(ds, int(date[:4])) if h["date"] == date]


def test_a_moved_holiday_keeps_its_old_date(real: Dataset) -> None:
    (moved,) = [h for h in day(real, "2025-09-06") if h["status"] == "changed"]
    assert (moved["key"], moved["scheduled_date"], moved["closes"]) == (
        "eid_e_miladunnabi",
        "2025-09-05",
        ["government", "bank"],
    )


def test_a_cancelled_holiday_closes_nothing(real: Dataset) -> None:
    (cancelled,) = day(real, "2024-08-15")
    assert (cancelled["status"], cancelled["closes"]) == ("cancelled", [])


def test_optional_and_bank_holidays_say_who_closes(real: Dataset) -> None:
    assert [h["closes"] for h in day(real, "2027-07-01")] == [["bank"]]
    assert [(h["category"], h["community"], h["closes"]) for h in day(real, "2024-02-23")] == [
        ("optional", "buddhist", [])
    ]


def test_the_2020_general_holiday_covers_office_days_only(real: Dataset) -> None:
    covid = [h for h in holidays.holidays(real, 2020) if h["key"] == "covid_general_holiday"]
    days = [dt.date.fromisoformat(h["date"]) for h in covid]
    assert (days[0], days[-1]) == (dt.date(2020, 3, 29), dt.date(2020, 5, 28))
    assert all(d.weekday() not in (4, 5) for d in days)
    assert dt.date(2020, 4, 14) not in days, "Bangla New Year is already a holiday"
    assert all(h["closes"] == ["government"] for h in covid)


def test_lunar_dates_of_a_coming_year_are_only_scheduled(real: Dataset) -> None:
    status = {h["key"]: h["status"] for h in holidays.holidays(real, 2027)}
    assert (status["eid_ul_fitr"], status["victory_day"]) == ("scheduled", "confirmed")


def test_holiday_ids_are_unique(real: Dataset) -> None:
    ids = [h["id"] for year in real.holiday_years for h in holidays.holidays(real, year)]
    assert len(ids) == len(set(ids))
