"""Divisions, districts, upazilas, city corporations, unions, aliases and post offices.

English names, codes, areas and centre points come from COD-AB. Bangla names, websites and unions come from
nuhil/bangladesh-geocode, joined by BBS code. Post offices come from GeoNames, with nuhil's links to upazilas.
"""

import csv
import datetime as dt
import json
import re
import xml.etree.ElementTree as ET
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from ..fetch import raw_dir
from ..fetch.nuhil import read_table as read_nuhil
from ..paths import DATA, SOURCES
from ..tables import Row, read_table, write_table
from ..text import clean, fold
from .ids import Registry

BOTH = "hdx-cod-ab;nuhil-geocode"
TABLES = (
    "geo/divisions", "geo/districts", "geo/upazilas", "geo/city_corporations", "geo/unions", "geo/metro_thanas",
    "geo/aliases", "postal/post_offices",
)  # fmt: skip
LEVELS = {1: ("dv", "geo/divisions"), 2: ("ds", "geo/districts"), 3: ("up", "geo/upazilas")}
# CLDR still has the names used before 2018 and a few of its own spellings. Values are BBS codes.
CLDR_NAMES = {
    "Barisal Division": "1006", "Bogra": "5010", "Comilla": "2019", "Chittagong": "2015", "Jessore": "4041",
    "Khagrachari": "2046", "Maulvi Bazar": "6058", "Nawabganj": "5070", "Netrokona": "4572", "Rangamati Hill": "2084",
    "Barisal": "10", "Chittagong Division": "20",
}  # fmt: skip
FORMER = {"Barisal", "Bogra", "Comilla", "Chittagong", "Jessore"}  # renamed by the government in 2018


def website(url: str) -> str:
    """The address without www. nuhil's file has the word NULL for a few upazilas that have none."""
    address = url.strip().lower().removeprefix("www.")
    return "" if address == "null" else address


@dataclass
class Overrides:
    """``data/overrides.csv``: every hand-made change to a source value, with its reason."""

    rows: list[Row]
    used: set[int] = field(default_factory=set)

    def dropped(self, key: str) -> bool:
        return self._find(key, "drop") is not None

    def value(self, key: str, name: str, original: str) -> str:
        found = self._find(key, name)
        return original if found is None else found

    def _find(self, key: str, name: str) -> str | None:
        for i, row in enumerate(self.rows):
            if row["source_key"] == key and row["field"] == name:
                self.used.add(i)
                return row["value"]
        return None

    def unused(self) -> list[Row]:
        return [row for i, row in enumerate(self.rows) if i not in self.used]


@dataclass
class Sources:
    hdx: dict[int, list[dict[str, Any]]]
    points: dict[str, tuple[float, float]]
    nuhil: dict[str, list[Row]]
    geonames: list[list[str]]
    cldr_en: dict[str, str]
    cldr_bn: dict[str, str]


def _properties(path: Path) -> list[dict[str, Any]]:
    return [f["properties"] for f in json.loads(path.read_text(encoding="utf-8"))["features"]]


def _subdivisions(path: Path) -> dict[str, str]:
    found = ET.parse(path).getroot().iter("subdivision")
    return {e.attrib["type"]: clean(e.text or "") for e in found if re.fullmatch(r"bd(\d\d|[a-h])", e.attrib["type"])}


def load(root: Path = SOURCES) -> Sources:
    hdx = raw_dir("hdx-cod-ab", root)
    nuhil = raw_dir("nuhil-geocode", root)
    cldr = raw_dir("cldr", root)
    points = {}
    for feature in json.loads((hdx / "bgd_adminpoints.geojson").read_text(encoding="utf-8"))["features"]:
        lon, lat = feature["geometry"]["coordinates"]
        points[feature["properties"]["srcid"]] = (lat, lon)
    with (raw_dir("geonames-postal", root) / "BD.txt").open(encoding="utf-8", newline="") as f:
        geonames = [[clean(cell) for cell in row] for row in csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE)]
    tables = ("divisions", "districts", "upazilas", "unions", "city_corporations", "postcodes")
    return Sources(
        {n: _properties(hdx / f"bgd_admin{n}.geojson") for n in LEVELS},
        points,
        {t: read_nuhil((nuhil / f"{t}.csv").read_bytes(), t) for t in tables},
        geonames,
        _subdivisions(cldr / "subdivisions-en.xml"),
        _subdivisions(cldr / "subdivisions-bn.xml"),
    )


