"""Check the form of ID numbers. None of these say whether a number exists, or whose it is."""

import datetime as dt
import re
from dataclasses import dataclass
from typing import Literal

from .postal import postcode_exists
from .text import clean

InvalidReason = Literal["empty", "characters", "length", "leading_zero", "birth_year_out_of_range", "not_found"]
ValidationNote = Literal["format_only", "checksum_not_checked", "birth_year_unconfirmed"]
"""
- ``format_only``: only the form was checked. The number may not exist, and nothing says whose it is.
- ``checksum_not_checked``: the number has a check digit, but its rule is not public.
- ``birth_year_unconfirmed``: the first four digits are read as a birth year, which no official page confirms.
"""


@dataclass(frozen=True, slots=True)
class ValidationResult:
    valid: bool
    normalized: str | None
    """The number without spaces or dashes, in Latin digits. A BIN keeps its one dash."""
    reason: InvalidReason | None
    notes: tuple[ValidationNote, ...]


def _ok(normalized: str, *notes: ValidationNote) -> ValidationResult:
    return ValidationResult(True, normalized, None, notes)


def _fail(reason: InvalidReason) -> ValidationResult:
    return ValidationResult(False, None, reason, ())


def _digits(value: str) -> tuple[str, InvalidReason | None]:
    """The digits of a number written with spaces or dashes, or the reason it has none."""
    text = clean(str(value))
    if not text:
        return "", "empty"
    if not re.fullmatch("[0-9](?:[ \u2010-\u2015-]*[0-9])*", text):
        return "", "characters"
    return re.sub("[^0-9]", "", text), None


def _birth_year_fits(digits: str) -> bool:
    return 1900 <= int(digits[:4]) <= dt.date.today().year


def validate_nid(value: str) -> ValidationResult:
    """National ID: 10 digits (smart card), or 13 or 17 digits (older cards)."""
    digits, reason = _digits(value)
    if reason:
        return _fail(reason)
    if len(digits) == 10:
        return _fail("leading_zero") if digits[0] == "0" else _ok(digits, "format_only", "checksum_not_checked")
    if len(digits) == 13:
        return _ok(digits, "format_only")
    if len(digits) != 17:
        return _fail("length")
    if not _birth_year_fits(digits):
        return _fail("birth_year_out_of_range")
    return _ok(digits, "format_only", "birth_year_unconfirmed")


def validate_birth_registration(value: str) -> ValidationResult:
    """Birth registration number: 17 digits."""
    digits, reason = _digits(value)
    if reason or len(digits) != 17:
        return _fail(reason or "length")
    if not _birth_year_fits(digits):
        return _fail("birth_year_out_of_range")
    return _ok(digits, "format_only", "birth_year_unconfirmed")


def validate_etin(value: str) -> ValidationResult:
    """Electronic taxpayer number (e-TIN): 12 digits."""
    digits, reason = _digits(value)
    if reason or len(digits) != 12:
        return _fail(reason or "length")
    return _ok(digits, "format_only")


def validate_bin(value: str) -> ValidationResult:
    """VAT number (BIN): 13 digits, written ``NNNNNNNNN-NNNN``."""
    digits, reason = _digits(value)
    if reason or len(digits) != 13:
        return _fail(reason or "length")
    return _ok(f"{digits[:9]}-{digits[9:]}", "format_only", "checksum_not_checked")


def validate_postcode(value: str) -> ValidationResult:
    """Postcode: 4 digits, and in use."""
    code = clean(str(value))
    if not code:
        return _fail("empty")
    if not re.fullmatch("[0-9]+", code):
        return _fail("characters")
    if len(code) != 4:
        return _fail("length")
    return _ok(code) if postcode_exists(code) else _fail("not_found")
