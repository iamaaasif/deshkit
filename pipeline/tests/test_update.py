"""A whole update run with made-up sources: what changes, what is kept, and what a person has to look at."""

import datetime as dt
import json
import shutil
import zipfile
from pathlib import Path

import pytest

from deshkit_pipeline import emit, update
from deshkit_pipeline.build import geo
from deshkit_pipeline.dataset import load
from deshkit_pipeline.fetch import FetchFailed, SourceFormatChanged
from deshkit_pipeline.paths import DATA, SOURCES
from deshkit_pipeline.tables import Row, read_table

TODAY = dt.date(2027, 2, 1)


@pytest.fixture
def data(tmp_path: Path) -> Path:
    return Path(shutil.copytree(DATA, tmp_path / "data"))


def tables(data: Path) -> dict[str, list[Row]]:
    return {name: read_table(data, name) for name in geo.TABLES}


def geography(data: Path, change: object = None) -> geo.Geography:
    """What the build would give for sources that are like our data, apart from one change."""
    made = tables(data)
    if callable(change):
        change(made)
    return geo.Geography(made, geo.Registry(read_table(data, "ids"), TODAY), [])


def run(data: Path, monkeypatch: pytest.MonkeyPatch, change: object = None, **results: object) -> update.Update:
    def fetch(source_id: str) -> bool:
        result = results.get(source_id.replace("-", "_"), False)
        if isinstance(result, Exception):
            raise result
        return bool(result)

    monkeypatch.setattr(geo, "build", lambda *_: geo.keep_vanished(geography(data, change), data))
    monkeypatch.setattr(update, "newer_versions", lambda *_: [])
    monkeypatch.setattr(update, "rebuild_more", lambda *_: [])
    return update.run(fetch, data, SOURCES, TODAY, shapes=False)


def test_nothing_new_changes_no_file(data: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    before = {p: p.read_bytes() for p in data.rglob("*") if p.is_file()}
    result = run(data, monkeypatch)
    assert not result.changed
    assert result.ok
    assert "No records changed." in result.report
    assert {p: p.read_bytes() for p in data.rglob("*") if p.is_file()} == before


def test_a_new_name_in_a_source_is_in_the_report(data: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def change(made: dict[str, list[Row]]) -> None:
        next(r for r in made["geo/upazilas"] if r["id"] == "up-30260072")["name_en"] = "Savar New"

    result = run(data, monkeypatch, change, hdx_cod_ab=True)
    assert result.changed
    assert "Savar New: name_en Savar → Savar New" in result.report
    assert "hdx-cod-ab: changed" in result.report
    row = next(r for r in read_table(data, "geo/upazilas") if r["id"] == "up-30260072")
    assert row["name_en"] == "Savar New"
    assert f"checked_at: {TODAY}" in (data / "sources.yaml").read_text(encoding="utf-8")


def test_a_record_that_a_source_dropped_stays(data: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    lost = "un-30267278"

    def change(made: dict[str, list[Row]]) -> None:
        made["geo/unions"] = [r for r in made["geo/unions"] if r["id"] != lost]

    before = tables(data)
    result = run(data, monkeypatch, change, nuhil_geocode=True)
    assert tables(data) == before
    assert lost in result.report
    assert "no longer in the source, kept" in result.report


def test_a_source_that_fails_changes_nothing_and_is_loud(data: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    before = tables(data)
    for error in (FetchFailed("HTTP 503"), SourceFormatChanged("missing adm3_srcid")):
        result = run(data, monkeypatch, None, hdx_cod_ab=error)
        assert not result.ok
        assert "hdx-cod-ab: FAILED" in result.report
        assert str(error) in result.report
        assert tables(data) == before


def test_an_update_that_breaks_a_check_says_so(data: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def change(made: dict[str, list[Row]]) -> None:
        made["geo/upazilas"][0]["name_bn"] = ""

    result = run(data, monkeypatch, change, nuhil_geocode=True)
    assert not result.ok
    assert "Checks that failed" in result.report


def test_a_postcode_without_a_link_gets_its_district() -> None:
    link = geo.post_office_link({}, "9999")
    assert link == {"upazila_id": "", "city_corporation_id": "", "link_method": "district"}


def test_the_newest_versions_of_pinned_sources() -> None:
    def get(url: str) -> bytes:
        if url.endswith("/releases/latest"):
            return b'{"tag_name": "release-99"}'
        if url.endswith("/commits/HEAD"):
            return b'{"sha": "0000000000000000000000000000000000000000"}'
        raise AssertionError(url)

    notes = update.newer_versions(load().sources, get)
    assert len(notes) == 2
    assert "release-99" in " ".join(notes)

    def down(url: str) -> bytes:
        raise FetchFailed(url)

    assert all("could not look" in n for n in update.newer_versions(load().sources, down))


def test_the_release_zip_is_complete_and_the_same_every_time(tmp_path: Path) -> None:
    folder = tmp_path / "dist"
    emit.write_dist(load(), folder, {"from": None, "to": "x", "datasets": {}})
    first, second = (emit.write_zip(folder, tmp_path / name) for name in ("a", "b"))
    assert first.name == "deshkit-data-2026.12.0.zip"
    assert first.read_bytes() == second.read_bytes()
    with zipfile.ZipFile(first) as archive:
        names = {n.removeprefix("deshkit-data-2026.12.0/") for n in archive.namelist()}
        manifest = json.loads(archive.read("deshkit-data-2026.12.0/manifest.json"))
    assert {"CHANGES.md", "diff.json", "deshkit.sqlite", "LICENSE-DATA", "ATTRIBUTION.md"} <= names
    assert set(manifest["files"]) == names - {"manifest.json"}
    assert (tmp_path / "a" / f"{first.name}.sha256").read_text(encoding="utf-8").endswith(f"  {first.name}\n")
