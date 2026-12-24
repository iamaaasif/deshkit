"""Every quality check must pass on the real data and fail on data broken on purpose."""

import copy
import dataclasses
import datetime as dt
from collections.abc import Callable

import pytest
from shapely.affinity import translate

from deshkit_pipeline import checks
from deshkit_pipeline.build import boundaries
from deshkit_pipeline.dataset import Dataset, load
from deshkit_pipeline.tables import Row


@pytest.fixture(scope="module")
def real() -> Dataset:
    return load()


@pytest.fixture(scope="module")
def shapes() -> checks.Shapes:
    return boundaries.load()


@pytest.mark.parametrize("name", checks.CHECKS)
def test_the_real_data_passes(name: str, real: Dataset, shapes: checks.Shapes) -> None:
    assert checks.CHECKS[name](real, shapes) == []


def row(ds: Dataset, table: str, key: str) -> Row:
    return next(
        r
        for r in ds.tables[table]
        if key in (r.get("id"), r.get("code"), r.get("prefix"), r.get("source_key"), r.get("place_id"))
    )


def change(table: str, key: str, **values: str) -> Callable[[Dataset], None]:
    return lambda ds: row(ds, table, key).update(values)


def holiday(year: int, section: str, **values: object) -> Callable[[Dataset], None]:
    return lambda ds: ds.holiday_years[year][section][0].update(values)


def remove_unit(ds: Dataset) -> None:
    ds.tables["geo/unions"].pop()


def reuse_id(ds: Dataset) -> None:
    ds.tables["geo/unions"][1]["id"] = ds.tables["geo/unions"][0]["id"]


def repeat_holiday(ds: Dataset) -> None:
    ds.holiday_years[2026]["general"].append(ds.holiday_years[2026]["general"][0])


def drop_holiday(ds: Dataset) -> None:
    ds.holiday_years[2026]["hindu"].pop()


def drop_bank_day(ds: Dataset) -> None:
    ds.holiday_years[2027]["bank"].pop()


def block_source(ds: Dataset) -> None:
    ds.sources["geonames-postal"] = dataclasses.replace(ds.sources["geonames-postal"], redistribute=False)


def strange_licence(ds: Dataset) -> None:
    ds.sources["cldr"] = dataclasses.replace(ds.sources["cldr"], licence="ODbL-1.0")


def repeat_word(ds: Dataset) -> None:
    ds.number_words["bangla_number_words"][5][6] = ds.number_words["bangla_number_words"][5][7]


def lose_a_figure(ds: Dataset) -> None:
    ds.tables["census/population"] = [r for r in ds.tables["census/population"] if r["place_id"] != SAVAR]


