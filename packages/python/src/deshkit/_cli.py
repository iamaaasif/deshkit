"""The ``deshkit`` command.

The npm package has the same commands and prints the same text. conformance/cli.json checks both.
"""

import os
import re
import sys
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from importlib.metadata import version
from typing import Any

import deshkit as d

from ._export import TABLES, export_text, to_json, write_new, write_sqlite
from ._options import one_of

HELP = """\
Bangladesh reference data and helpers.

Usage: deshkit COMMAND [ARGUMENTS] [OPTIONS]

  lookup CODE          a place, by Deshkit id, BBS code or ISO code
  search NAME          places by name       --level LEVEL --within ID --limit N
  children ID          places inside one    --level LEVEL
  postcode CODE|NAME   post offices         --limit N
  date DATE            to a Bangla date, or from one with --bangla (YEAR-MONTH-DAY)
  holidays YEAR        holidays             --category CATEGORY --region ID
  money AMOUNT         taka                 --style symbol|tk|code|words --lang en|bn
  words NUMBER         a number in words    --lang en|bn --system south_asian|international
  phone NUMBER         check a phone number
  validate KIND VALUE  check the form of a nid, birth_registration, etin, bin or postcode
  export TABLE         a whole table        --format csv|json|sqlite --out FILE
                       divisions, districts, upazilas, city_corporations, unions (current ones),
                       post_offices, holidays, banks, mobile_prefixes, area_codes, population,
                       universities, railway_stations, airports, or all with sqlite

Every command takes --json. Put -- before a value that starts with two dashes.
Exit status: 0 done, 1 not found or not valid, 2 wrong usage.
"""

_VALUES = ("level", "within", "limit", "category", "region", "style", "lang", "system", "format", "out")
_FLAGS = ("json", "bangla", "help", "version")
_COMMANDS: dict[str, tuple[int, tuple[str, ...]]] = {
    "lookup": (1, ()),
    "search": (1, ("level", "within", "limit")),
    "children": (1, ("level",)),
    "postcode": (1, ("limit",)),
    "date": (1, ("bangla",)),
    "holidays": (1, ("category", "region")),
    "money": (1, ("style", "lang")),
    "words": (1, ("lang", "system")),
    "phone": (1, ()),
    "validate": (2, ()),
    "export": (1, ("format", "out")),
}
_VALIDATORS: dict[str, Callable[[str], d.ValidationResult]] = {
    "nid": d.validate_nid,
    "birth_registration": d.validate_birth_registration,
    "etin": d.validate_etin,
    "bin": d.validate_bin,
    "postcode": d.validate_postcode,
}
# Option values come from the command line as text. The library checks them, so their types are not narrowed here.
Options = dict[str, Any]


class _UsageError(Exception):
    pass


@dataclass
class _Output:
    """What a command prints: lines for people, a value for ``--json``, and whether the answer is a yes."""

    lines: list[str]
    value: object
    ok: bool = True


@dataclass
class _Input:
    words: list[str] = field(default_factory=list)
    options: Options = field(default_factory=dict)


def _parse(argv: Sequence[str]) -> _Input:
    out = _Input()
    rest = list(argv)
    while rest:
        arg = rest.pop(0)
        if arg == "--":
            out.words += rest
            break
        if not arg.startswith("--"):
            out.words.append(arg)
            continue
        name, equals, value = arg[2:].partition("=")
        if name in _FLAGS and not equals:
            out.options[name] = "yes"
        elif name in _VALUES:
            if not equals and not rest:
                raise _UsageError(f"--{name} needs a value")
            out.options[name] = value if equals else rest.pop(0)
        else:
            raise _UsageError(f"unknown option {arg}")
    return out


def _whole(name: str, value: str | None, otherwise: int) -> int:
    if value is None:
        return otherwise
    if not re.fullmatch("[0-9]{1,9}", value):
        raise _UsageError(f"{name} must be a whole number")
    return int(value)


def _number(value: object) -> str:
    return str(int(value) if isinstance(value, float) and value.is_integer() else value)


def _names(p: d.Place | d.Holiday) -> str:
    return f"{p.name_en} · {p.name_bn}"


def _row(place: d.Place, parents: Sequence[d.Place]) -> str:
    inside = f"  ({', '.join(p.name_en for p in parents)})" if parents else ""
    return f"{place.id:12} {place.level:16} {_names(place)}{inside}"


