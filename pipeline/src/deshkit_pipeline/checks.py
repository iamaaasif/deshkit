"""Quality checks on ``data/``. Each check returns the problems it found, in words a contributor can act on."""

import re
import unicodedata
from collections import Counter, defaultdict
from collections.abc import Callable, Iterator

import shapely
from shapely.geometry import Point
from shapely.geometry.base import BaseGeometry

from .build.holidays import COMMUNITIES, SECTIONS
from .dataset import Dataset, date
from .sources import ALLOWED_LICENCES
from .tables import Row
from .text import fold

Shapes = dict[str, BaseGeometry]
UNITS = {
    "geo/divisions": ("dv", None),
    "geo/districts": ("ds", "division_id"),
    "geo/upazilas": ("up", "district_id"),
    "geo/city_corporations": ("cc", "district_id"),
    "geo/unions": ("un", "upazila_id"),
}
PREFIXES = {table: prefix for table, (prefix, _) in UNITS.items()} | {
    "geo/metro_thanas": "mt",
    "postal/post_offices": "po",
    "finance/banks": "bk",
    "education/universities": "uv",
    "transport/railway_stations": "rs",
    "transport/airports": "ap",
}
LOCATED = ("postal/post_offices", "transport/railway_stations", "transport/airports")
BOX = (88.0, 20.5, 92.7, 26.7)  # west, south, east, north
NEAR = 0.02  # degrees, about 2 km: the centre points of unions are not exact
SAME = 0.003  # degrees, about 300 m: the closest two stations of one kind are 740 m apart
BANGLA = re.compile(r"[\u0980-\u09ff ().,/&-]+")
ENGLISH = re.compile(r"[A-Za-z0-9 ().,'/&-]+")
WEBSITE = re.compile(r"[a-z0-9-]+(\.[a-z0-9-]+)+")


def _units(ds: Dataset) -> Iterator[tuple[str, Row]]:
    for table in UNITS:
        for row in ds.tables[table]:
            yield table, row


def current(row: Row) -> bool:
    """Whether a unit still exists. A replaced unit may have no end date, because the sources don't give one."""
    return not row["valid_to"] and not row["replaced_by"]


def _repeated(values: list[str]) -> list[str]:
    return sorted(v for v, n in Counter(v for v in values if v).items() if n > 1)


def ids(ds: Dataset) -> list[str]:
    registry = [r["id"] for r in ds.tables["ids"]]
    out = [f"ids.csv: {i} is registered twice" for i in _repeated(registry)]
    out += [
        f"ids.csv: source key {k} is registered twice" for k in _repeated([r["source_key"] for r in ds.tables["ids"]])
    ]
    used = []
    for table, prefix in PREFIXES.items():
        for row in ds.tables[table]:
            used.append(row["id"])
            if not re.fullmatch(rf"{prefix}-[a-z0-9]+(-[a-z0-9]+)*", row["id"]):
                out.append(f"{table}: {row['id']} is not a valid id")
    out += [f"{i} is used by two records" for i in _repeated(used)]
    out += [f"{i} is not in ids.csv" for i in sorted(set(used) - set(registry))]
    return out + [
        f"{i} is in ids.csv but its record is gone; close a record, never delete it"
        for i in sorted(set(registry) - set(used))
    ]


