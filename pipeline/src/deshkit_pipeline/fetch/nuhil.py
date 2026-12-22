"""Bangla names, websites and unions from nuhil/bangladesh-geocode, at a pinned commit."""

import csv
import io
import tarfile

from ..sources import Source
from .base import Download, Get, SourceFormatChanged, expect

# The CSV files have no header row, so the number of columns is all there is to check.
COLUMNS = {
    "divisions": ["id", "name", "bn_name", "url", "bbs_code", "lat", "lon"],
    "districts": ["id", "division_id", "name", "bn_name", "google_lat", "google_lon", "url", "bbs_code"],
    "upazilas": ["id", "district_id", "name", "bn_name", "url", "bbs_code", "lat", "lon"],
    "unions": ["id", "upazila_id", "name", "bn_name", "url", "bbs_code", "lat", "lon"],
    "city_corporations": ["id", "division_id", "district_id", "name", "bn_name", "url", "bbs_code", "lat", "lon"],
    "postcodes": [
        "id", "division_id", "district_id", "upazila_id", "city_corporation_id", "thana", "post_office", "postcode",
        "lat", "lon", "link_method",
    ],
}  # fmt: skip


def read_table(body: bytes, table: str) -> list[dict[str, str]]:
    names = COLUMNS[table]
    rows = list(csv.reader(io.StringIO(body.decode("utf-8"))))
    if not rows or any(len(row) != len(names) for row in rows):
        raise SourceFormatChanged(f"nuhil {table}.csv: expected {len(names)} columns")
    return [dict(zip(names, (cell.strip() for cell in row), strict=True)) for row in rows]


def download(source: Source, get: Get) -> Download:
    url = f"https://codeload.github.com/nuhil/bangladesh-geocode/tar.gz/{source.pin}"
    files: dict[str, tuple[str, bytes]] = {}
    wanted = {f"{table}/{table}.csv": f"{table}.csv" for table in COLUMNS} | {"LICENSE": "LICENSE"}
    with tarfile.open(fileobj=io.BytesIO(get(url)), mode="r:gz") as archive:
        for member in archive:
            name = wanted.get(member.name.partition("/")[2])
            stream = archive.extractfile(member) if name and member.isfile() else None
            if name and stream:
                files[name] = (url, stream.read())
    expect("nuhil archive", files, wanted.values())
    for table in COLUMNS:
        read_table(files[f"{table}.csv"][1], table)
    if b"MIT License" not in files["LICENSE"][1]:
        raise SourceFormatChanged("nuhil: the licence is no longer MIT")
    return Download(files, source.pin)
