"""The monthly update: download everything, rebuild, compare, and write a report for the person who reviews it."""

import datetime as dt
import json
import re
from collections.abc import Callable, Mapping
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

from . import checks, diff
from .build import boundaries, census, geo, transport
from .build.ids import Registry
from .dataset import load
from .fetch import FetchFailed, SourceFormatChanged
from .fetch.base import Get, http_get
from .sources import Source, load_sources
from .tables import read_table, write_table

GEOGRAPHY = {
    "hdx-cod-ab", "nuhil-geocode", "geonames-postal", "cldr", "hdx-census-2022", "wikidata", "ourairports",
}  # fmt: skip


@dataclass(frozen=True)
class Update:
    changed: bool
    ok: bool
    report: str
    diff: diff.Diff


def newer_versions(sources: Mapping[str, Source], get: Get = http_get) -> list[str]:
    """Sources that are read at a fixed version, and have a newer one. A person decides when to move."""
    notes = []
    for source in sources.values():
        if not source.pin:
            continue
        api = source.url.replace("https://github.com/", "https://api.github.com/repos/")
        path, name = (
            ("/commits/HEAD", "sha") if re.fullmatch(r"[0-9a-f]{40}", source.pin) else ("/releases/latest", "tag_name")
        )
        try:
            newest = str(json.loads(get(api + path))[name])
        except (FetchFailed, ValueError, KeyError) as e:
            notes.append(f"{source.id}: could not look for a newer version. {type(e).__name__}: {e}")
            continue
        if newest != source.pin:
            notes.append(
                f'{source.id}: we use {source.pin}, the newest is {newest}. See "A newer version" in RUNBOOK.md.'
            )
    return notes


def _mark_checked(path: Path, ids: list[str], today: dt.date) -> None:
    text = path.read_text(encoding="utf-8")
    for source_id in ids:
        text = re.sub(rf"(?ms)^(- id: {source_id}\n(?:  .*\n)*?  checked_at: ).*?$", rf"\g<1>{today}", text)
    path.write_text(text, encoding="utf-8")


def _rebuild(data: Path, root: Path, today: dt.date, shapes: bool) -> list[str]:
    geography = geo.build(data, root, today)
    if shapes:
        made = geography.tables
        codes = {
            r["bbs_code"]: r["id"] for t in ("geo/upazilas", "geo/city_corporations") for r in made[t] if r["bbs_code"]
        }
        boundaries.write(boundaries.build(codes, root), data)
    geo.write(geography, data)
    return geography.notes + rebuild_more(data, root, today)


def rebuild_more(data: Path, root: Path, today: dt.date) -> list[str]:
    """The tables that need the finished geography: population, railway stations and airports."""
    people, notes = census.build(data, root)
    write_table(data, census.TABLE, people)
    built = transport.build(Registry(read_table(data, "ids"), today), data, root)
    geo.write(built, data)
    return notes + built.notes


def _section(title: str, lines: list[str]) -> str:
    return f"## {title}\n\n" + "\n".join(f"- {line}" for line in lines) + "\n\n" if lines else ""


def run(fetch: Callable[[str], bool], data: Path, root: Path, today: dt.date, *, shapes: bool = True) -> Update:
    """Update ``data``. ``fetch`` downloads one source and says whether it changed.

    A source that fails is reported and the rest goes on, but places are only rebuilt when all their sources are there.
    """
    before = diff.snapshot(data)
    sources = load_sources(data / "sources.yaml")
    ids = [s.id for s in sources.values() if s.fetcher]

    def one(source_id: str) -> tuple[str, bool | None]:
        try:
            changed = fetch(source_id)
        except (FetchFailed, SourceFormatChanged) as e:
            return f"{source_id}: FAILED, the last good copy stays. {type(e).__name__}: {e}", None
        return f"{source_id}: {'changed' if changed else 'no change'}", changed

    with ThreadPoolExecutor(4) as pool:
        results = dict(zip(ids, pool.map(one, ids), strict=True))
    failed = {i for i, (_, changed) in results.items() if changed is None}
    new = {i for i, (_, changed) in results.items() if changed}
    notes = newer_versions(sources)
    broken: list[str] = []
    if new & GEOGRAPHY and not failed & GEOGRAPHY:
        try:
            notes += _rebuild(data, root, today, shapes)
        except (ValueError, KeyError, SourceFormatChanged) as e:
            broken.append(
                f"The build does not understand the new sources, so no place changed. {type(e).__name__}: {e}"
            )
    if new:
        _mark_checked(data / "sources.yaml", sorted(set(ids) - failed), today)
    found = diff.compare(before, diff.snapshot(data))
    for name, problems in checks.run(load(data), boundaries.load(data)).items():
        broken += [f"{name}: {p}" for p in problems]
    report = (
        f"# Data update, {today}\n\n"
        + _section("Sources", [line for line, _ in results.values()])
        + f"## Changes\n\n{diff.summary(found)}\n\n"
        + _section("To look at", notes)
        + _section("Checks that failed", broken)
    )
    return Update(bool(new or found.datasets), not failed and not broken, report.rstrip() + "\n", found)