SAVAR = "up-30260072"
PEOPLE, STATIONS, SCHOOLS = "census/population", "transport/railway_stations", "education/universities"
BROKEN = [
    ("ids", reuse_id, "used by two records"),
    ("ids", remove_unit, "never delete it"),
    ("ids", change("geo/divisions", "dv-10", id="dv-99"), "dv-99 is not in ids.csv"),
    ("ids", change("geo/divisions", "dv-10", id="Dhaka!"), "not a valid id"),
    ("references", change("geo/districts", "ds-2019", division_id="dv-99"), "dv-99 is not in geo/divisions"),
    ("references", change("geo/unions", "un-20194095", upazila_id="ds-2019"), "ds-2019 is not in geo/upazilas"),
    ("references", change("geo/unions", "un-20194095", replaced_by="un-1"), "un-1 is not in"),
    ("references", change("postal/post_offices", "po-1340", district_id="ds-2019"), "in another district"),
    ("references", change("postal/post_offices", "po-1340", link_method="district"), "does not fit its links"),
    ("references", change("telecom/area_codes", "031", district_ids="ds-1"), "area code 031: ds-1"),
    ("sources", change("geo/districts", "ds-2019", sources="google"), "source google is not in sources.yaml"),
    ("sources", change("geo/districts", "ds-2019", sources=""), "source (empty)"),
    ("sources", block_source, "may not be redistributed"),
    ("sources", strange_licence, "licence ODbL-1.0 is not allowed"),
    ("sources", change("overrides", "bbs/20464915", evidence=""), "needs a reason and evidence"),
    ("counts", remove_unit, "4523 rows, expected 4524"),
    ("counts", change("finance/banks", "bk-ab-bank", type="foreign"), "finance/banks: types are"),
    ("unique", change("geo/districts", "ds-2019", iso_code="BD-01"), "iso_code BD-01 is used twice"),
    ("unique", change("geo/districts", "ds-2019", bbs_code="2015"), "bbs_code 2015 is used twice"),
    ("unique", change("geo/districts", "ds-2019", name_en="Chattogram"), "have the same name"),
    ("text", change("geo/districts", "ds-2019", name_bn="Cumilla"), "characters that don't belong"),
    ("text", change("geo/districts", "ds-2019", name_bn="কুমিল্\u200cলা"), "U+200C"),
    ("text", change("geo/districts", "ds-2046", name_bn="খাগ\u09dcাছড়ি"), "not in Unicode NFC"),
    ("text", change("geo/districts", "ds-2019", name_en="Cumillā"), "U+0101"),
    ("text", change("geo/districts", "ds-2019", name_bn=""), "a name is missing"),
    ("text", change("geo/unions", "un-50102757", name_bn="১গোপালনগর"), "has a digit"),
    ("text", change("geo/upazilas", "up-20220032", website="null"), "not the address of a website"),
    ("text", repeat_word, "100 different words"),
    ("places", change("geo/districts", "ds-2019", lat="51.5", lon="0.1"), "outside Bangladesh"),
    ("places", change("geo/districts", "ds-2019", lat="", lon=""), "has no centre point"),
    ("places", change("geo/unions", "un-20464915", upazila_id="up-20460065"), "not where up-20460065 is"),
    ("places", change("geo/upazilas", SAVAR, lat="22.33", lon="91.83"), "outside its own boundary"),
    ("holidays", repeat_holiday, "is listed twice"),
    ("holidays", drop_holiday, "the gazette says"),
    ("holidays", drop_bank_day, "the circular says"),
    ("holidays", holiday(2026, "general", date=dt.date(2025, 2, 21)), "the date is in another year"),
    ("holidays", holiday(2026, "general", key="pizza_day"), "no such name"),
    ("holidays", holiday(2026, "general", status="changed"), "needs scheduled_date"),
    ("holidays", holiday(2026, "general", status="cancelled"), "needs the document"),
    ("holidays", holiday(2024, "special", documents=["news-2024-07-30"]), "only an official document"),
    ("holidays", holiday(2025, "working_days", date=dt.date(2025, 5, 18)), "is not on a weekend"),
    ("telecom", change("telecom/mobile_prefixes", "013", prefix="020"), "must be 010 to 019"),
    ("telecom", change("telecom/area_codes", "031", code="31"), "area code 31 is not valid"),
    ("telecom", change("telecom/area_codes", "09601", name="UberNet 0000-000000"), "looks like a phone number"),
    ("references", change(SCHOOLS, "uv-university-of-dhaka", district_id="ds-1"), "ds-1 is not in geo/districts"),
    ("references", change(STATIONS, "rs-kamalapur", district_id="ds-2019"), "in another district"),
    ("references", change(STATIONS, "rs-kamalapur", city_corporation_id=""), "an upazila or a city corporation"),
    ("unique", change(STATIONS, "rs-kamalapur", name_en="Tejgaon"), "Tejgaon appears twice"),
    ("unique", change("transport/airports", "ap-vghs", iata="CGP"), "CGP appears twice"),
    ("text", change(SCHOOLS, "uv-university-of-dhaka", website="https://www.du.ac.bd"), "not the address of a website"),
    ("text", change(STATIONS, "rs-kamalapur", name_bn=""), "a name is missing"),
    ("places", change(STATIONS, "rs-kamalapur", lat="22.35", lon="91.80"), "its point is not in cc-"),
    ("places", change(STATIONS, "rs-kamalapur", lat="23.7596", lon="90.3943"), "and rs-tejgaon are at the same"),
    ("census", change(PEOPLE, SAVAR, population="1"), "and its parts differ by"),
    ("census", change(PEOPLE, SAVAR, place_id="up-1"), "up-1 is not a place above a union"),
    ("census", lose_a_figure, "up-30260072 has no figure"),
    ("census", change(PEOPLE, "up-30260072", place_id="up-x0001"), "up-x0001 has a figure now"),
    ("census", change(PEOPLE, "ds-3026", male="5"), "male, female and hijra are not its population"),
    ("census", change(PEOPLE, "ds-3026", population="5"), "the districts have"),
    ("census", change(PEOPLE, "dv-10", population="5"), "dv-10 is not the sum of its districts"),
]  # fmt: skip


@pytest.mark.parametrize(("name", "damage", "message"), BROKEN, ids=[f"{n}-{m[:30]}" for n, _, m in BROKEN])
def test_broken_data_is_caught(
    name: str, damage: Callable[[Dataset], None], message: str, real: Dataset, shapes: checks.Shapes
) -> None:
    ds = copy.deepcopy(real)
    damage(ds)
    assert any(message in problem for problem in checks.CHECKS[name](ds, shapes))


def test_every_check_has_a_broken_example() -> None:
    assert {name for name, _, _ in BROKEN} == set(checks.CHECKS)


def test_a_moved_boundary_is_caught(real: Dataset, shapes: checks.Shapes) -> None:
    moved = shapes | {SAVAR: translate(shapes[SAVAR], 0.05)}
    assert "boundaries overlap or have gaps between them" in checks.places(real, moved)
