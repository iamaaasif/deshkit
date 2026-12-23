"""Comparing two versions of the data: what a release or an update says that it changed."""

import datetime as dt
import json
import shutil
from pathlib import Path

import pytest

from deshkit_pipeline import diff
from deshkit_pipeline.dataset import load
from deshkit_pipeline.paths import DATA


@pytest.fixture
def data(tmp_path: Path) -> Path:
    """A copy of the data that a test may change."""
    return Path(shutil.copytree(DATA, tmp_path / "data"))


def replace(path: Path, old: str, new: str) -> None:
    text = path.read_text(encoding="utf-8")
    assert text.count(old) == 1, f"{old!r} is there {text.count(old)} times"
    path.write_text(text.replace(old, new), encoding="utf-8")


@pytest.fixture(scope="module")
def before() -> diff.Snapshot:
    return diff.snapshot(DATA)


def test_the_same_data_has_no_changes(before: diff.Snapshot) -> None:
    found = diff.compare(before, before)
    assert not found.datasets
    assert diff.summary(found) == "No records changed."


def test_a_moon_sighting_moves_one_holiday(data: Path, before: diff.Snapshot) -> None:
    """What the runbook says to do when Eid is a day later than the gazette expected."""
    replace(
        data / "calendar/holidays/2027.yaml",
        "- {date: 2027-03-10, key: eid_ul_fitr}",
        "- {date: 2027-03-11, key: eid_ul_fitr, status: changed, scheduled_date: 2027-03-10, documents: [moon-test]}",
    )
    replace(data / "calendar/holidays/2027.yaml", "- {date: 2027-03-11, key: eid_ul_fitr_holiday}\n", "")
    found = diff.compare(before, diff.snapshot(data))
    assert list(found.datasets) == ["holidays"]
    changes = found.datasets["holidays"]
    [moved] = changes.changed
    assert moved.fields["date"] == ("2027-03-10", "2027-03-11")
    assert moved.fields["status"] == ("scheduled", "changed")
    assert not changes.added
    assert [r["date"] for r in changes.removed] == ["2027-03-11"]
    text = diff.summary(found)
    assert "Eid-ul-Fitr: date 2027-03-10 → 2027-03-11" in text
    assert "Removed" in text


def test_a_confirmed_moon_changes_only_the_status(data: Path, before: diff.Snapshot) -> None:
    replace(
        data / "calendar/holidays/2027.yaml",
        "- {date: 2027-03-10, key: eid_ul_fitr}",
        "- {date: 2027-03-10, key: eid_ul_fitr, status: confirmed, documents: [moon-test]}",
    )
    [change] = diff.compare(before, diff.snapshot(data)).datasets["holidays"].changed
    assert set(change.fields) == {"status", "documents"}
    assert change.fields["status"] == ("scheduled", "confirmed")


def test_renamed_added_and_closed_places_are_told_apart(data: Path, before: diff.Snapshot) -> None:
    path = data / "geo/upazilas.csv"
    lines = path.read_text(encoding="utf-8").splitlines(keepends=True)
    header = lines[0].strip().split(",")
    row = dict(zip(header, lines[1].strip().split(","), strict=True))
    closed = row | {"valid_to": "2027-01-01", "replaced_by": "up-30260072"}
    new = row | {"id": "up-x9999", "bbs_code": "", "name_en": "New Place", "name_bn": "নতুন"}
    lines[1] = ",".join(closed.values()) + "\n"
    path.write_text("".join(lines) + ",".join(new.values()) + "\n", encoding="utf-8")
    places = diff.compare(before, diff.snapshot(data)).datasets["upazilas"]
    assert [r["id"] for r in places.added] == ["up-x9999"]
    assert [c.id for c in places.closed] == [row["id"]]
    assert not places.changed
    assert not places.removed


def test_the_file_is_plain_json(data: Path, before: diff.Snapshot) -> None:
    replace(data / "finance/currency.yaml", "code: BDT", "code: XXX")
    found = diff.compare(before, diff.snapshot(data))
    body = json.loads(json.dumps(diff.as_json(found, "1", "2")))
    assert body["from"] == "1"
    assert body["datasets"]["currency"]["changed"] == [{"id": "currency", "fields": {"code": ["BDT", "XXX"]}}]


def test_a_long_list_is_cut_in_the_summary(before: diff.Snapshot) -> None:
    text = diff.summary(diff.compare({**before, "unions": []}, before))
    assert f"{len(before['unions'])} added" in text
    assert "more in diff.json" in text
    assert len(text.splitlines()) < 40


@pytest.mark.parametrize(
    ("version", "today", "expected"),
    [
        ("2026.12.0", "2026-12-31", "2026.12.1"),
        ("2026.12.1", "2027-03-11", "2027.03.0"),
        ("2027.03.9", "2027-03-31", "2027.03.10"),
    ],
)
def test_the_next_version_is_the_month_and_a_number(version: str, today: str, expected: str) -> None:
    assert diff.next_version(version, dt.date.fromisoformat(today)) == expected


def test_a_new_version_gets_an_entry_in_the_list_of_changes(data: Path, before: diff.Snapshot) -> None:
    replace(
        data / "calendar/holidays/2027.yaml",
        "- {date: 2027-03-10, key: eid_ul_fitr}",
        "- {date: 2027-03-10, key: eid_ul_fitr, status: confirmed}",
    )
    found = diff.compare(before, diff.snapshot(data))
    citation = data.parent / "CITATION.cff"
    citation.write_text("title: x\nversion: 2026.12.0\ndate-released: 2026-12-23\n")
    assert diff.bump(found, data, dt.date(2027, 3, 9)) == "2027.03.0"
    assert citation.read_text() == "title: x\nversion: 2027.03.0\ndate-released: 2027-03-09\n"
    assert (data / "VERSION").read_text(encoding="utf-8") == "2027.03.0\n"
    text = (data / "CHANGES.md").read_text(encoding="utf-8")
    assert text.index("## 2027.03.0") < text.index("status scheduled → confirmed") < text.index("## 2026.12.0")
    with pytest.raises(ValueError, match="nothing changed"):
        diff.bump(diff.compare(before, before), data, dt.date(2027, 3, 9))


def test_moon_dates_to_check_are_named_once_and_in_time() -> None:
    ds = load()
    due = diff.moon_dates(ds, dt.date(2027, 3, 7), 3)
    assert [d.title for d in due] == [
        "Moon sighting: Shab-e-Qadr, 2027-03-07",
        "Moon sighting: Eid-ul-Fitr, 2027-03-10",
    ]
    assert "2027-03-08" in due[1].body
    assert "RUNBOOK.md" in due[1].body
    assert diff.moon_dates(ds, dt.date(2027, 4, 1), 3) == []
    assert diff.moon_dates(ds, dt.date(2026, 3, 18), 3) == [], "these are confirmed already"
