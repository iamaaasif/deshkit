"""Reading and writing the CSV files in ``data/``."""

import csv
from collections.abc import Iterable, Mapping
from pathlib import Path

Row = dict[str, str]

PLACE = ["id", "bbs_code", "iso_code", "name_en", "name_bn", "lat", "lon", "area_sqkm", "website"]
DATES = ["valid_from", "valid_to", "replaced_by", "sources"]
COLUMNS = {
    "geo/divisions": [*PLACE, *DATES],
    "geo/districts": [*PLACE, "division_id", *DATES],
    "geo/upazilas": [*[c for c in PLACE if c != "iso_code"], "district_id", *DATES],
    "geo/city_corporations": [*[c for c in PLACE if c != "iso_code"], "district_id", *DATES],
    "geo/unions": [*[c for c in PLACE if c not in ("iso_code", "area_sqkm")], "upazila_id", *DATES],
    "geo/metro_thanas": ["id", "name_en", "city_corporation_id", "district_id", "postcodes", "sources"],
    "geo/aliases": ["id", "name", "lang", "kind", "source"],
    "postal/post_offices": [
        "id", "postcode", "name_en", "thana", "district_id", "upazila_id", "city_corporation_id", "link_method", "lat",
        "lon", "sources",
    ],
    "telecom/mobile_prefixes": ["prefix", "operator", "brand", "status", "note", "sources"],
    "telecom/area_codes": ["code", "type", "name", "district_ids", "upazila_id", "status", "sources"],
    "finance/banks": ["id", "name_en", "name_bn", "short_name", "type", "website", "status", "note", "sources"],
    "census/population": [
        "place_id", "population", "male", "female", "hijra", "census_year", "wikidata", "sources",
    ],
    "education/universities": ["id", "name_en", "name_bn", "type", "district_id", "established", "website", "sources"],
    "transport/railway_stations": [
        "id", "name_en", "name_bn", "type", "district_id", "upazila_id", "city_corporation_id", "lat", "lon", "sources",
    ],
    "transport/airports": [
        "id", "iata", "icao", "name_en", "name_bn", "scheduled_service", "district_id", "upazila_id",
        "city_corporation_id", "lat", "lon", "sources",
    ],
    "ids": ["id", "source_key", "name_en", "added"],
    "overrides": ["table", "source_key", "field", "value", "reason", "evidence"],
}  # fmt: skip


def read_csv(path: Path) -> list[Row]:
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f, strict=True))


def write_csv(path: Path, columns: list[str], rows: Iterable[Mapping[str, str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, columns, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def read_table(data: Path, name: str) -> list[Row]:
    return read_csv(data / f"{name}.csv")


def write_table(data: Path, name: str, rows: Iterable[Mapping[str, str]]) -> None:
    write_csv(data / f"{name}.csv", COLUMNS[name], rows)
