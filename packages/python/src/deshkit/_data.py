"""Read the bundled data files. Each is read once, on first use."""

import json
import os
from collections.abc import Iterator
from functools import cache
from typing import Any

# Not pathlib: importing it takes a tenth of the time of `import deshkit`.
_DIR = os.path.join(os.path.dirname(__file__), "data")


@cache
def load(name: str) -> Any:
    with open(os.path.join(_DIR, f"{name}.json"), encoding="utf-8") as file:
        return json.load(file)


def rows(table: Any) -> Iterator[dict[str, Any]]:
    """Rows of a stored table as dicts. Lists become tuples, so that nobody can change the data by accident."""
    columns = table["columns"]
    for row in table["rows"]:
        yield {k: tuple(v) if isinstance(v, list) else v for k, v in zip(columns, row, strict=True)}
