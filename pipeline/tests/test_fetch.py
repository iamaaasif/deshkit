"""Fetchers, with made-up downloads. No network."""

import datetime as dt
import io
import json
import tarfile
import urllib.error

import pytest
from files import workbook, zipped

from deshkit_pipeline import fetch as f
from deshkit_pipeline.fetch import base, bb_banks, documents, hdx, hdx_census, nuhil, ourairports
from deshkit_pipeline.fetch.xlsx import read_sheet
from deshkit_pipeline.sources import ALLOWED_LICENCES, load_sources

DAY1, DAY2 = dt.date(2026, 12, 1), dt.date(2027, 1, 1)


def tarred(files):
    out = io.BytesIO()
    with tarfile.open(fileobj=out, mode="w:gz") as archive:
        for name, body in files.items():
            info = tarfile.TarInfo(name)
            info.size = len(body)
            archive.addfile(info, io.BytesIO(body))
    return out.getvalue()


def hdx_site(
    link="https://data.humdata.org/new-id/download/bgd_admin_boundaries.geojson.zip", drop=None, licence="cc-by-igo"
):
    layers = {
        name: json.dumps({"features": [{"properties": {c: "x" for c in columns if c != drop}}]})
        for name, columns in hdx.LAYERS.items()
    }
    package = {
        "metadata_modified": "2026-12-18T10:00:00",
        "license_id": licence,
        "resources": [
            {"download_url": "https://data.humdata.org/other/bgd_admin_boundaries.shp.zip"},
            {"download_url": link},
        ],
    }
    return {hdx.API: json.dumps({"success": True, "result": package}).encode(), link: zipped(layers)}


def geonames_site(rows=2, columns=12):
    body = "\n".join("\t".join(["BD", str(1000 + i)] + ["x"] * (columns - 2)) for i in range(rows))
    readme = "This work is licensed under a Creative Commons Attribution 4.0 License"
    return {load_sources()["geonames-postal"].url: zipped({"BD.txt": body, "readme.txt": readme})}


def test_every_source_has_an_allowed_licence():
    for source in load_sources().values():
        assert source.licence in ALLOWED_LICENCES
        assert source.fetcher is None or source.fetcher in f.FETCHERS
        assert source.attribution or source.licence == "facts" or source.id == "deshkit"


def test_hdx_link_comes_from_the_api(tmp_path):
    for link in (
        "https://data.humdata.org/a/bgd_admin_boundaries.geojson.zip",
        "https://data.humdata.org/b/bgd_admin_boundaries.geojson.zip",
    ):
        manifest, _ = f.fetch("hdx-cod-ab", hdx_site(link).__getitem__, tmp_path, DAY1)
    assert manifest.version == "2026-12-18"
    assert (f.raw_dir("hdx-cod-ab", tmp_path) / "bgd_admin3.geojson").exists()


@pytest.mark.parametrize(
    "site", [hdx_site(drop="adm3_srcid"), hdx_site(licence="other"), hdx_site(link="https://x/y.zip")]
)
def test_hdx_change_of_format_is_reported(tmp_path, site):
    with pytest.raises(f.SourceFormatChanged):
        f.fetch("hdx-cod-ab", site.__getitem__, tmp_path, DAY1)


def test_geonames_column_change_is_reported(tmp_path):
    with pytest.raises(f.SourceFormatChanged):
        f.fetch("geonames-postal", geonames_site(columns=11).__getitem__, tmp_path, DAY1)


def test_failure_keeps_the_last_good_snapshot(tmp_path):
    f.fetch("geonames-postal", geonames_site(rows=2).__getitem__, tmp_path, DAY1)
    before = f.raw_dir("geonames-postal", tmp_path) / "BD.txt"
    text = before.read_text()

    def down(url):
        raise f.FetchFailed(url)

    with pytest.raises(f.FetchFailed):
        f.fetch("geonames-postal", down, tmp_path, DAY2)
    with pytest.raises(f.SourceFormatChanged):
        f.fetch("geonames-postal", geonames_site(columns=3).__getitem__, tmp_path, DAY2)
    assert f.raw_dir("geonames-postal", tmp_path) / "BD.txt" == before
    assert before.read_text() == text