def references(ds: Dataset) -> list[str]:
    known = {row["id"]: table for table in PREFIXES for row in ds.tables[table]}
    out = []

    def need(where: str, value: str, *tables: str) -> None:
        if known.get(value) not in tables:
            out.append(f"{where}: {value or '(empty)'} is not in {' or '.join(tables)}")

    parents = {"division_id": "geo/divisions", "district_id": "geo/districts", "upazila_id": "geo/upazilas"}
    for table, row in _units(ds):
        parent = UNITS[table][1]
        if parent:
            need(row["id"], row[parent], parents[parent])
        if row["replaced_by"]:
            need(row["id"], row["replaced_by"], *UNITS)
    districts = {r["id"]: r["district_id"] for t in ("geo/upazilas", "geo/city_corporations") for r in ds.tables[t]}
    for row in ds.tables["education/universities"]:
        if row["district_id"]:
            need(row["id"], row["district_id"], "geo/districts")
    for row in (r for table in LOCATED for r in ds.tables[table]):
        need(row["id"], row["district_id"], "geo/districts")
        for column, table in (("upazila_id", "geo/upazilas"), ("city_corporation_id", "geo/city_corporations")):
            if row[column]:
                need(row["id"], row[column], table)
                if districts.get(row[column]) != row["district_id"]:
                    out.append(f"{row['id']}: {row[column]} is in another district than {row['district_id']}")
        if "link_method" not in row:
            if bool(row["upazila_id"]) == bool(row["city_corporation_id"]):
                out.append(f"{row['id']}: needs an upazila or a city corporation, and not both")
        elif (row["link_method"] == "district") != (not row["upazila_id"] and not row["city_corporation_id"]):
            out.append(f"{row['id']}: link method {row['link_method']} does not fit its links")
    postcodes = {r["postcode"] for r in ds.tables["postal/post_offices"]}
    for row in ds.tables["geo/metro_thanas"]:
        need(row["id"], row["city_corporation_id"], "geo/city_corporations")
        need(row["id"], row["district_id"], "geo/districts")
        out += [f"{row['id']}: postcode {p} does not exist" for p in row["postcodes"].split(";") if p not in postcodes]
    for row in ds.tables["geo/aliases"]:
        need(f"alias {row['name']}", row["id"], *UNITS)
    for row in ds.tables["telecom/area_codes"]:
        for district in filter(None, row["district_ids"].split(";")):
            need(f"area code {row['code']}", district, "geo/districts")
        if row["upazila_id"]:
            need(f"area code {row['code']}", row["upazila_id"], "geo/upazilas")
    return out


def sources(ds: Dataset) -> list[str]:
    out = [
        f"source {s.id}: licence {s.licence} is not allowed"
        for s in ds.sources.values()
        if s.licence not in ALLOWED_LICENCES
    ]
    blocked = {s.id for s in ds.sources.values() if not s.redistribute}
    for table, rows in ds.tables.items():
        for row in rows:
            column = "sources" if "sources" in row else "source" if "source" in row else None
            if column is None:
                continue
            name = row.get("id") or row.get("code") or row.get("prefix")
            for source in row[column].split(";"):
                if source not in ds.sources:
                    out.append(f"{table} {name}: source {source or '(empty)'} is not in sources.yaml")
                elif source in blocked:
                    out.append(f"{table} {name}: source {source} may not be redistributed")
    for what in (ds.country, ds.currency, ds.bangla_calendar, ds.number_words, ds.search_folds):
        out += [f"source {s} is not in sources.yaml" for s in what["sources"] if s not in ds.sources]
    for row in ds.tables["overrides"]:
        if not row["reason"] or not row["evidence"]:
            out.append(f"overrides.csv: {row['source_key']} {row['field']} needs a reason and evidence")
    return out


def counts(ds: Dataset) -> list[str]:
    out = [
        f"{table}: {len(ds.tables[table])} rows, expected {n}"
        for table, n in ds.expectations["counts"].items()
        if len(ds.tables[table]) != n
    ]
    types = dict(Counter(row["type"] for row in ds.tables["finance/banks"]))
    if types != ds.expectations["bank_types"]:
        out.append(f"finance/banks: types are {types}, expected {ds.expectations['bank_types']}")
    return out


def unique(ds: Dataset) -> list[str]:
    out = []
    for column in ("bbs_code", "iso_code"):
        out += [f"{column} {v} is used twice" for v in _repeated([r.get(column, "") for _, r in _units(ds)])]
    for table, column in (
        ("telecom/mobile_prefixes", "prefix"),
        ("telecom/area_codes", "code"),
        ("finance/banks", "name_en"),
        ("education/universities", "name_en"),
        ("transport/railway_stations", "name_en"),
        ("transport/airports", "icao"),
        ("transport/airports", "iata"),
        ("census/population", "place_id"),
    ):
        out += [f"{table}: {v} appears twice" for v in _repeated([r[column] for r in ds.tables[table]])]
    out += [
        f"post office {v} appears twice"
        for v in _repeated([f"{r['postcode']} {r['name_en']}" for r in ds.tables["postal/post_offices"]])
    ]
    for table, (_, parent) in UNITS.items():
        names = defaultdict(list)
        for row in ds.tables[table]:
            if current(row):
                above = row[parent] if parent else ""
                names[above, fold(row["name_en"])].append(row["id"])
                names[above, row["name_bn"]].append(row["id"])
        out += [f"{table}: {' and '.join(v)} have the same name" for v in names.values() if len(v) > 1]
    return out


