import csv
import hashlib
import json
import sqlite3
from pathlib import Path
from typing import Any

import pytest
import shapely
from shapely.geometry import shape

from deshkit_pipeline import emit
from deshkit_pipeline.build import boundaries, records
from deshkit_pipeline.dataset import Dataset, load
from deshkit_pipeline.paths import ROOT


@pytest.fixture(scope="module")
def ds() -> Dataset:
    return load()


@pytest.fixture(scope="module")
def dist(ds: Dataset, tmp_path_factory: pytest.TempPathFactory) -> Path:
    folder = tmp_path_factory.mktemp("dist")
    emit.write_dist(ds, folder)
    return folder


def read(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def test_the_manifest_lists_every_file_with_its_checksum(dist: Path) -> None:
    manifest = read(dist / "manifest.json")
    on_disk = {str(p.relative_to(dist)) for p in dist.rglob("*") if p.is_file()} - {"manifest.json"}
    assert set(manifest["files"]) == on_disk
    for name, entry in manifest["files"].items():
        assert hashlib.sha256((dist / name).read_bytes()).hexdigest() == entry["sha256"]


def test_every_dataset_has_the_same_rows_in_json_csv_and_sqlite(dist: Path) -> None:
    db = sqlite3.connect(dist / "deshkit.sqlite")
    for name, count in read(dist / "manifest.json")["records"].items():
        assert len(read(dist / f"json/{name}.json")["records"]) == count
        with (dist / f"csv/{name}.csv").open(encoding="utf-8", newline="") as f:
            assert len(list(csv.DictReader(f))) == count
        assert db.execute(f"SELECT count(*) FROM {name}").fetchone() == (count,)


def test_a_record_that_breaks_its_schema_is_reported(ds: Dataset) -> None:
    rows = records.build(ds)["districts"]
    assert emit.validate("districts", rows) == []
    assert emit.validate("districts", [{**rows[0], "iso_code": "BD-4"}]) != []
    assert emit.validate("districts", [{**rows[0], "extra": 1}]) != []


@pytest.mark.parametrize(
    ("query", "expected"),
    [("কুমিল্লা", "ds-2019"), ("comilla", "ds-2019"), ("chattog*", "dv-20"), ("চট্টগ্রাম", "ds-2015")],
)
def test_sqlite_finds_names_in_both_scripts(dist: Path, query: str, expected: str) -> None:
    db = sqlite3.connect(dist / "deshkit.sqlite")
    found = [row[0] for row in db.execute("SELECT id FROM names WHERE names MATCH ?", (query,))]
    assert expected in found


def test_sqlite_refuses_an_unknown_parent(dist: Path) -> None:
    db = sqlite3.connect(dist / "deshkit.sqlite")
    db.execute("PRAGMA foreign_keys = ON")
    with pytest.raises(sqlite3.IntegrityError):
        db.execute("UPDATE districts SET parent_id = 'dv-99' WHERE id = 'ds-2019'")
    db.close()


def decode(topology: dict[str, Any], name: str) -> dict[str, Any]:
    """A small TopoJSON reader, so the file is checked by other code than the one that wrote it."""
    (sx, sy), (tx, ty) = topology["transform"]["scale"], topology["transform"]["translate"]
    arcs = []
    for arc in topology["arcs"]:
        x = y = 0
        points = []
        for dx, dy in arc:
            x, y = x + dx, y + dy
            points.append((x * sx + tx, y * sy + ty))
        arcs.append(points)

    def ring(indexes: list[int]) -> list[tuple[float, float]]:
        out: list[tuple[float, float]] = []
        for i in indexes:
            out += (arcs[i] if i >= 0 else arcs[~i][::-1])[1 if out else 0 :]
        return out

    found = {}
    for g in topology["objects"][name]["geometries"]:
        polygons = [g["arcs"]] if g["type"] == "Polygon" else g["arcs"]
        found[g["properties"]["id"]] = shape(
            {"type": "MultiPolygon", "coordinates": [[ring(r) for r in polygon] for polygon in polygons]}
        )
    return found


@pytest.mark.parametrize("size", ["small", "medium"])
def test_topojson_holds_the_same_shapes_as_geojson(dist: Path, size: str) -> None:
    drawn = {f["id"]: shape(f["geometry"]) for f in read(dist / f"boundaries/districts.{size}.geojson")["features"]}
    decoded = decode(read(dist / f"boundaries/districts.{size}.topojson"), "districts")
    assert set(decoded) == set(drawn)
    assert len(drawn) == 64
    for place, polygon in drawn.items():
        assert decoded[place].area == pytest.approx(polygon.area, rel=1e-3)


def test_the_levels_cover_the_same_ground(ds: Dataset) -> None:
    layers = emit.layers(records.build(ds), boundaries.load())
    assert {name: len(layer) for name, layer in layers.items()} == {"upazilas": 507, "districts": 64, "divisions": 8}
    areas = [sum(s.area for s in layer.values()) for layer in layers.values()]
    assert areas == pytest.approx([areas[0]] * 3)
    assert all(shapely.coverage_is_valid(list(layer.values())) for layer in layers.values())


def test_changed_library_data_is_noticed(ds: Dataset, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(emit, "LIBRARIES", {"js": tmp_path})
    for name in ("LICENSE", "LICENSE-DATA"):
        (tmp_path / name).write_text("text", encoding="utf-8")
    monkeypatch.setattr(emit, "ROOT", tmp_path)
    data = records.build(ds)
    emit.write_libraries(ds, data)
    assert emit.stale_libraries(ds, data) == []
    (tmp_path / "banks.json").write_text("{}", encoding="utf-8")
    assert emit.stale_libraries(ds, data) == ["banks.json is out of date; run deshkit-pipeline build"]


def test_the_shared_list_of_sources_is_current(ds: Dataset) -> None:
    assert (ROOT / emit.SHARED).read_text(encoding="utf-8") == emit.shared_sources(ds)


def test_the_map_package_has_the_current_boundaries(dist: Path) -> None:
    package = ROOT / "packages/boundaries/data"
    built = {p.stem + ".json": p.read_text(encoding="utf-8") for p in (dist / "boundaries").glob("*.topojson")}
    assert built == {p.name: p.read_text(encoding="utf-8") for p in package.glob("*.json")}


@pytest.mark.parametrize("package", ["js", "python", "php", "boundaries"])
def test_each_package_carries_the_licence_texts(package: str) -> None:
    text = (ROOT / "packages" / package / "ATTRIBUTION.md").read_text(encoding="utf-8")
    assert "Copyright (c) 2014 Nuhil Mehdy" in text
    assert "UNICODE LICENSE V3" in text.upper()
    assert (ROOT / "packages" / package / "LICENSE-DATA").exists()
