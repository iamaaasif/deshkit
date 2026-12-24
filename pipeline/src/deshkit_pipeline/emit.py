"""Writes ``dist/`` (the release files) and the compact data inside each library."""

import csv
import hashlib
import json
import shutil
import sqlite3
import zipfile
from collections import defaultdict
from pathlib import Path
from typing import Any

import shapely
from jsonschema import Draft202012Validator
from referencing import Registry
from shapely.geometry.base import BaseGeometry
from topojson.core.topology import Topology

from .build import boundaries, records
from .build.records import Datasets, Record
from .dataset import Dataset
from .paths import DATA, DIST, ROOT, SCHEMA

COARSE = 0.01  # degrees, about 1 km: the small version of the boundaries
SHARED = "packages/shared/src/data/sources.json"
LIBRARIES = {
    "js": ROOT / "packages/js/src/data",
    "python": ROOT / "packages/python/src/deshkit/data",
    "php": ROOT / "packages/php/data",
}
CORE_COLUMNS = [
    "id", "bbs_code", "iso_code", "level", "name_en", "name_bn", "parent_id", "lat", "lon", "area_sqkm", "website",
    "valid_from", "valid_to", "replaced_by",
]  # fmt: skip


def _json(value: Any, compact: bool = False) -> str:
    if compact:
        return json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n"
    return json.dumps(value, ensure_ascii=False, indent=2) + "\n"


