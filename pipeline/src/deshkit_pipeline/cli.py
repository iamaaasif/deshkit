"""The ``deshkit-pipeline`` command."""

import argparse
import sys
from concurrent.futures import ThreadPoolExecutor

from . import emit
from .build import boundaries, geo, records
from .checks import run
from .dataset import load
from .fetch import FetchFailed, SourceFormatChanged, fetch, raw_dir
from .paths import SOURCES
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
    return 0


def _build() -> int:
    ds = load()
    manifest = emit.write_dist(ds)
    emit.write_libraries(ds, records.build(ds))
    emit.write_map_package()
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
    commands.add_parser("geography", help="rebuild the geography and post office tables from the local copies")
    commands.add_parser("verify-holidays", help="compare the holiday files with the official documents")
    commands.add_parser("build", help="write dist/ and the data inside the libraries")
    commands.add_parser("check", help="run the quality checks on data/")
    args = parser.parse_args(argv)
    if args.command == "fetch":
        return _fetch(args.source)
    steps = {"geography": _geography, "build": _build, "check": _check, "verify-holidays": _verify_holidays}
    return steps[args.command]()


if __name__ == "__main__":
    sys.exit(main())
