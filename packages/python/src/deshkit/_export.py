"""Whole tables as CSV, JSON or SQLite."""

import csv
import io
import json
import sqlite3
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any

from .bank import banks
from .census import populations
from .geo import Level, list_places
from .holiday import holiday_years, holidays
from .phone import area_codes, mobile_prefixes
from .plain import to_plain
from .postal import post_offices
from .transport import airports, railway_stations
from .university import universities


def _places(level: Level) -> Callable[[], Sequence[object]]:
    return lambda: list_places(level)


TABLES: dict[str, Callable[[], Sequence[object]]] = {
    "divisions": _places("division"),
    "districts": _places("district"),
    "upazilas": _places("upazila"),
    "city_corporations": _places("city_corporation"),
    "unions": _places("union"),
    "post_offices": post_offices,
    "holidays": lambda: [h for year in holiday_years() for h in holidays(year, include_cancelled=True)],
    "banks": banks,
    "mobile_prefixes": mobile_prefixes,
    "area_codes": area_codes,
    "population": populations,
    "universities": universities,
    "railway_stations": railway_stations,
    "airports": airports,
}


def to_json_value(value: Any) -> Any:
    """Plain values, with 24.0 as 24, as JavaScript writes it."""
    if isinstance(value, dict):
        return {k: to_json_value(v) for k, v in value.items()}
    if isinstance(value, list):
        return [to_json_value(v) for v in value]
    return int(value) if isinstance(value, float) and value.is_integer() else value


def to_json(value: object) -> str:
    return json.dumps(to_json_value(to_plain(value)), ensure_ascii=False, indent=2) + "\n"


def _rows(table: str) -> list[dict[str, Any]]:
    return [to_json_value(to_plain(row)) for row in TABLES[table]()]


def _cell(value: Any) -> Any:
    """One cell of a table. Lists are joined with ``;``, and of an alias only the name is kept."""
    if not isinstance(value, list):
        return value
    return ";".join(v["name"] if isinstance(v, dict) else v for v in value)


def _csv_cell(value: Any) -> Any:
    return str(value).lower() if isinstance(value, bool) else _cell(value)


def export_text(table: str, format: str) -> str:
    if format == "json":
        return to_json(TABLES[table]())
    rows = _rows(table)
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(rows[0])
    writer.writerows([_csv_cell(v) for v in row.values()] for row in rows)
    return out.getvalue()


def write_new(path: str, text: str) -> None:
    """Write a file that must not exist yet."""
    with Path(path).open("x", encoding="utf-8", newline="") as file:
        file.write(text)


def write_sqlite(path: str, tables: Sequence[str]) -> None:
    """Make a new SQLite file with one table for each name."""
    write_new(path, "")
    db = sqlite3.connect(path)
    try:
        for table in tables:
            rows = _rows(table)
            db.execute(f"CREATE TABLE {table} ({', '.join(rows[0])})")
            marks = ", ".join("?" * len(rows[0]))
            db.executemany(f"INSERT INTO {table} VALUES ({marks})", ([_cell(v) for v in r.values()] for r in rows))
        db.commit()
    finally:
        db.close()
