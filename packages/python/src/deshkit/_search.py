"""Find names. Places and post offices share these rules."""

import re
from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import Any, Generic, Literal, TypeVar

from ._options import text
from .errors import DeshkitError
from .text import name_key, search_key

MatchKind = Literal["exact", "alias", "prefix", "fuzzy"]
"""``exact`` is the official name, ``alias`` another known name, ``prefix`` the start of a name or of a word in it.

``fuzzy`` is a name that sounds or is spelled almost the same. It is given only when no name is exactly the query.
"""
T = TypeVar("T")
_MAX_QUERY = 100


def _letters(key: str) -> int:
    """Which letters a key has, as bits."""
    bits = 0
    for c in key:
        bits |= 1 << (ord(c) & 63)
    return bits


@dataclass(slots=True)
class _Name:
    text: str
    official: bool
    exact: str = ""
    loose: str = ""
    tails: list[str] = field(default_factory=list)
    letters: int = 0

    def __post_init__(self) -> None:
        self.exact, self.loose = name_key(self.text), search_key(self.text)
        self.letters = _letters(self.loose)
        words = re.split(r"[ (-]+", self.text)
        self.tails = [name_key("".join(words[i:])) for i in range(1, len(words))]


@dataclass(slots=True)
class Entry(Generic[T]):
    item: T
    id: str
    names: list[_Name]
    rank: int = 0


def make_entry(item: T, id: str, official: Iterable[str], others: Iterable[str], rank: int = 0) -> Entry[T]:
    return Entry(item, id, [_Name(n, True) for n in official] + [_Name(n, False) for n in others], rank)


def query_keys(query: str) -> tuple[str, str]:
    if len(text("query", query)) > _MAX_QUERY:
        raise DeshkitError("invalid_argument", f"query must be at most {_MAX_QUERY} characters")
    return name_key(query), search_key(query)


def _edit_distance(a: str, b: str, limit: int) -> int:
    """Edits needed to turn one text into the other, or ``limit + 1`` when it is more than ``limit``."""
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        above, row = row, [i]
        for j, y in enumerate(b, 1):
            row.append(min(above[j - 1] + (x != y), above[j] + 1, row[j - 1] + 1))
        if min(row) > limit:
            return limit + 1
    return row[-1]


def _closest_start(names: list[_Name], query: str) -> tuple[int, str] | None:
    """The best kind of match among the names: 0 official, 1 another name, 2 start of a name, 3 start of a word."""
    best: tuple[int, str] | None = None
    for n in names:
        if n.exact.startswith(query):
            tier = 2 if n.exact != query else 0 if n.official else 1
        elif n.tails and any(t.startswith(query) for t in n.tails):
            tier = 3
        else:
            continue
        if best is None or tier < best[0]:
            best = tier, n.text
    return best


def _closest_spelling(names: list[_Name], query: str, letters: int, most: int) -> tuple[int, str] | None:
    best: tuple[int, str] | None = None
    size = len(query)
    for n in names:
        # Each letter that only one of the two has costs an edit, so most names can be left out without comparing them.
        if (letters & ~n.letters).bit_count() > most or (n.letters & ~letters).bit_count() > most:
            continue
        if abs(len(n.loose) - size) > most:
            continue
        edits = _edit_distance(query, n.loose, most)
        if edits <= most and (best is None or edits < best[0]):
            best = edits, n.text
    return best


def match_names(entries: Iterable[Entry[T]], query: tuple[str, str], limit: int) -> list[tuple[T, MatchKind, str]]:
    """Best matches first: by kind, then by number of edits, then by rank, then by id."""
    exact, loose = query
    if not exact:
        return []
    kinds: list[MatchKind] = ["exact", "alias", "prefix", "prefix", "fuzzy"]
    found: list[tuple[tuple[int, int, int, str], Any, str]] = []
    rest = []
    for entry in entries:
        start = _closest_start(entry.names, exact)
        if start:
            found.append(((start[0], 0, entry.rank, entry.id), entry.item, start[1]))
        else:
            rest.append(entry)
    if loose and len(found) < limit and all(key[0] > 1 for key, _, _ in found):
        most = 0 if len(loose) < 4 else 1 if len(loose) < 8 else 2
        letters = _letters(loose)
        for entry in rest:
            spelling = _closest_spelling(entry.names, loose, letters, most)
            if spelling:
                found.append(((4, spelling[0], entry.rank, entry.id), entry.item, spelling[1]))
    found.sort(key=lambda x: x[0])
    return [(item, kinds[key[0]], name) for key, item, name in found[:limit]]