def _facts(*pairs: tuple[str, str | None]) -> list[str]:
    return [f"{name:10} {value}" for name, value in pairs if value]


def _lookup(code: str) -> _Output:
    place = d.get_place(code)
    lines = _facts(
        ("id", place.id),
        ("level", place.level),
        ("in", ", ".join(f"{p.name_en} ({p.id})" for p in d.parents(place.id))),
        ("BBS code", place.bbs_code),
        ("ISO code", place.iso_code),
        ("also", ", ".join(f"{a.name} ({a.kind})" for a in place.aliases)),
        ("centre", None if place.lat is None else f"{_number(place.lat)}, {_number(place.lon)}"),
        ("area", None if place.area_sqkm is None else f"{_number(place.area_sqkm)} sq km"),
        ("website", place.website),
        ("since", place.valid_from),
        ("until", place.valid_to),
        ("now part of", place.replaced_by),
    )
    return _Output([_names(place), *lines], place)


def _postcode(text: str, limit: int) -> _Output:
    def line(o: d.PostOffice) -> str:
        area = d.get_place(o.upazila_id or o.city_corporation_id or o.district_id)
        inside = [p.name_en for p in (area, *d.parents(area.id)) if p.level != "division"]
        return f"{o.postcode}  {o.name_en}, {o.thana}  ({', '.join(inside)})"

    if re.fullmatch("[0-9]{4}", d.to_latin_digits(text)):
        result = d.lookup_postcode(text)
        return _Output([line(o) for o in result.post_offices], result)
    found = d.search_post_offices(text, limit=limit)
    return _Output([line(m.post_office) for m in found], found, bool(found))


def _date(text: str, is_bangla: bool) -> _Output:
    gregorian: d.DateInput = text
    if is_bangla:
        m = re.fullmatch("([0-9]{1,4})-([0-9]{1,2})-([0-9]{1,2})", d.to_latin_digits(text))
        if not m:
            raise _UsageError("a Bangla date is written YEAR-MONTH-DAY, such as 1433-9-1")
        gregorian = d.from_bangla_date(int(m[1]), int(m[2]), int(m[3])).isoformat()
    bangla = d.to_bangla_date(gregorian)
    season = d.season(bangla.month)
    value = {
        "gregorian": gregorian,
        "bangla": bangla,
        "text_bn": d.format_bangla_date(gregorian, weekday=True),
        "text_en": d.format_bangla_date(gregorian, weekday=True, lang="en"),
        "season": season,
    }
    lines = _facts(
        ("Gregorian", text if not is_bangla else str(gregorian)),
        ("Bangla", str(value["text_bn"])),
        ("English", str(value["text_en"])),
        ("season", f"{season.bn} · {season.en} ({season.meaning})"),
        ("note", None if bangla.exact else "before 1394 BS a printed date can differ by a day or two"),
    )
    return _Output(lines, value)


def _holidays(year: int, options: Options) -> _Output:
    found = d.holidays(year, category=options.get("category"), region_id=options.get("region"))
    lines = []
    for h in found:
        notes = [
            h.community,
            f"only {', '.join(d.get_place(r).name_en for r in h.regions)}" if h.regions else None,
            "may move with the moon" if h.lunar and h.status == "scheduled" else None,
            f"moved from {h.scheduled_date}" if h.status == "changed" else None,
            None if h.verified else "not verified",
        ]
        shown = "; ".join(n for n in notes if n)
        lines.append(f"{h.date}  {h.category:15}  {_names(h)}{f'  ({shown})' if shown else ''}")
    return _Output(lines, found)


def _money(amount: str, options: Options) -> _Output:
    lang, style = options.get("lang", "en"), options.get("style", "symbol")
    one_of("style", style, ("symbol", "tk", "code", "words"))
    if style == "words":
        text = d.amount_to_words(amount, lang=lang)
    else:
        text = d.format_money(amount, style=style, digits="bangla" if lang == "bn" else "latin")
    return _Output([text], {"text": text})


def _phone(number: str) -> _Output:
    value = d.parse_phone(number)
    if not value.valid:
        return _Output([f"not valid: {value.reason}"], value, False)
    lines = _facts(
        ("national", d.format_phone(number)),
        ("world", d.format_phone(number, style="international")),
        ("type", value.type),
        ("area", value.area.name if value.area else None),
        ("operator", f"{value.original_operator} (may have changed)" if value.type == "mobile" else None),
    )
    return _Output(lines, value)


