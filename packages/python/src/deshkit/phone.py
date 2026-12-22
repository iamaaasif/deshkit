"""Phone numbers."""

import re
from dataclasses import dataclass
from functools import cache
from typing import Literal

from ._data import load, rows
from ._options import one_of
from .errors import DeshkitError
from .text import clean

PhoneReason = Literal["empty", "characters", "country_code", "length", "prefix"]
PhoneType = Literal["mobile", "landline", "ip_telephony"]
PhoneStyle = Literal["national", "international", "e164"]


@dataclass(frozen=True, slots=True)
class MobilePrefix:
    prefix: str
    operator: str | None
    brand: str | None
    status: Literal["active", "spare", "closed"]
    note: str | None


@dataclass(frozen=True, slots=True)
class AreaCode:
    code: str
    type: Literal["area", "zone", "pstn", "ip_telephony"]
    """An old area code, one of the zones that replaced them, a private operator, or an IP telephony provider."""
    name: str
    district_ids: tuple[str, ...]
    upazila_id: str | None
    status: Literal["active", "old", "unconfirmed"]


@dataclass(frozen=True, slots=True, kw_only=True)
class PhoneResult:
    valid: bool
    """The number has the right form. It says nothing about whether the number is in use."""
    reason: PhoneReason | None = None
    """Why it is not valid."""
    type: PhoneType | None = None
    e164: str | None = None
    national: str | None = None
    original_operator: str | None = None
    """The operator the prefix was given to. People can keep a number when they change operator."""
    area: AreaCode | None = None


@cache
def _prefixes() -> tuple[MobilePrefix, ...]:
    return tuple(MobilePrefix(**row) for row in rows(load("telecom")["mobile_prefixes"]))


@cache
def _codes() -> tuple[AreaCode, ...]:
    return tuple(AreaCode(**row) for row in rows(load("telecom")["area_codes"]))


@cache
def _longest_first() -> list[AreaCode]:
    return sorted(_codes(), key=lambda c: -len(c.code))


def mobile_prefixes() -> list[MobilePrefix]:
    """The prefixes 010 to 019 and the operator each was given to."""
    return list(_prefixes())


def area_codes() -> list[AreaCode]:
    """Fixed-line area codes, zones, private operators and IP telephony codes."""
    return list(_codes())


def _length_fits(code: AreaCode, length: int) -> bool:
    """Lengths a national number (with its leading 0) can have for each kind of code."""
    if code.type != "area":
        return length == 11
    return length in (9, 10) if code.code == "02" else 8 <= length <= 11


def _fail(reason: PhoneReason) -> PhoneResult:
    return PhoneResult(valid=False, reason=reason)


def parse_phone(value: str) -> PhoneResult:
    """Check a phone number and return it in standard forms. Never raises for a string."""
    text = clean(str(value))
    if not text:
        return _fail("empty")
    if not re.fullmatch("[( ]*\\+?[0-9 ().\u2010-\u2015-]+", text) or not re.search("[0-9]", text):
        return _fail("characters")
    digits = re.sub("[^0-9]", "", text)
    if "+" in text or digits.startswith("00"):
        digits = digits.removeprefix("00")
        if not digits.startswith("880"):
            return _fail("country_code")
    # 880 1..., 0880 1... and +880 01... are all written.
    digits = re.sub("^0?880(?=[0-9])", "", digits)
    if not digits.startswith("0"):
        digits = f"0{digits}"

    def found(type: PhoneType, operator: str | None, area: AreaCode | None) -> PhoneResult:
        return PhoneResult(
            valid=True, type=type, e164=f"+88{digits}", national=digits, original_operator=operator, area=area
        )

    if digits.startswith("01"):
        if len(digits) != 11:
            return _fail("length")
        prefix = next((p for p in _prefixes() if digits.startswith(p.prefix)), None)
        return found("mobile", prefix.operator, None) if prefix and prefix.status == "active" else _fail("prefix")
    known = [c for c in _longest_first() if digits.startswith(c.code)]
    # Every 096 number is IP telephony, but the list of providers is not complete.
    if digits.startswith("096") and not known:
        return found("ip_telephony", None, None) if len(digits) == 11 else _fail("length")
    if not known:
        return _fail("prefix" if 8 <= len(digits) <= 11 else "length")
    match = next((c for c in known if _length_fits(c, len(digits))), None)
    if not match:
        return _fail("length")
    return found("ip_telephony", match.name, match) if match.type == "ip_telephony" else found("landline", None, match)


def format_phone(value: str, *, style: PhoneStyle = "national") -> str:
    """``format_phone("+8801700000000")`` is ``01700-000000``."""
    one_of("style", style, ("national", "international", "e164"))
    phone = parse_phone(value)
    if not phone.national or not phone.e164:
        raise DeshkitError("invalid_argument", "not a valid Bangladeshi phone number")
    if style == "e164":
        return phone.e164
    split = len(phone.area.code) if phone.type == "landline" and phone.area else 5
    head, tail = phone.national[:split], phone.national[split:]
    return f"{head}-{tail}" if style == "national" else f"+880 {head[1:]}-{tail}"