def test_unchanged_source_makes_no_new_snapshot(tmp_path):
    site = geonames_site().__getitem__
    assert f.fetch("geonames-postal", site, tmp_path, DAY1)[1] is True
    assert f.fetch("geonames-postal", site, tmp_path, DAY2)[1] is False
    assert f.fetch("geonames-postal", geonames_site(rows=3).__getitem__, tmp_path, DAY2)[1] is True
    assert sorted(p.name for p in (tmp_path / "geonames-postal").iterdir()) == ["2026-12-01", "2027-01-01"]


def test_a_changed_local_file_is_noticed(tmp_path):
    f.fetch("geonames-postal", geonames_site().__getitem__, tmp_path, DAY1)
    (f.raw_dir("geonames-postal", tmp_path) / "BD.txt").write_text("changed")
    with pytest.raises(f.FetchFailed, match="checksum"):
        f.raw_dir("geonames-postal", tmp_path)


def test_missing_snapshot_says_what_to_run(tmp_path):
    with pytest.raises(f.FetchFailed, match="deshkit-pipeline fetch cldr"):
        f.raw_dir("cldr", tmp_path)


def test_nuhil_reads_only_the_tables(tmp_path):
    pin = load_sources()["nuhil-geocode"].pin
    files = {f"repo/{t}/{t}.csv": (",".join(["1"] * len(c))).encode() for t, c in nuhil.COLUMNS.items()}
    files |= {
        "repo/LICENSE": b"The MIT License (MIT)",
        "repo/pipeline/evil.py": b"boom",
        "repo/geojson/districts.geojson": b"{}",
    }
    site = {f"https://codeload.github.com/nuhil/bangladesh-geocode/tar.gz/{pin}": tarred(files)}
    f.fetch("nuhil-geocode", site.__getitem__, tmp_path, DAY1)
    kept = {p.name for p in f.raw_dir("nuhil-geocode", tmp_path).iterdir()}
    assert kept == {f"{t}.csv" for t in nuhil.COLUMNS} | {"LICENSE"}
    files["repo/unions/unions.csv"] = b"1,2,3"
    with pytest.raises(f.SourceFormatChanged, match="unions"):
        f.fetch("nuhil-geocode", {next(iter(site)): tarred(files)}.__getitem__, tmp_path, DAY2)


def test_a_file_name_cannot_leave_the_snapshot(tmp_path):
    with pytest.raises(f.SourceFormatChanged, match="unsafe"):
        base.save("x", base.Download({"../../evil": ("u", b"")}), tmp_path, DAY1)


def test_bank_page_rows():
    page = """<table><tr><th>Organisation</th><th>Web Link</th></tr>
    <tr><td><a href='http://ab.example' rel='x'>A &amp; B  Bank PLC</a><td><a href='http://ab.example'>http://ab.example</a></td></tr>
    <tr><td><a href=''>New Bank PLC</a><td><a href=''></a></td></tr></table>"""
    assert bb_banks.read_banks(page) == [("A & B Bank PLC", "http://ab.example"), ("New Bank PLC", "")]


def test_a_replaced_document_is_noticed():
    source = load_sources()["gov-notices"]
    register = {"a": {"url": "u", "sha256": base.sha256(b"old")}, "news": {"url": "n"}}
    assert set(documents.download(source, {"u": b"old"}.__getitem__, register).files) == {"a.pdf"}
    with pytest.raises(f.SourceFormatChanged, match="a"):
        documents.download(source, {"u": b"new"}.__getitem__, register)


def test_http_get_does_not_retry_a_refusal(monkeypatch):
    calls = []

    def urlopen(request, timeout):
        calls.append(request.get_header("User-agent"))
        raise urllib.error.HTTPError(request.full_url, 403, "no", {}, None)

    monkeypatch.setattr(base.urllib.request, "urlopen", urlopen)
    with pytest.raises(f.FetchFailed, match="403"):
        base.http_get("https://example.org")
    assert len(calls) == 1 and "desh" not in calls[0].lower()


