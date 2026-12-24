"""Railway stations and airports, for ``data/transport/``."""

import json
import re
from pathlib import Path

from shapely.geometry import Point

from ..fetch import raw_dir
from ..paths import DATA, SOURCES
from ..tables import Row, read_csv, read_table
from ..text import clean
from . import boundaries
from .geo import Geography, Overrides, keep_vanished
from .ids import Registry

STATIONS = "transport/railway_stations"
AIRPORTS = "transport/airports"
STATION_EN = re.compile(r" (metro rail|metro|railway|rail) station\b", re.IGNORECASE)
KINDS = ((" Junction", " জংশন"), (" Halt", " হল্ট"))
STATION_BN = re.compile(f" ({clean('রেলওয়ে')}|মেট্রো) স্টেশন$")


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower().replace("'", "").replace("&", "and")).strip("-")


def same_kind(name_en: str, name_bn: str) -> tuple[str, str]:
    """A junction or a halt is one in both languages, and every word of the English name has a capital letter."""
    for en, bn in KINDS:
        if name_en.endswith(en) or name_bn.endswith(bn):
            name_en, name_bn = name_en.removesuffix(en) + en, name_bn.removesuffix(bn) + bn
    return re.sub(r"(?<= )[a-z]", lambda m: m[0].upper(), name_en), name_bn


class Places:
    """Finds the upazila or city corporation, and with it the district, that a point is in."""

    def __init__(self, data: Path) -> None:
        self._shapes = boundaries.load(data)
        self._column = {}
        self._district = {}
        for table, column in (("geo/upazilas", "upazila_id"), ("geo/city_corporations", "city_corporation_id")):
            for row in read_table(data, table):
                self._column[row["id"]] = column
                self._district[row["id"]] = row["district_id"]

    def of(self, lat: str, lon: str) -> Row:
        point = Point(float(lon), float(lat))
        place = min(self._shapes, key=lambda i: self._shapes[i].distance(point))
        out = {"district_id": self._district[place], "upazila_id": "", "city_corporation_id": ""}
        return out | {self._column[place]: place}


def _stations(raw: Path, places: Places, ids: Registry, overrides: Overrides, notes: list[str]) -> list[Row]:
    found: dict[str, Row] = {}
    for fact in json.loads((raw / "stations.json").read_text(encoding="utf-8")):
        found.setdefault(fact["item"], fact)  # the rows are sorted, so of two points it is always the same one
    rows = []
    for item, fact in found.items():
        key = f"wikidata/{item}"
        if overrides.dropped(key):
            continue
        name_en = overrides.value(key, "name_en", STATION_EN.sub("", clean(fact.get("name_en", ""))))
        name_bn = overrides.value(key, "name_bn", STATION_BN.sub("", clean(fact.get("name_bn", ""))))
        if not name_en or not name_bn:
            notes.append(f"station {key} ({name_en or name_bn}) needs a name in both languages; see overrides.csv")
            continue
        name_en, name_bn = same_kind(name_en, name_bn)
        lon, lat = re.fullmatch(r"Point\((\S+) (\S+)\)", fact["point"]).groups()  # type: ignore[union-attr]
        rows.append(
            {
                "id": ids.get("rs", key, slug(name_en), name_en),
                "name_en": name_en,
                "name_bn": name_bn,
                "type": "metro" if fact["metro"] == "true" else "rail",
                **places.of(lat, lon),
                "lat": f"{float(lat):.4f}",
                "lon": f"{float(lon):.4f}",
                "sources": "wikidata",
            }
        )
    return rows


def _airports(root: Path, places: Places, ids: Registry, overrides: Overrides, notes: list[str]) -> list[Row]:
    facts = json.loads((raw_dir("wikidata", root) / "airports.json").read_text(encoding="utf-8"))
    bangla = {f["icao"]: f["name_bn"] for f in facts if "name_bn" in f}
    rows = []
    for row in read_csv(raw_dir("ourairports", root) / "airports.csv"):
        icao = row["icao_code"] or row["gps_code"]  # Bogura has its ICAO code only in the second column
        if not icao or row["type"] not in ("small_airport", "medium_airport", "large_airport"):
            continue
        key = f"icao/{icao}"
        name_bn = overrides.value(key, "name_bn", clean(bangla.get(icao, "")))
        if not name_bn:
            notes.append(f"airport {icao} ({row['name']}) needs a Bangla name; see overrides.csv")
            continue
        lat, lon = row["latitude_deg"], row["longitude_deg"]
        rows.append(
            {
                "id": ids.get("ap", key, icao.lower(), row["name"]),
                "iata": row["iata_code"],
                "icao": icao,
                "name_en": overrides.value(key, "name_en", clean(row["name"])),
                "name_bn": name_bn,
                "scheduled_service": "true" if row["scheduled_service"] == "yes" else "false",
                **places.of(lat, lon),
                "lat": f"{float(lat):.4f}",
                "lon": f"{float(lon):.4f}",
                "sources": "ourairports;wikidata",
            }
        )
    return rows


def build(ids: Registry, data: Path = DATA, root: Path = SOURCES) -> Geography:
    """Rebuild both tables from the local source copies. Does not write anything."""
    overrides = Overrides([r for r in read_table(data, "overrides") if r["table"].startswith("transport/")])
    places = Places(data)
    notes: list[str] = []
    tables = {
        STATIONS: _stations(raw_dir("wikidata", root), places, ids, overrides, notes),
        AIRPORTS: _airports(root, places, ids, overrides, notes),
    }
    for rows in tables.values():
        rows.sort(key=lambda r: r["id"])
    notes += [f"overrides.csv: {r['source_key']} {r['field']} matches nothing now" for r in overrides.unused()]
    return keep_vanished(Geography(tables, ids, notes), data)