def _validate(kind: str, text: str) -> _Output:
    if kind not in _VALIDATORS:
        raise _UsageError(f"KIND must be {', '.join(_VALIDATORS)}")
    value = _VALIDATORS[kind](text)
    lines = [f"valid form: {value.normalized}" if value.valid else f"not valid: {value.reason}"]
    if "format_only" in value.notes:
        lines.append("Only the form was checked.")
    return _Output(lines, value, value.valid)


def _answer(command: str, words: Sequence[str], options: Options) -> _Output:
    first = words[0]
    level = options.get("level")
    match command:
        case "lookup":
            return _lookup(first)
        case "search":
            limit = _whole("--limit", options.get("limit"), 10)
            matches = d.search_places(first, level=level, within_id=options.get("within"), limit=limit)
            return _Output([_row(m.place, m.parents) for m in matches], matches, bool(matches))
        case "children":
            found = d.children(first, level=level)
            return _Output([_row(p, ()) for p in found], found)
        case "postcode":
            return _postcode(first, _whole("--limit", options.get("limit"), 10))
        case "date":
            return _date(first, "bangla" in options)
        case "holidays":
            return _holidays(_whole("YEAR", first, 0), options)
        case "money":
            return _money(first, options)
        case "words":
            system = options.get("system", "south_asian")
            text = d.number_to_words(first, lang=options.get("lang", "en"), system=system)
            return _Output([text], {"text": text})
        case "phone":
            return _phone(first)
        case _:
            return _validate(first, words[1])


def _export(name: str, options: Options) -> str:
    format = options.get("format", "json" if "json" in options else "csv")
    if format not in ("csv", "json", "sqlite"):
        raise _UsageError("--format must be csv, json or sqlite")
    if name not in TABLES and not (name == "all" and format == "sqlite"):
        raise _UsageError(f"there is no table {name}")
    out = options.get("out")
    if format == "sqlite":
        if not out:
            raise _UsageError("--format sqlite needs --out FILE")
        write_sqlite(out, [*TABLES] if name == "all" else [name])
        return ""
    text = export_text(name, format)
    if not out:
        return text
    write_new(out, text)
    return ""


def main(argv: Sequence[str], write: Callable[[str], object], warn: Callable[[str], object]) -> int:
    """Run one command. Returns the exit status."""
    try:
        given = _parse(["--help" if a == "-h" else a for a in argv])
        options = given.options
        if "version" in options:
            write(f"deshkit {version('deshkit')} (data {d.DATA_VERSION})\n")
            return 0
        if "help" in options or not given.words:
            write(HELP)
            return 0 if "help" in options else 2
        command, *rest = given.words
        if command not in _COMMANDS:
            raise _UsageError(f"unknown command {command}")
        count, allowed = _COMMANDS[command]
        if len(rest) != count:
            raise _UsageError(f"{command} takes {count} argument{'s' if count > 1 else ''}")
        for name in options:
            if name != "json" and name not in allowed:
                raise _UsageError(f"{command} does not take --{name}")
        if command == "export":
            write(_export(rest[0], options))
            return 0
        output = _answer(command, rest, options)
        write(to_json(output.value) if "json" in options else "".join(f"{line}\n" for line in output.lines))
        if not output.ok and not output.lines and "json" not in options:
            warn("nothing found\n")
        return 0 if output.ok else 1
    except _UsageError as error:
        warn(f"deshkit: {error}\nTry deshkit --help\n")
        return 2
    except BrokenPipeError:
        raise
    except (d.DeshkitError, OSError) as error:
        warn(f"deshkit: {error}\n")
        return 1


def run() -> None:
    """The console script."""
    for stream in (sys.stdout, sys.stderr):
        # Windows consoles may default to an encoding without Bangla.
        getattr(stream, "reconfigure", lambda **_: None)(encoding="utf-8")
    try:
        status = main(sys.argv[1:], sys.stdout.write, sys.stderr.write)
        sys.stdout.flush()
    except BrokenPipeError:
        # A closed pipe, as in ``deshkit export unions | head``, is not an error.
        os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
        status = 0
    sys.exit(status)
