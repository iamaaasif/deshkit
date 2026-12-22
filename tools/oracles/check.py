"""Compare the library with independent ones. docs/oracles.md explains the differences.

uv run --project packages/python --with phonenumbers --with num2words --with holidays \\
    python tools/oracles/check.py [phones|words|holidays]
"""

import datetime as dt
import random
import sys
from collections import Counter
from pathlib import Path

import holidays as pyholidays
import num2words
import phonenumbers

import deshkit


def phones(rng: random.Random) -> None:
    print("## Phone numbers: Google's libphonenumber")
    results: Counter[str] = Counter()
    examples: dict[str, str] = {}
    kinds = {0: "landline", 1: "mobile", 6: "ip_telephony"}
    for _ in range(60_000):
        start = rng.choice(["01", "02", "0", "096", "03", "04", "07"])
        number = start + "".join(rng.choices("0123456789", k=rng.randint(8, 12) - len(start)))
        ours = deshkit.parse_phone(number)
        try:
            theirs = phonenumbers.parse(number, "BD")
        except phonenumbers.NumberParseException:
            theirs = phonenumbers.PhoneNumber()
        their_kind = kinds.get(phonenumbers.number_type(theirs)) if phonenumbers.is_valid_number(theirs) else None
        if ours.type == their_kind:
            results["same"] += 1
            if ours.type:
                e164 = phonenumbers.format_number(theirs, phonenumbers.PhoneNumberFormat.E164)
                assert e164 == ours.e164, number
        else:
            way = (
                "only libphonenumber accepts"
                if not ours.type
                else "only Deshkit accepts"
                if not their_kind
                else "kinds"
            )
            key = f"{way}: Deshkit {ours.type or ours.reason}, libphonenumber {their_kind or 'invalid'}, {number[:3]}"
            results[key] += 1
            examples.setdefault(key, number)
    for key, n in sorted(results.items(), key=lambda x: (x[0].split(":")[0], -x[1])):
        print(f"{n:6} {key}  {len(examples.get(key, ''))} digits")


def words(rng: random.Random) -> None:
    print("## English words: num2words")
    plain = str.maketrans({",": None, "-": " "})
    numbers = [*range(2000), *(rng.randrange(10 ** rng.randint(3, 18)) for _ in range(20_000))]
    for system, lang in (("international", "en"), ("south_asian", "en_IN")):
        bad = []
        for n in numbers if lang == "en" else [n for n in numbers if n < 10**9]:
            theirs = num2words.num2words(n, lang=lang).translate(plain).replace(" and ", " ")
            ours = deshkit.number_to_words(n, system=system).lower().replace("-", " ")  # type: ignore[arg-type]
            if ours != theirs:
                bad.append((n, ours, theirs))
        print(f"{system}: {len(bad)} differences {bad[:3]}")
    print("## Bangla words 0 to 99: num2words")
    for n in range(100):
        ours, theirs = deshkit.number_to_words(n, lang="bn"), num2words.num2words(n, lang="bn")
        if deshkit.normalize_bangla(ours) != deshkit.normalize_bangla(theirs):
            print(f"  {n}: {ours} / {theirs}")


WITHDRAWN = (
    "Declared, then withdrawn before the day. Known from news reports only; Deshkit has it with status cancelled."
)
WHY = {
    dt.date(2024, 8, 6): WITHDRAWN,
    dt.date(2024, 8, 7): WITHDRAWN,
    dt.date(2024, 8, 15): "Cancelled by an order of 13 August 2024. Deshkit has it with status cancelled.",
}


LUNAR = {
    "Eid al-Fitr": "eid_ul_fitr",
    "Eid al-Adha": "eid_ul_azha",
    "Mid-Sha'ban": "shab_e_barat",
    "Ashura": "ashura",
    "Prophet's Birthday": "eid_e_miladunnabi",
}


def public_holidays() -> None:
    """Write reports/holidays-vs-python-holidays.md."""
    out = [
        "# Holidays: Deshkit and python-holidays",
        "",
        f"Made by `tools/oracles/check.py holidays` with python-holidays {pyholidays.__version__} and Deshkit data "
        f"{deshkit.DATA_VERSION}.",
        "It compares the days when government offices close in the whole country. The notices behind the dates in",
        "Deshkit are listed in `data/calendar/documents.yaml`.",
        "",
    ]
    for year in deshkit.holiday_years():
        closed = [h for h in deshkit.holidays(year) if "government" in h.closes and not h.regions]
        ours = {h.date: h for h in closed}
        theirs = dict(pyholidays.country_holidays("BD", years=year, categories=("public",)))
        out += [f"## {year}", "", f"The same in both: {len(set(ours) & set(theirs))} dates.", ""]
        out += ["| Date | Holiday | Only in | Why |", "| --- | --- | --- | --- |"]
        for day in sorted(set(ours) ^ set(theirs)):
            if day in ours:
                h = ours[day]
                why = f"In the official notice: {', '.join(h.documents)}"
                if not h.verified:
                    why = "Known from news reports. No official order was found; Deshkit marks it as not verified."
                out.append(f"| {day} | {h.name_en} | Deshkit | {why} |")
                continue
            why = WHY.get(day)
            if why is None:
                name = theirs[day].removesuffix(" (estimated)")
                assert name in LUNAR, f"no explanation for {day} {theirs[day]}"
                days = ", ".join(str(h.date) for h in closed if h.key.startswith(LUNAR[name]))
                how = "an estimate" if theirs[day].endswith("(estimated)") else "a different day of the holiday"
                why = f"Depends on the moon. python-holidays has {how}; the official dates are {days}."
            out.append(f"| {day} | {theirs[day]} | python-holidays | {why} |")
        out.append("")
    path = Path(__file__).parents[2] / "reports/holidays-vs-python-holidays.md"
    path.parent.mkdir(exist_ok=True)
    path.write_text("\n".join(out[:-1]) + "\n", encoding="utf-8")
    print(f"wrote {path.name}")


if __name__ == "__main__":
    checks = {"phones": phones, "words": words, "holidays": lambda _: public_holidays()}
    for name in sys.argv[1:] or checks:
        checks[name](random.Random(1))
