"""Airports from OurAirports. The file has the whole world; only the rows of Bangladesh are kept."""

import csv
import io

from ..sources import Source
from .base import Download, Get, SourceFormatChanged, expect

COLUMNS = [
    "type", "name", "latitude_deg", "longitude_deg", "iso_country", "scheduled_service", "icao_code", "gps_code",
    "iata_code",
]  # fmt: skip


def download(source: Source, get: Get) -> Download:
    reader = csv.DictReader(io.StringIO(get(source.url).decode("utf-8")))
    expect("OurAirports", reader.fieldnames or [], COLUMNS)
    rows = [row for row in reader if row["iso_country"] == "BD"]
    if not rows:
        raise SourceFormatChanged("OurAirports: no airport in Bangladesh")
    out = io.StringIO()
    writer = csv.DictWriter(out, COLUMNS, extrasaction="ignore", lineterminator="\n")
    writer.writeheader()
    writer.writerows(sorted(rows, key=lambda r: (r["gps_code"], r["name"])))
    return Download({"airports.csv": (source.url, out.getvalue().encode())})
