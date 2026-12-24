"""Population of the 2022 census, for ``data/census/population.csv``."""

import json
from pathlib import Path

from ..fetch import hdx_census, raw_dir
from ..fetch.xlsx import read_sheet
from ..paths import DATA, SOURCES
from ..tables import Row, read_table
from ..text import fold

TABLE = "census/population"
YEAR = "2022"
COUNTS = ("population", "male", "female", "hijra")


def _row(place: str, counts: dict[str, int], wikidata: str, sources: str) -> Row:
    figures = {c: str(counts[c]) if c in counts else "" for c in COUNTS}
    return {"place_id": place, **figures, "census_year": YEAR, "wikidata": wikidata, "sources": sources}


def build(data: Path = DATA, root: Path = SOURCES) -> tuple[list[Row], list[str]]:
    """Districts come from HDX and divisions are their sums. Upazilas and cities come from Wikidata.

    Which Wikidata item is which place is written in the table itself, because names alone do not decide it.
    """
    known = {row["place_id"]: row for row in read_table(data, TABLE)}
    districts = read_table(data, "geo/districts")
    names = {fold(d["name_en"]): d["id"] for d in districts}
    ids = {d["id"] for d in districts}
    names |= {fold(a["name"]): a["id"] for a in read_table(data, "geo/aliases") if a["id"] in ids}
    sheet = read_sheet((raw_dir("hdx-census-2022", root) / "census.xlsx").read_bytes(), hdx_census.SHEET)
    figures = {
        names[fold(row["District"])]: {
            c: int(row[f"Population_{'Total' if c == 'population' else c.title()}"]) for c in COUNTS
        }
        for row in sheet
    }
    rows = [_row(place, counts, "", "hdx-census-2022") for place, counts in figures.items()]
    for division in read_table(data, "geo/divisions"):
        parts = [figures[d["id"]] for d in districts if d["division_id"] == division["id"]]
        rows.append(_row(division["id"], {c: sum(p[c] for p in parts) for c in COUNTS}, "", "hdx-census-2022"))

    said: dict[str, set[int]] = {}
    for fact in json.loads((raw_dir("wikidata", root) / "census.json").read_text(encoding="utf-8")):
        said.setdefault(fact["item"], set()).add(int(fact["population"]))
    notes = []
    for place, row in known.items():
        if not row["wikidata"]:
            continue
        found = said.get(row["wikidata"], set())
        if len(found) != 1:
            notes.append(f"{place}: Wikidata {row['wikidata']} has {len(found)} figures for {YEAR}, so ours stays")
            rows.append(row)
        else:
            rows.append(_row(place, {"population": found.pop()}, row["wikidata"], "wikidata"))
    return sorted(rows, key=lambda r: r["place_id"]), notes
