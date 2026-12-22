"""Cleaning names as they come in from a source."""

import re
import unicodedata

_INVISIBLE = dict.fromkeys(map(ord, "\u200b\u200c\u200d\u200e\u200f\u2060\ufeff\u00ad"))


def clean(name: str) -> str:
    """NFC, no invisible characters, single spaces. Khanda ta is U+09CE, never the old form with a joiner."""
    name = name.replace("\u09a4\u09cd\u200d", "\u09ce").replace("\u2019", "'")
    return unicodedata.normalize("NFC", re.sub(r"\s+", " ", name.translate(_INVISIBLE)).strip())


def fold(name: str) -> str:
    """A key for comparing two spellings in Latin letters: lower case, letters and digits only."""
    return re.sub(r"[^a-z0-9]", "", clean(name).lower())
