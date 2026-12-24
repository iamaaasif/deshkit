"""What changed between two versions of the data, as JSON for programs and as Markdown for people."""

import datetime as dt
import io
import re
import subprocess
import tarfile
import tempfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from .build import records
from .build.records import Record
from .dataset import Dataset, load
from .paths import DATA, ROOT

Snapshot = dict[str, list[Record]]
Fields = dict[str, tuple[Any, Any]]
KEYS = {"working_days": "date", "mobile_prefixes": "prefix", "area_codes": "code", "population": "place_id"}
# These follow from other fields, or say where a value came from. The summary leaves them out; diff.json has them.
QUIET = {"id", "documents", "sources"}
SHOWN = 10


@dataclass(frozen=True)
class Change:
    id: str
    label: str
    fields: Fields


@dataclass
class Changes:
    added: list[Record] = field(default_factory=list)
    changed: list[Change] = field(default_factory=list)
    closed: list[Change] = field(default_factory=list)
    removed: list[Record] = field(default_factory=list)

    def counts(self) -> dict[str, int]:
        return {k: len(v) for k, v in vars(self).items() if v}


@dataclass
class Diff:
    datasets: dict[str, Changes]


def snapshot(data: Path = DATA) -> Snapshot:
    """Every public record of a data folder. A single record, such as the currency, is a list of one."""
    ds = load(data)
    return records.build(ds) | {name: [{"id": name, **value}] for name, value in records.facts(ds).items()}


@dataclass(frozen=True)
class Earlier:
    records: Snapshot
    version: str


def snapshot_at(ref: str) -> Earlier:
    """The records of an earlier commit or tag."""
    command = ["git", "-C", str(ROOT), "archive", "--format=tar", ref, "data"]
    archive = subprocess.run(command, check=True, capture_output=True).stdout
    with tempfile.TemporaryDirectory() as folder:
        with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
            tar.extractall(folder, filter="data")
        data = Path(folder) / "data"
        return Earlier(snapshot(data), records.version(data))


def _by_key(name: str, rows: list[Record]) -> dict[str, Record]:
    """Rows by what makes each one itself. For a holiday that is the date it was planned for, so a move is a change."""
    out: dict[str, Record] = {}
    for row in rows:
        if name == "holidays":
            key = f"{row['scheduled_date'] or row['date']} {row['key']} {row['community'] or row['category']}"
        else:
            key = str(row[KEYS.get(name, "id")])
        while key in out:
            key += "+"
        out[key] = row
    return out


def _label(row: Record) -> str:
    name = str(
        row.get("name_en")
        or row.get("name")
        or row.get("prefix")
        or row.get("date")
        or row.get("place_id")
        or row["id"]
    )
    return f"{name} ({row['date']})" if "key" in row else name


def _compare(name: str, old: list[Record], new: list[Record]) -> Changes:
    before, after = _by_key(name, old), _by_key(name, new)
    out = Changes(
        added=[row for key, row in after.items() if key not in before],
        removed=[row for key, row in before.items() if key not in after],
    )
    for key, row in after.items():
        was = before.get(key)
        if was is None or was == row:
            continue
        fields = {k: (was.get(k), row.get(k)) for k in {**was, **row} if was.get(k) != row.get(k)}
        label = str(row["name_en"]) if "key" in row and "date" in fields else _label(row)
        change = Change(str(row.get("id") or row[KEYS[name]]), label, fields)
        ended = any(fields.get(k, (True, None))[0] is None for k in ("valid_to", "replaced_by"))
        (out.closed if ended else out.changed).append(change)
    return out


def compare(old: Snapshot, new: Snapshot) -> Diff:
    found = {name: _compare(name, old.get(name, []), new.get(name, [])) for name in {**old, **new}}
    return Diff({name: changes for name, changes in found.items() if changes.counts()})


def as_json(diff: Diff, old: str | None, new: str) -> dict[str, Any]:
    def changes(rows: list[Change]) -> list[Record]:
        return [{"id": c.id, "fields": {k: list(v) for k, v in c.fields.items()}} for c in rows]

    return {
        "from": old,
        "to": new,
        "datasets": {
            name: {"added": c.added, "changed": changes(c.changed), "closed": changes(c.closed), "removed": c.removed}
            for name, c in diff.datasets.items()
        },
    }


