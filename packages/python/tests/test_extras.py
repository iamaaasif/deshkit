from pathlib import Path

import pytest

import deshkit

GEOJSON = Path(__file__).parents[3] / "data/geo/boundaries.geojson"


def test_frames() -> None:
    pytest.importorskip("pandas")
    from deshkit.frames import frame, table_names

    assert [len(frame(t)) > 0 for t in table_names()] == [True] * len(table_names())
    districts = frame("districts").set_index("id")
    assert districts.loc["ds-2019", "name_bn"] == "কুমিল্লা"
    with pytest.raises(deshkit.DeshkitError):
        frame("roads")


def test_shapes() -> None:
    pytest.importorskip("shapely")
    from deshkit.shapes import place_at, read_boundaries

    shapes = read_boundaries(GEOJSON)
    assert len(shapes) == 507
    savar = deshkit.search_places("Savar", level="upazila")[0].place
    assert savar.lat and savar.lon
    assert place_at(shapes, savar.lat, savar.lon) == savar.id
    assert place_at(shapes, 0, 0) is None
