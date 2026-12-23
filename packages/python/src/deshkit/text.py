"""Bangla text: digits, one spelling for what looks the same, and keys for search."""

import re
from decimal import Decimal

from ._data import load
from ._options import text

_NUKTA = "\u09bc"
# Zero-width characters, direction marks, the byte order mark and the soft hyphen.
_INVISIBLE = re.compile("[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]")
# Written out because \s and strip() differ between JavaScript, Python and PHP.
_SPACES = re.compile("[\t-\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+")
_LATIN_DIGITS = {0x09E6 + i: str(i) for i in range(10)}
_BANGLA_DIGITS = {ord(str(i)): chr(0x09E6 + i) for i in range(10)}
_ONE_SPELLING = [
    ("\u09dc", "\u09a1" + _NUKTA),
    ("\u09dd", "\u09a2" + _NUKTA),
    ("\u09df", "\u09af" + _NUKTA),
    ("\u09ac" + _NUKTA, "\u09b0"),
    ("\u09c7\u09be", "\u09cb"),
    ("\u09c7\u09d7", "\u09cc"),
    ("\u0985\u09be", "\u0986"),
]


def _written(value: str | int | float | Decimal) -> str:
    """A number with all its digits: 1e21 is 1 and 21 zeros."""
    if isinstance(value, str):
        return value
    from .numbers import to_exact  # that module needs this one

    exact = to_exact(value)
    return ("-" if exact.negative else "") + exact.whole + (f".{exact.fraction}" if exact.fraction else "")


def to_latin_digits(value: str | int | float | Decimal) -> str:
    """Change Bangla digits to 0-9. Everything else stays."""
    return _written(value).translate(_LATIN_DIGITS)


def to_bangla_digits(value: str | int | float | Decimal) -> str:
    """Change 0-9 to Bangla digits. Everything else stays."""
    return _written(value).translate(_BANGLA_DIGITS)


def clean(value: str) -> str:
    """Latin digits, no invisible characters, and single plain spaces between words."""
    return to_latin_digits(_SPACES.sub(" ", _INVISIBLE.sub("", value)).strip(" "))


def normalize_bangla(value: str) -> str:
    """Give Bangla text one spelling for what looks the same.

    The result has Unicode NFC forms, no invisible characters, the modern khanda ta, and single spaces.
    """
    out = _INVISIBLE.sub("", text("value", value).replace("\u09a4\u09cd\u200d", "\u09ce"))
    for old, new in _ONE_SPELLING:
        out = out.replace(old, new)
    return _SPACES.sub(" ", out).strip(" ")


def is_bangla(value: str) -> bool:
    """Whether most letters are Bangla."""
    bn = len(re.findall("[\u0980-\u09ff]", text("value", value)))
    return bn > len(re.findall("[A-Za-z\u00c0-\u024f]", value))


def name_key(value: str) -> str:
    """Lower-case letters and digits only, without accents. Two names with the same key are the same name."""
    accents = load("language")["accents"]
    letters = (accents.get(c) or c for c in to_latin_digits(normalize_bangla(value)))
    return re.sub("[^a-z0-9\u0980-\u09ff]", "", re.sub("[A-Z]", lambda m: m[0].lower(), "".join(letters)))


def search_key(value: str) -> str:
    """A looser key that also joins spellings of the same sound, such as Kushtia and Kustia."""
    out = name_key(value)
    language = load("language")
    for old, new in [*language["latin"], *language["bangla"]]:
        out = out.replace(old, new)
    return re.sub(r"([a-z])\1+", r"\1", out)