def test_http_get_retries_a_dropped_connection(monkeypatch):
    answers = [ConnectionError("dropped"), io.BytesIO(b"ok")]

    def urlopen(request, timeout):
        answer = answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer

    monkeypatch.setattr(base.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(base.time, "sleep", lambda s: None)
    assert base.http_get("https://example.org") == b"ok"


def census_site(licence="other-pd-nr", sheet=hdx_census.SHEET, districts=64, columns=tuple(hdx_census.COLUMNS)):
    link = f"https://data.humdata.org/some-id/download/{hdx_census.FILE}"
    package = {
        "metadata_modified": "2025-04-15T16:09:53",
        "license_id": licence,
        "resources": [{"download_url": "https://data.humdata.org/x/indicators.xlsx"}, {"download_url": link}],
    }
    rows = [list(columns), *([f"District {n}", 10, 4, 5, 1][: len(columns)] for n in range(districts))]
    return {hdx_census.API: json.dumps({"success": True, "result": package}).encode(), link: workbook(sheet, rows)}


def test_an_excel_sheet_is_read_by_its_headings():
    body = workbook("People", [["District", "Total"], ["Cumilla", 6212216], ["Feni ", 1648896]])
    assert read_sheet(body, "People") == [
        {"District": "Cumilla", "Total": "6212216"},
        {"District": "Feni", "Total": "1648896"},
    ]
    with pytest.raises(KeyError):
        read_sheet(body, "Houses")


def test_the_census_file_is_found_through_the_api(tmp_path):
    manifest, _ = f.fetch("hdx-census-2022", census_site().__getitem__, tmp_path, DAY1)
    assert manifest.version == "2025-04-15"
    assert [file.path for file in manifest.files] == ["census.xlsx"]


@pytest.mark.parametrize(
    "site",
    [
        census_site(licence="cc-by-nc"),
        census_site(sheet="Merged"),
        census_site(districts=63),
        census_site(columns=("District",)),
    ],
    ids=["licence", "sheet", "districts", "columns"],
)
def test_a_changed_census_file_is_reported(tmp_path, site):
    with pytest.raises(f.SourceFormatChanged):
        f.fetch("hdx-census-2022", site.__getitem__, tmp_path, DAY1)


def airports(country="BD", columns=ourairports.COLUMNS):
    rows = [
        dict.fromkeys(columns, "x") | {"iso_country": c, "name": n} for c, n in ((country, "Dhaka"), ("IN", "Delhi"))
    ]
    lines = [",".join(columns), *(",".join(r.get(c, "") for c in columns) for r in rows)]
    return lambda url: "\n".join(lines).encode()


def test_only_the_airports_of_bangladesh_are_kept(tmp_path):
    f.fetch("ourairports", airports(), tmp_path, DAY1)
    text = (f.raw_dir("ourairports", tmp_path) / "airports.csv").read_text()
    assert "Dhaka" in text
    assert "Delhi" not in text


@pytest.mark.parametrize("get", [airports(country="NP"), airports(columns=ourairports.COLUMNS[:-1])])
def test_a_changed_airport_file_is_reported(tmp_path, get):
    with pytest.raises(f.SourceFormatChanged):
        f.fetch("ourairports", get, tmp_path, DAY1)


def wikidata_site(rows=600, reverse=False):
    items = [
        {"item": {"value": f"http://www.wikidata.org/entity/Q{n}"}, "icao": {"value": "VGHS"}} for n in range(rows)
    ]
    return lambda url: json.dumps({"results": {"bindings": items[::-1] if reverse else items}}).encode()


def test_wikidata_in_another_order_is_not_a_change(tmp_path):
    assert f.fetch("wikidata", wikidata_site(), tmp_path, DAY1)[1] is True
    assert f.fetch("wikidata", wikidata_site(reverse=True), tmp_path, DAY2)[1] is False
    rows = json.loads((f.raw_dir("wikidata", tmp_path) / "stations.json").read_text())
    assert rows[0] == {"icao": "VGHS", "item": "Q0"}


def test_a_cut_answer_of_wikidata_is_reported(tmp_path):
    with pytest.raises(f.SourceFormatChanged, match="only 20 rows"):
        f.fetch("wikidata", wikidata_site(rows=20), tmp_path, DAY1)