@dataclass
class Geography:
    tables: dict[str, list[Row]]
    ids: Registry
    notes: list[str]
    """What a person has to look at."""


def post_office_link(links: dict[str, Row], postcode: str) -> Row:
    """The places a post office belongs to. One that nuhil does not have yet is only linked to its district."""
    return links.get(postcode) or {"upazila_id": "", "city_corporation_id": "", "link_method": "district"}


def without_upo(thana: str) -> str:
    """The name without the mark of an "upazila post office"."""
    return re.sub(r"\s+U\.?P\.?O\.?$", "", thana)


def upazila_of_office(
    thana: str, upazila: str, method: str, names: dict[str, set[str]], vague: bool
) -> tuple[str, str]:
    """Check a link that rests on the point of a post office. Returns the upazila and how it was found.

    ``names`` has the upazilas of the district by folded name. A point is ``vague`` when GeoNames only estimated it and
    gives it to several thanas: such a point is in the right upazila one time in five (docs/decisions/0012).
    """
    if method != "coordinates" or not upazila:
        return upazila, method
    named = names.get(fold(without_upo(thana)), set())
    if len(named) == 1:
        return next(iter(named)), "thana_name"
    return ("", "district") if vague else (upazila, method)


class Builder:
    def __init__(self, src: Sources, registry: Registry, overrides: Overrides) -> None:
        self.src, self.ids, self.overrides = src, registry, overrides
        self.tables: dict[str, list[Row]] = {name: [] for name in ("geo/city_corporations", "geo/unions")}
        self.tables |= {name: [] for _, name in LEVELS.values()}
        self.place: dict[tuple[str, str], str] = {}  # (nuhil table, nuhil id) to our ID
        self.by_code: dict[str, Row] = {}

    def _bangla(self, table: str) -> dict[str, Row]:
        return {row["bbs_code"]: row for row in self.src.nuhil[table] if row["bbs_code"]}

    def _row(self, key: str, new: str, code: str, name: str, extra: Row | None, sources: str) -> Row:
        lat, lon = self.src.points.get(f"BD{code}", (None, None)) if code else (None, None)
        return {
            "id": new,
            "bbs_code": code,
            "name_en": self.overrides.value(key, "name_en", clean(name)),
            "name_bn": self.overrides.value(key, "name_bn", clean(extra["bn_name"]) if extra else ""),
            "lat": "" if lat is None else f"{lat:.5f}",
            "lon": "" if lon is None else f"{lon:.5f}",
            "website": website(extra["url"]) if extra else "",
            "sources": sources,
        }

    def units(self) -> None:
        iso = self._iso_codes()
        for level, (prefix, table) in LEVELS.items():
            names = self._bangla(table.removeprefix("geo/"))
            cities = self._bangla("city_corporations") if level == 3 else {}
            for unit in self.src.hdx[level]:
                bbs = unit[f"adm{level}_srcid"]
                code = bbs.removeprefix("BD")
                is_city = bbs in cities
                kind = "cc" if is_city else prefix
                key = f"bbs/{code}"
                extra = cities.get(bbs) or names.get(bbs)
                name = unit[f"adm{level}_name"]
                row = self._row(key, self.ids.get(kind, key, code, name), code, name, extra, BOTH)
                row["area_sqkm"] = f"{unit['area_sqkm']:.1f}"
                if level < 3:
                    row["iso_code"] = iso[code]
                if level == 2:
                    row["division_id"] = self.by_code[code[:2]]["id"]
                if level == 3:
                    row["district_id"] = self.by_code[code[:4]]["id"]
                self.by_code[code] = row
                target = "geo/city_corporations" if is_city else table
                self.tables[target].append(row)
                if extra:
                    self.place[target.removeprefix("geo/"), extra["id"]] = row["id"]
        for extra in self.src.nuhil["upazilas"]:
            if not extra["bbs_code"]:
                key = f"nuhil/upazilas/{extra['id']}"
                row = self._row(
                    key, self.ids.get("up", key, "", extra["name"]), "", extra["name"], extra, "nuhil-geocode"
                )
                row["district_id"] = self.place["districts", extra["district_id"]]
                row["valid_from"] = self.overrides.value(key, "valid_from", "")
                self.tables["geo/upazilas"].append(row)
                self.place["upazilas", extra["id"]] = row["id"]

    def unions(self) -> None:
        for extra in self.src.nuhil["unions"]:
            code = extra["bbs_code"].removeprefix("BD")
            key = f"bbs/{code}" if code else f"nuhil/unions/{extra['id']}"
            if self.overrides.dropped(f"nuhil/unions/{extra['id']}"):
                continue
            upazila = self.overrides.value(key, "upazila_id", self.place["upazilas", extra["upazila_id"]])
            new = self.ids.get("un", key, code, extra["name"])
            row = self._row(key, new, code, extra["name"], extra, "nuhil-geocode")
            row |= {"upazila_id": upazila, "replaced_by": self.overrides.value(key, "replaced_by", "")}
            if code:
                row |= {"lat": f"{float(extra['lat']):.5f}", "lon": f"{float(extra['lon']):.5f}"}
            self.tables["geo/unions"].append(row)

    def _iso_codes(self) -> dict[str, str]:
        """BBS code to ISO 3166-2 code."""
        own = {fold(u["adm2_name"]): u["adm2_srcid"].removeprefix("BD") for u in self.src.hdx[2]}
        own |= {fold(u["adm1_name"] + " Division"): u["adm1_srcid"].removeprefix("BD") for u in self.src.hdx[1]}
        out = {}
        for iso, name in self.src.cldr_en.items():
            code = CLDR_NAMES.get(name) or own[fold(name)]
            # CLDR has "Barisal Division" on the district and "Barisal" on the division; the letter decides.
            if (len(code) == 2) != iso[2:].isalpha():
                raise ValueError(f"ISO code {iso} ({name}) does not fit BBS code {code}")
            out[code] = f"BD-{iso[2:].upper()}"
        if len(set(out.values())) != 72 or len(out) != 72:
            raise ValueError("expected 72 different ISO codes")
        return out

    def post_offices(self, by_hand: list[Row]) -> None:
        names: dict[str, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
        home = {row["id"]: row["district_id"] for row in self.tables["geo/upazilas"]}
        for row in self.tables["geo/upazilas"]:
            names[row["district_id"]][fold(row["name_en"])].add(row["id"])
        for row in by_hand:
            if row["id"] in home and row["lang"] == "en":
                names[home[row["id"]]][fold(row["name"])].add(row["id"])
        thanas_at = defaultdict(set)
        for *_, adm2, thana, _, lat, lon, accuracy in self.src.geonames:
            if accuracy == "1":
                thanas_at[lat, lon].add((adm2, thana))
        links = {row["postcode"]: row for row in self.src.nuhil["postcodes"]}
        districts = {row["bbs_code"][2:]: row["id"] for row in self.tables["geo/districts"]}
        rows, thanas = [], defaultdict[tuple[str, str, str], list[str]](list)
        for _, postcode, name, _, _, _, adm2, thana, _, lat, lon, _ in self.src.geonames:
            # GeoNames has the codes from before Mymensingh became a division; the last two digits did not change.
            district = districts[adm2[2:]]
            link = post_office_link(links, postcode)
            if postcode in links and district != self.place["districts", link["district_id"]]:
                raise ValueError(f"postcode {postcode}: GeoNames and nuhil have different districts")
            key = f"post/{postcode}"
            upazila = self.place["upazilas", link["upazila_id"]] if link["upazila_id"] else ""
            city = self.place["city_corporations", link["city_corporation_id"]] if link["city_corporation_id"] else ""
            vague = len(thanas_at[lat, lon]) > 1
            upazila, method = upazila_of_office(thana, upazila, link["link_method"], names[district], vague)
            row = {
                "id": self.ids.get("po", key, postcode, name),
                "postcode": postcode,
                "name_en": self.overrides.value(key, "name_en", name),
                "thana": self.overrides.value(key, "thana", thana),
                "district_id": district,
                "upazila_id": self.overrides.value(key, "upazila_id", upazila),
                "city_corporation_id": self.overrides.value(key, "city_corporation_id", city),
                "link_method": self.overrides.value(key, "link_method", method),
                "lat": f"{float(lat):.4f}",
                "lon": f"{float(lon):.4f}",
                "sources": "geonames-postal;nuhil-geocode",
            }
            rows.append(row)
            if row["city_corporation_id"]:
                thanas[row["thana"], row["city_corporation_id"], district].append(postcode)
        self.tables["postal/post_offices"] = rows
        self.tables["geo/metro_thanas"] = [
            {
                "id": self.ids.get(
                    "mt", f"thana/{city}/{thana}", re.sub(r"[^a-z]+", "-", thana.lower()).strip("-"), thana
                ),
                "name_en": thana,
                "city_corporation_id": city,
                "district_id": district,
                "postcodes": ";".join(codes),
                "sources": "geonames-postal;nuhil-geocode",
            }
            for (thana, city, district), codes in sorted(thanas.items())
        ]

    def aliases(self, by_hand: list[Row]) -> None:
        """Other spellings that the sources use for a unit, plus the ones people added."""
        official = {r["id"]: r for t in self.tables if t.startswith("geo/") for r in self.tables[t] if "name_bn" in r}
        rows: list[Row] = []
        seen: set[tuple[str, str]] = set()

        def add(place: str, name: str, lang: str, kind: str, source: str) -> None:
            key = fold(name) if lang == "en" else name
            own = fold(official[place]["name_en"]) if lang == "en" else official[place]["name_bn"]
            if key and key != own and (place, key) not in seen:
                seen.add((place, key))
                rows.append({"id": place, "name": name, "lang": lang, "kind": kind, "source": source})

        for row in by_hand:
            add(row["id"], row["name"], row["lang"], row["kind"], row["source"])
        by_iso = {row["iso_code"]: row for t in ("geo/divisions", "geo/districts") for row in self.tables[t]}
        for iso, name in self.src.cldr_en.items():
            place = by_iso[f"BD-{iso[2:].upper()}"]
            short = name.removesuffix(" Division")
            add(place["id"], short, "en", "former" if short in FORMER else "alternative", "cldr")
        for iso, name in self.src.cldr_bn.items():
            short = re.sub(r" (জেলা|বিভাগ)$", "", name)
            add(by_iso[f"BD-{iso[2:].upper()}"]["id"], short, "bn", "alternative", "cldr")
        districts = {row["bbs_code"][2:]: row["id"] for row in self.tables["geo/districts"]}
        for office in self.src.geonames:
            add(districts[office[6][2:]], office[5], "en", "alternative", "geonames-postal")
        for post in self.tables["postal/post_offices"]:
            if post["upazila_id"] and post["link_method"] == "thana_name":
                add(post["upazila_id"], without_upo(post["thana"]), "en", "alternative", "geonames-postal")
        self.tables["geo/aliases"] = sorted(rows, key=lambda r: (r["id"], r["lang"], r["name"]))


def keep_vanished(geography: Geography, data: Path) -> Geography:
    """Put back the records that a source no longer has. That a source lost one does not mean that the place is gone."""
    for name, rows in geography.tables.items():
        if not (data / f"{name}.csv").exists():
            continue
        columns = ("id", "lang", "name") if name == "geo/aliases" else ("id",)
        have = {tuple(row[c] for c in columns) for row in rows}
        lost = [row for row in read_table(data, name) if tuple(row[c] for c in columns) not in have]
        geography.notes += [
            f"{name}: {row['id']} ({row.get('name_en') or row['name']}) is no longer in the source, kept. "
            "If it really ended, close it with overrides.csv."
            for row in lost
        ]
        rows += lost
        rows.sort(key=lambda r: tuple(r[c] for c in columns))
    return geography


def build(data: Path = DATA, root: Path = SOURCES, today: dt.date | None = None) -> Geography:
    """Rebuild the tables from the local source copies. Does not write anything."""
    registry = Registry(read_table(data, "ids") if (data / "ids.csv").exists() else [], today or dt.date.today())
    overrides = Overrides([r for r in read_table(data, "overrides") if not r["table"].startswith("transport/")])
    known = read_table(data, "geo/aliases") if (data / "geo/aliases.csv").exists() else []
    builder = Builder(load(root), registry, overrides)
    builder.units()
    builder.unions()
    by_hand = [row for row in known if row["source"] == "deshkit"]
    builder.post_offices(by_hand)
    builder.aliases(by_hand)
    for name, rows in builder.tables.items():
        if name != "geo/aliases":
            rows.sort(key=lambda r: r["id"])
    notes = [f"overrides.csv: {r['source_key']} {r['field']} matches nothing now" for r in overrides.unused()]
    return keep_vanished(Geography(builder.tables, registry, notes), data)


def write(geography: Geography, data: Path = DATA) -> None:
    for name, rows in geography.tables.items():
        write_table(data, name, rows)
    write_table(data, "ids", sorted(geography.ids.rows, key=lambda r: r["id"]))