def _show(value: object) -> str:
    if value is None or value == []:
        return "nothing"
    if isinstance(value, list):
        return ", ".join(str(v["name"]) if isinstance(v, dict) and "name" in v else str(v) for v in value)
    return str(value)


def _line(change: Change) -> str:
    loud = {k: v for k, v in change.fields.items() if k not in QUIET}
    if not loud:
        return f"{change.label}: only {', '.join(change.fields)}"
    return f"{change.label}: " + "; ".join(f"{k} {_show(a)} → {_show(b)}" for k, (a, b) in loud.items())


def summary(diff: Diff) -> str:
    """The changes as Markdown. Long lists are cut, because ``diff.json`` has everything."""
    if not diff.datasets:
        return "No records changed."
    parts = []
    for name, changes in diff.datasets.items():
        counts = ", ".join(f"{n} {kind}" for kind, n in changes.counts().items())
        lines = [f"**{name.replace('_', ' ').capitalize()}:** {counts}", ""]
        for kind, texts in (
            ("", [_line(c) for c in changes.changed]),
            ("Closed: ", [_line(c) for c in changes.closed]),
            ("Added: ", [_label(r) for r in changes.added]),
            ("Removed: ", [_label(r) for r in changes.removed]),
        ):
            lines += [f"- {kind}{text}" for text in texts[:SHOWN]]
            if len(texts) > SHOWN:
                lines.append(f"- {kind}{len(texts) - SHOWN} more in diff.json")
        parts.append("\n".join(lines))
    return "\n\n".join(parts)


def next_version(version: str, today: dt.date) -> str:
    """Year, month and a number that starts at 0 each month."""
    month, _, number = version.rpartition(".")
    now = f"{today:%Y.%m}"
    return f"{now}.{int(number) + 1 if month == now else 0}"


def bump(diff: Diff, data: Path, today: dt.date) -> str:
    """Give the data its next version, and put what changed at the top of ``CHANGES.md`` for a person to edit."""
    if not diff.datasets:
        raise ValueError("nothing changed, so there is nothing to give a new version")
    version = next_version(records.version(data), today)
    path = data / "CHANGES.md"
    head, first, rest = path.read_text(encoding="utf-8").partition("## ")
    path.write_text(f"{head}## {version}\n\n{summary(diff)}\n\n{first}{rest}", encoding="utf-8")
    (data / "VERSION").write_text(f"{version}\n", encoding="utf-8")
    citation = data.parent / "CITATION.cff"
    if citation.exists():
        text = re.sub(r"(?m)^version: .*$", f"version: {version}", citation.read_text(encoding="utf-8"))
        text = re.sub(r"(?m)^date-released: .*$", f"date-released: {today}", text)
        citation.write_text(text, encoding="utf-8")
    return version


@dataclass(frozen=True)
class MoonDate:
    title: str
    body: str


def moon_dates(ds: Dataset, today: dt.date, days: int) -> list[MoonDate]:
    """Holidays in the coming days whose date still waits for the moon, with the days off that move with them."""
    rows = [h for h in records.build(ds)["holidays"] if h["lunar"] and h["status"] == "scheduled"]
    due = []
    for row in rows:
        away = (dt.date.fromisoformat(row["date"]) - today).days
        if row["key"].endswith("_holiday") or not 0 <= away <= days:
            continue
        with_it = [h["date"] for h in rows if h["key"] == f"{row['key']}_holiday" and h["date"][:4] == row["date"][:4]]
        lines = [f"The files say {row['date']} for {row['name_en']} ({row['name_bn']}), but the moon decides."]
        if with_it:
            lines.append(f"Days off that move with it: {', '.join(with_it)}.")
        lines += [
            "",
            "- [ ] Find the announcement of the National Moon Sighting Committee, or the notice that moved the holiday",
            f'- [ ] Follow "The moon was sighted" in `RUNBOOK.md` for `data/calendar/holidays/{row["date"][:4]}.yaml`',
            "- [ ] Release the data",
        ]
        due.append(
            MoonDate(f"Moon sighting: {row['name_en']}, {row['date']}", re.sub(r"\n{3,}", "\n\n", "\n".join(lines)))
        )
    return due
