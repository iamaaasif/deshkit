"""The ``deshkit-pipeline`` command."""

import argparse
import datetime as dt
import json
import sys
from concurrent.futures import ThreadPoolExecutor

from . import diff, emit, update
from .build import boundaries, geo, records
from .checks import run
from .dataset import load
from .fetch import FetchFailed, SourceFormatChanged, fetch, raw_dir
from .paths import DATA, DIST, REPORTS, ROOT, SOURCES
from .sources import load_sources
from .verify import verify


def _fetch(ids: list[str]) -> int:
    known = [s.id for s in load_sources().values() if s.fetcher]
    unknown = sorted(set(ids) - set(known))
    if unknown:
        print(f"no such source: {', '.join(unknown)}. Known: {', '.join(known)}", file=sys.stderr)
        return 2

    def one(source_id: str) -> tuple[bool, str]:
        try:
            manifest, changed = fetch(source_id)
        except (FetchFailed, SourceFormatChanged) as e:
            return False, f"{source_id}: FAILED, kept the last good copy. {type(e).__name__}: {e}"
        return True, f"{source_id}: {'changed' if changed else 'no change'}, {len(manifest.files)} files"

    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(one, ids or known))
    for ok, line in results:
        print(line, file=sys.stdout if ok else sys.stderr)
    return 0 if all(ok for ok, _ in results) else 1


def _geography() -> int:
    geography = geo.build()
    geo.write(geography)
    for name, rows in geography.tables.items():
        print(f"{name}: {len(rows)}")
    codes = {r["bbs_code"]: r["id"] for t in ("geo/upazilas", "geo/city_corporations") for r in geography.tables[t]}
    boundaries.write(boundaries.build(codes))
    notes = geography.notes + update.rebuild_more(DATA, SOURCES, dt.date.today())
    for note in notes:
        print(note, file=sys.stderr)
    return 1 if notes else 0


def _write_packages() -> None:
    ds = load()
    emit.write_libraries(ds, records.build(ds))
    emit.write_map_package()


def _changes(ref: str) -> tuple[diff.Diff, str]:
    old = diff.snapshot_at(ref)
    return diff.compare(old.records, diff.snapshot()), old.version


def _update() -> int:
    """Leaves the new data in the folder and the report in ``reports/``. It commits nothing."""
    result = update.run(lambda source_id: fetch(source_id)[1], DATA, SOURCES, dt.date.today())
    if result.ok and result.changed:
        _write_packages()
    REPORTS.mkdir(exist_ok=True)
    (REPORTS / "update.md").write_text(result.report, encoding="utf-8")
    version = records.version()
    body = json.dumps(diff.as_json(result.diff, version, version), ensure_ascii=False, indent=1)
    (REPORTS / "diff.json").write_text(body + "\n", encoding="utf-8")
    print(result.report)
    return 0 if result.ok else 1


def _diff(ref: str) -> int:
    print(diff.summary(_changes(ref)[0]))
    return 0


def _bump(ref: str) -> int:
    version = diff.bump(_changes(ref)[0], DATA, dt.date.today())
    _write_packages()
    print(f"data/VERSION is now {version}. Read and edit data/CHANGES.md, then commit.")
    return 0


def _release(ref: str | None) -> int:
    """The files of a release, in ``build/``. Publishing them is a separate step that a person takes."""
    if _check():
        return 1
    body = None
    if ref:
        found, old = _changes(ref)
        body = diff.as_json(found, old, records.version())
        gone = [f"{name}: {len(c.removed)}" for name, c in found.datasets.items() if c.removed]
        if gone:
            print(f"Records were removed ({', '.join(gone)}). Make sure that this is a correction.", file=sys.stderr)
    emit.write_dist(load(), changes=body)
    path = emit.write_zip(DIST, ROOT / "build")
    print(f"{path.relative_to(ROOT)}: {path.stat().st_size / 1e6:.1f} MB")
    return 0


def _moon(days: int, today: dt.date) -> int:
    """One line of JSON for each date to check, for the reminder workflow."""
    for due in diff.moon_dates(load(), today, days):
        print(json.dumps({"title": due.title, "body": due.body}, ensure_ascii=False))
    return 0


def _build() -> int:
    manifest = emit.write_dist(load())
    _write_packages()
    for name, count in manifest["records"].items():
        print(f"{name}: {count}")
    print(f"data {manifest['data_version']}: {len(manifest['files'])} files in dist/")
    return 0


def _check() -> int:
    ds = load()
    results = run(ds, boundaries.load()) | {"library data": emit.stale_libraries(ds, records.build(ds))}
    for name, problems in results.items():
        print(f"{name}: {len(problems) or 'ok'}")
        for line in problems:
            print(f"  {line}", file=sys.stderr)
    return 1 if any(results.values()) else 0


def _verify_holidays() -> int:
    problems, compared = verify(load(), raw_dir("gov-notices", SOURCES))
    for line in problems:
        print(line, file=sys.stderr)
    print(f"{compared} dates compared with the official documents, {len(problems)} problems")
    return 1 if problems else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="deshkit-pipeline", description="Builds the Deshkit data from its sources.")
    commands = parser.add_subparsers(dest="command", required=True)
    step = commands.add_parser("fetch", help="download sources and store dated copies")
    step.add_argument("source", nargs="*", help="source ids; all when left out")
    commands.add_parser(
        "geography", help="rebuild places, post offices, population, stations and airports from the local copies"
    )
    commands.add_parser("verify-holidays", help="compare the holiday files with the official documents")
    commands.add_parser("build", help="write dist/ and the data inside the libraries")
    commands.add_parser("check", help="run the quality checks on data/")
    commands.add_parser("update", help="download, rebuild and compare; the report goes to reports/")
    for name, text in {
        "diff": "what changed in data/ since a commit or tag",
        "bump": "give the changed data its next version and add it to data/CHANGES.md",
    }.items():
        commands.add_parser(name, help=text).add_argument("--from", dest="ref", default="HEAD", metavar="REF")
    step = commands.add_parser("release", help="write the release files and their zip to build/")
    step.add_argument("--from", dest="ref", metavar="REF", help="tag of the release before; leave out for the first")
    step = commands.add_parser("moon", help="holidays in the next days whose date waits for the moon")
    step.add_argument("--days", type=int, default=3)
    step.add_argument("--today", type=dt.date.fromisoformat, default=dt.date.today())
    args = parser.parse_args(argv)
    if args.command == "fetch":
        return _fetch(args.source)
    if args.command == "moon":
        return _moon(args.days, args.today)
    with_ref = {"diff": _diff, "bump": _bump, "release": _release}
    if args.command in with_ref:
        return with_ref[args.command](args.ref)
    steps = {
        "geography": _geography,
        "update": _update,
        "build": _build,
        "check": _check,
        "verify-holidays": _verify_holidays,
    }
    return steps[args.command]()


if __name__ == "__main__":
    sys.exit(main())
