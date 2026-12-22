"""Version, licence and credits of the data."""

from ._data import load

_META = load("meta")
DATA_VERSION: str = _META["data_version"]
"""Version of the data, as year.month.patch."""
DATA_LICENSE: str = _META["data_license"]


def attribution() -> str:
    """The text to show when you pass the data on, as its sources' licences ask."""
    text: str = _META["attribution"]
    return text
