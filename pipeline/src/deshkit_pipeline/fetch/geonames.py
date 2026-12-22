"""Post offices and postcodes from GeoNames."""

import io
import zipfile

from ..sources import Source
from .base import Download, Get, SourceFormatChanged, expect

COLUMNS = 12


def download(source: Source, get: Get) -> Download:
    archive = zipfile.ZipFile(io.BytesIO(get(source.url)))
    expect("GeoNames archive", archive.namelist(), ["BD.txt", "readme.txt"])
    body = archive.read("BD.txt")
    rows = [line.split("\t") for line in body.decode("utf-8").splitlines()]
    if not rows or any(len(row) != COLUMNS or row[0] != "BD" for row in rows):
        raise SourceFormatChanged(f"GeoNames BD.txt: expected {COLUMNS} columns, the first one BD")
    readme = archive.read("readme.txt")
    if b"Creative Commons Attribution 4.0" not in readme:
        raise SourceFormatChanged("GeoNames readme.txt no longer names CC BY 4.0")
    return Download({"BD.txt": (source.url, body), "readme.txt": (source.url, readme)})
