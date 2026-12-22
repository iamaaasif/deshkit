"""Everything in ``data/``, loaded once and passed to the checks and the build."""

import datetime as dt
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml

from .paths import DATA
from .sources import Source, load_sources
from .tables import COLUMNS, Row, read_table


@dataclass
class Dataset:
    tables: dict[str, list[Row]]
    holiday_years: dict[int, dict[str, Any]]
    holiday_names: dict[str, dict[str, Any]]
    documents: dict[str, dict[str, Any]]
    country: dict[str, Any]
    currency: dict[str, Any]
    bangla_calendar: dict[str, Any]
    number_words: dict[str, Any]
    search_folds: dict[str, Any]
    expectations: dict[str, Any]
    sources: dict[str, Source]


def _yaml(path: Path) -> Any:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def load(data: Path = DATA) -> Dataset:
    years = {int(p.stem): _yaml(p) for p in sorted((data / "calendar/holidays").glob("*.yaml"))}
    return Dataset(
        {name: read_table(data, name) for name in COLUMNS},
        years,
        _yaml(data / "calendar/holiday-names.yaml"),
        _yaml(data / "calendar/documents.yaml"),
        _yaml(data / "meta/country.yaml"),
        _yaml(data / "finance/currency.yaml"),
        _yaml(data / "calendar/bangla.yaml"),
        _yaml(data / "language/number-words.yaml"),
        _yaml(data / "language/search-folds.yaml"),
        _yaml(data / "expectations.yaml"),
        load_sources(data / "sources.yaml"),
    )


def date(value: object) -> dt.date:
    """A date from YAML. Unquoted dates arrive as ``date``; anything else is a mistake in the file."""
    if not isinstance(value, dt.date):
        raise ValueError(f"not a date: {value!r}")
    return value
