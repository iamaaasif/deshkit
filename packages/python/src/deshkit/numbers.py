"""Numbers and taka: grouping, rounding and reading. Digits are kept as text, so nothing is lost to floating point."""

import re
from dataclasses import dataclass
from decimal import Decimal
from math import isfinite
from typing import Literal

from ._options import one_of, text, whole
from .errors import DeshkitError
from .text import clean, to_bangla_digits

NumberInput = int | float | Decimal | str
"""A number, or a string such as ``12,34,567.50`` or ``১২৩``."""
Digits = Literal["latin", "bangla"]
NumberSystem = Literal["south_asian", "international"]
Rounding = Literal["half_up", "half_even"]
MoneyStyle = Literal["symbol", "tk", "code"]

# Commas are allowed only where a South Asian or an international number has them.
_NUMBER = re.compile(
    r"([+-]?)([0-9]+|[0-9]{1,2}(?:,[0-9]{2})*,[0-9]{3}|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.([0-9]+))?", re.ASCII
)
# The longest number the library writes itself, 1.8e308 with commas, has 463 characters.
_MAX_LENGTH = 500
_MAX_SAFE = 2**53 - 1
_PREFIX = {"symbol": "৳", "tk": "Tk ", "code": "BDT "}


@dataclass(frozen=True, slots=True)
class Exact:
    """An exact decimal number."""

    negative: bool
    whole: str
    fraction: str


def _make(negative: bool, digits: str, fraction: str) -> Exact:
    return Exact(negative and (digits + fraction).strip("0") != "", digits.lstrip("0") or "0", fraction)


def _parse(value: str) -> Exact:
    m = _NUMBER.fullmatch(clean(value).replace("\u2212", "-", 1)) if len(value) <= _MAX_LENGTH else None
    if not m:
        raise DeshkitError("invalid_number", "expected a number such as 1234567.5, 12,34,567.50 or ১২৩")
    return _make(m[1] == "-", m[2].replace(",", ""), m[3] or "")


def to_exact(value: NumberInput) -> Exact:
    """Write out a number the way it prints, so 1.005 is 1.005 and not 1.00499999999999989."""
    if isinstance(value, str):
        return _parse(value)
    # Python writes no whole number of more than 4,300 digits. 2,000 bits are about 600.
    if isinstance(value, int) and not isinstance(value, bool) and value.bit_length() < 2000:
        return _parse(str(value))
    if isinstance(value, float) and isfinite(value):
        size: float | Decimal = abs(value)
    elif isinstance(value, Decimal) and value.is_finite() and abs(value.adjusted()) < _MAX_LENGTH:
        size = value.copy_abs()  # abs() would round it
    else:
        raise DeshkitError("invalid_number", "expected a finite number of at most 500 digits")
    digits, _, power = str(size).lower().partition("e")
    front, _, fraction = digits.partition(".")
    if isinstance(value, float) and fraction == "0":
        fraction = ""
    point = len(front) + int(power or 0)
    both = front + fraction
    if point <= 0:
        return _make(value < 0, "0", "0" * -point + both)
    return _make(value < 0, both[:point].ljust(point, "0"), both[point:])


def round_exact(value: Exact, decimals: int, rounding: Rounding = "half_up") -> Exact:
    fraction = value.fraction
    if len(fraction) <= decimals:
        return _make(value.negative, value.whole, fraction.ljust(decimals, "0"))
    kept = value.whole + fraction[:decimals]
    tie = fraction[decimals] == "5" and fraction[decimals + 1 :].strip("0") == ""
    up = int(kept[-1]) % 2 == 1 if tie and rounding == "half_even" else fraction[decimals] >= "5"
    digits = str(int(kept) + up).zfill(len(kept))
    point = len(digits) - decimals
    return _make(value.negative, digits[:point], digits[point:])


def _group(digits: str, system: NumberSystem) -> str:
    if system == "international":
        return f"{int(digits):,}"
    head, tail = digits[:-3], digits[-3:]
    return re.sub(r"\B(?=(?:[0-9]{2})+$)", ",", head) + "," + tail if head else tail


def _format(
    value: Exact, prefix: str, decimals: int | None, digits: Digits, system: NumberSystem, rounding: Rounding
) -> str:
    one_of("digits", digits, ("latin", "bangla"))
    one_of("system", system, ("south_asian", "international"))
    one_of("rounding", rounding, ("half_up", "half_even"))
    if decimals is not None:
        whole("decimals", decimals, 0, 20)
        value = round_exact(value, decimals, rounding)
    number = _group(value.whole, system) + (f".{value.fraction}" if value.fraction else "")
    return ("-" if value.negative else "") + prefix + (to_bangla_digits(number) if digits == "bangla" else number)


def format_number(
    value: NumberInput,
    *,
    decimals: int | None = None,
    digits: Digits = "latin",
    system: NumberSystem = "south_asian",
    rounding: Rounding = "half_up",
) -> str:
    """``format_number(1234567.5)`` is ``12,34,567.5``.

    ``decimals`` is 0 to 20, or as many as the number has when left out. ``rounding`` says what to do with an exact
    half: ``half_up`` moves away from zero, ``half_even`` goes to the even digit.
    """
    return _format(to_exact(value), "", decimals, digits, system, rounding)


def format_money(
    amount: NumberInput,
    *,
    style: MoneyStyle = "symbol",
    decimals: int = 2,
    digits: Digits = "latin",
    system: NumberSystem = "south_asian",
    rounding: Rounding = "half_up",
) -> str:
    """``format_money(1234.5)`` is ``৳1,234.50``. Style ``tk`` gives ``Tk 1,234.50``, ``code`` ``BDT 1,234.50``."""
    value = to_exact(amount)
    one_of("style", style, tuple(_PREFIX))
    return _format(value, _PREFIX[style], decimals, digits, system, rounding)


def parse_number(value: str) -> int | float:
    """Read a number written with Latin or Bangla digits, with or without commas."""
    exact = _parse(text("value", value))
    number = float(f"{exact.whole}.{exact.fraction or '0'}")
    if number > _MAX_SAFE:
        raise DeshkitError("out_of_range", "the number is too large to hold exactly; keep it as text")
    signed = -number if exact.negative else number
    return int(signed) if signed.is_integer() else signed
