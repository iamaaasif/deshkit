"""The public shape of every dataset. The release files and the library data are both written from this."""

from collections import defaultdict
from pathlib import Path
from typing import Any

from ..dataset import Dataset
from ..paths import DATA
from ..tables import Row
from . import holidays

Record = dict[str, Any]
Datasets = dict[str, list[Record]]

LEVELS = {
    "divisions": ("geo/divisions", "division", None),
    "districts": ("geo/districts", "district", "division_id"),
    "upazilas": ("geo/upazilas", "upazila", "district_id"),
    "city_corporations": ("geo/city_corporations", "city_corporation", "district_id"),
    "unions": ("geo/unions", "union", "upazila_id"),
}


def version(data: Path = DATA) -> str:
    return (data / "VERSION").read_text(encoding="utf-8").strip()


def _split(value: str) -> list[str]:
    return value.split(";") if value else []


def _number(value: str) -> float | None:
    return float(value) if value else None


def _place(row: Row, level: str, parent: str | None, aliases: list[Record]) -> Record:
    return {
        "id": row["id"],
        "bbs_code": row["bbs_code"] or None,
        "iso_code": row.get("iso_code") or None,
        "level": level,
        "name_en": row["name_en"],
        "name_bn": row["name_bn"],
        "aliases": aliases,
        "parent_id": row[parent] if parent else None,
        "lat": _number(row["lat"]),
        "lon": _number(row["lon"]),
        "area_sqkm": _number(row.get("area_sqkm", "")),
        "website": row["website"] or None,
        "valid_from": row["valid_from"] or None,
        "valid_to": row["valid_to"] or None,
        "replaced_by": row["replaced_by"] or None,
        "sources": _split(row["sources"]),
    }


def _plain(
    rows: list[Row], lists: tuple[str, ...] = (), numbers: tuple[str, ...] = (), whole: tuple[str, ...] = ()
) -> list[Record]:
    def value(key: str, raw: str) -> Any:
        if key in lists:
            return _split(raw)
        if key in whole:
            return int(raw) if raw else None
        if key == "scheduled_service":
            return raw == "true"
        return _number(raw) if key in numbers else raw or None

    return [{key: value(key, raw) for key, raw in row.items()} for row in rows]


def build(ds: Dataset) -> Datasets:
    aliases = defaultdict(list)
    for row in ds.tables["geo/aliases"]:
        aliases[row["id"]].append({k: row[k] for k in ("name", "lang", "kind")})
    out: Datasets = {
        name: [_place(row, level, parent, aliases[row["id"]]) for row in ds.tables[table]]
        for name, (table, level, parent) in LEVELS.items()
    }
    tables = ds.tables
    out["metro_thanas"] = _plain(tables["geo/metro_thanas"], ("postcodes", "sources"))
    out["post_offices"] = _plain(tables["postal/post_offices"], ("sources",), ("lat", "lon"))
    out["holidays"] = [dict(h) for year in ds.holiday_years for h in holidays.holidays(ds, year)]
    out["working_days"] = [dict(d) for year in ds.holiday_years for d in holidays.working_days(ds, year)]
    out["mobile_prefixes"] = _plain(tables["telecom/mobile_prefixes"], ("sources",))
    out["area_codes"] = _plain(tables["telecom/area_codes"], ("district_ids", "sources"))
    out["banks"] = _plain(tables["finance/banks"], ("sources",))
    counts = ("population", "male", "female", "hijra", "census_year")
    out["population"] = _plain(tables["census/population"], ("sources",), whole=counts)
    for row in out["population"]:
        del row["wikidata"]  # only says where the pipeline looks
    out["universities"] = _plain(tables["education/universities"], ("sources",), whole=("established",))
    out["railway_stations"] = _plain(tables["transport/railway_stations"], ("sources",), ("lat", "lon"))
    out["airports"] = _plain(tables["transport/airports"], ("sources",), ("lat", "lon"))
    return out


def facts(ds: Dataset) -> dict[str, Any]:
    """Single records rather than lists."""
    return {"country": ds.country, "currency": ds.currency, "bangla_calendar": ds.bangla_calendar}


def attribution(ds: Dataset) -> str:
    """The text the sources' licences ask for."""
    credits = [s.attribution for s in ds.sources.values() if s.attribution]
    return " ".join([f"Deshkit data {version()}, licensed CC BY 4.0.", *(" ".join(c.split()) for c in credits)])