def text(ds: Dataset) -> list[str]:
    out = []

    def look(where: str, name: str, allowed: re.Pattern[str], needed: bool = True) -> None:
        if not name:
            if needed:
                out.append(f"{where}: a name is missing")
        elif unicodedata.normalize("NFC", name) != name:
            out.append(f"{where}: {name} is not in Unicode NFC form")
        elif not allowed.fullmatch(name) or name != " ".join(name.split()):
            odd = sorted({f"U+{ord(c):04X}" for c in name if not allowed.fullmatch(c)})
            out.append(f"{where}: {name!r} has characters that don't belong ({', '.join(odd) or 'extra spaces'})")

    for table in PREFIXES:
        for row in ds.tables[table]:
            look(row["id"], row["name_en"], ENGLISH)
            if "name_bn" in row:
                look(row["id"], row["name_bn"], BANGLA)
    for _, row in _units(ds):
        # A number in the name of a place was so far always a mistake of the source.
        out += [f"{row['id']}: {row[k]} has a digit" for k in ("name_en", "name_bn") if re.search(r"\d", row[k])]
        if row.get("website") and not WEBSITE.fullmatch(row["website"]):
            out.append(f"{row['id']}: {row['website']} is not the address of a website")
    for row in ds.tables["education/universities"]:
        if row["website"] and not WEBSITE.fullmatch(row["website"]):
            out.append(f"{row['id']}: {row['website']} is not the address of a website")
    for row in ds.tables["geo/aliases"]:
        look(f"alias of {row['id']}", row["name"], ENGLISH if row["lang"] == "en" else BANGLA)
    for key, name in ds.holiday_names.items():
        look(key, name["name_en"], ENGLISH)
        look(key, name["name_bn"], BANGLA)
    words = [word for row in ds.number_words["bangla_number_words"] for word in row]
    if len(words) != 100 or len(set(words)) != 100:
        out.append("number-words.yaml must have 100 different words")
    for word in words:
        look("number-words.yaml", word, BANGLA)
    for part in ("months", "seasons", "weekdays"):
        for row in ds.bangla_calendar[part]:
            look(part, row["en"], ENGLISH)
            look(part, row["bn"], BANGLA)
    return out


