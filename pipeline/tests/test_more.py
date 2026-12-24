"""Population, railway stations and airports, built from small made-up sources."""

import datetime as dt
import json
import shutil
from pathlib import Path

import pytest
from files import workbook

from deshkit_pipeline import update
from deshkit_pipeline.build import census, transport
from deshkit_pipeline.build.ids import Registry
from deshkit_pipeline.fetch import base, hdx_census
from deshkit_pipeline.paths import DATA
from deshkit_pipeline.tables import Row, read_table

TODAY = dt.date(2027, 2, 1)
SAVAR = "up-30260072"


@pytest.fixture
def data(tmp_path: Path) -> Path:
    return Path(shutil.copytree(DATA, tmp_path / "data"))


def table(data: Path, name: str, key: str = "id") -> dict[str, Row]:
    return {r[key]: r for r in read_table(data, name)}


def sources(root: Path, stations: list[Row], **changed: int) -> None:
    """Sources that say what our tables say, apart from the stations and the changed census figures."""
    people = table(DATA, census.TABLE, "place_id")
    districts = [
        [d["name_en"], *(int(people[d["id"]][c]) for c in ("population", "male", "female", "hijra"))]
        for d in read_table(DATA, "geo/districts")
    ]
    facts = [
        {"item": r["wikidata"], "population": str(changed.get(r["place_id"].replace("-", "_"), r["population"]))}
        for r in people.values()
        if r["wikidata"] and changed.get(r["place_id"].replace("-", "_")) != 0
    ]
    airports = read_table(DATA, transport.AIRPORTS)
    names = [{"item": "Q1", "icao": a["icao"], "name_bn": a["name_bn"]} for a in airports]
    lines = ["type,name,latitude_deg,longitude_deg,iso_country,scheduled_service,icao_code,gps_code,iata_code"]
    for a in airports:
        service = "yes" if a["scheduled_service"] == "true" else "no"
        lines.append(f"small_airport,{a['name_en']},{a['lat']},{a['lon']},BD,{service},,{a['icao']},{a['iata']}")
    lines += [
        "heliport,Roof,23.7,90.4,BD,no,,VGXX,",
        "closed,Old,23.7,90.4,BD,no,,VGYY,",
        "small_airport,Field,23.7,90.4,BD,no,,,",
    ]
    downloads = {
        "hdx-census-2022": {"census.xlsx": workbook(hdx_census.SHEET, [hdx_census.COLUMNS, *districts])},
        "wikidata": {
            "census.json": json.dumps(facts).encode(),
            "stations.json": json.dumps(stations).encode(),
            "airports.json": json.dumps(names).encode(),
        },
        "ourairports": {"airports.csv": "\n".join(lines).encode()},
    }
    for name, files in downloads.items():
        base.save(name, base.Download({k: ("https://example.org", v) for k, v in files.items()}), root, TODAY)


def station(item: str, name_en: str, name_bn: str, point: str = "Point(90.4269 23.7305)", metro: str = "false") -> Row:
    return {"item": item, "name_en": name_en, "name_bn": name_bn, "point": point, "metro": metro}


def test_the_same_sources_give_the_same_figures(data: Path, tmp_path: Path) -> None:
    sources(tmp_path / "s", [])
    assert census.build(data, tmp_path / "s") == (read_table(data, census.TABLE), [])


def test_a_figure_that_is_gone_from_wikidata_stays(data: Path, tmp_path: Path) -> None:
    sources(tmp_path / "s", [], up_30260072=0)
    rows, notes = census.build(data, tmp_path / "s")
    assert rows == read_table(data, census.TABLE)
    assert len(notes) == 1
    assert SAVAR in notes[0]


def test_a_changed_figure_is_taken_and_then_caught_by_the_check(data: Path, tmp_path: Path) -> None:
    sources(tmp_path / "s", [], up_30260072=5)
    rows, notes = census.build(data, tmp_path / "s")
    assert next(r for r in rows if r["place_id"] == SAVAR)["population"] == "5"
    assert notes == []


def test_a_new_station_gets_its_place_from_the_map(data: Path, tmp_path: Path) -> None:
    new = [
        station("Q999999901", "New Town Railway Station", "নিউ টাউন রেলওয়ে স্টেশন"),
        station("Q999999902", "Old Town metro station", "ওল্ড টাউন মেট্রো স্টেশন", metro="true"),
        station("Q999999903", "", "শুধু বাংলা রেলওয়ে স্টেশন"),
    ]
    sources(tmp_path / "s", new)
    built = transport.build(Registry(read_table(data, "ids"), TODAY), data, tmp_path / "s")
    rows = {r["id"]: r for r in built.tables[transport.STATIONS]}
    assert rows["rs-new-town"] == {
        "id": "rs-new-town",
        "name_en": "New Town",
        "name_bn": "নিউ টাউন",
        "type": "rail",
        "district_id": "ds-3026",
        "upazila_id": "",
        "city_corporation_id": "cc-30262000",
        "lat": "23.7305",
        "lon": "90.4269",
        "sources": "wikidata",
    }
    assert rows["rs-old-town"]["type"] == "metro"
    assert any("Q999999903" in n and "both languages" in n for n in built.notes)
    # The stations that this small source does not have are kept.
    assert len(rows) == 510 + 2


def test_airports_without_a_code_and_heliports_are_left_out(data: Path, tmp_path: Path) -> None:
    sources(tmp_path / "s", [])
    built = transport.build(Registry(read_table(data, "ids"), TODAY), data, tmp_path / "s")
    assert built.tables[transport.AIRPORTS] == read_table(data, transport.AIRPORTS)


def test_the_update_writes_all_three_tables(data: Path, tmp_path: Path) -> None:
    sources(tmp_path / "s", [station("Q999999901", "New Town railway station", "নিউ টাউন রেলওয়ে স্টেশন")])
    update.rebuild_more(data, tmp_path / "s", TODAY)
    assert "rs-new-town" in table(data, transport.STATIONS)
    assert table(data, "ids")["rs-new-town"]["source_key"] == "wikidata/Q999999901"
    assert read_table(data, census.TABLE) == read_table(DATA, census.TABLE)


@pytest.mark.parametrize(
    ("name_en", "name_bn", "expected"),
    [
        ("Feni", "ফেনী জংশন", ("Feni Junction", "ফেনী জংশন")),
        ("Bashpur Halt", "ব্যাসপুর", ("Bashpur Halt", "ব্যাসপুর হল্ট")),
        ("Tista Junction", "তিস্তা জংশন", ("Tista Junction", "তিস্তা জংশন")),
        ("Cox's Bazar", "কক্সবাজার", ("Cox's Bazar", "কক্সবাজার")),
        ("Badher hat", "বাধের হাট", ("Badher Hat", "বাধের হাট")),
    ],
)
def test_a_junction_is_one_in_both_languages(name_en: str, name_bn: str, expected: tuple[str, str]) -> None:
    assert transport.same_kind(name_en, name_bn) == expected


@pytest.mark.parametrize(
    ("name", "expected"),
    [("Cox's Bazar", "coxs-bazar"), ("Mirpur-10", "mirpur-10"), ("Science & Technology", "science-and-technology")],
)
def test_slug(name: str, expected: str) -> None:
    assert transport.slug(name) == expected
