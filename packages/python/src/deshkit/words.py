"""Numbers and taka in words."""

from typing import Literal

from ._data import load
from ._options import one_of
from .errors import DeshkitError
from .numbers import NumberInput, NumberSystem, round_exact, to_exact

Lang = Literal["en", "bn"]
WordStyle = Literal["formal", "common"]
"""``formal`` writes শত and লক্ষ, as on cheques. ``common`` writes শো and লাখ. English is the same in both."""

_ONES = "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen".split()  # noqa: SIM905
_ONES += ["Sixteen", "Seventeen", "Eighteen", "Nineteen"]
_TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]
_SOUTH_ASIAN = [(10**7, "Crore"), (10**5, "Lakh"), (1000, "Thousand"), (100, "Hundred")]
_INTERNATIONAL = [
    (10**15, "Quadrillion"),
    (10**12, "Trillion"),
    (10**9, "Billion"),
    (10**6, "Million"),
    (1000, "Thousand"),
    (100, "Hundred"),
]
_BANGLA = {
    "formal": [(10**7, " কোটি"), (10**5, " লক্ষ"), (1000, " হাজার"), (100, "শত")],
    "common": [(10**7, " কোটি"), (10**5, " লাখ"), (1000, " হাজার"), (100, "শো")],
}


def _below_hundred(n: int) -> str:
    if n < 20:
        return _ONES[n]
    return _TENS[n // 10] + (f"-{_ONES[n % 10]}" if n % 10 else "")


def _english(n: int, system: NumberSystem) -> str:
    parts = []
    for size, name in _INTERNATIONAL if system == "international" else _SOUTH_ASIAN:
        if n >= size:
            parts.append(f"{_english(n // size, system)} {name}")
            n %= size
    if n or not parts:
        parts.append(_below_hundred(n))
    return " ".join(parts)


def _bangla(n: int, style: WordStyle) -> str:
    parts = []
    for size, name in _BANGLA[style]:
        if n >= size:
            parts.append(_bangla(n // size, style) + name)
            n %= size
    if n or not parts:
        parts.append(load("language")["number_words"][n])
    return " ".join(parts)


def _spell(digits: str, lang: Lang, system: NumberSystem, style: WordStyle) -> str:
    if len(digits) > 18:
        raise DeshkitError("out_of_range", "words are available below 10^18")
    return _english(int(digits), system) if lang == "en" else _bangla(int(digits), style)


def _check(lang: Lang, style: WordStyle) -> None:
    one_of("lang", lang, ("en", "bn"))
    one_of("style", style, ("formal", "common"))


def number_to_words(
    n: NumberInput, *, lang: Lang = "en", system: NumberSystem = "south_asian", style: WordStyle = "formal"
) -> str:
    """``number_to_words(1234567)`` is ``Twelve Lakh Thirty-Four Thousand Five Hundred Sixty-Seven``."""
    _check(lang, style)
    one_of("system", system, ("south_asian", "international"))
    if lang == "bn" and system == "international":
        raise DeshkitError("invalid_argument", "Bangla words always use lakh and crore")
    value = to_exact(n)
    if value.fraction.strip("0"):
        raise DeshkitError("invalid_number", "expected a whole number")
    minus = "Minus " if lang == "en" else "ঋণাত্মক "
    return (minus if value.negative else "") + _spell(value.whole, lang, system, style)


def amount_to_words(amount: NumberInput, *, lang: Lang = "en", style: WordStyle = "formal") -> str:
    """An amount as a cheque needs it: ``Taka One Hundred and Fifty Poisha Only``.

    More than two decimals are rounded, with a half going up.
    """
    _check(lang, style)
    value = round_exact(to_exact(amount), 2)
    if value.negative:
        raise DeshkitError("out_of_range", "an amount in words cannot be negative")
    taka = _spell(value.whole, lang, "south_asian", style)
    poisha = "" if value.fraction == "00" else _spell(value.fraction, lang, "south_asian", style)
    if lang == "bn":
        return f"{taka} টাকা {f'{poisha} পয়সা ' if poisha else ''}মাত্র"
    return f"Taka {taka}{f' and {poisha} Poisha' if poisha else ''} Only"
