"""Simplified boundaries, kept in git so that everything after this step works without the 100 MB source."""

import json
from pathlib import Path
from typing import Any

import shapely
from shapely.geometry import mapping, shape
from shapely.geometry.base import BaseGeometry

from ..fetch import raw_dir
from ..paths import DATA, SOURCES

FILE = "geo/boundaries.geojson"
TOLERANCE = 0.003  # degrees, about 300 m
GRID = 0.0001  # about 10 m


def simplify(shapes: list[BaseGeometry]) -> list[BaseGeometry]:
    """Fewer points, with neighbours still sharing the same border: no gaps and no overlaps."""
    out = shapely.set_precision(shapely.coverage_simplify(shapes, TOLERANCE), GRID)
    if not shapely.coverage_is_valid(out) or shapely.is_empty(out).any():
        raise ValueError("simplifying broke the boundaries")
    return list(out)


def _rounded(value: Any) -> Any:
    return round(value, 4) if isinstance(value, float) else [_rounded(v) for v in value]


def feature(place: str, geometry: BaseGeometry, **properties: object) -> dict[str, Any]:
    drawn = mapping(geometry)
    body = {"type": drawn["type"], "coordinates": _rounded(drawn["coordinates"])}
    return {"type": "Feature", "id": place, "properties": {"id": place, **properties}, "geometry": body}


def build(ids: dict[str, str], root: Path = SOURCES) -> list[dict[str, Any]]:
    """Features for the 507 units of level 3. ``ids`` maps BBS codes to our IDs."""
    raw = json.loads((raw_dir("hdx-cod-ab", root) / "bgd_admin3.geojson").read_text(encoding="utf-8"))["features"]
    raw.sort(key=lambda f: f["properties"]["adm3_srcid"])
    shapes = simplify([shape(f["geometry"]) for f in raw])
    return [feature(ids[f["properties"]["adm3_srcid"].removeprefix("BD")], s) for f, s in zip(raw, shapes, strict=True)]


def write(features: list[dict[str, Any]], data: Path = DATA) -> None:
    lines = ",\n".join(json.dumps(f, ensure_ascii=False, separators=(",", ":")) for f in features)
    (data / FILE).write_text(f'{{"type":"FeatureCollection","features":[\n{lines}\n]}}\n', encoding="utf-8")


def load(data: Path = DATA) -> dict[str, BaseGeometry]:
    features = json.loads((data / FILE).read_text(encoding="utf-8"))["features"]
    return {f["id"]: shape(f["geometry"]) for f in features}
