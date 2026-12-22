"""The ID registry, ``data/ids.csv``. An ID in it is never changed, reused or removed."""

import datetime as dt
import re

from ..tables import Row


class Registry:
    def __init__(self, rows: list[Row], today: dt.date) -> None:
        self.rows = list(rows)
        self._today = today.isoformat()
        self._ids = {row["source_key"]: row["id"] for row in rows}
        self._used = {row["id"] for row in rows}

    def get(self, prefix: str, key: str, code: str, name: str) -> str:
        """The ID for a unit. ``key`` is its name in the source; ``code`` is its BBS code, if it has one.

        A unit first seen without a code keeps its ``x`` ID after it gets one.
        """
        if key in self._ids:
            return self._ids[key]
        new = f"{prefix}-{code}" if code else self._next(prefix)
        if new in self._used:
            raise ValueError(f"{new} already belongs to another unit, so {name} ({key}) can't have it")
        self._ids[key] = new
        self._used.add(new)
        self.rows.append({"id": new, "source_key": key, "name_en": name, "added": self._today})
        return new

    def _next(self, prefix: str) -> str:
        taken = [int(m[1]) for i in self._used if (m := re.fullmatch(rf"{prefix}-x(\d+)", i))]
        return f"{prefix}-x{max(taken, default=0) + 1:04}"