def places(ds: Dataset, shapes: Shapes) -> list[str]:
    out = []
    for name, shape in shapes.items():
        if not shape.is_valid:
            out.append(f"boundary of {name} is not a valid shape")
    if not shapely.coverage_is_valid(list(shapes.values())):
        out.append("boundaries overlap or have gaps between them")
    mapped = {r["id"] for t in ("geo/upazilas", "geo/city_corporations") for r in ds.tables[t] if r["bbs_code"]}
    out += [f"{i} has no boundary" for i in sorted(mapped - set(shapes))]
    out += [f"boundary {i} belongs to no unit" for i in sorted(set(shapes) - mapped)]
    districts = {r["id"]: r["district_id"] for r in ds.tables["geo/upazilas"]}
    whole = defaultdict(list)
    for row in (*ds.tables["geo/upazilas"], *ds.tables["geo/city_corporations"]):
        if row["id"] in shapes:
            whole[row["district_id"]].append(shapes[row["id"]])
    far = set(ds.expectations.get("far_from_upazila", []))
    west, south, east, north = BOX
    located = [r for t in (*UNITS, *LOCATED) for r in ds.tables[t]]
    for row in located:
        if not row["lat"] and not row["lon"]:
            if row.get("bbs_code"):
                out.append(f"{row['id']} has no centre point")
            continue
        point = Point(float(row["lon"]), float(row["lat"]))
        if not (west <= point.x <= east and south <= point.y <= north):
            out.append(f"{row['id']}: {row['lat']}, {row['lon']} is outside Bangladesh")
        elif "upazila_id" in row and row["id"].startswith("un-") and current(row):
            # Two new upazilas have no boundary yet, so their unions only have to be in the right district.
            upazila = row["upazila_id"]
            near = [shapes[upazila]] if upazila in shapes else whole[districts.get(upazila, "")]
            if (min((s.distance(point) for s in near), default=9.0) > NEAR) != (row["id"] in far):
                out.append(f"{row['id']} ({row['name_en']}): its centre point is not where {upazila} is")
        elif row["id"] in shapes and shapes[row["id"]].distance(point) > NEAR:
            out.append(f"{row['id']}: its centre point is outside its own boundary")
        elif row["id"].startswith(("rs-", "ap-")):
            place = row["upazila_id"] or row["city_corporation_id"]
            if place in shapes and shapes[place].distance(point) > NEAR:
                out.append(f"{row['id']} ({row['name_en']}): its point is not in {place}")
    stations = ds.tables["transport/railway_stations"]
    points = shapely.points([(float(r["lon"]), float(r["lat"])) for r in stations])
    for a, b in shapely.STRtree(points).query(points, predicate="dwithin", distance=SAME).T:
        if a < b and stations[a]["type"] == stations[b]["type"]:
            out.append(f"{stations[a]['id']} and {stations[b]['id']} are at the same place, so they may be one station")
    return out


def holidays(ds: Dataset) -> list[str]:
    out = []
    districts = {r["id"] for r in ds.tables["geo/districts"]}
    for number, year in ds.holiday_years.items():
        rows = [(section, row) for section in SECTIONS for row in year.get(section) or []]
        # A day can be optional for a community and also be declared for everyone.
        seen = _repeated([f"{date(r['date'])} {r['key']} {s if s in COMMUNITIES else ''}".strip() for s, r in rows])
        out += [f"{number}: {v} is listed twice" for v in seen]
        for name in (year["gazette"], year["bank_circular"]):
            if name not in ds.documents:
                out.append(f"{number}: document {name} is not in documents.yaml")
        for section, row in rows:
            where = f"{number} {section} {row['date']} {row['key']}"
            if date(row["date"]).year != number:
                out.append(f"{where}: the date is in another year")
            if row["key"] not in ds.holiday_names:
                out.append(f"{where}: no such name in holiday-names.yaml")
            if row.get("status", "confirmed") not in ("scheduled", "confirmed", "changed", "cancelled"):
                out.append(f"{where}: unknown status {row['status']}")
            if (row.get("status") == "changed") != ("scheduled_date" in row):
                out.append(f"{where}: a changed holiday needs scheduled_date, and only a changed one has it")
            if (section == "special" or "status" in row) and not row.get("documents"):
                out.append(f"{where}: needs the document that announced it")
            if section == "special" and not row.get("closes"):
                out.append(f"{where}: must say what it closes")
            out += [f"{where}: no such district {r}" for r in row.get("regions", []) if r not in districts]
            for name in row.get("documents", []):
                if name not in ds.documents:
                    out.append(f"{where}: document {name} is not in documents.yaml")
            official = any(ds.documents.get(n, {}).get("sha256") for n in row.get("documents", []))
            if row.get("documents") and row.get("verified", True) and not official:
                out.append(f"{where}: only an official document can make it verified")
        for section in ("general", "executive_order", *COMMUNITIES):
            found, printed = len(year.get(section) or []), year["totals"][section]
            if found != printed:
                out.append(f"{number} {section}: {found} rows, the gazette says {printed}")
        closed = [date(r["date"]) for s in ("general", "executive_order", "bank") for r in year.get(s) or []]
        # Some circulars count a day with two holidays once, some twice.
        if year["totals"]["bank"] not in (len(closed), len(set(closed))):
            out.append(f"{number} bank: {len(closed)} days, the circular says {year['totals']['bank']}")
        for row in year.get("working_days") or []:
            if date(row["date"]).weekday() not in (4, 5):
                out.append(f"{number}: working day {row['date']} is not on a weekend")
            if not all(name in ds.documents for name in row["documents"]):
                out.append(f"{number}: working day {row['date']} needs a listed document")
    return out


