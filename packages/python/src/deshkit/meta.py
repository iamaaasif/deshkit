"""Version, licence and credits of the data."""

from dataclasses import dataclass

from ._data import load

_META = load("meta")
DATA_VERSION: str = _META["data_version"]
"""Version of the data, as year.month.patch."""
DATA_LICENSE: str = _META["data_license"]


@dataclass(frozen=True, slots=True)
class Country:
    name_en: str
    name_bn: str
    iso_alpha2: str
    iso_alpha3: str
    iso_numeric: str
    calling_code: str
    time_zone: str
    utc_offset: str
    daylight_saving: bool
    weekend: tuple[str, ...]
    """Days when government offices and banks are closed."""


@dataclass(frozen=True, slots=True)
class Currency:
    code: str
    numeric_code: str
    symbol: str
    short_en: str
    name_en: str
    name_bn: str
    unit_en: str
    unit_bn: str
    minor_unit_en: str
    minor_unit_bn: str
    minor_units: int
    """Poisha in a taka."""
    decimals: int


def country() -> Country:
    """Codes, time zone and weekend of Bangladesh."""
    facts = _META["country"]
    return Country(**{**facts, "weekend": tuple(facts["weekend"])})


def currency() -> Currency:
    """Codes and names of the taka."""
    return Currency(**_META["currency"])


def attribution() -> str:
    """The text to show when you pass the data on, as its sources' licences ask."""
    text: str = _META["attribution"]
    return text
