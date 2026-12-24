"""The source registry, ``data/sources.yaml``."""

import datetime as dt
from dataclasses import dataclass
from pathlib import Path

import yaml

from .paths import DATA

ALLOWED_LICENCES = {"CC-BY-3.0-IGO", "CC-BY-4.0", "CC0-1.0", "MIT", "public-domain", "Unicode-3.0", "facts"}


@dataclass(frozen=True)
class Source:
    id: str
    name: str
    publisher: str
    url: str
    licence: str
    redistribute: bool
    used_for: str
    checked_at: dt.date
    attribution: str | None = None
    pin: str | None = None
    fetcher: str | None = None
    never_use: str | None = None


def load_sources(path: Path = DATA / "sources.yaml") -> dict[str, Source]:
    rows = [Source(**row) for row in yaml.safe_load(path.read_text(encoding="utf-8"))]
    found = {row.id: row for row in rows}
    if len(found) != len(rows):
        raise ValueError(f"{path}: two sources share an id")
    return found
