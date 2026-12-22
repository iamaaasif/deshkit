"""Turn results into plain JSON values."""

import dataclasses
import datetime as dt
from typing import Any


def to_plain(value: Any) -> Any:
    """Return dicts, lists, strings and numbers only. Dates become ``YYYY-MM-DD``."""
    if dataclasses.is_dataclass(value) and not isinstance(value, type):
        return {f.name: to_plain(getattr(value, f.name)) for f in dataclasses.fields(value)}
    if isinstance(value, dt.date):
        return value.isoformat()
    if isinstance(value, dict):
        return {k: to_plain(v) for k, v in value.items()}
    if isinstance(value, list | tuple):
        return [to_plain(v) for v in value]
    return value