def _write(path: Path, body: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(body, encoding="utf-8", newline="\n")


def schema(name: str) -> dict[str, Any]:
    found: dict[str, Any] = json.loads((SCHEMA / f"{name}.schema.json").read_text(encoding="utf-8"))
    return found


def validate(name: str, value: object) -> list[str]:
    every = [json.loads(p.read_text(encoding="utf-8")) for p in SCHEMA.glob("*.schema.json")]
    registry = Registry().with_contents([(s["$id"], s) for s in every])
    checker = Draft202012Validator(schema(name), registry=registry)
    return [f"{name}{e.json_path[1:]}: {e.message}" for e in checker.iter_errors(value)]


# CSV and SQLite


def _flat(record: Record) -> dict[str, Any]:
    """Lists become text joined with ``;``. Aliases have their own table."""
    out = {}
    for key, value in record.items():
        if key == "aliases":
            continue
        out[key] = ";".join(value) if isinstance(value, list) else value
    return out


def _aliases(data: Datasets) -> list[Record]:
    return [{"id": r["id"], **alias} for name in records.LEVELS for r in data[name] for alias in r["aliases"]]


def write_csv(data: Datasets, folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for name, rows in (*data.items(), ("aliases", _aliases(data))):
        flat = [_flat(r) for r in rows]
        with (folder / f"{name}.csv").open("w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, list(flat[0]), lineterminator="\n")
            writer.writeheader()
            writer.writerows({k: str(v).lower() if isinstance(v, bool) else v for k, v in r.items()} for r in flat)


REFERENCES = {"district_id": "districts", "upazila_id": "upazilas", "city_corporation_id": "city_corporations"}
PARENTS = {"districts": "divisions", "upazilas": "districts", "city_corporations": "districts", "unions": "upazilas"}
KEYS = {"mobile_prefixes": "prefix", "area_codes": "code", "working_days": "date", "population": "place_id"}


def write_sqlite(data: Datasets, path: Path, version: str) -> None:
    path.unlink(missing_ok=True)
    db = sqlite3.connect(path)
    db.execute("PRAGMA foreign_keys = ON")
    for name, rows in data.items():
        flat = [_flat(r) for r in rows]
        key = KEYS.get(name, "id")
        columns = []
        for column in flat[0]:
            values = {type(r[column]) for r in flat} - {type(None)}
            kind = "INTEGER" if values in ({bool}, {int}) else "REAL" if values == {float} else "TEXT"
            target = PARENTS.get(name) if column == "parent_id" else REFERENCES.get(column)
            rule = " PRIMARY KEY" if column == key else f" REFERENCES {target}(id)" if target else ""
            columns.append(f"{column} {kind}{rule}")
        db.execute(f"CREATE TABLE {name} ({', '.join(columns)}) WITHOUT ROWID")
        marks = ", ".join("?" * len(flat[0]))
        db.executemany(f"INSERT INTO {name} VALUES ({marks})", [tuple(r.values()) for r in flat])
        for column in flat[0]:
            if column in REFERENCES or column in ("parent_id", "postcode", "date"):
                db.execute(f"CREATE INDEX {name}_{column} ON {name}({column})")
    db.execute("CREATE TABLE aliases (id TEXT, name TEXT, lang TEXT, kind TEXT, PRIMARY KEY (id, name)) WITHOUT ROWID")
    db.executemany("INSERT INTO aliases VALUES (:id, :name, :lang, :kind)", _aliases(data))
    # Bangla vowel signs are marks (Mn, Mc). The default tokenizer would split words at them.
    db.execute(
        "CREATE VIRTUAL TABLE names USING fts5(id UNINDEXED, level UNINDEXED, name, "
        "tokenize = \"unicode61 categories 'L* N* Co Mn Mc'\", prefix = '2 3')"
    )
    for name in records.LEVELS:
        for r in data[name]:
            found = [r["name_en"], r["name_bn"], *(a["name"] for a in r["aliases"])]
            db.executemany("INSERT INTO names VALUES (?, ?, ?)", [(r["id"], r["level"], n) for n in found])
    db.execute("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT) WITHOUT ROWID")
    db.executemany("INSERT INTO meta VALUES (?, ?)", [("data_version", version), ("licence", "CC-BY-4.0")])
    db.commit()
    broken = db.execute("PRAGMA foreign_key_check").fetchall()
    if broken:
        raise ValueError(f"broken references in SQLite: {broken[:5]}")
    db.execute("VACUUM")
    db.close()


# Boundaries


def layers(data: Datasets, shapes: dict[str, BaseGeometry]) -> dict[str, dict[str, BaseGeometry]]:
    """Upazilas and city corporations as drawn; districts and divisions as the sum of their parts."""
    parent = {r["id"]: r["parent_id"] for name in records.LEVELS for r in data[name]}
    out = {"upazilas": shapes}
    for name, below in (("districts", "upazilas"), ("divisions", "districts")):
        parts = defaultdict(list)
        for place, shape in out[below].items():
            parts[parent[place]].append(shape)
        out[name] = {place: shapely.coverage_union_all(parts[place]) for place in sorted(parts)}
    return out


def _collection(shapes: dict[str, BaseGeometry], names: dict[str, Record]) -> dict[str, Any]:
    features = [
        boundaries.feature(place, s, name_en=names[place]["name_en"], name_bn=names[place]["name_bn"])
        for place, s in shapes.items()
    ]
    return {"type": "FeatureCollection", "features": features}


def write_boundaries(data: Datasets, folder: Path) -> None:
    names = {r["id"]: r for name in records.LEVELS for r in data[name]}
    fine = boundaries.load()
    small = shapely.set_precision(shapely.coverage_simplify(list(fine.values()), COARSE), boundaries.GRID)
    for size, shapes in (("medium", fine), ("small", dict(zip(fine, small, strict=True)))):
        if not shapely.coverage_is_valid(list(shapes.values())):
            raise ValueError(f"the {size} boundaries overlap or have gaps")
        for name, layer in layers(data, shapes).items():
            collection = _collection(layer, names)
            _write(folder / f"{name}.{size}.geojson", _json(collection, compact=True))
            topology = Topology(collection, prequantize=100_000, object_name=name).to_dict()
            _write(folder / f"{name}.{size}.topojson", _json(topology, compact=True))


def shared_sources(ds: Dataset) -> str:
    """What the API and the MCP server say about where the data comes from."""
    sources = [
        {"name": s.name, "url": s.url, "licence": s.licence, "used_for": s.used_for, "checked_at": str(s.checked_at)}
        for s in ds.sources.values()
    ]
    return _json({"sources": sources, "changes": (DATA / "CHANGES.md").read_text(encoding="utf-8")})


def write_map_package(dist: Path = DIST) -> None:
    """Copy the TopoJSON files into the npm package with the boundaries."""
    for path in (dist / "boundaries").glob("*.topojson"):
        _write(ROOT / "packages/boundaries/data" / f"{path.stem}.json", path.read_text(encoding="utf-8"))


# Library data


def _compact(rows: list[Record], columns: list[str]) -> dict[str, Any]:
    return {"columns": columns, "rows": [[r[c] for c in columns] for r in rows]}


def library_files(ds: Dataset, data: Datasets) -> dict[str, str]:
    """The same files go into every library. Rows are arrays, so column names are stored once."""
    core = [r for name in ("divisions", "districts", "upazilas", "city_corporations") for r in data[name]]
    unions = [c for c in CORE_COLUMNS if c not in ("iso_code", "level", "area_sqkm")]
    names = {h["key"]: [h["name_en"], h["name_bn"]] for h in data["holidays"]}
    holiday = [c for c in data["holidays"][0] if c not in ("id", "name_en", "name_bn")]
    post = [c for c in data["post_offices"][0] if c not in ("id", "sources")]
    files: dict[str, Any] = {
        "places": _compact(core, CORE_COLUMNS),
        "aliases": _compact(_aliases(data), ["id", "name", "lang", "kind"]),
        "unions": _compact(data["unions"], unions),
        "post_offices": _compact(data["post_offices"], post),
        "holidays": {
            "years": list(ds.holiday_years),
            "names": dict(sorted(names.items())),
            **_compact(data["holidays"], holiday),
            "working_days": [[d["date"], d["opens"], d["documents"]] for d in data["working_days"]],
            "districts": [d["id"] for d in data["districts"]],
            "uncoded": _districts_of_uncoded(data),
        },
        "telecom": {
            "mobile_prefixes": _compact(data["mobile_prefixes"], ["prefix", "operator", "brand", "status", "note"]),
            "area_codes": _compact(
                data["area_codes"], ["code", "type", "name", "district_ids", "upazila_id", "status"]
            ),
        },
        "banks": _compact(data["banks"], [c for c in data["banks"][0] if c != "sources"]),
        **{
            name: _compact(data[name], [c for c in data[name][0] if c != "sources"])
            for name in ("population", "universities", "railway_stations", "airports")
        },
        "meta": {
            "data_version": records.version(),
            "data_license": "CC-BY-4.0",
            "attribution": records.attribution(ds),
            "country": {k: v for k, v in ds.country.items() if k != "sources"},
            "currency": {k: v for k, v in ds.currency.items() if k != "sources"},
        },
        "language": {
            "number_words": [word for row in ds.number_words["bangla_number_words"] for word in row],
            "accents": {letter: plain for plain, letters in ds.search_folds["accents"].items() for letter in letters},
            "latin": ds.search_folds["latin"],
            "bangla": ds.search_folds["bangla"],
        },
        "bangla_calendar": {k: v for k, v in ds.bangla_calendar.items() if k != "sources"},
    }
    return {f"{name}.json": _json(value, compact=True) for name, value in files.items()}


def _districts_of_uncoded(data: dict[str, Any]) -> dict[str, str]:
    """The district of each place without a BBS code. The ids of all others start with their district's code."""
    above = {p["id"]: p["parent_id"] for kind in ("upazilas", "city_corporations", "unions") for p in data[kind]}
    out = {}
    for place in above:
        if "-x" in place:
            district = above[place]
            while not district.startswith("ds-"):
                district = above[district]
            out[place] = district
    return out


def write_libraries(ds: Dataset, data: Datasets) -> None:
    for folder in LIBRARIES.values():
        for name, body in library_files(ds, data).items():
            _write(folder / name, body)
    for path, body in _notices(ds).items():
        _write(path, body)
    _write(ROOT / SHARED, shared_sources(ds))


def stale_libraries(ds: Dataset, data: Datasets) -> list[str]:
    """Library files that don't match ``data/``: someone changed one without running the build."""
    out = []
    for folder in LIBRARIES.values():
        for name, body in library_files(ds, data).items():
            path = folder / name
            if not path.exists() or path.read_text(encoding="utf-8") != body:
                out.append(f"{path.relative_to(ROOT)} is out of date; run deshkit-pipeline build")
    for path, body in _notices(ds).items():
        if not path.exists() or path.read_text(encoding="utf-8") != body:
            out.append(f"{path.relative_to(ROOT)} is out of date; run deshkit-pipeline build")
    return out


# Everything


def _attribution_page(ds: Dataset) -> str:
    lines = ["# Attribution", "", records.attribution(ds), "", "| Source | Licence | Used for |", "| --- | --- | --- |"]
    lines += [f"| [{s.name}]({s.url}) | {s.licence} | {s.used_for} |" for s in ds.sources.values()]
    lines += ["", "## Licence texts that must travel with the data"]
    for path in sorted((DATA / "licences").glob("*.txt")):
        lines += [
            "",
            f"### {ds.sources[path.stem].name}",
            "",
            "```text",
            path.read_text(encoding="utf-8").strip(),
            "```",
        ]
    return "\n".join(lines) + "\n"


def _notices(ds: Dataset) -> dict[Path, str]:
    """Licence files that each package carries, because a package has to be complete by itself."""
    texts = {name: (ROOT / name).read_text(encoding="utf-8") for name in ("LICENSE", "LICENSE-DATA")}
    texts["ATTRIBUTION.md"] = _attribution_page(ds)
    return {
        ROOT / "packages" / package / name: text
        for package in (*LIBRARIES, "boundaries", "mcp")
        for name, text in texts.items()
    }


def write_dist(ds: Dataset, folder: Path = DIST, changes: dict[str, Any] | None = None) -> dict[str, Any]:
    """Write the release files and return the manifest. ``changes`` is what ``diff.json`` says."""
    data = records.build(ds)
    version = records.version()
    shutil.rmtree(folder, ignore_errors=True)
    problems: list[str] = []
    counts = {}
    for name, rows in data.items():
        problems += validate(name, rows)
        counts[name] = len(rows)
        body = {"$schema": f"../schema/{name}.schema.json", "data_version": version, "records": rows}
        _write(folder / f"json/{name}.json", _json(body))
    for name, value in records.facts(ds).items():
        problems += validate(name, value)
        _write(folder / f"json/{name}.json", _json({"data_version": version, **value}))
    if problems:
        raise ValueError("\n".join(problems[:20]))
    write_csv(data, folder / "csv")
    write_sqlite(data, folder / "deshkit.sqlite", version)
    write_boundaries(data, folder / "boundaries")
    shutil.copytree(SCHEMA, folder / "schema")
    shutil.copy(ROOT / "LICENSE-DATA", folder / "LICENSE-DATA")
    _write(folder / "ATTRIBUTION.md", _attribution_page(ds))
    shutil.copy(DATA / "CHANGES.md", folder / "CHANGES.md")
    _write(folder / "diff.json", _json(changes or {"from": None, "to": version, "datasets": {}}))
    files = {
        str(p.relative_to(folder)): {"bytes": p.stat().st_size, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
        for p in sorted(folder.rglob("*"))
        if p.is_file()
    }
    manifest = {"data_version": version, "licence": "CC-BY-4.0", "records": counts, "files": files}
    _write(folder / "manifest.json", _json(manifest))
    return manifest


def write_zip(folder: Path, target: Path) -> Path:
    """Pack the release files into one file with its checksum. The same files always give the same bytes."""
    version = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))["data_version"]
    name = f"deshkit-data-{version}"
    target.mkdir(parents=True, exist_ok=True)
    path = target / f"{name}.zip"
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for file in sorted(p for p in folder.rglob("*") if p.is_file()):
            info = zipfile.ZipInfo(f"{name}/{file.relative_to(folder).as_posix()}", (1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            archive.writestr(info, file.read_bytes())
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    _write(path.with_name(f"{path.name}.sha256"), f"{digest}  {path.name}\n")
    return path