def census(ds: Dataset) -> list[str]:
    """Whether the parts add up: sexes to people, upazilas and cities to districts, districts to the country."""
    out = []
    expected = ds.expectations["census"]
    people = {r["place_id"]: int(r["population"]) for r in ds.tables["census/population"] if r["population"].isdigit()}
    units = {row["id"]: row for table, row in _units(ds) if table != "geo/unions"}
    out += [f"population: {i} is not a place above a union" for i in sorted(set(people) - set(units))]
    missing = {i for i, row in units.items() if current(row)} - set(people)
    for place in sorted(missing ^ set(expected["no_figure"])):
        out.append(
            f"population: {place} {'has no figure' if place in missing else 'has a figure now; update no_figure'}"
        )
    for row in ds.tables["census/population"]:
        parts = [row[c] for c in ("male", "female", "hijra")]
        if any(parts) and sum(int(p or 0) for p in parts) != people.get(row["place_id"]):
            out.append(f"population: {row['place_id']}: male, female and hijra are not its population")
    country = sum(people.get(r["id"], 0) for r in ds.tables["geo/districts"])
    if country != expected["country"]:
        out.append(f"population: the districts have {country} people, the census {expected['country']}")
    inside: dict[str, int] = defaultdict(int)
    cities: dict[str, int] = defaultdict(int)
    for table, sums in (("geo/upazilas", inside), ("geo/city_corporations", cities)):
        for row in ds.tables[table]:
            sums[row["district_id"]] += people.get(row["id"], 0)
    for row in ds.tables["geo/districts"]:
        inside[row["division_id"]] += people.get(row["id"], 0)
        # In four districts the city is made of metropolitan thanas; in the others it is part of its upazilas.
        apart = cities[row["id"]] if row["id"] in expected["city_apart"] else 0
        gap = people.get(row["id"], 0) - inside[row["id"]] - apart
        if gap != expected["gaps"].get(row["id"], 0):
            out.append(f"population: {row['id']} ({row['name_en']}) and its parts differ by {gap}")
    for row in ds.tables["geo/divisions"]:
        if inside[row["id"]] != people.get(row["id"]):
            out.append(f"population: {row['id']} is not the sum of its districts")
    return out


def telecom(ds: Dataset) -> list[str]:
    prefixes = [r["prefix"] for r in ds.tables["telecom/mobile_prefixes"]]
    out = [] if prefixes == [f"01{n}" for n in range(10)] else ["mobile prefixes must be 010 to 019, in order"]
    for row in ds.tables["telecom/area_codes"]:
        if not re.fullmatch(r"0\d{1,4}", row["code"]):
            out.append(f"area code {row['code']} is not valid")
    for table in ("telecom/mobile_prefixes", "telecom/area_codes", "finance/banks"):
        for row in ds.tables[table]:
            # Someone wrote private phone numbers into one of the source pages.
            names = " ".join(row.get(c, "") for c in ("name", "name_en", "short_name", "operator", "brand"))
            if re.search(r"\d(?:[\s-]?\d){6,}", names):
                out.append(f"{table}: {row.get('code') or row.get('id')} holds what looks like a phone number")
    return out


CHECKS: dict[str, Callable[[Dataset, Shapes], list[str]]] = {
    "ids": lambda ds, _: ids(ds),
    "references": lambda ds, _: references(ds),
    "sources": lambda ds, _: sources(ds),
    "counts": lambda ds, _: counts(ds),
    "unique": lambda ds, _: unique(ds),
    "text": lambda ds, _: text(ds),
    "places": places,
    "holidays": lambda ds, _: holidays(ds),
    "telecom": lambda ds, _: telecom(ds),
    "census": lambda ds, _: census(ds),
}


def run(ds: Dataset, shapes: Shapes) -> dict[str, list[str]]:
    return {name: check(ds, shapes) for name, check in CHECKS.items()}
