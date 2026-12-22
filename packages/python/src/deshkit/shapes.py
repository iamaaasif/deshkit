"""Boundaries as shapely shapes. Needs ``pip install deshkit[geo]``.

The boundary files are too large for this package. Download one from a Deshkit release,
such as ``boundaries/upazilas.medium.geojson``.
"""

import json
import os

from shapely import Point
from shapely.geometry import shape
from shapely.geometry.base import BaseGeometry


def read_boundaries(path: str | os.PathLike[str]) -> dict[str, BaseGeometry]:
    """The shape of each place in a GeoJSON file, by place id."""
    with open(path, encoding="utf-8") as file:
        return {f["id"]: shape(f["geometry"]) for f in json.load(file)["features"]}


def place_at(shapes: dict[str, BaseGeometry], lat: float, lon: float) -> str | None:
    """The id of the place a point is in, or None. Near a border the answer can be the neighbour."""
    point = Point(lon, lat)
    return next((id for id, area in shapes.items() if area.covers(point)), None)
