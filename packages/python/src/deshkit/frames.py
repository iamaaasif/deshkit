"""Tables as pandas DataFrames. Needs ``pip install deshkit[pandas]``."""

import pandas

from ._export import TABLES
from .errors import DeshkitError
from .plain import to_plain


def table_names() -> list[str]:
    return list(TABLES)


def frame(table: str) -> pandas.DataFrame:
    """One table, such as ``districts`` or ``holidays``. The column names are those of the release files."""
    if table not in TABLES:
        raise DeshkitError("invalid_argument", f"there is no table {table}; there are {', '.join(TABLES)}")
    return pandas.DataFrame([to_plain(row) for row in TABLES[table]()])
