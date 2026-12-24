"""What the shared vectors cannot say: Python types, and rules that hold for any input."""

import datetime as dt
from decimal import Decimal, localcontext
from pathlib import Path
from typing import Any

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

import deshkit as d

DIGITS = st.sampled_from(["latin", "bangla"])
SYSTEMS = st.sampled_from(["south_asian", "international"])
KINDS = st.sampled_from(["government", "bank"])


def kind(call: Any, *args: Any, **kwargs: Any) -> str:
    with pytest.raises(d.DeshkitError) as caught:
        call(*args, **kwargs)
    return caught.value.kind


def test_every_day_from_1900_to_2200_comes_back() -> None:
    last = (0, 0, 0)
    for n in range(dt.date(1900, 1, 1).toordinal(), dt.date(2200, 12, 31).toordinal() + 1):
        day = dt.date.fromordinal(n)
        bangla = d.to_bangla_date(day)
        now = (bangla.year, bangla.month, bangla.day)
        assert now > last
        assert d.from_bangla_date(*now) == day
        last = now


def test_a_datetime_keeps_its_own_calendar_date() -> None:
    for hours in (-5, 0, 6):
        zone = dt.timezone(dt.timedelta(hours=hours))
        for time in (dt.time(0, 1), dt.time(23, 59)):
            moment = dt.datetime.combine(dt.date(2026, 12, 16), time, zone)
            assert d.format_bangla_date(moment, lang="en") == "1 Poush 1433"
            assert d.is_holiday(moment)


def test_types_of_results() -> None:
    assert type(d.parse_number("5.00")) is int
    assert type(d.parse_number("5.5")) is float
    assert d.next_working_day("2026-12-15") == dt.date(2026, 12, 17)
    holiday = d.holidays(2026, category="general")[0]
    assert holiday.date == dt.date(2026, 2, 21)
    assert d.to_plain(holiday)["date"] == "2026-02-21"
    assert d.format_money(Decimal("0.10")) == "৳0.10"
    assert d.format_number(Decimal("1E+3")) == "1,000"


def test_a_decimal_keeps_every_digit_whatever_the_context() -> None:
    big = Decimal("99999999999999999999999999999.99")
    assert d.format_money(big, system="international") == "৳99,999,999,999,999,999,999,999,999,999.99"
    with localcontext() as context:
        context.prec = 6
        assert d.format_money(Decimal("1234567.89")) == "৳12,34,567.89"
        assert d.to_bangla_digits(Decimal("-1234567.89")) == "-১২৩৪৫৬৭.৮৯"
    assert d.format_number(10**399, system="international") == "1" + ",000" * 133


NOT_NUMBERS = [None, True, float("nan"), float("inf"), Decimal("NaN"), Decimal("sNaN"), [], b"5"]
TOO_LONG = [10**500, 10**5000, Decimal("1e600"), Decimal("1e999999"), Decimal("1e-999999")]


@pytest.mark.parametrize("bad", [*NOT_NUMBERS, *TOO_LONG], ids=lambda bad: type(bad).__name__)
def test_what_is_not_a_number(bad: Any) -> None:
    assert kind(d.format_number, bad) == "invalid_number"
    assert kind(d.number_to_words, bad) == "invalid_number"
    assert kind(d.to_bangla_digits, bad) == "invalid_number"


def test_arguments_of_the_wrong_type() -> None:
    assert kind(d.format_number, 1, decimals=1.5) == "invalid_argument"
    assert kind(d.season, 1.5) == "invalid_argument"
    assert kind(d.season, True) == "invalid_argument"
    assert kind(d.add_working_days, "2026-01-01", 1.5) == "invalid_argument"
    assert kind(d.parse_number, 5) == "invalid_argument"
    assert kind(d.search_places, None) == "invalid_argument"
    assert kind(d.list_places, None) == "invalid_argument"
    assert kind(d.to_bangla_date, None) == "invalid_date"


@given(st.integers(-(2**53) + 1, 2**53 - 1) | st.floats(-9e15, 9e15), DIGITS, SYSTEMS)
def test_numbers_come_back(n: float, digits: Any, system: Any) -> None:
    assert d.parse_number(d.format_number(n, digits=digits, system=system)) == n


@given(st.text())
def test_checks_never_raise(text: str) -> None:
    for check in (
        d.validate_nid,
        d.validate_birth_registration,
        d.validate_etin,
        d.validate_bin,
        d.validate_postcode,
        d.parse_phone,
    ):
        result = check(text)
        assert result.valid is (result.reason is None)


@settings(max_examples=40, deadline=None)
@given(st.text(max_size=50))
def test_search_answers_any_text(text: str) -> None:
    assert len(d.search_places(text, limit=3)) <= 3
    assert len(d.search_post_offices(text, limit=3)) <= 3


@settings(deadline=None)
@given(st.dates(dt.date(2021, 1, 1), dt.date(2025, 12, 1)), st.integers(1, 60), KINDS)
def test_working_days_can_be_taken_away_again(day: dt.date, n: int, office: Any) -> None:
    later = d.add_working_days(day, n, kind=office)
    assert d.is_working_day(later, kind=office)
    if d.is_working_day(day, kind=office):
        assert d.add_working_days(later, -n, kind=office) == day


def test_results_cannot_change_the_data() -> None:
    with pytest.raises(AttributeError):
        d.get_place("ds-2019").name_en = "x"  # type: ignore[misc]
    d.children("dv-60").clear()
    d.list_places("division").clear()
    d.banks().clear()
    d.area_codes().clear()
    d.universities().clear()
    d.railway_stations().clear()
    d.airports().clear()
    assert (len(d.universities()), len(d.railway_stations()), len(d.airports())) == (175, 510, 15)
    assert (len(d.children("dv-60")), len(d.list_places("division")), len(d.banks())) == (4, 8, 63)
    assert d.area_codes()


def test_where_the_data_is_from() -> None:
    assert (Path(__file__).parents[3] / "data/VERSION").read_text().strip() == d.DATA_VERSION
    assert d.DATA_LICENSE == "CC-BY-4.0"
    assert "HDX" in d.attribution() or "OCHA" in d.attribution()


def test_every_place_as_old_as_the_census_has_a_figure() -> None:
    levels: tuple[d.Level, ...] = ("division", "district", "upazila", "city_corporation")
    assert [p.name_en for level in levels for p in d.list_places(level) if d.population(p.id) is None] == [
        "Ruhia",
        "Bhulli",
    ]
    assert sum(found.population for p in d.list_places("district") if (found := d.population(p.id))) == 165_158_616
