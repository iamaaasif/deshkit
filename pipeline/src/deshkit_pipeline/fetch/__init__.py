"""One module per source. Each has ``download(source, get)``, which returns files that passed its checks."""

import datetime as dt
from pathlib import Path

from ..paths import SOURCES
from ..sources import load_sources
from . import bb_banks, cldr, documents, geonames, hdx, hdx_census, nuhil, ourairports, wikidata
from .base import FetchFailed, Get, Manifest, SourceFormatChanged, http_get, raw_dir, save

__all__ = ["FETCHERS", "FetchFailed", "Manifest", "SourceFormatChanged", "fetch", "raw_dir"]

FETCHERS = {
    "hdx": hdx.download,
    "geonames": geonames.download,
    "nuhil": nuhil.download,
    "cldr": cldr.download,
    "bb_banks": bb_banks.download,
    "documents": documents.download,
    "hdx_census": hdx_census.download,
    "ourairports": ourairports.download,
    "wikidata": wikidata.download,
}


def fetch(
    source_id: str, get: Get = http_get, root: Path = SOURCES, today: dt.date | None = None
) -> tuple[Manifest, bool]:
    """Download one source. Returns its manifest and whether it changed since the last snapshot."""
    source = load_sources()[source_id]
    if source.fetcher is None:
        raise ValueError(f"{source_id} is read by a person, not fetched")
    return save(source_id, FETCHERS[source.fetcher](source, get), root, today or dt.date.today())
