"""Read the bundled data files. Each is read once, on first use."""

import json
from collections.abc import Iterator
from functools import cache
from pathlib import Path
from typing import Any

_DIR = Path(__file__).parent / "data"


@cache
def load(name: str) -> Any:
    return json.loads((_DIR / f"{name}.json").read_text(encoding="utf-8"))


def rows(table: Any) -> Iterator[dict[str, Any]]:
    """Rows of a stored table as dicts. Lists become tuples, so that nobody can change the data by accident."""
    columns = table["columns"]
    for row in table["rows"]:
        yield {k: tuple(v) if isinstance(v, list) else v for k, v in zip(columns, row, strict=True)}
